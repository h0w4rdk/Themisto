import Foundation
import ServiceManagement

struct PrivacyPreferences {
    let store: UserDefaults

    var providers: Set<String> {
        guard store.bool(forKey: "newsConsent"),
              let names = store.stringArray(forKey: "newsProviders") else { return [] }
        return Set(names).intersection(Publisher.feeds.map(\.name))
    }

    func setProviders(_ names: Set<String>) {
        let enabled = !names.isEmpty
        store.set(enabled, forKey: "newsConsent")
        if enabled { store.set(names.sorted(), forKey: "newsProviders") }
        else { store.removeObject(forKey: "newsProviders") }
        if !enabled {
            let alerts = store.stringArray(forKey: "alerts") ?? []
            if alerts.contains("news") { store.set(alerts.filter { $0 != "news" }, forKey: "alerts") }
            store.removeObject(forKey: "lastStory")
            store.removeObject(forKey: "lastStoryTime")
        }
    }

    func reconcileCalendar(authorized: Bool) {
        if !authorized || !store.bool(forKey: "calendarEnabled") {
            if store.bool(forKey: "calendarEnabled") { store.set(false, forKey: "calendarEnabled") }
            if store.object(forKey: "calendars") != nil { store.removeObject(forKey: "calendars") }
        }
    }

    func startup(authorized: Bool) {
        reconcileCalendar(authorized: authorized)
        if providers.isEmpty { setProviders([]) }
    }

    static func loginLabel(_ status: SMAppService.Status) -> String {
        switch status {
        case .enabled: return "on"
        case .requiresApproval: return "approval"
        case .notFound: return "unavailable"
        default: return "off"
        }
    }

    static func openAtLaunch(requested: Bool, quiet: Bool, login: Bool) -> Bool {
        requested || (!quiet && !login)
    }
}

struct LockOptions: Codable, Equatable {
    var enabled = false
    var close = true
    var sleep = true
    var user = true
    var focus = false
    var idle = false
    var minutes = 5

    static func read(_ defaults: UserDefaults) -> Self {
        guard let data = defaults.data(forKey: "secureLock"),
              let saved = try? JSONDecoder().decode(Self.self, from: data),
              [1,5,15,30].contains(saved.minutes) else {
            var value = Self()
            value.enabled = defaults.object(forKey: "secureLock") != nil
            return value
        }
        return saved
    }

    var output: Object {
        ["enabled":enabled, "close":close, "sleep":sleep, "user":user,
         "focus":focus, "idle":idle, "minutes":minutes]
    }

    func changing(_ input: Object) throws -> Self {
        var copy = self
        let paths: [String: WritableKeyPath<Self,Bool>] = [
            "enabled":\.enabled, "close":\.close, "sleep":\.sleep,
            "user":\.user, "focus":\.focus, "idle":\.idle
        ]
        let key = input.string("key")
        if key == "minutes", [1,5,15,30].contains(input.int("value")) {
            copy.minutes = input.int("value")
        } else if let path = paths[key], let value = input["value"] as? Bool {
            copy[keyPath:path] = value
        } else { throw Problem("Choose a valid lock setting.") }
        return copy
    }
}

// A single generation owns each authentication attempt and dashboard session.
struct LockGate {
    private(set) var options: LockOptions
    private(set) var locked: Bool
    private(set) var generation = 0
    private(set) var prompting = false
    private var lastActivity: ContinuousClock.Instant

    init(_ value: LockOptions, now: ContinuousClock.Instant = .now) {
        options = value
        locked = value.enabled
        lastActivity = now
    }

    mutating func configure(_ value: LockOptions, now: ContinuousClock.Instant = .now) {
        options = value
        if !value.enabled { locked = false }
        lastActivity = now
    }

    mutating func activity(_ now: ContinuousClock.Instant = .now) {
        if !locked { lastActivity = now }
    }

    func overdue(_ now: ContinuousClock.Instant = .now) -> Bool {
        options.enabled && options.idle && !locked && now - lastActivity >= .seconds(options.minutes * 60)
    }

    enum Trigger { case close, sleep, user, focus }
    func shouldLock(_ trigger: Trigger) -> Bool {
        guard options.enabled else { return false }
        switch trigger {
        case .close: return options.close
        case .sleep: return options.sleep
        case .user: return options.user
        case .focus: return options.focus && !prompting
        }
    }

    mutating func begin() -> Int? {
        guard !prompting else { return nil }
        prompting = true
        generation += 1
        return generation
    }

    mutating func finish(_ ticket: Int, success: Bool) -> Bool {
        guard prompting, ticket == generation else { return false }
        prompting = false
        if success { locked = false; activity() }
        return success
    }

    mutating func invalidate(lock: Bool) {
        generation += 1
        prompting = false
        if lock && options.enabled { locked = true }
    }
}
