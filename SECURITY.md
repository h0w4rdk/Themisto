# Reporting a security problem

Please keep security reports out of public issues, discussions and pull requests.

On the official GitHub repository, use **Security → Advisories → Report a vulnerability** when available. If that option is missing, ask the maintainer to enable private reporting without describing the issue publicly.

Include the affected version or commit, macOS version, the affected control and lock state, the impact and a minimal example with fictional data. Remove personal paths, message bodies, calendar data, clipboard contents, private links, notification details, media metadata, shortcut contents and signing credentials. Never include real tokens.

Please test only with your own Mac and disposable accounts or the [fictional WebKit test](VALIDATION.md). Security fixes target the current stable release. Older builds have no guaranteed backports.

## Mac integration boundaries

Only the bundled top-level document can call native services. The Stock browser has a separate, nonpersistent data store and no access to the dashboard bridge. News and weather requests accept only same-host HTTPS redirects on the original port. The Mac side validates operations, player identifiers and level ranges. Playback starts disabled and requires separate choices for Music and Spotify. Native switch synchronisation uses geometry and control state, without transmitting label text. No Accessibility permission, screen capture or system-wide input monitoring is required for these controls.

Direct brightness uses the private macOS DisplayServices framework. Themisto loads a fixed Apple system path and resolves only its brightness reader and writer. The native code selects an active built-in display and enforces a 5% minimum. The interface may change in future macOS versions and needs review before any App Store submission. Core Audio writes target only the current default output and reject stale device IDs. Neither slider requests administrator access.

Treat shortcuts as executable code. Review the actions of **Themisto Focus On**, **Themisto Focus Off**, **Themisto Brightness** and **Themisto Chat** before using those features. A renamed or replaced shortcut may perform different actions. Secure Lock cannot reverse a command already sent to another app.
