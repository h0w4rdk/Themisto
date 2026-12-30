import Foundation
import AppKit
import EventKit
import CryptoKit

extension Date {
    var ms: Int { Int((timeIntervalSince1970 * 1000).rounded()) }
    init(ms: Int) { self.init(timeIntervalSince1970:Double(ms)/1000) }
}

func fingerprint(_ key:String) -> String {
    SHA256.hash(data: Data(key.utf8)).prefix(16).map { String(format:"%02x",$0) }.joined()
}

func validRange(_ start:Int,_ end:Int) -> Bool {
    start > -2208988800000 && end < 7258118400000 && end > start
}

func conflicts(_ events:[Object]) -> [[Object]] {
    let sorted = events.filter { !$0.bool("allDay") && !$0.bool("free") }.sorted { $0.int("start") < $1.int("start") }
    var result = [[Object]]()
    for (i,a) in sorted.enumerated() {
        for b in sorted.dropFirst(i+1) {
            if b.int("start") >= a.int("end") { break }
            if a.int("start") < b.int("end") { result.append([a,b]) }
        }
    }
    return result
}

@MainActor final class Agenda {
    private let store = EKEventStore()
    private let defaults = UserDefaults.standard
    var revision = 0
    var available:Bool { EKEventStore.authorizationStatus(for:.event) == .fullAccess }
    private var connection = 0
    var enabled:Bool {
        let allowed = available
        PrivacyPreferences(store: defaults).reconcileCalendar(authorized: allowed)
        return allowed && defaults.bool(forKey:"calendarEnabled")
    }
    func disconnect() -> Object {
        connection += 1
        PrivacyPreferences(store: defaults).reconcileCalendar(authorized: false)
        revision += 1
        return summary()
    }
    var calendars:[EKCalendar] { enabled ? store.calendars(for:.event) : [] }
    var selected:[EKCalendar] {
        guard enabled, let ids = defaults.stringArray(forKey:"calendars") else { return [] }
        return calendars.filter { ids.contains($0.calendarIdentifier) }
    }

    func connect() async throws -> Object {
        if enabled { return summary() }
        connection += 1
        let ticket = connection
        if !available {
            guard (try? await store.requestFullAccessToEvents()) == true else {
                throw Problem("Allow Full Access for Themisto in System Settings › Privacy & Security › Calendars.")
            }
        }
        guard ticket == connection, available else { throw Problem("Calendar connection cancelled.") }
        defaults.set(true,forKey:"calendarEnabled")
        revision += 1
        return summary()
    }

    func choose(_ input:Object) throws -> Object {
        guard enabled, let ids = input["ids"] as? [String], Set(ids).isSubset(of:Set(calendars.map(\.calendarIdentifier))) else {
            throw Problem("Check your calendar selection.")
        }
        defaults.set(ids,forKey:"calendars")
        revision += 1
        return summary()
    }

    func summary() -> Object {
        let ids = Set(selected.map(\.calendarIdentifier))
        let list:[Object] = calendars.map { item in
            let c = NSColor(cgColor:item.cgColor)?.usingColorSpace(.sRGB) ?? NSColor(srgbRed:0.3,green:0.8,blue:0.8,alpha:1)
            return ["id":item.calendarIdentifier,"name":item.title,"source":item.source.title,
                    "writable":item.allowsContentModifications,"selected":ids.contains(item.calendarIdentifier),
                    "colour":String(format:"#%02X%02X%02X",Int(c.redComponent*255),Int(c.greenComponent*255),Int(c.blueComponent*255))]
        }
        return ["enabled":enabled,"calendars":list,"revision":revision]
    }

