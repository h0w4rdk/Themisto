import AppKit
import WebKit

/// Only the bundled document has access to the Mac services.
@MainActor final class Dashboard: NSObject, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    typealias Handler = @MainActor (String, Object) async throws -> Object
    private let page: URL
    private let handle: Handler
    private let window: NSWindow
    private let web: WKWebView
    private var switches = [Int:NSSwitch]()
    private var switchScreen = -1
    private var closed = false
    private var generation = 0
    private var reloadNeeded = false
    private var restoring = false
    private(set) var covered = false
    private let cover = LockedView(frame:.zero)
    private let finance=FinanceBrowser()
    private var consent=false
    private var unlock:NSButton {cover.unlock}
    var onUnlock: (() -> Void)?
    var onActivity: (() -> Void)?
    private var input: Any?
    private var loaded = false
    private var didClose: (() -> Void)?

    init(page: URL, handle: @escaping Handler, didClose: @escaping () -> Void) {
        self.page = page
        self.handle = handle
        self.didClose = didClose
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        let screen = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1280, height: 850)
        let frame = NSRect(x: 0, y: 0, width: min(1440, screen.width * 0.94), height: min(940, screen.height * 0.9))
        web = WKWebView(frame: frame, configuration: configuration)
        window = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        super.init()
        window.title = "Themisto · My day"
        window.isReleasedWhenClosed = false
        window.minSize = NSSize(width: 340, height: 440)
        window.delegate = self
        window.isRestorable = false
        window.contentView = web
        web.focusRingType = .none // Keyboard focus is drawn on individual dashboard controls.
        cover.corner.target=self
        cover.corner.action = #selector(requestUnlock)
        unlock.target = self
        unlock.action = #selector(requestUnlock)
        finance.changed={ [weak self] _ in
            self?.web.evaluateJavaScript("window.financeFailed?.()", completionHandler:nil)
        }
        input = NSEvent.addLocalMonitorForEvents(matching:[.keyDown,.leftMouseDown,.rightMouseDown,.otherMouseDown,.scrollWheel,.leftMouseDragged]) { [weak self] event in
            if let self, event.window === self.window, !self.covered { self.onActivity?() }
            return event
        }
        window.center()
        window.setFrameAutosaveName("ThemistoDashboard")
        web.navigationDelegate = self
        web.uiDelegate = self
        web.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "themisto")
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func show() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(covered ? unlock : web)
    }

    @objc private func requestUnlock() { onUnlock?() }

    func shield() {
        generation += 1
        covered = true
        finance.close()
        clearSwitches()
        restoring = false
        window.makeFirstResponder(nil)
        web.isHidden = true
        web.setAccessibilityHidden(true)
        window.contentView = cover
        window.makeFirstResponder(unlock)
        window.displayIfNeeded()
        cover.animateLock()
        web.evaluateJavaScript("window.themistoPause?.()", completionHandler:nil)
    }

    // Revalidate access with only read operations allowed behind the cover.
    func restore() async throws {
        guard covered, !closed else { return }
        let ticket = generation
        restoring = true
        if reloadNeeded || !loaded {
            reloadNeeded = false
            web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        } else {
            let ok = try await web.callAsyncJavaScript("return await window.themistoResume()", arguments:[:], in:nil, contentWorld:.page)
            guard ok as? Bool == true else { throw Problem("Try unlocking again.") }
        }
        guard !closed, generation == ticket, restoring else { throw CancellationError() }
        restoring = false
        covered = false
        window.contentView = web
        web.focusRingType = .none // Keyboard focus is drawn on individual dashboard controls.
        web.setAccessibilityHidden(false)
        web.isHidden = false
        continueServices()
    }

    private func continueServices() {
        web.evaluateJavaScript("window.themistoContinue?.()", completionHandler:nil)
    }

    private func allows(_ action:String) -> Bool {
        !closed && (!covered || (restoring && ["setup","calendar/day"].contains(action)))
    }

    func windowWillClose(_ notification: Notification) {
        closed = true
        finance.close()
        clearSwitches()
        generation += 1
        if let input { NSEvent.removeMonitor(input) }
        input = nil
        web.stopLoading()
        web.configuration.userContentController.removeScriptMessageHandler(forName: "themisto", contentWorld: .page)
        web.navigationDelegate = nil
        web.uiDelegate = nil
        didClose?()
        didClose = nil
    }

    // Place real AppKit controls over visible form fields. The labelled HTML
    // controls retain keyboard focus, accessibility and form submission.
    private func clearSwitches() {
        for control in switches.values {control.removeFromSuperview()}
        switches.removeAll()
        switchScreen = -1
    }
    private func layoutSwitches(_ args:Object) -> Bool {
        guard #available(macOS 26.0,*), !covered, !closed,
              let rows=args["rows"] as? [Object],rows.count<=80,
              let token=args["screen"] as? Int else {return false}
        if token != switchScreen {clearSwitches(); switchScreen=token}
        var keep=Set<Int>()
        for row in rows {
            guard let id=row["id"] as? Int, (0..<80).contains(id),
                  let x=row["x"] as? Double, let y=row["y"] as? Double,
                  x.isFinite,y.isFinite,web.bounds.contains(NSPoint(x:x,y:y)) else {continue}
            let control=switches[id] ?? NSSwitch(frame:.zero)
            if control.superview == nil {
                control.sizeToFit()
                control.tag=id
                control.target=self
                control.action=#selector(switchChanged(_:))
                control.setAccessibilityHidden(true)
                web.addSubview(control,positioned:.above,relativeTo:nil)
                switches[id]=control
            }
            let cy=web.isFlipped ? y : web.bounds.height-y
            control.setFrameOrigin(NSPoint(x:(x-control.frame.width/2).rounded(),y:(cy-control.frame.height/2).rounded()))
            control.appearance=NSAppearance(named:args.bool("dark") ? .darkAqua : .aqua)
            control.isEnabled = !row.bool("disabled")
            let next:NSControl.StateValue=row.bool("checked") ? .on : .off
            if control.state != next {control.state=next}
            keep.insert(id)
        }
        for id in Set(switches.keys).subtracting(keep) {
            switches.removeValue(forKey:id)?.removeFromSuperview()
        }
        return true
    }

    @objc private func switchChanged(_ sender:NSSwitch) {
        guard !closed,!covered,switches[sender.tag] === sender else {return}
        onActivity?()
        guard !covered else {return}
        web.callAsyncJavaScript("window.themistoSwitch?.(screenID,slot,checked)",
            arguments:["screenID":switchScreen,"slot":sender.tag,"checked":sender.state == .on],
            in:nil,in:.page,completionHandler:{ _ in })
    }

    private func isDashboard(_ url: URL?) -> Bool {
        guard let url, url.isFileURL, url.query == nil, url.fragment == nil else { return false }
        return url.standardizedFileURL.path == page.standardizedFileURL.path
    }

    /// Only this view's top-level document can call the Mac services.
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard !closed, message.webView === web, message.frameInfo.isMainFrame,
              isDashboard(message.frameInfo.request.url), isDashboard(web.url),
              let body = message.body as? Object,
              let action = body["action"] as? String, let data = body["data"] as? Object, allows(action) else {
            replyHandler(nil, "Reopen Themisto.")
            return
        }
        if action == "wallpaper" {
            cover.updateWallpaper(data.string("image"),reduce:data.bool("reduce"))
            replyHandler(Object(),nil)
            return
        }
        if action == "finance" {
            switch data.string("operation") {
            case "close":finance.close()
            case "hide":finance.hide()
            case "show" where consent:finance.show(data,in:web)
            case "snapshot" where consent:
                finance.snapshot { image in replyHandler(["image":image],nil) }
                return
            case "external" where consent:finance.external()
            case "current" where consent:replyHandler(["key":finance.current ?? ""],nil);return
            default:replyHandler(nil,"Review Stock consent.");return
            }
            replyHandler(Object(),nil)
            return
        }
        if action == "switches" {
            replyHandler(["native":layoutSwitches(data)],nil)
            return
        }
        if action == "activity" {
            onActivity?()
            replyHandler(Object(), nil)
            return
        }
        let ticket = generation
        Task { @MainActor in
            do {
                guard allows(action), generation == ticket else { throw Problem("Dashboard closed.") }
                var result = try await handle(action, data)
                if closed || generation != ticket { replyHandler(nil, "Dashboard closed.") }
                else {
                    if action=="setup" || action=="settings" {
                        let prefs=action=="settings" ? data : (result["prefs"] as? Object ?? [:])
                        consent=prefs.bool("financeConsent")
                        if !consent {finance.close()}
                    }
                    if action == "setup" {
                        loaded = true
                        if #available(macOS 26.0,*) {result["nativeSwitches"]=true}
                    }
                    replyHandler(result, nil)
                }
            } catch let error as Problem {
                replyHandler(nil, error.message)
            } catch {
                replyHandler(nil, "This service is temporarily unavailable. Please try again.")
            }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true, isDashboard(action.request.url) {
            decisionHandler(.allow)
            return
        }
        // Never navigate the view that holds the bridge to a remote site.
        decisionHandler(.cancel)
        guard !covered, !closed, action.sourceFrame.isMainFrame, isDashboard(webView.url),
              let url = action.request.url, ["https", "http"].contains(url.scheme),
              action.navigationType == .linkActivated || url.absoluteString == "https://chatgpt.com/" else { return }
        NSWorkspace.shared.open(url)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard !closed else { return }
        finance.close()
        loaded = false
        clearSwitches()
        if covered { reloadNeeded = true; return }
        webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }
}
