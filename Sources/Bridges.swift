import AppKit
import Foundation

// Use subprocess pipes rather than passing private text in arguments, files or logs.
enum Command {
    static func run(_ path:String,_ args:[String],input:String="",seconds:Double=35) async throws -> Data {
        try await Task.detached(priority:.userInitiated) {
            let process=Process()
            process.executableURL=URL(fileURLWithPath:path)
            process.arguments=args
            let out=Pipe(), incoming=Pipe()
            process.standardOutput=out; process.standardInput=incoming; process.standardError=FileHandle.nullDevice
            try process.run()
            let timeout=DispatchWorkItem { if process.isRunning { process.terminate() } }
            DispatchQueue.global().asyncAfter(deadline:.now()+seconds,execute:timeout)
            defer {timeout.cancel()}
            try? incoming.fileHandleForWriting.write(contentsOf:Data(input.utf8))
            try? incoming.fileHandleForWriting.close()
            let result=out.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            guard process.terminationStatus==0 else { throw Problem("The Mac action couldn’t finish.") }
            return result
        }.value
    }
}

@MainActor final class MailReader {
    private var accounts=[Object]()
    private var permitted=Set<String>()
    private var cache=[String:(Date,Object)]()
    private var jobs=[String:Task<Object,Error>]()
    private var directory:Task<Object,Error>?
    private var epoch=0
    var enabled:Bool {UserDefaults.standard.bool(forKey:"mailConnected")}
    var running:Bool {!NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.mail").isEmpty}
    private static func ask(_ action:String,_ id:String="",_ argument:String="") async throws -> Object {
        guard let script=Bundle.main.path(forResource:"Mail",ofType:"js"),
              let data=try? await Command.run("/usr/bin/osascript",["-l","JavaScript",script,action,id,argument]),
              let result=try? JSONSerialization.jsonObject(with:data) as? Object else {throw Problem("Mail didn’t respond. Open Mail and check Automation permission for Themisto.")}
        if let error=result["error"] as? String {throw Problem(error)}
        return result
    }
    func disconnect() {
        epoch+=1; accounts.removeAll(); permitted.removeAll(); cache.removeAll(); directory=nil; jobs.removeAll()
        UserDefaults.standard.set(false,forKey:"mailConnected")
    }
    func connect(_ explicit:Bool) async throws -> Object {
        guard explicit || enabled else {return ["accounts":[]]}
        guard running else {throw Problem("Open Mail to refresh both inboxes.")}
        if let directory {return try await directory.value}
        if !explicit && !accounts.isEmpty {return ["accounts":accounts]}
        let generation=epoch
        let task=Task { @MainActor () throws -> Object in
            let result=try await Self.ask("accounts")
            guard generation==epoch else {throw CancellationError()}
            guard let list=result["accounts"] as? [Object], !list.isEmpty else { throw Problem("No enabled Gmail or iCloud inboxes were found in Apple Mail.") }
            // Invalidate in-flight reads for the previous Mail account directory.
            epoch+=1
            jobs.removeAll()
            directory=nil
            accounts=list; permitted=Set(list.map{$0.string("id")}); cache.removeAll()
            UserDefaults.standard.set(true,forKey:"mailConnected")
            return ["accounts":list]
        }
        directory=task
        defer { if generation==epoch { directory=nil } }
        return try await task.value
    }
    func messages(_ args:Object) async throws -> Object {
        let account=args.string("account"), offset=args.int("offset")
        guard enabled, permitted.contains(account), (0...100000).contains(offset), running else {throw Problem("Open Mail and refresh your accounts.")}
        if offset>0 {
            let generation=epoch
            let page=try await Self.ask("list",account,String(offset))
            guard epoch==generation, permitted.contains(account) else { throw CancellationError() }
            return page
        }
        if let job=jobs[account] {return try await job.value}
        if let (stamp,data)=cache[account], !args.bool("force"), Date().timeIntervalSince(stamp)<90 {return data}
        let generation=epoch
        let task=Task { @MainActor () throws -> Object in
            let result=try await Self.ask("list",account,"0")
            guard epoch==generation else {throw CancellationError()}
            cache[account]=(Date(),result)
            return result
        }
        jobs[account]=task
        defer { if generation==epoch {jobs[account]=nil} }
        return try await task.value
    }
    func message(_ args:Object,open:Bool) async throws -> Object {
        let account=args.string("account"), id=args.string("id"), generation=epoch
        guard enabled, running, permitted.contains(account), Int(id) != nil else {throw Problem("Refresh the inbox in Mail.")}
        let result=try await Self.ask(open ? "open":"read",account,id)
        guard epoch==generation else {throw CancellationError()}
        return result
    }
}

@MainActor final class Conversation {
    private let name="Themisto Chat"
    private var sending=false
    func ready() async -> Bool {
        guard let data=try? await Command.run("/usr/bin/shortcuts",["list"],seconds:12) else {return false}
        return String(decoding:data,as:UTF8.self).split(whereSeparator:\.isNewline).contains(Substring(name))
    }
    func send(_ args:Object) async throws -> Object {
        guard !sending else { throw Problem("Another question is still in progress.") }
        let prompt=args.string("text").trimmingCharacters(in:.whitespacesAndNewlines)
        guard !prompt.isEmpty, prompt.count<=4000 else {throw Problem("Type a question of up to 4,000 characters.")}
        sending=true
        defer {sending=false}
        guard await ready() else {throw Problem("Set up the Themisto Chat shortcut in Settings, or open ChatGPT in a separate window.")}
        let history=(args["history"] as? [Object] ?? []).suffix(4).map {
            "You: "+String($0.string("question").prefix(4000))+"\nChatGPT: "+String($0.string("answer").prefix(5000))
        }.joined(separator:"\n")
        let text=history.isEmpty ? prompt : "Continue this conversation. Answer the last question.\n"+history+"\nYou: "+prompt
        guard let output=try? await Command.run("/usr/bin/shortcuts",["run",name,"--output-type","public.plain-text"],input:text,seconds:120),
              let raw=String(data:output,encoding:.utf8), !raw.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {
            throw Problem("No reply returned. Check the shortcut’s input and output. Your draft is safe. Check ChatGPT before resending.")
        }
        return ["answer":raw.trimmingCharacters(in:.whitespacesAndNewlines)]
    }
}
