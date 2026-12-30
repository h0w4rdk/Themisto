import AppKit

@MainActor final class MediaPlayers {
    private static let identifiers=["music":"com.apple.Music","spotify":"com.spotify.client"]
    typealias Query = @MainActor (String,String) async throws -> Object
    private let query:Query
    private var blocked=Set<String>()
    private let store:UserDefaults
    private var generation=0
    private(set) var enabled:[String]
    private var active:String?
    private var busy=false

    init(store:UserDefaults = .standard,query:Query?=nil) {
        self.query=query ?? Self.queryPlayer
        self.store=store
        enabled=(store.stringArray(forKey:"mediaPlayers") ?? []).filter { Self.identifiers[$0] != nil }
    }
    func invalidate() { generation+=1; active=nil }
    func select(_ args:Object) throws {
        let key=args.string("player")
        guard Self.identifiers[key] != nil, let on=args["on"] as? Bool else {throw Problem("Choose Music or Spotify.")}
        invalidate()
        blocked.remove(key)
        enabled.removeAll{$0==key}
        if on { enabled.append(key) }
        store.set(enabled,forKey:"mediaPlayers")
    }
    // Static script. No executable code, app names or arbitrary Apple events
    // from the dashboard. Track names are returned as data only.
    static let script = #"""
    function run(args) {
        const [id,action]=args
        const player=Application(id)
        if(!player.running())return '{}'
        const music=id==='com.apple.Music'
        if(action==='repeat'){
            if(music){
                const mode=player.songRepeat()
                player.songRepeat=mode==='off'?'all':mode==='all'?'one':'off'
            }else{
                if(!player.repeatingEnabled())throw Error('Repeat unavailable')
                player.repeating=!player.repeating()
            }
        }else if(action==='next')player.nextTrack()
        else if(action==='previous')player.previousTrack()
        else if(action==='pause')player.pause()
        else if(action==='play')player.play()
        const state=player.playerState()
        if(state!=='playing'&&state!=='paused')return '{}'
        const track=player.currentTrack
        let mode='off'
        try{mode=music?player.songRepeat():player.repeating()?'all':'off'}catch{}
        return JSON.stringify({playing:state==='playing',title:String(track.name()||'').slice(0,240),
            artist:String(track.artist()||'').slice(0,200),repeat:mode})
    }
    """#

    private static func queryPlayer(_ id:String,_ action:String) async throws -> Object {
        guard NSRunningApplication.runningApplications(withBundleIdentifier:id).contains(where:{ !$0.isTerminated }) else {return [:]}
        let data=try await Command.run("/usr/bin/osascript",["-l","JavaScript","-e",script,id,action],seconds:8)
        return try JSONSerialization.jsonObject(with:data) as? Object ?? [:]
    }
    private func report(_ result:Object) -> Object {
        var row=result
        if !blocked.isEmpty {row["unavailable"]=blocked.sorted()}
        return row
    }
    func playback(_ args:Object) async throws -> Object {
        let action=args.string("operation"), target=args.string("player")
        guard ["read","previous","next","pause","play","repeat"].contains(action),
              action=="read" || (enabled.contains(target) && target==active) else {
            throw Problem("Playback changed. Check the active player.")
        }
        guard !busy else {throw Problem("The player is busy.")}
        busy=true
        defer {busy=false}
        let ticket=generation
        if action=="read" && args.bool("retry") {blocked.removeAll()}
        var paused:Object?
        for key in enabled where action=="read" || key==target {
            guard ticket==generation else {throw CancellationError()}
            guard let id=Self.identifiers[key],!blocked.contains(key) else {continue}
            do {
                var row=try await query(id,action)
                guard ticket==generation else {throw CancellationError()}
                guard row["playing"] is Bool else {continue}
                row["player"]=key
                if row.bool("playing") {active=key; return report(row)}
                if key==active {paused=row}
            } catch {
                guard ticket==generation else {throw CancellationError()}
                blocked.insert(key)
            }
        }
        if let paused {return report(paused)}
        active=nil
        return report([:])
    }
}
