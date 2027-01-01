import AppKit
import WebKit

// This browser never receives the dashboard message handler or a file URL.
@MainActor final class FinanceBrowser:NSObject,WKNavigationDelegate,WKUIDelegate {
    private var guest:WKWebView?
    private var selection:String?
    private var failed=false
    var changed:((String)->Void)?
    func close(){
        guest?.stopLoading()
        guest?.removeFromSuperview()
        guest=nil
        selection=nil
        failed=false
    }
    func show(_ args:Object,in host:WKWebView){
        let key=args.string("key")
        guard let url=Listing.url(key),let x=args["x"] as? Double,let y=args["y"] as? Double,
              let w=args["w"] as? Double,let h=args["h"] as? Double,w>=44,h>=36,
              x.isFinite,y.isFinite,w<=host.bounds.width+2,h<=host.bounds.height+2,
              host.bounds.intersects(NSRect(x:x,y:y,width:w,height:h)) else {hide();return}
        // A side card may only continue an existing browsing session.
        if args.bool("side") && guest==nil {return}
        if selection != key || (failed && args.bool("retry")) {
            close()
            selection=key
            let config=WKWebViewConfiguration()
            config.websiteDataStore = .nonPersistent()
            config.preferences.javaScriptCanOpenWindowsAutomatically=false
            let view=WKWebView(frame:.zero,configuration:config)
            guest=view
            view.navigationDelegate=self
            view.uiDelegate=self
            host.addSubview(view,positioned:.above,relativeTo:nil)
            view.load(URLRequest(url:url,timeoutInterval:24))
        }
        else if args.bool("retry") {guest?.reload()}
        let frame=NSRect(x:x,y:host.isFlipped ? y : host.bounds.height-y-h,width:w,height:h)
        if guest?.frame != frame {guest?.frame=frame}
        let zoom=CGFloat(min(125,max(35,args.int("zoom"))))/100
        if guest?.pageZoom != zoom { guest?.pageZoom=zoom }
        if let guest,guest.isHidden,args.bool("fade"),!failed {
            guest.alphaValue=0
            guest.isHidden=false
            NSAnimationContext.runAnimationGroup { context in
                context.duration=0.13
                guest.animator().alphaValue=1
            }
        } else {
            guest?.isHidden=failed
        }
    }
    // Capture only the embedded viewport. Ignore results from a closed session.
    func snapshot(_ reply:@escaping (String)->Void){
        guard let guest,!failed,guest.bounds.width>0 else {reply("");return}
        let config=WKSnapshotConfiguration()
        config.afterScreenUpdates=false
        config.snapshotWidth=NSNumber(value:Double(min(guest.bounds.width,640)))
        guest.takeSnapshot(with:config){ [weak self, weak guest] image,_ in
            guard let self,let guest,guest === self.guest,!self.failed,
                  let cg=image?.cgImage(forProposedRect:nil,context:nil,hints:nil),
                  let data=NSBitmapImageRep(cgImage:cg).representation(using:.jpeg,properties:[.compressionFactor:0.88])
            else {reply("");return}
            reply(data.base64EncodedString())
        }
    }
    func hide(){guest?.isHidden=true}
    var current:String? {
        guard !failed,let guest,!guest.isLoading else {return nil}
        return Listing.key(guest.url)
    }
    func external(){
        guard let selection,let url=Listing.url(current ?? selection) else {return}
        NSWorkspace.shared.open(url)
    }
    private func fail(_ view:WKWebView){
        guard view===guest else {return}
        failed=true
        view.isHidden=true
        changed?("failed")
    }
    func webView(_ view:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        let main=action.targetFrame?.isMainFrame==true
        let allowed=main ? Listing.permits(action.request.url) :
            action.targetFrame != nil && action.request.url?.scheme=="https"
        decisionHandler(allowed && !action.shouldPerformDownload ? .allow : .cancel)
        if main && !allowed {fail(view)}
    }
    func webView(_ view:WKWebView,decidePolicyFor response:WKNavigationResponse,decisionHandler:@escaping (WKNavigationResponsePolicy)->Void){
        let allowed=response.canShowMIMEType && (!response.isForMainFrame ||
            (Listing.permits(response.response.url) && ((response.response as? HTTPURLResponse)?.statusCode ?? 500)<400))
        decisionHandler(allowed ? .allow : .cancel)
        if response.isForMainFrame && !allowed {fail(view)}
    }
    func webView(_ view:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){
        if (error as NSError).code != NSURLErrorCancelled {fail(view)}
    }
    func webView(_ view:WKWebView,didFail navigation:WKNavigation!,withError error:Error){
        if (error as NSError).code != NSURLErrorCancelled {fail(view)}
    }
    func webViewWebContentProcessDidTerminate(_ view:WKWebView){fail(view)}
    func webView(_ view:WKWebView,requestMediaCapturePermissionFor origin:WKSecurityOrigin,initiatedByFrame frame:WKFrameInfo,type:WKMediaCaptureType,decisionHandler:@escaping (WKPermissionDecision)->Void){decisionHandler(.deny)}
}
