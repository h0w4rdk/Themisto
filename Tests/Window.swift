import AppKit
import WebKit

// Uses the built dashboard with an in-process, fictional service. No app delegate,
// personal defaults, EventKit, login changes, network clients or authentication.
@MainActor final class Fixture {
    var calls = [String]()
    var setupDone = false
    var connected = false
    var selected = [String]()
    var providers = [String]()
    var placement="menu"
    var players=[String]()
    var playing=true
    var testingClocks=false
    var levels=["volume":35,"brightness":70]
    var prefs: Object = ["motion":"reduced","watch":["OLD"]]
    var hasForecast=false
    var revision = 1
    var deny = false
    var delayDay = false
    var eventVersion = "first"

    var agenda: Object {
        let calendars: [Object] = connected ? ["One", "Two"].map {
            ["name":$0, "id":$0, "source":"Example", "selected":selected.contains($0), "writable":true]
        } : []
        return ["enabled":connected, "calendars":calendars, "revision":revision]
    }
    var status: Object {
        let list: [Object] = ["Daily", "Weekly", "Monthly"].map {
            ["name":$0, "category":$0=="Monthly" ? "Sports" : "UK", "search":$0 == "Monthly", "selected":providers.contains($0)]
        }
        return ["placement":placement,"players":players,"version":"2.0.0","build":"22","setupDone":setupDone,"newsEnabled":!providers.isEmpty,"providers":list,
                "alerts":[],"weather":hasForecast,"calendar":connected,"revision":revision,"secure":["enabled":false]]
    }
    func respond(_ action:String,_ data:Object) async throws -> Object {
        calls.append(action)
        switch action {
        case "finishSetup":setupDone=true;return status
        case "setup":return ["status":status,"prefs":prefs,"agenda":agenda]
        case "settings":prefs=data; return ["revision":1]
        case "weather/place":
            guard data.string("id")=="off" else { throw Problem("Unexpected location request") }
            hasForecast=false
            return [:]
        case "weather":
            let now=Int(Date().timeIntervalSince1970)
            let hours=(1...24).map {now+$0*3600}
            let days=(0..<7).map {now+$0*86400}
            return ["current":["temperature_2m":12,"weather_code":1,"is_day":1],"name":"Example","timezone":"Europe/London","updated":now*1000,
                    "hourly":["time":hours,"temperature_2m":Array(repeating:10,count:24)],
                    "daily":["time":days,"weather_code":Array(repeating:1,count:7)]]
        case "status":return status
        case "alerts":
            guard data.bool("enabling"),data["alerts"] as? [String] == ["timer"] else {throw Problem("Unexpected request")}
            throw Problem("Notification permission denied")
        case "placement":placement=data.string("choice");return status
        case "playerConsent":players=data.bool("on") ? [data.string("player")] : [];return status
        case "playback":
            guard let player=players.first else { throw Problem("Unexpected media query") }
            if data.string("operation")=="pause" {playing=false}
            return ["player":player,"title":"<b>Sample</b>","artist":"Artist","playing":playing,"repeat":"off"]
        case "clocks":
            if data.string("operation")=="start" {testingClocks=true}
            let running = testingClocks && data.string("operation")=="start"
            let done = testingClocks && data.string("operation")=="read"
            return ["timer":["ms":running ? 400 : 0,"running":running,"finished":done],
                    "stopwatch":["ms":2100,"running":testingClocks]]
        case "levels":return ["volume":levels["volume"]!,"brightness":levels["brightness"]!,"output":1,"builtIn":true]
        case "brightness","volume":levels[action]=data.int("level");return ["level":data.int("level")]
        case "focus":return [:]
        case "calendar/connect":
            if deny { throw Problem("Permission denied") }
            connected=true
        case "calendar/disconnect":connected=false; selected=[]
        case "calendar/choose":selected=data["ids"] as! [String]
        case "calendar/day":
            let now=Int(Date().timeIntervalSince1970*1000)
            let events: [Object]=selected.map {
                ["calendar":$0,"title":"Meeting "+$0,"version":eventVersion,"id":$0,"start":now+60000,"end":now+3600000,"writable":true]
            }
            if delayDay { try await Task.sleep(for:.milliseconds(300)) }
            return ["events":events,"revision":revision,"collisions":[]]
        case "news/consent":providers=data["providers"] as! [String]; return status
        case "news":
            guard !providers.isEmpty else { throw Problem("News off") }
            return ["stories":[],"sources":providers.map { ["name":$0] }]
        default:throw Problem("Unexpected action")
        }
        revision += 1
        return agenda
    }
}