    private func writable(_ event:EKEvent) -> Bool {
        event.calendar.allowsContentModifications && event.status != .canceled &&
        (event.organizer?.isCurrentUser ?? true)
    }
    private func version(_ e:EKEvent) -> String {
        fingerprint([e.calendarItemIdentifier,e.title ?? "",String(e.startDate.ms),String(e.endDate.ms),e.location ?? "",e.notes ?? "",e.calendar.calendarIdentifier,String(e.lastModifiedDate?.ms ?? 0)].joined(separator:"\n"))
    }
    private func serialise(_ e:EKEvent) -> Object {
        ["id":e.calendarItemIdentifier,"calendar":e.calendar.calendarIdentifier,
         "title":e.title ?? "Untitled event","location":e.location ?? "","notes":e.notes ?? "",
         "allDay":e.isAllDay,"start":e.startDate.ms,"end":e.endDate.ms,
         "writable":writable(e),"repeat":e.hasRecurrenceRules || e.isDetached,
         "detached":e.isDetached,"free":e.availability == .free,"guests":e.hasAttendees,
         "version":version(e),"zone":e.timeZone?.identifier ?? "Floating"]
    }
    private func events(_ start:Date, _ end:Date) -> [EKEvent] {
        let allowed = selected
        guard !allowed.isEmpty else { return [] }
        return store.events(matching:store.predicateForEvents(withStart:start,end:end,calendars:allowed))
            .filter { $0.status != .canceled && $0.startDate < end && $0.endDate > start &&
                $0.attendees?.first(where: { $0.isCurrentUser })?.participantStatus != .declined }
            .sorted { $0.startDate < $1.startDate }
    }
    func day(_ start:Date) -> [Object] {
        let morning = Calendar.current.startOfDay(for:start)
        let end = Calendar.current.date(byAdding:.day,value:1,to:morning)!
        return events(morning,end).map(serialise)
    }
    func read(_ args:Object) throws -> Object {
        guard !selected.isEmpty else { throw Problem("Choose a calendar first.") }
        let ms = args.int("date")
        guard ms > -2208988800000 && ms < 7258118400000 else { throw Problem("Choose a valid date.") }
        let list = day(Date(ms:ms))
        return ["events":list,"collisions":Array(Set(conflicts(list).flatMap{$0}.map{$0.string("version")})),
                "revision":revision]
    }

    func write(_ args:Object, delete:Bool) throws -> Object {
        guard !selected.isEmpty else { throw Problem("Connect Calendar before making changes.") }
        let id = args.string("id")
        let creating = id.isEmpty
        let event:EKEvent
        var span:EKSpan = .thisEvent
        if creating {
            guard !delete else { throw Problem("Choose the event to delete.") }
            event = EKEvent(eventStore:store)
        } else {
            let t = args.int("original")
            guard t > -2208988800000, t < 7258118400000 else { throw Problem("Invalid event date.") }
            let date = Date(ms:t)
            let candidates = events(date.addingTimeInterval(-1),date.addingTimeInterval(1))
            guard let found = candidates.first(where:{ $0.calendarItemIdentifier == id && $0.startDate.ms == t && version($0) == args.string("version") })
            else { return ["conflict":true] }
            guard writable(found) else { throw Problem("This event is read-only in Themisto.") }
            event = found
            if event.hasRecurrenceRules || event.isDetached {
                switch args.string("scope") {
                case "single": break
                case "future" where !event.isDetached: span = .futureEvents
                default: throw Problem("Choose which occurrences to change.")
                }
            }
        }
        do {
            if delete {
                guard args.bool("confirmed") else { throw Problem("Confirm deletion first.") }
                try store.remove(event,span:span,commit:true)
            } else {
                let title = args.string("title").trimmingCharacters(in:.whitespacesAndNewlines)
                let start = args.int("start"), end = args.int("end")
                guard !title.isEmpty, title.count <= 1024, validRange(start,end),
                      let destination = selected.first(where:{ $0.calendarIdentifier == args.string("calendar") && $0.allowsContentModifications }) else {
                    throw Problem("Check the title, start and end times, and writable calendar.")
                }
                guard creating || !event.hasRecurrenceRules || event.calendar == destination else {
                    throw Problem("Move a recurring series in Apple Calendar.")
                }
                event.calendar = destination
                event.title = title
                event.isAllDay = args.bool("allDay")
                event.startDate = Date(ms:start)
                event.endDate = Date(ms:end)
                if creating && !event.isAllDay { event.timeZone = .current }
                event.location = args.string("location").isEmpty ? nil : args.string("location")
                event.notes = args.string("notes").isEmpty ? nil : args.string("notes")
                if creating, let frequency = ["daily":EKRecurrenceFrequency.daily,"weekly":.weekly,"monthly":.monthly,"yearly":.yearly][args.string("frequency")] {
                    event.addRecurrenceRule(EKRecurrenceRule(recurrenceWith:frequency,interval:1,end:nil))
                }
                try store.save(event,span:span,commit:true)
            }
            revision += 1
            return ["saved":true]
        } catch let error as Problem { throw error }
          catch { store.reset(); revision += 1; throw Problem("Apple Calendar couldn’t apply this change. Check the calendar and try again. Your draft is still here.") }
    }
}
