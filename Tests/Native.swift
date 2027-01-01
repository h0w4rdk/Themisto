import Foundation
import ServiceManagement

actor FeedProbe {
    private(set) var names = [String]()
    private var waiters = [CheckedContinuation<Void,Never>]()
    func read(_ feed: Publisher) async -> [NewsItem] {
        names.append(feed.name)
        await withCheckedContinuation { waiters.append($0) }
        return [NewsItem(title:"Sample",url:"https://example.org/",source:feed.name,region:feed.region,date:Date(),position:0)]
    }
    func release() {
        for waiter in waiters { waiter.resume() }
        waiters.removeAll()
    }
    func waitFor(_ count: Int) async throws {
        for _ in 0..<200 {
            if names.count >= count { return }
            try await Task.sleep(for:.milliseconds(5))
        }
        throw Problem("Feed simulation timed out")
    }
}

@main struct Checks {
    @MainActor static func main() async throws {
        if CommandLine.arguments.contains("--public-data") {
            let desk=NewsDesk(selected:Set(Publisher.feeds.map(\.name)))
            let data=await desk.sync()
            let sources=data["sources"] as! [Object],stories=data["stories"] as! [Object]
            for s in sources { print(s.string("name"),s.int("updated")>0 ? "parsed" : "missing",s.bool("fresh") ? "today" : "earlier") }
            print("Ranked",stories.count,"reports,",stories.filter{Calendar.current.isDateInToday(Date(ms:$0.int("time")))}.count,"today")
            let sample=Place("Manchester",53.48,-2.24)
            let w=try await Forecast.fetch(sample)
            print("Forecast days",((w["daily"] as! Object)["time"] as! [Int]).count)
            let cities=try await PublicData.json("https://geocoding-api.open-meteo.com/v1/search",["name":"Manchester","count":"8","language":"en"])
            print("Cities",(cities["results"] as? [Object])?.count ?? 0)
            return
        }
        var total=0
        func check(_ test:Bool,_ label:String) {
            guard test else {print("FAIL",label);exit(1)}
            total+=1
        }
        let suite="ThemistoTest."+UUID().uuidString
        let store=UserDefaults(suiteName:suite)!
        defer { store.removePersistentDomain(forName:suite) }
        let start=ContinuousClock.now
        check(Listing.key(URL(string:"https://www.google.com/finance/quote/F%3ANYSE?hl=en"))=="F:NYSE","canonical listing")
        check(Listing.valid("BRK.B:NYSE") && Listing.valid("MOTHERSON:NSE") && Listing.valid(".INX:INDEXSP"),"variable ticker lengths")
        check(!Listing.valid("AAL") && !Listing.valid("AAL:LON/extra") && Listing.key(URL(string:"https://example.org/finance/quote/AAL:LON"))==nil,"reject ambiguous or foreign links")
        var timer=TimeTool(countdown:true), watch=TimeTool(countdown:false)
        check((try? timer.update("start",seconds:86400,at:start))==nil,"reject overlong timer")
        try timer.update("start",seconds:3,at:start)
        try watch.update("start",at:start)
        try timer.update("pause",at:start.advanced(by:.milliseconds(800)))
        check(timer.reading(at:start.advanced(by:.seconds(3)))==2200,"timer paused")
        try timer.update("start",at:start.advanced(by:.seconds(5)))
        check(!timer.expire(at:start.advanced(by:.seconds(7))),"timer not yet due")
        check(timer.expire(at:start.advanced(by:.seconds(8))),"timer due")
        check(!timer.expire(at:start.advanced(by:.seconds(9))),"alarm only once")
        check(watch.reading(at:start.advanced(by:.seconds(9)))==9000,"independent stopwatch")
        try watch.update("reset",at:start)
        check(watch.reading(at:start)==0 && watch.started==nil,"reset stopwatch")
        let players=MediaPlayers(store:store)
        check(players.enabled.isEmpty,"no player permissions at launch")
        check((try? players.select(["player":"other","on":true]))==nil,"reject unsupported player")
        check((try? await players.playback(["operation":"play","player":"music"]))==nil,"reject unapproved player action")
        try players.select(["player":"music","on":true])
        check(MediaPlayers(store:store).enabled==["music"],"save selected player only")
        check((try? await players.playback(["operation":"play","player":"music"]))==nil,"reject command without active player")
        check((try? await players.playback(["operation":"arbitrary","player":"music"]))==nil,"reject unknown action")
        try players.select(["player":"music","on":false])
        check(MediaPlayers(store:store).enabled.isEmpty,"revoke player access")
        var queried=[String]()
        let fake=MediaPlayers(store:store) { id,action in
            queried.append(id)
            if id=="com.apple.Music" {throw Problem("Denied")}
            return ["playing":true,"title":"Example"]
        }
        try fake.select(["player":"music","on":true])
        try fake.select(["player":"spotify","on":true])
        let read=try await fake.playback(["operation":"read"])
        check(read.string("player")=="spotify" && (read["unavailable"] as? [String])==["music"],"permission failure isolated")
        _=try await fake.playback(["operation":"read"])
        check(queried==["com.apple.Music","com.spotify.client","com.spotify.client"],"no automatic retry after denial")
        try fake.select(["player":"spotify","on":false])
        check((try? await fake.playback(["operation":"previous","player":"spotify"]))==nil,"revocation blocks prior player")
        _=try await fake.playback(["operation":"read","retry":true])
        check(queried.last=="com.apple.Music" && queried.count==4,"retry by explicit request")
        try fake.select(["player":"music","on":false])
        let tools=MacTools()
        check((try? await tools.control("volume",["level":110]))==nil,"reject invalid volume")
        check((try? await tools.control("volume",["level":50,"output":-1]))==nil,"reject stale output")
        check((try? await tools.control("brightness",["level":4,"useShortcut":true]))==nil,"minimum applies to shortcut too")
        check((try? await tools.control("brightness",["level":0]))==nil,"reject blank display")
        check((try? await tools.control("focus",["name":"other"]))==nil,"reject arbitrary shortcuts")
        let privacy=PrivacyPreferences(store:store)
        privacy.startup(authorized:false)
        check(privacy.providers.isEmpty && !LockOptions.read(store).enabled,"defaults")
        for (status,label) in [(SMAppService.Status.enabled,"on"),(.notRegistered,"off"),(.requiresApproval,"approval")] {
            privacy.startup(authorized:true)
            check(PrivacyPreferences.loginLabel(status)==label,"system login state")
        }
        check(!PrivacyPreferences.openAtLaunch(requested:false,quiet:false,login:true),"login stays quiet")
        check(!PrivacyPreferences.openAtLaunch(requested:false,quiet:true,login:false),"quiet launch")
        check(PrivacyPreferences.openAtLaunch(requested:true,quiet:true,login:true),"explicit open")
        check(PrivacyPreferences.openAtLaunch(requested:false,quiet:false,login:false),"normal launch")
        store.set(["news","agenda","rain"],forKey:"alerts")
        store.set(true,forKey:"paused")
        store.set(["order":["day","mail","news"]],forKey:"appearance")
        store.set(["old"],forKey:"calendars")
        privacy.startup(authorized:true)
        check(store.object(forKey:"calendars")==nil,"legacy disconnected identifiers")
        check(privacy.providers.isEmpty && store.stringArray(forKey:"alerts")==["agenda","rain"],"legacy alert grants no consent")
        check(store.bool(forKey:"paused") && store.dictionary(forKey:"appearance")?["order"] as? [String]==["day","mail","news"],"preserve layout and global pause")
        store.set(true,forKey:"calendarEnabled")
        store.set(["one"],forKey:"calendars")
        privacy.startup(authorized:true)
        check(store.stringArray(forKey:"calendars")==["one"],"preserve authorized selection")
        privacy.reconcileCalendar(authorized:false)
        check(!store.bool(forKey:"calendarEnabled") && store.object(forKey:"calendars")==nil,"disconnect or revoked permission")
        store.set(true,forKey:"newsConsent")
        privacy.startup(authorized:true)
        check(privacy.providers.isEmpty,"consent without providers denied")
        let first=Publisher.feeds[0].name, second=Publisher.feeds[1].name
        privacy.setProviders([first,"Unknown"])
        privacy.startup(authorized:true)
        check(privacy.providers==[first],"only saved known providers after restart")
        let source=URL(string:"https://example.org/rss")
        check(FeedRedirects.permits(source,URL(string:"https://example.org/moved")),"same host redirect")
        check(!FeedRedirects.permits(source,URL(string:"https://example.com/")),"no redirect to unselected host")
        check(!FeedRedirects.permits(source,URL(string:"http://example.org/")),"no insecure redirect")
        check(!FeedRedirects.permits(source,URL(string:"https://example.org:8443/")),"no port changes for weather or news")
        check(!FeedRedirects.permits(source,URL(string:"https://user@example.org/")),"no credentials in redirects")
        let probe=FeedProbe()
        let desk=NewsDesk { await probe.read($0) }
        check(Set(Publisher.feeds.map(\.name)).count == Publisher.feeds.count,"unique consent keys")
        check(Publisher.feeds.allSatisfy { URL(string:$0.address)?.scheme == "https" },"HTTPS providers")
        check(Set(desk.catalogue.compactMap{$0["category"] as? String}).isSuperset(of:["UK","US","Asia","Finance","Sports","Technology","World"]),"provider categories")
        check(desk.catalogue.count==Publisher.feeds.count,"catalogue available offline")
        for path in ["startup","refresh","overview","wake","schedule"] {
            _=await desk.sync(force:true)
            check(await probe.names.isEmpty,"zero requests "+path)
        }
        check(!desk.shouldCheck(alerts:["news"],paused:false),"no background fetch without consent")
        desk.select(privacy.providers)
        check(!desk.shouldCheck(alerts:[],paused:false) && !desk.shouldCheck(alerts:["news"],paused:true),"alerts independent and pausable")
        check(desk.shouldCheck(alerts:["news"],paused:false),"scheduled checks after opt-in")
        let pending=Task { await desk.sync() }
        try await probe.waitFor(1)
        let shared=Task { await desk.sync(force:true) }
        try await Task.sleep(for:.milliseconds(15))
        check(await probe.names==[first],"only selected provider, one in-flight load")
        await probe.release()
        let result=await pending.value
        _=await shared.value
        check((result["stories"] as? [Object])?.count==1,"shared result")
        desk.select([])
        check(await desk.sync(force:true).isEmpty,"off clears cached response")
        desk.select([first])
        let stale=Task { await desk.sync() }
        try await probe.waitFor(2)
        desk.select([])
        desk.select([second])
        let current=Task { await desk.sync() }
        try await probe.waitFor(3)
        await probe.release()
        check(await stale.value.isEmpty,"late response discarded")
        let fresh=await current.value
        check((fresh["stories"] as? [Object])?.first?.string("source")==second,"no old provider after rapid change")
        desk.select([])
        _=await desk.sync(force:true)
        check(await probe.names==[first,first,second],"zero after switch-off")
        privacy.setProviders([])
        check(privacy.providers.isEmpty && store.object(forKey:"newsProviders")==nil,"off forgets provider selection")

        let nowClock=ContinuousClock.now
        var options=LockOptions()
        check(!LockGate(options).locked,"off means open")
        options.enabled=true
        var gate=LockGate(options)
        check(gate.locked && gate.shouldLock(.close) && gate.shouldLock(.sleep) && gate.shouldLock(.user) && !gate.shouldLock(.focus),"launch and trigger defaults")
        let denied=gate.begin()!
        check(gate.begin()==nil && !gate.finish(denied,success:false) && gate.locked,"single prompt and cancel")
        let invalid=gate.begin()!
        gate.invalidate(lock:true)
        gate.invalidate(lock:true)
        check(!gate.finish(invalid,success:true) && gate.locked,"stale reply after multiple locks")
        let retry=gate.begin()!
        check(gate.finish(retry,success:true) && !gate.locked,"retry succeeds")
        options.focus=true; options.close=false; options.user=false; options.sleep=false
        gate.configure(options)
        check(gate.shouldLock(.focus) && !gate.shouldLock(.close) && !gate.shouldLock(.user) && !gate.shouldLock(.sleep),"individual trigger switches")
        gate.invalidate(lock:gate.shouldLock(.close))
        check(!gate.locked,"close without locking")
        let closing=gate.begin()!
        check(!gate.shouldLock(.focus),"authentication focus does not recurse")
        gate.invalidate(lock:false)
        check(!gate.finish(closing,success:true),"close cancels authentication")
        check(!gate.overdue(nowClock.advanced(by:.seconds(4000))),"idle off")
        options.idle=true
        for minutes in [1,5,15,30] {
            options=try options.changing(["key":"minutes","value":minutes])
            gate.configure(options,now:nowClock)
            let limit=nowClock.advanced(by:.seconds(minutes*60))
            check(!gate.overdue(limit.advanced(by:.seconds(-1))) && gate.overdue(limit),"idle boundary")
            gate.activity(limit)
            check(!gate.overdue(limit),"activity resets timer")
        }
        check((try? options.changing(["key":"minutes","value":0]))==nil,"reject invalid duration")
        store.set(try JSONEncoder().encode(options),forKey:"secureLock")
        check(LockGate(LockOptions.read(store)).locked,"new process starts locked")
        options.minutes=Int.max
        store.set(try JSONEncoder().encode(options),forKey:"secureLock")
        let recovered=LockOptions.read(store)
        check(recovered.enabled && recovered.minutes==5,"invalid idle time recovers locked without arithmetic overflow")
        let a:Object=["start":100,"end":170]
        check(conflicts([a,["start":169,"end":300]]).count==1,"intersection")
        check(conflicts([a,["start":170,"end":200]]).isEmpty,"boundary")
        check(conflicts([a,["start":120,"end":150,"allDay":true]]).isEmpty,"all-day")
        check(conflicts([a,["start":120,"end":150,"free":true]]).isEmpty,"available")
        check(!validRange(180,180) && validRange(180,181),"date order")
        let now=Date()
        func item(_ title:String,_ news:String,_ delta:TimeInterval=0) -> NewsItem {
            NewsItem(title:title,url:"https://example.org/"+news,source:news,region:"World",date:now.addingTimeInterval(delta),position:0)
        }
        let stories=Ranking.top([item("Storm closes Manchester rail lines","BBC"),item("Storm closes Manchester rail lines","NBC",-1),item("Storm closes Manchester rail lines tonight","MEN",-2),item("Day old","old",-90000)],now:now)
        check(stories.count==1,"deduplication and date cutoff")
        check(stories[0].publishers.count==2,"exclude wire duplicates")
        let xml="<rss><channel><item><title><![CDATA[Rock & roll]]></title><link>https://example.org/a</link><pubDate>Tue, 29 Dec 2026 00:00:00 GMT</pubDate></item><item><title>Ignored</title><link>file:///example</link><pubDate>Tue, 29 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>"
        let feed=FeedReader(Publisher.feeds[0]).read(Data(xml.utf8))
        check(feed.count==1 && feed.first?.title=="Rock & roll","RSS date, text and URL handling")
        let ap = Publisher.search("Associated Press","US","apnews.com")
        check(ap.matchesSource("AP News") && !ap.matchesSource("Example"),"source aliases")
        let queue = FeedProbe()
        let batch = NewsDesk(selected:Set(Publisher.feeds.map(\.name))) { await queue.read($0) }
        let loading = Task { await batch.sync() }
        try await queue.waitFor(4)
        batch.select([])
        await queue.release()
        _ = await loading.value
        check(await queue.names.count == 4, "cancelling stops queued feeds")
        let place=Place("Example",53.4778,-2.2443)
        check(place.latitude==53.48 && place.longitude == -2.24,"location rounding")
        let text="sample\ntext"
        let data=try await Command.run("/bin/cat",[],input:text)
        check(String(decoding:data,as:UTF8.self)==text,"private input pipe")
        print(total,"native checks passed")
    }
}
