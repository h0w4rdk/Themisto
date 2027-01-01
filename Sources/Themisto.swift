import AppKit
import LocalAuthentication
import EventKit
import ServiceManagement
import UserNotifications

@MainActor final class Themisto:NSObject, NSApplicationDelegate, NSMenuDelegate, UNUserNotificationCenterDelegate {
    private var gate = LockGate(LockOptions.read(.standard))
    private var prompt: LAContext?
    private var opening = false
    private var idleTimer: Timer?
    private let privacy = PrivacyPreferences(store: .standard)
    private let agenda=Agenda()
    private let weather=Forecast()
    private let news=NewsDesk()
    private let mail=MailReader()
    private let chat=Conversation()
    private let tools=MacTools()
    private let media=MediaPlayers()
    private let defaults=UserDefaults.standard
    private let notify=UNUserNotificationCenter.current()
    private var icon:NSStatusItem!
    private var paused:Bool {defaults.bool(forKey:"paused")}
    private var dashboard:Dashboard?
    private var launched=false
    private var requestedOpen=false
    private var checking=false
    private var scheduled:Timer?
    private var timer:Timer?
    private var login:SMAppService { SMAppService.mainApp }
    private var alerts:[String] { defaults.stringArray(forKey:"alerts") ?? [] }
    private var prefs:Object {
        defaults.dictionary(forKey:"appearance.v2") ?? defaults.dictionary(forKey:"appearance") ?? ["order":["news","day","mail"],"theme":"peak",
                                                       "motion":"smooth","opaque":false,"showWeather":true,"showChat":true]
    }
    private var placement: String { defaults.string(forKey:"placement") ?? "menu" }
    private func place(_ choice:String) throws {
        guard ["menu","dock","both"].contains(choice) else { throw Problem("Choose where to show Themisto.") }
        let policy: NSApplication.ActivationPolicy = choice == "menu" ? .accessory : .regular
        if NSApp.activationPolicy() != policy && !NSApp.setActivationPolicy(policy) {
            throw Problem("macOS couldn’t change the Dock icon. Try again.")
        }
        icon.isVisible = choice != "dock"
        defaults.set(choice,forKey:"placement")
    }
    private var settingsRevision=0
    private var loginState:String { PrivacyPreferences.loginLabel(login.status) }
    private func configureStart(_ enable:Bool) throws {
        do {
            if enable && login.status != .enabled { try login.register() }
            else if !enable && login.status != .notRegistered { try login.unregister() }
        } catch { throw Problem("Check Themisto under System Settings › General › Login Items & Extensions. Install it in Applications before enabling login.") }
    }
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
        completion(notification.request.identifier.hasPrefix("timer-") ? [.banner,.list] : [])
    }

    private func timerAlert() {
        guard !paused, alerts.contains("timer") else { return }
        let content = UNMutableNotificationContent()
        content.title = "Time’s up!"
        content.body = "Your countdown has ended."
        let request = UNNotificationRequest(identifier:"timer-" + UUID().uuidString, content:content, trigger:nil)
        notify.add(request, withCompletionHandler:nil)
    }

    func applicationDidFinishLaunching(_ notification:Notification) {
        notify.delegate = self
        tools.timerFinished = { [weak self] in self?.timerAlert() }
        privacy.startup(authorized: agenda.available)
        news.select(privacy.providers)
        icon=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        icon.button?.image=NSImage(systemSymbolName:"sparkle",accessibilityDescription:"Themisto")
        if icon.button?.image == nil {icon.button?.title="T"}
        icon.button?.toolTip="Themisto · Personal dashboard"
        let menu=NSMenu(); menu.delegate=self; icon.menu=menu; menuNeedsUpdate(menu)
        installWindowMenus()
        do { try place(placement) } catch { icon.isVisible=true; defaults.set("menu",forKey:"placement") }
        let event=NSAppleEventManager.shared().currentAppleEvent
        let atLogin=event?.paramDescriptor(forKeyword:AEKeyword(keyAEPropData))?.enumCodeValue == OSType(keyAELaunchedAsLogInItem)
        launched=true
        let workspace = NSWorkspace.shared.notificationCenter
        workspace.addObserver(self,selector:#selector(sleeping),name:NSWorkspace.willSleepNotification,object:nil)
        workspace.addObserver(self,selector:#selector(switchingUser),name:NSWorkspace.sessionDidResignActiveNotification,object:nil)
        updateIdleTimer()
        if PrivacyPreferences.openAtLaunch(requested:requestedOpen, quiet:CommandLine.arguments.contains("--quiet"), login:atLogin) {
            openDashboard()
        }
        schedule()
        NotificationCenter.default.addObserver(self,selector:#selector(eventsChanged),name:.EKEventStoreChanged,object:nil)
        NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(woke),name:NSWorkspace.didWakeNotification,object:nil)
        timer=Timer.scheduledTimer(withTimeInterval:300,repeats:true) { [weak self] _ in Task { @MainActor in self?.schedule() } }
        timer?.tolerance=20
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool) -> Bool {
        openDashboard()
        return false
    }
    func applicationDidResignActive(_ notification: Notification) {
        // macOS can give focus to its own authentication sheet.
        if gate.shouldLock(.focus) { lockNow() }
    }
    @objc private func sleeping() { if gate.shouldLock(.sleep) { lockNow() } }
    @objc private func switchingUser() { if gate.shouldLock(.user) { lockNow() } }
    private func updateIdleTimer() {
        idleTimer?.invalidate()
        guard gate.options.enabled, gate.options.idle else { return }
        let timer = Timer(timeInterval:1, repeats:true) { [weak self] _ in
            Task { @MainActor in self?.checkIdle() }
        }
        RunLoop.main.add(timer, forMode:.common)
        idleTimer = timer
    }
    private func checkIdle() { if gate.overdue() { lockNow() } }

    private func installWindowMenus() {
        let bar=NSMenu()
        func section(_ title:String)->NSMenu {
            let submenu=NSMenu(title:title)
            let item=NSMenuItem()
            item.submenu=submenu
            bar.addItem(item)
            return submenu
        }
        let app=section("Themisto")
        app.addItem(withTitle:"Open Dashboard",action:#selector(openDashboard),keyEquivalent:"o").target=self
        app.addItem(withTitle:"Lock Now",action:#selector(lockNow),keyEquivalent:"l").target=self
        app.addItem(withTitle:"Quit Themisto",action:#selector(quit),keyEquivalent:"q").target=self
        let file=section("File")
        file.addItem(withTitle:"Close Window",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit=section("Edit")
        for (title,selector,key) in [("Undo","undo:","z"),("Redo","redo:","Z"),("Cut","cut:","x"),("Copy","copy:","c"),("Paste","paste:","v"),("Select All","selectAll:","a")] {
            edit.addItem(withTitle:title,action:NSSelectorFromString(selector),keyEquivalent:key)
        }
        NSApp.mainMenu=bar
    }
    func menuNeedsUpdate(_ menu:NSMenu) {
        menu.removeAllItems()
        func add(_ title:String,_ action:Selector,_ key:String="") {
            let entry=menu.addItem(withTitle:title,action:action,keyEquivalent:key);entry.target=self
        }
        add("Open Dashboard",#selector(openDashboard),"o")
        if gate.options.enabled && !gate.locked { add("Lock Now",#selector(lockNow)) }
        if !gate.locked {
            menu.addItem(.separator())
            add(paused ? "Resume Alerts" : "Pause Alerts",#selector(togglePause))
            add(loginState=="on" ? "Disable Open at Login" : "Enable Open at Login",#selector(toggleStart))
        }
        menu.addItem(.separator()); add("Quit Themisto",#selector(quit),"q")
    }
    @objc private func openDashboard() {
        guard launched else { requestedOpen=true; return }
        checkIdle()
        guard !opening, !gate.prompting else { return }
        if !gate.locked { showDashboard(); return }
        let request = gate.generation
        opening = true
        NSApp.activate(ignoringOtherApps:true)
        Task { @MainActor in
            defer { opening = false }
            guard request == gate.generation else { return }
            do {
                try await authenticate("Unlock your Themisto dashboard")
                let ticket = gate.generation
                try await dashboard?.restore()
                guard ticket == gate.generation, !gate.locked else { return }
                showDashboard()
            } catch is CancellationError {
                if dashboard?.covered == true && !gate.locked { lockNow() }
            } catch {
                lockNow()
                let alert = NSAlert()
                alert.messageText = "Themisto is locked"
                alert.informativeText = "Open Dashboard again to retry, or quit Themisto."
                alert.runModal()
            }
        }
    }
    private func showDashboard() {
        guard !gate.locked else { return }
        if let dashboard { dashboard.show(); return }
        guard let page=Bundle.main.url(forResource:"index",withExtension:"html",subdirectory:"Web") else {
            let alert=NSAlert()
            alert.messageText="The dashboard files are missing. Reinstall Themisto."
            alert.runModal()
            return
        }
        let window=Dashboard(page:page,handle:{ [weak self] action, args in
            self?.checkIdle()
            guard let self, !self.gate.locked else { throw Problem("Dashboard locked.") }
            return try await self.handle(action,args)
        },didClose:{ [weak self] in
            guard let self else { return }
            self.dashboard = nil
            self.invalidate(lock:self.gate.shouldLock(.close) || self.opening)
        })
        window.onUnlock = { [weak self] in self?.openDashboard() }
        window.onActivity = { [weak self] in
            self?.checkIdle()
            self?.gate.activity()
        }
        dashboard=window
        window.show()
    }

    private func authenticate(_ reason:String) async throws {
        guard let ticket = gate.begin() else { throw Problem("Authentication already in progress.") }
        let context = LAContext()
        prompt = context
        defer { if prompt === context { prompt = nil } }
        var success = false
        if context.canEvaluatePolicy(.deviceOwnerAuthentication,error:nil) {
            success = (try? await context.evaluatePolicy(.deviceOwnerAuthentication,localizedReason:reason)) == true
        }
        guard gate.generation == ticket else { throw CancellationError() }
        guard gate.finish(ticket, success:success) else { throw Problem("Authentication didn’t finish. Try again.") }
    }
    private func invalidate(lock:Bool) {
        media.invalidate()
        gate.invalidate(lock:lock)
        prompt?.invalidate()
        prompt = nil
    }
    @objc private func lockNow() {
        guard gate.options.enabled else { return }
        invalidate(lock:true)
        dashboard?.shield()
    }
    @objc private func togglePause() { guard !gate.locked else { return }; defaults.set(!paused,forKey:"paused");schedule() }
    @objc private func toggleStart() {
        guard !gate.locked else { return }
        do { try configureStart(loginState != "on") } catch { SMAppService.openSystemSettingsLoginItems() }
        if loginState=="approval" {SMAppService.openSystemSettingsLoginItems()}
    }
    @objc private func quit() {NSApp.terminate(nil)}
    @objc private func eventsChanged() {agenda.revision+=1;schedule()}
    @objc private func woke() {checkIdle();agenda.revision+=1;schedule()}
    private func schedule() {
        scheduled?.invalidate()
        guard !alerts.isEmpty,!paused else {return}
        scheduled=Timer.scheduledTimer(withTimeInterval:1.2,repeats:false) { [weak self] _ in
            Task { @MainActor in await self?.checkAlerts() }
        }
    }
    func send(_ type:String,_ key:String,_ title:String,_ message:String) async {
        guard !paused, alerts.contains(type) else {return}
        if type == "news" && !news.enabled { return }
        if type == "agenda" && agenda.selected.isEmpty { return }
        let now=Date().timeIntervalSince1970
        var history=(defaults.dictionary(forKey:"delivered") as? [String:Double] ?? [:]).filter {now-$0.value<172800}
        let id=fingerprint(type+key)
        guard history[id]==nil else {return}
        let content=UNMutableNotificationContent()
        content.title=title; content.body=message
        do {
            try await notify.add(UNNotificationRequest(identifier:id,content:content,trigger:nil))
            history[id]=now; defaults.set(history,forKey:"delivered")
        } catch { }
    }
    private func checkAlerts() async {
        guard !paused,!checking,!alerts.isEmpty else {return}
        checking=true;defer {checking=false}
        if alerts.contains("agenda"),!agenda.selected.isEmpty {
            let revision = agenda.revision
            let list=agenda.day(Date()).filter{$0.int("end")>Date().ms}
            for pair in conflicts(list).prefix(3) {
                guard revision == agenda.revision else { break }
                let id=pair.map{$0.string("id")+String($0.int("start"))}.sorted().joined()
                await send("agenda",id,"Calendar clash","Two of today’s events overlap. Open Themisto to review them.")
            }
        }
        if alerts.contains("rain"),weather.configured, let _=try? await weather.sync(),weather.shouldWarn {
            let last=defaults.double(forKey:"lastRain")
            if Date().timeIntervalSince1970-last>7200 {
                await send("rain",String(Date().ms/7200000),"Rain likely","There’s at least a 70% chance of precipitation in the next hour.")
                defaults.set(Date().timeIntervalSince1970,forKey:"lastRain")
            }
        }
        if news.shouldCheck(alerts:alerts, paused:paused) {
            let ticket = news.generation
            _=await news.sync()
            if ticket == news.generation, news.enabled, alerts.contains("news"), !paused, let story=news.major {
                let key=story.words.sorted().joined(separator:" ")
                let previous=Set((defaults.stringArray(forKey:"lastStory") ?? []))
                let hashes=Set(story.words.map(fingerprint))
                let same=previous.intersection(hashes).count*2>=max(1,min(previous.count,hashes.count))
                if !same || Date().timeIntervalSince1970-defaults.double(forKey:"lastStoryTime")>43200 {
                    await send("news",key,"Developing story","Several outlets are covering a new story. See Top stories in Themisto.")
                    guard ticket == news.generation, news.enabled else { return }
                    defaults.set(Array(hashes),forKey:"lastStory")
                    defaults.set(Date().timeIntervalSince1970,forKey:"lastStoryTime")
                }
            }
        }
    }
    private func status() -> Object {
        ["setupDone":defaults.bool(forKey:"quickSetupDone"),"placement":placement,"players":media.enabled,"newsEnabled":news.enabled,"providers":news.catalogue,"secure":gate.options.output,"version":appVersion,"build":Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "dev","paused":paused,"login":loginState,"alerts":alerts,"mail":mail.enabled,"mailRunning":mail.running,
         "revision":agenda.revision,"calendar":agenda.enabled,"settingsRevision":settingsRevision,
         "weather":weather.configured,"device":weather.device,"reduced":NSWorkspace.shared.accessibilityDisplayShouldReduceMotion,
         "opaque":NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency]
    }
    private func handle(_ action:String,_ args:Object) async throws -> Object {
        switch action {
        case "status": return status()
        case "setup":return ["clocks":tools.snapshot(),"status":status(),"prefs":prefs,"agenda":agenda.summary()]
        case "lock":lockNow();return [:]
        case "secure":
            let value = try gate.options.changing(args)
            if value.enabled != gate.options.enabled {
                try await authenticate(value.enabled ? "Enable Secure Lock in Themisto" : "Disable Secure Lock in Themisto")
            } else if gate.prompting { throw Problem("Finish authentication first.") }
            defaults.set(try JSONEncoder().encode(value),forKey:"secureLock")
            gate.configure(value)
            updateIdleTimer()
            return status()
        case "news/consent":
            guard let names = args["providers"] as? [String],
                  Set(names).isSubset(of:Set(Publisher.feeds.map(\.name))) else {
                throw Problem("Review your news providers.")
            }
            let selected = Set(names)
            privacy.setProviders(selected)
            news.select(selected)
            schedule()
            return status()
        case "finishSetup":
            defaults.set(true, forKey:"quickSetupDone")
            return status()
        case "placement":
            try place(args.string("choice"))
            return status()
        case "clocks":return try tools.clock(args)
        case "levels","brightness","volume","focus":return try await tools.control(action,args)
        case "playerConsent":
            try media.select(args)
            return status()
        case "playback":return try await media.playback(args)
        case "settings":
            guard let order=args["order"] as? [String],(1...6).contains(order.count),Set(order).count==order.count,
                  let centre=args["centre"] as? String,order.contains(centre),
                  Set(order).isSubset(of:Set(["day","news","mail","weather","brief","markets"])),
                  ["peak","silk","contour"].contains(args.string("theme")),
                  ["smooth","reduced"].contains(args.string("motion")) else {throw Problem("Check your layout.")}
            guard let watch=args["watch"] as? [String],
                  Set(watch).count==watch.count,watch.allSatisfy(Listing.valid)
            else { throw Problem("Check your watchlist.") }
            let slots=args["shortcuts"] as? [String] ?? []
            let pinned=slots.filter{!$0.isEmpty}
            guard slots.count<=4,Set(pinned).count==pinned.count,Set(pinned).isSubset(of:Set(watch)) else {throw Problem("Check Stock shortcuts.")}
            func zoom(_ name:String,_ fallback:Int)->Int {
                let n=args.int(name)
                return (35...125).contains(n) ? n : fallback
            }
            let value:Object=["stockZoom":zoom("stockZoom",50),"expandedZoom":zoom("expandedZoom",85),"shortcuts":slots,
                              "financeConsent":args.bool("financeConsent"),"financeVersion":1,"selectedMarket":args.string("selectedMarket"),"watch":watch,"centre":centre,"carouselVersion":3,"theme":args.string("theme"),"order":order,"motion":args.string("motion"),
                              "opaque":args.bool("opaque"),"showWeather":args.bool("showWeather"),
                              "showChat":args["showChat"] as? Bool ?? true,
                              "seconds":args["seconds"] as? Bool ?? true]
            defaults.set(value,forKey:"appearance.v2");settingsRevision+=1
            return ["revision":settingsRevision]
        case "calendar/connect":return try await agenda.connect()
        case "calendar/choose":let result=try agenda.choose(args);schedule();return result
        case "calendar/disconnect":let result=agenda.disconnect();schedule();return result
        case "calendar/day":return try agenda.read(args)
        case "calendar/save","calendar/delete":return try agenda.write(args,delete:action=="calendar/delete")
        case "mail/accounts":return try await mail.connect(args.bool("explicit"))
        case "mail/disconnect":mail.disconnect();return [:]
        case "mail/list":return try await mail.messages(args)
        case "mail/open","mail/read":return try await mail.message(args,open:action=="mail/open")
        case "weather":return try await weather.sync(force:args.bool("force"))
        case "weather/search":return try await weather.cities(args.string("query"))
        case "weather/place":return try await weather.choose(args.string("id"))
        case "news":return await news.sync(force:args.bool("force"))
        case "chat/check":return ["ready":await chat.ready()]
        case "chat":return try await chat.send(args)
        case "alerts":
            guard let items=args["alerts"] as? [String],Set(items).isSubset(of:Set(["agenda","rain","news","timer"])) else {throw Problem("Choose an alert.")}
            let ticket = news.generation
            let session = gate.generation
            if !items.isEmpty && args.bool("enabling") {
                guard try await notify.requestAuthorization(options:[.alert,.sound]) else {
                    throw Problem("Enable notifications for Themisto in System Settings. The dashboard still updates without notifications.")
                }
            }
            guard !gate.locked, session == gate.generation,
                  !items.contains("news") || (news.enabled && ticket == news.generation)
            else { throw Problem("Review your notification settings again.") }
            defaults.set(items,forKey:"alerts");schedule();return status()
        case "pause":defaults.set(args.bool("paused"),forKey:"paused");schedule();return status()
        case "login":try configureStart(args.bool("enable"));return status()
        case "open":
            let destinations=["mail":"com.apple.mail","calendar":"com.apple.iCal","shortcuts":"com.apple.shortcuts"]
            let app=args.string("app")
            if app=="login" { SMAppService.openSystemSettingsLoginItems() }
            else if app=="compose" {NSWorkspace.shared.open(URL(string:"mailto:")!)}
            else if let id=destinations[app],let url=NSWorkspace.shared.urlForApplication(withBundleIdentifier:id) {
                NSWorkspace.shared.openApplication(at:url,configuration:.init(),completionHandler:nil)
            } else {throw Problem("Open the app from Applications.")}
            return [:]
        default:throw Problem("Unsupported request.")
        }
    }
}

@main struct Start {
    @MainActor static func main() {
        let app=NSApplication.shared
        let delegate=Themisto()
        app.delegate=delegate
        app.setActivationPolicy(.accessory)
        withExtendedLifetime(delegate) {app.run()}
    }
}