@main struct WindowTest {
    @MainActor static func main() {
        let app=NSApplication.shared
        app.setActivationPolicy(.accessory)
        Task { @MainActor in
            do { try await exercise(); print("WebKit privacy checks passed"); exit(0) }
            catch { print("WebKit check failed",error); exit(1) }
        }
        app.run()
    }
    @MainActor static func exercise() async throws {
        let fixture = Fixture()
        let page=URL(fileURLWithPath:"build/Themisto.app/Contents/Resources/Web/index.html")
        if CommandLine.arguments.contains("--finance"){fixture.prefs["motion"]="smooth"}
        let dashboard=Dashboard(page:page,handle:fixture.respond,didClose:{})
        guard let window=NSApp.windows.first(where:{$0.contentView is WKWebView}),
              let web=window.contentView as? WKWebView else { throw Problem("Missing window") }
        // WebKit suspends frame callbacks and media polling in an invisible window.
        window.orderFrontRegardless()
        defer { window.close() }
        func js(_ code:String) async throws {
            _ = try await web.evaluateJavaScript(code+";void 0")
        }
        func expect(_ expression:String) async throws {
            for _ in 0..<100 {
                if (try? await web.evaluateJavaScript("Boolean("+expression+")")) as? Bool == true { return }
                try await Task.sleep(for:.milliseconds(50))
            }
            let diagnostics=try? await web.evaluateJavaScript("JSON.stringify({visible:!document.hidden,dialog:document.querySelector('dialog')?.open,switches:document.querySelectorAll('input[switch]').length,issue:document.querySelector('#formMessage')?.textContent})")
            print("Window state",diagnostics ?? "",web.subviews.filter{$0 is NSSwitch}.count)
            throw Problem(expression)
        }
        func click(_ key:String) async throws {
            let selector = "document.querySelector('[data-do=\""+key+"\"]')"
            try await expect(selector)
            try await js(selector+".click()")
            try await Task.sleep(for:.milliseconds(60))
        }
        try await expect("document.querySelector('#startup')?.hidden")
        try await expect("document.querySelector('#welcomeOptions') && !document.querySelector('[name=timer]').checked")
        try await click("skip-setup")
        try await expect("!document.querySelector('dialog').open")
        precondition(fixture.setupDone && !fixture.calls.contains("alerts") && !fixture.calls.contains("login"))
        try await expect("document.querySelectorAll('article').length===5 && document.querySelectorAll('[data-do=finance-pick]').length===0")
        try await click("quick-lock")
        try await expect("document.querySelector('[data-change=secure]') && document.querySelector('dialog').open")
        try await click("close")
        try await js("document.querySelector('[data-panel=markets] .focusCard').click()")
        try await click("finance-add")
        try await expect("document.querySelector('[data-do=finance-allow]')")
        precondition(!fixture.calls.contains("settings") && web.subviews.allSatisfy { !($0 is WKWebView) })
        try await click("close")
        if CommandLine.arguments.contains("--finance") {
            try await Task.sleep(for:.milliseconds(500))
            try await click("finance-add")
            try await click("finance-allow")
            try await expect("document.querySelector('.financePort')")
            try await Task.sleep(for:.seconds(5))
            guard let guest=web.subviews.compactMap({$0 as? WKWebView}).first,
                  !guest.isHidden,guest.pageZoom==0.5,guest.url?.path=="/finance" else {throw Problem("Finance search unavailable")}
            print("Search loaded",guest.frame.size)
            precondition(!guest.configuration.websiteDataStore.isPersistent)
            guest.load(URLRequest(url:Listing.url("AAPL:NASDAQ")!))
            try await Task.sleep(for:.seconds(6))
            try await click("finance-save")
            try await click("finance-confirm")
            precondition(fixture.prefs["watch"] as? [String]==["AAPL:NASDAQ"])
            try await click("finance-expand")
            try await Task.sleep(for:.seconds(3))
            guard let expanded=web.subviews.compactMap({$0 as? WKWebView}).first,
                  !expanded.isHidden,abs(expanded.pageZoom-0.85)<0.001,Listing.key(expanded.url)=="AAPL:NASDAQ" else {throw Problem("Expanded quote unavailable")}
            print("Expanded listing",expanded.frame.size)
            try await click("close")
            try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
            try await expect("document.querySelector('.financeStill')?.naturalWidth>0")
            guard expanded.isHidden else {throw Problem("Live browser covering snapshot")}
            var cardWidths=Set<Int>()
            var widths=Set<Int>()
            for _ in 0..<24 {
                try await Task.sleep(for:.milliseconds(30))
                widths.insert(Int(expanded.frame.width))
                if let w=try await web.evaluateJavaScript("Math.round(document.querySelector('[data-panel=markets]').getBoundingClientRect().width)") as? Int {cardWidths.insert(w)}
                guard expanded.superview===web else {throw Problem("Finance disappeared during rotation")}
            }
            print("Browser widths during carousel switch",widths)
            print("Distinct animated card widths",cardWidths.count)
            try await expect("!document.querySelector('.financeStill')")
            precondition(widths.count<=2 && cardWidths.count>2)
            precondition(!expanded.isHidden && expanded.pageZoom==0.5 && expanded.superview===web)
            try await expect("document.querySelector('.financeShortcuts button').textContent==='AAPL'")
            try await js("document.querySelector('[data-panel=markets] .focusCard').click()")
            try await expect("document.querySelector('.financeStill')?.naturalWidth>0")
            try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
            try await expect("document.querySelector('.financeSide .financeStill')")
            dashboard.shield()
            try await expect("!document.querySelector('.financeStill')")
            precondition(expanded.superview==nil && window.contentView is LockedView)
            return
        }
        let writes=0
        try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
        try await click("refresh")
        try await expect("document.querySelectorAll('#controls button').length===3 && !document.querySelector('#footer,.nd-expand,[draggable=true]')")
        try await expect("document.querySelector('.mast #localTime').textContent.split(':').length===3 && document.querySelector('[data-panel=mail] h3').textContent==='Email Inbox'")
        try await expect("document.querySelector('.mast #today').textContent.length>=5 && document.querySelectorAll('.scheduleWeek button').length===7 && !document.querySelector('article #localTime')")
        try await expect("!document.querySelector('.dashboardClock.glass') && getComputedStyle(document.querySelector('#localTime')).borderLeftWidth==='0px'")
        try await js("document.querySelector('.scheduleWeek button[aria-pressed=false]').click()")
        try await expect("!document.querySelector('.scheduleWeek button[aria-current][aria-pressed=true]')")
        try await js("document.querySelector('[data-panel=mail] .focusCard').click()")
        try await expect("document.querySelector('[data-panel=mail] [data-do=mail-settings]') && !document.querySelector('.scheduleWeek')")
        try await click("today")
        try await expect("!document.querySelector('dialog').open && document.querySelector('.scheduleWeek [aria-pressed=true][aria-current]').dataset.value===document.querySelector('#today').dataset.date")
        try await click("today")
        try await expect("!document.querySelector('dialog').open && document.activeElement===document.querySelector('.nd-layout')")
        let order = "Array.from(document.querySelectorAll('article[data-col=\"1\"],article[data-col=\"2\"],article[data-col=\"3\"]')).map(el=>el.dataset.panel).join(',')"
        try await js("for(let i=0;i<3;i++)document.querySelector('.nd-layout').dispatchEvent(new WheelEvent('wheel',{deltaX:65}))")
        try await expect(order+"==='day,mail,weather'")
        try await js("for(const [name,x] of [['pointerdown',120],['pointermove',210],['pointerup',215]])document.querySelector('.nd-layout').dispatchEvent(new PointerEvent(name,{pointerId:5,isPrimary:true,button:0,clientX:x}))")
        try await expect(order+"==='news,day,mail'")
        try await js("document.querySelector('.nd-layout').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))")
        try await expect(order+"==='markets,news,day'")
        try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
        try await expect(order+"==='news,day,mail'")
        try await js("document.querySelector('.nd-layout').dispatchEvent(new WheelEvent('wheel',{deltaY:120,deltaX:12}))")
        try await expect(order+"==='news,day,mail'")
        precondition(fixture.calls.filter{$0=="settings"}.count==writes)
        try await click("settings")
        try await click("welcome")
        try await js("document.querySelector('#welcomeOptions [name=timer]').click()")
        precondition(!fixture.calls.contains("alerts"))
        try await click("apply-setup")
        try await expect("document.querySelector('dialog').textContent.includes('Notification permission denied')")
        precondition(fixture.calls.filter{$0=="alerts"}.count==1 && !fixture.calls.contains("login"))
        precondition(fixture.prefs["watch"] as? [String] == [])
        try await click("close")
        fixture.hasForecast=true
        try await click("refresh")
        try await click("show-weather")
        try await expect(order+"==='mail,weather,markets' && document.querySelectorAll('.wxBody .forecastDay').length===7 && document.querySelectorAll('.wxHours>div').length===24")
        try await click("forecast")
        try await expect("document.querySelector('dialog').textContent.includes('Visibility') && !document.querySelector('dialog').textContent.includes('NaN')")
        try await click("close")
        try await click("settings")
        try await click("layout")
        try await js("document.querySelector('[data-row=weather] [data-do=hide]').click()")
        try await expect("document.querySelector('[data-row=weather] [data-do=include]')")
        try await click("close")
        try await click("refresh")
        try await click("show-weather")
        try await expect(order+"==='day,weather,mail'")
        try await js("document.querySelector('.nd-layout').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))")
        try await expect(order+"==='day,mail,markets'")
        try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
        try await expect(order+"==='news,day,mail'")
        try await click("settings")
        try await click("location")
        try await click("off-weather")
        try await expect("!document.querySelector('dialog').open && !document.querySelector('#topWeather').textContent.includes('12°')")
        precondition(!fixture.hasForecast)
        try await click("refresh")
        let originalSize = web.frame.size
        for width in [340, 660, 680, 820, 1024, 1280] {
            window.setContentSize(NSSize(width:CGFloat(width),height:740))
            try await expect("Math.abs(innerWidth-\(width))<2")
            try await expect("document.documentElement.scrollWidth<=innerWidth && Array.from(document.querySelectorAll('#localTime')).every(t=>{const b=t.getBoundingClientRect();return Math.abs(b.left+b.right-innerWidth)<3 && b.right<=document.querySelector('#topWeather').getBoundingClientRect().left+1 && b.left>=document.querySelector('#today').getBoundingClientRect().right-1})")
            try await expect("document.querySelector('.nd-launch').getBoundingClientRect().bottom <= innerHeight")
        }
        window.setContentSize(originalSize)
        precondition(!fixture.calls.contains("playback") && !fixture.calls.contains("levels"))
        try await click("settings")
        try await click("app-options")
        try await expect("document.querySelector('[data-change=seconds][switch]').checked")
        if #available(macOS 26.0,*) {
            try await expect("document.querySelector('.nativeSwitch')")
            guard let control=web.subviews.compactMap({$0 as? NSSwitch}).first else {throw Problem("Missing native switch")}
            control.state = .off
            _ = control.sendAction(control.action,to:control.target)
        } else { try await js("document.querySelector('[data-change=seconds]').click()") }
        try await expect("document.querySelector('.seconds').hidden")
        try await js("var positionChoice=document.querySelector('[data-change=placement]');positionChoice.value='both';positionChoice.dispatchEvent(new Event('change',{bubbles:true}))")
        try await click("close")
        precondition(fixture.placement=="both")
        try await click("refresh")
        try await expect("document.querySelector('.seconds').hidden")
        try await click("settings")
        try await click("playback-options")
        try await js("document.querySelector('[data-change=player]').click()")
        try await expect("document.querySelector('#playback strong')?.textContent==='<b>Sample</b>' && !document.querySelector('#playback b')")
        try await click("close")
        try await js("document.querySelector('#playback [data-value=pause]').click()")
        try await expect("document.querySelector('#playback [data-value=play]')")
        try await click("settings")
        try await click("playback-options")
        try await js("document.querySelector('[data-change=player]').click()")
        try await expect("document.querySelector('#playback').hidden && !document.querySelector('#playback strong')")
        try await click("close")
        try await click("quick")
        try await expect("document.querySelectorAll('.timerInput input').length===3")
        try await js("document.querySelector('.timeActions [data-value=start]').click()")
        try await expect("!document.querySelector('#timerBadge').hidden")
        try await click("close")
        try await expect("!document.querySelector('#timerEnd').hidden && document.querySelector('#stopwatchBadge').textContent==='00:02'")
        try await expect("!document.querySelector('#toast').textContent.includes('Timer finished')")
        try await click("dismiss-timer")
        try await expect("document.querySelector('#timerEnd').hidden && document.querySelector('#stopwatchBadge').textContent==='00:03'")
        try await js("document.querySelector('.nd-layout').focus()")
        try await expect("getComputedStyle(document.querySelector('.nd-layout')).outlineStyle==='none' && parseFloat(getComputedStyle(document.querySelector('#controls')).gap)>=8")
        try await click("settings")
        try await click("alerts")
        try await expect("document.querySelector('[data-change=alert][data-value=timer]')")
        try await click("close")
        try await click("quick")
        try await js("document.querySelector('[data-value=levels]').click()")
        try await expect("document.querySelector('#volume')?.value==='35' && document.querySelector('#brightness')?.value==='70'")
        precondition(!fixture.calls.contains("volume") && !fixture.calls.contains("brightness") && !fixture.calls.contains("focus"))
        try await expect("!document.querySelector('.level button')")
        try await js("for(const input of document.querySelectorAll('.level input')) for(const value of [30,56,62]){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}))}")
        try await Task.sleep(for:.milliseconds(300))
        precondition(fixture.levels==["volume":62,"brightness":62])
        fixture.levels=["volume":26,"brightness":82]
        try await expect("document.querySelector('#volume').value==='26' && document.querySelector('#brightness').value==='82'")
        precondition(fixture.calls.filter{$0=="volume" || $0=="brightness"}.count==2)
        try await click("close")
        try await click("chat-toggle")
        try await expect("!document.querySelector('#chatPanel').hidden && !document.querySelector('article .nd-chat')")
        try await js("document.querySelector('#question input').value='Draft message'")
        try await js("document.querySelector('.nd-layout').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))")
        try await expect("!document.querySelector('#chatPanel').hidden && document.querySelector('#question input').value==='Draft message'")
        try await click("chat-close")
        try await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
        try await expect(order+"==='news,day,mail'")
        try await click("settings")
        try await js("document.querySelector('dialog [data-do=chat-settings]').click()")
        try await expect("document.querySelector('[data-change=showChat]').checked")
        try await js("document.querySelector('[data-change=showChat]').click()")
        try await expect("document.querySelector('.nd-chat').hidden")
        try await click("close")
        try await click("refresh")
        try await expect("document.querySelector('.nd-chat').hidden")
        precondition(fixture.prefs["showChat"] as? Bool == false)
        try await click("settings")
        try await js("document.querySelector('dialog [data-do=chat-settings]').click()")
        try await js("document.querySelector('[data-change=showChat]').click()")
        try await click("close")
        try await expect("!document.querySelector('.nd-chat').hidden && document.querySelector('#question input').value==='Draft message'")

