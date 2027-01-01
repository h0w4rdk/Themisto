import AppKit

@MainActor final class LockedView:NSView {
    let unlock=NSButton(title:"Unlock",target:nil,action:nil)
    let corner=NSButton()
    private var reduceMotion=false
    var artworkSize:NSSize? {wallpaper?.size}
    private let clock=NSTextField(labelWithString:"")
    private let date=NSTextField(labelWithString:"")
    private var wallpaper:NSImage?
    private var timer:Timer?
    override init(frame:NSRect){
        super.init(frame:frame)
        corner.image=NSImage(systemSymbolName:"lock.fill",accessibilityDescription:nil)
        corner.isBordered=false
        corner.contentTintColor = .white
        corner.imagePosition = .imageOnly
        corner.setAccessibilityLabel("Unlock dashboard")
        corner.toolTip="Unlock dashboard"
        corner.wantsLayer=true
        corner.layer?.cornerRadius=19
        corner.layer?.backgroundColor=NSColor.black.withAlphaComponent(0.35).cgColor
        corner.layer?.borderWidth=1
        corner.layer?.borderColor=NSColor.white.withAlphaComponent(0.36).cgColor
        addSubview(corner)
        for label in [clock,date] {
            label.textColor = .white
            label.alignment = .center
        }
        clock.font = .monospacedDigitSystemFont(ofSize:68,weight:.medium)
        date.font = .systemFont(ofSize:18,weight:.medium)
        unlock.image=NSImage(systemSymbolName:"lock.fill",accessibilityDescription:nil)
        unlock.imagePosition = .imageLeading
        unlock.controlSize = .large
        unlock.bezelStyle = .rounded
        unlock.keyEquivalent="\r"
        unlock.setAccessibilityLabel("Unlock Themisto")
        let stack=NSStackView(views:[date,clock,unlock])
        stack.orientation = .vertical
        stack.alignment = .centerX
        stack.spacing=5
        stack.setCustomSpacing(28,after:clock)
        stack.translatesAutoresizingMaskIntoConstraints=false
        addSubview(stack)
        NSLayoutConstraint.activate([stack.centerXAnchor.constraint(equalTo:centerXAnchor),
            stack.centerYAnchor.constraint(equalTo:centerYAnchor),unlock.widthAnchor.constraint(greaterThanOrEqualToConstant:122)])
    }
    required init?(coder:NSCoder){nil}
    override func layout(){
        super.layout()
        let small=bounds.width<=660
        let inset:CGFloat=small ? 16 : round(0.033*bounds.width)
        corner.frame=NSRect(x:bounds.width-inset-38,y:bounds.height-(small ? 14 : (bounds.height<=760 ? 10 : 18))-38,width:38,height:38)
    }
    func animateLock(){
        guard !reduceMotion,!NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else {return}
        let pulse=CAKeyframeAnimation(keyPath:"opacity")
        pulse.values=[0.35,1,0.8,1]
        pulse.duration=0.36
        corner.layer?.add(pulse,forKey:"lock")
        let bounce=CAKeyframeAnimation(keyPath:"position.y")
        bounce.isAdditive=true
        bounce.values=[6,-2,1,0]
        bounce.duration=0.36
        corner.layer?.add(bounce,forKey:"bounce")
    }
    func updateWallpaper(_ base64:String,reduce:Bool){
        reduceMotion=reduce
        guard base64.utf8.count<16000000,let data=Data(base64Encoded:base64),let image=NSImage(data:data) else {return}
        image.cacheMode = .never
        wallpaper=image
        needsDisplay=true
    }
    override var isOpaque:Bool {true}
    override func draw(_ rect:NSRect){
        NSColor(calibratedRed:0.09,green:0.25,blue:0.36,alpha:1).setFill()
        bounds.fill()
        if let image=wallpaper {
            let scale=max(bounds.width/image.size.width,bounds.height/image.size.height)
            let w=image.size.width*scale,h=image.size.height*scale
            image.draw(in:NSRect(x:(bounds.width-w)/2,y:(bounds.height-h)/2,width:w,height:h))
        }
        NSColor.black.withAlphaComponent(0.32).setFill()
        bounds.fill()
    }
    private func tick(){
        let now=Date()
        clock.stringValue=now.formatted(.dateTime.hour().minute())
        date.stringValue=now.formatted(.dateTime.weekday(.wide).day().month(.wide))
    }
    override func viewDidMoveToWindow(){
        super.viewDidMoveToWindow()
        timer?.invalidate()
        guard window != nil else {return}
        tick()
        timer=Timer.scheduledTimer(withTimeInterval:1,repeats:true){ [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
    }
}
