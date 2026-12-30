import AppKit
import AudioToolbox

// Measured on a continuous clock so sleep counts and changing the wall clock
// cannot finish a countdown early. State belongs to this app process.
struct TimeTool {
    var amount = 0
    var started: ContinuousClock.Instant?
    var finished = false
    let countdown:Bool

    func reading(at now:ContinuousClock.Instant) -> Int {
        guard let started else {return amount}
        let elapsed=started.duration(to:now).components
        let ms=Int(elapsed.seconds)*1000 + Int(elapsed.attoseconds/1_000_000_000_000_000)
        return countdown ? max(0,amount-ms) : amount+ms
    }
    mutating func update(_ operation:String,seconds:Int=0,at now:ContinuousClock.Instant) throws {
        switch operation {
        case "start" where started == nil:
            if countdown && amount==0 {
                guard (1...86399).contains(seconds) else {throw Problem("Set a time between 1 second and 23 hours 59 minutes 59 seconds.")}
                amount=seconds*1000
            }
            finished=false
            started=now
        case "pause" where started != nil:
            amount=reading(at:now)
            started=nil
        case "reset":
            amount=0; started=nil; finished=false
        default:throw Problem("Check the timer and try again.")
        }
    }
    mutating func expire(at now:ContinuousClock.Instant) -> Bool {
        guard countdown, started != nil, reading(at:now)==0 else {return false}
        amount=0; started=nil; finished=true
        return true
    }
    func output(_ now:ContinuousClock.Instant) -> Object {
        ["ms":reading(at:now),"running":started != nil,"finished":finished]
    }
}

@MainActor final class MacTools {
    private var timer=TimeTool(countdown:true), stopwatch=TimeTool(countdown:false)
    private var alarm:Task<Void,Never>?
    private let chime=NSSound(named:"Glass")
    private var adjusting=false

    var timerFinished: (() -> Void)?

    private func expire() {
        if timer.expire(at:.now) {
            chime?.play()
            timerFinished?()
        }
    }
    func snapshot() -> Object {
        expire()
        let now=ContinuousClock.now
        return ["timer":timer.output(now),"stopwatch":stopwatch.output(now)]
    }
    func clock(_ args:Object) throws -> Object {
        let key=args.string("key"), operation=args.string("operation")
        expire()
        if operation=="read" { return snapshot() }
        if key=="timer" {
            try timer.update(operation,seconds:args.int("seconds"),at:.now)
            alarm?.cancel()
            if let start=timer.started {
                let deadline=start.advanced(by:.milliseconds(timer.amount))
                alarm=Task { [weak self] in
                    do { try await Task.sleep(until:deadline,clock:.continuous) } catch {return}
                    self?.expire()
                }
            }
        } else if key=="stopwatch" {
            try stopwatch.update(operation,at:.now)
        } else { throw Problem("Choose Timer or Stopwatch.") }
        return snapshot()
    }

    // Resolve only these two symbols from Apple's system image. Keep it loaded
    // for the process lifetime. No caller-supplied library or display IDs.
    private struct Backlight {
        typealias Get = @convention(c) (UInt32, UnsafeMutablePointer<Float>) -> Int32
        typealias SetLevel = @convention(c) (UInt32, Float) -> Int32
        let read:Get
        let write:SetLevel
        init?() {
            guard let image=dlopen("/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices", RTLD_LOCAL | RTLD_NOW),
                  let get=dlsym(image,"DisplayServicesGetBrightness"),
                  let set=dlsym(image,"DisplayServicesSetBrightness") else {return nil}
            read=unsafeBitCast(get,to:Get.self)
            write=unsafeBitCast(set,to:SetLevel.self)
        }
    }
    private static let backlight=Backlight()
    private func panel() -> CGDirectDisplayID? {
        var ids=[CGDirectDisplayID](repeating:0,count:32), count:UInt32=0
        guard CGGetOnlineDisplayList(UInt32(ids.count),&ids,&count) == .success else {return nil}
        return ids.prefix(Int(count)).first {
            CGDisplayIsBuiltin($0) != 0 && CGDisplayIsActive($0) != 0 && CGDisplayIsAsleep($0) == 0
        }
    }
    private func brightness(_ display:CGDirectDisplayID, _ value:Int?=nil) -> Int? {
        guard let service=Self.backlight else {return nil}
        var current:Float=0
        guard service.read(display,&current)==0, current.isFinite, (0...1).contains(current) else {return nil}
        if let value {
            guard service.write(display,Float(value)/100)==0 else {return nil}
            return value
        }
        return Int((current*100).rounded())
    }

