# Themisto v2.0.0 verification

## Stable build 22

Run the WebKit fixture in a visible window so macOS continues rendering controls and polling media. Verify the Intel build on hardware as well as checking its deployment target.

Use these manual upgrade checks. Check that an upgrade from v1.0.0 retains saved placement, lock and service choices. Check that a fresh installation needs explicit Stock consent.

## Reproduce the checks

1. On a Mac with Swift 6 and Node.js 22.12 or later, run `./test.sh`. It uses isolated preferences, simulated authentication transitions, synthetic calendar data, delayed feed responses and a simulated Mail object. No accounts or live feeds are required.
2. Run `./build.sh`. The build stages a fresh bundle for the host architecture and verifies the local signature.
3. In a logged-in Mac session, run `./Tools/test-window.sh` after building. The WebKit window uses a fictional service in place of the app delegate. It checks consent, cancellation, provider selection, Calendar access, repeated covering and restoring, changed events, draft retention, revoked access and delayed day results.
4. From a clean commit run `./Tools/prepare-release.sh`. Compare extracted paths and bytes with Git, run the offline checks and build again. Check the version, deployment target, packaged resources, licence, notices and SHA-256. See [release instructions](Documentation/Releasing.md).

The separate developer diagnostic `.build/checks --public-data` contacts every news feed and Open-Meteo with sample data for Manchester. It is independent of app preferences and excluded from automated runs.

## Manual acceptance checks

Use a disposable Mac account. Record each result separately.

- Test Finder, login, menu bar, window close and reopen, sleep, user switching and focus changes. Try each automatic trigger enabled and disabled. Test cancellation and retry with actual macOS authentication, including overlapping events, keyboard navigation and VoiceOver while locked. Verify login items before and after an upgrade.
- Use two disposable calendars, including a read-only calendar. Test denied access, revocation while locked, reconnect, recurrence scope, concurrent edits and clash notifications. Check that an in-progress action is never repeated on unlock.
- Check Mail Automation, unread status, separate inboxes, location permission, notifications, offline behaviour and a disposable shortcut. Verify the selected feeds individually with permission. No live account, provider or real notification was used by the offline suite.
- Verify runtime behaviour on macOS 14 and Intel hardware. A deployment target is a build setting. It does not demonstrate a successful runtime test on that system. Test accessibility, narrow layouts and long-running energy use.