        try await click("enable-news")
        try await expect("document.querySelectorAll('[name=provider]:checked').length===0 && document.querySelectorAll('#providers legend').length===2")
        try await click("close")
        precondition(!fixture.calls.contains("news") && fixture.providers.isEmpty)
        try await click("enable-news")
        try await click("clear-providers")
        try await expect("document.querySelector('#providers button[type=submit]').disabled")
        try await click("select-providers")
        try await expect("document.querySelector('#providerCount').textContent.includes('3 of 3')")
        try await click("clear-providers")
        try await js("document.querySelector('[name=provider][value=Weekly]').click()")
        dashboard.shield()
        guard let cover=window.contentView as? LockedView,cover.corner.isEnabled,
              cover.artworkSize==NSSize(width:2048,height:1152) else {throw Problem("Full-size lock wallpaper missing")}
        try await dashboard.restore()
        try await expect("document.querySelector('#providerCount').textContent.includes('1 of 3') && document.querySelector('[name=provider][value=Weekly]').checked")
        precondition(!fixture.calls.contains("news") && fixture.providers.isEmpty)
        try await js("document.querySelector('#providers').requestSubmit()")
        try await expect("document.querySelector('[data-do=disable-news]')")
        precondition(fixture.providers == ["Weekly"] && fixture.calls.filter{$0=="news"}.count==1)
        try await click("providers")
        try await expect("document.querySelectorAll('[name=provider]:checked').length===1")
        try await click("disable-news")
        try await click("refresh")
        precondition(fixture.providers.isEmpty && fixture.calls.filter{$0=="news"}.count==1)
        try await click("settings")
        try await click("calendars")
        fixture.deny=true
        try await click("calendar-connect")
        try await expect("document.querySelector('#formMessage').textContent.includes('denied')")
        fixture.deny=false
        try await click("calendar-connect")
        try await expect("document.querySelectorAll('[name=cal]').length===2")
        precondition(!fixture.calls.contains("calendar/day"))
        try await js("document.querySelector('[name=cal]').click()")
        dashboard.shield()
        try await dashboard.restore()
        try await expect("document.querySelectorAll('[name=cal]:checked').length===1")
        precondition(!fixture.calls.contains("calendar/day") && fixture.selected.isEmpty)
        try await js("document.querySelector('#choose').requestSubmit()")
        try await expect("document.body.innerText.includes('Meeting One')&&!document.body.innerText.includes('Meeting Two')")
        try await js("document.querySelector('#question input').value='Unsent'")
        try await click("event")
        try await js("document.querySelector('#editEvent [name=title]').value='Draft'")
        for _ in 0..<4 {
            dashboard.shield()
            precondition(window.contentView !== web && web.isHidden && dashboard.covered)
            try await js("window.webkit.messageHandlers.themisto.postMessage({action:'chat',data:{}}).catch(()=>{})")
            fixture.eventVersion="updated"
            try await dashboard.restore()
            try await expect("document.querySelector('#question input').value==='Unsent' && document.querySelector('#editEvent [name=title]').value==='Draft'")
            try await expect("document.querySelector('#conflict').textContent.includes('changed')")
        }
        dashboard.shield()
        fixture.connected=false; fixture.selected=[]
        try await dashboard.restore()
        try await expect("!document.querySelector('#editEvent')&&!document.body.innerText.includes('Meeting One')&&document.querySelector('#question input').value==='Unsent'")
        precondition(fixture.calls.allSatisfy { !["chat","calendar/save","calendar/delete"].contains($0) })
        try await click("settings")
        try await click("calendars")
        try await click("calendar-connect")
        try await expect("document.querySelectorAll('[name=cal]:checked').length===0")
        try await js("document.querySelector('[name=cal]').checked=true;document.querySelector('#choose').requestSubmit()")
        try await expect("document.body.innerText.includes('Meeting One')")
        fixture.delayDay=true
        try await click("refresh")
        try await click("settings")
        try await click("calendars")
        try await click("calendar-disconnect")
        try await Task.sleep(for:.milliseconds(400))
        try await expect("!document.body.innerText.includes('Meeting One')")
        precondition(fixture.selected.isEmpty)
        try await click("settings")
        try await click("calendars")
        try await click("calendar-connect")
        try await expect("document.querySelectorAll('[name=cal]:checked').length===0")
        print("Window checks complete. Process",ProcessInfo.processInfo.processIdentifier)
    }
}