    private func outputDevice() -> AudioDeviceID? {
        var address=AudioObjectPropertyAddress(mSelector:kAudioHardwarePropertyDefaultOutputDevice,
            mScope:kAudioObjectPropertyScopeGlobal,mElement:kAudioObjectPropertyElementMain)
        var device=AudioDeviceID(0), size=UInt32(MemoryLayout<AudioDeviceID>.size)
        guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject),&address,0,nil,&size,&device)==noErr,
              device != kAudioObjectUnknown else {return nil}
        return device
    }
    private func volume(_ device:AudioDeviceID, _ value:Int?=nil) -> Int? {
        var address=AudioObjectPropertyAddress(mSelector:kAudioHardwareServiceDeviceProperty_VirtualMainVolume,
            mScope:kAudioDevicePropertyScopeOutput,mElement:kAudioObjectPropertyElementMain)
        var writable=DarwinBoolean(false)
        guard AudioObjectIsPropertySettable(device,&address,&writable)==noErr, writable.boolValue else {return nil}
        var scalar:Float=0, size=UInt32(MemoryLayout<Float>.size)
        if let value {
            scalar=Float(value)/100
            guard AudioObjectSetPropertyData(device,&address,0,nil,size,&scalar)==noErr else {return nil}
            return value
        }
        guard AudioObjectGetPropertyData(device,&address,0,nil,&size,&scalar)==noErr,
              scalar.isFinite, (0...1).contains(scalar) else {return nil}
        return Int((scalar*100).rounded())
    }

    private func shortcut(_ name:String,input:String="") async throws {
        do {
            _=try await Command.run("/usr/bin/shortcuts",["run",name,"--output-type","public.plain-text"],input:input,seconds:20)
        } catch { throw Problem("Couldn’t finish \(name). Check the shortcut and its permissions in Shortcuts.") }
    }
    func control(_ action:String,_ args:Object) async throws -> Object {
        if action=="levels" {
            var result:Object=[:]
            if let display=panel() {
                result["builtIn"]=true
                result["brightness"]=brightness(display)
            }
            if let device=outputDevice() {
                result["output"]=Int(device)
                result["volume"]=volume(device)
            }
            return result
        }
        guard !adjusting else {throw Problem("Wait for the last Mac action to finish.")}
        adjusting=true
        defer {adjusting=false}
        if action=="focus", let on=args["on"] as? Bool {
            try await shortcut(on ? "Themisto Focus On" : "Themisto Focus Off")
            return [:]
        }
        guard let level=args["level"] as? Int,(0...100).contains(level) else {throw Problem("Invalid level.")}
        switch action {
        case "volume":
            guard let device=outputDevice(), Int(device)==args.int("output"),
                  let applied=volume(device,level) else {throw Problem("Audio output changed or unavailable.")}
            return ["level":applied]
        case "brightness" where level>=5:
            guard let display=panel() else {throw Problem("No active built-in display.")}
            if let result=brightness(display,level) {return ["level":result]}
            guard args.bool("useShortcut") else {throw Problem("Use the brightness shortcut for this display.")}
            try await shortcut("Themisto Brightness",input:String(Double(level)/100))
            return ["level":level]
        default: throw Problem("Unsupported adjustment.")
        }
    }
}
