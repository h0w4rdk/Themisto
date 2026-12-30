# Contributing to Themisto

For a bug, describe what you expected, what happened and how to reproduce it with fictional data. For a feature, start with the task you want to make easier. Send security concerns through the [private reporting process](SECURITY.md).

## Work locally

1. Create a branch from `main`. Keep each change focused.
2. Run `./test.sh` with Node.js 22.12 or later and a Swift 6 toolchain on macOS. Run `./build.sh` for a complete local app.
3. For dashboard work, run `./Tools/test-window.sh` after building in a logged-in Mac session. It uses a fictional in-process bridge. Check both narrow and wide layouts, keyboard navigation and reduced motion. Take screenshots only with sample data.
4. Add a regression test where practical. In the pull request, state which checks you ran and any remaining gaps.

## Where things live

| Path | Responsibility |
| --- | --- |
| `Sources/Themisto.swift` | Menu bar, alerts, settings and action routing |
| `Sources/Dashboard.swift` and `Sources/Privacy.swift` | Native WebKit bridge, lock policy and consent |
| `Sources/Agenda.swift`, `Bridges.swift`, `Forecast.swift` and `Headlines.swift` | Calendar, Mail, Shortcuts and external data |
| `Resources/Web/` | Dashboard layout, scripts, startup and visual themes |
| `Resources/Mail.js` | Apple Mail automation |
| `Tools/` | Icon generation, script bundling and release checks |

Edit source files in `Resources/Web`. The build generates a single script for the native window. Run `./build.sh` after changing the app or its resources.

## Contributions and privacy

Use work you have the right to contribute under the [MIT licence](LICENSE). Include attribution and terms for third-party material. Do not commit credentials, real account data, signing files or generated bundles. Keep the offline tests independent of live services. Use a disposable calendar for manual write tests.
