<p align="center"><img src="Resources/Web/themisto.svg" alt="" width="80"></p>

# Themisto v2.0.0

**Build 22 · macOS 14 or later · Apple silicon and Intel**

Themisto puts your calendar, inbox, local forecast and news in a single dashboard on your Mac. Keep it open during the day or bring it back from the Dock or menu bar. You can use each integration independently.

## Download v2.0.0

The universal disk image is ad hoc signed and unnotarised. Verify the checksum before installing.

[![Download for macOS](Documentation/download-macos.svg)](https://github.com/h0w4rdk/Themisto/releases/download/v2.0.0/Themisto-v2.0.0.dmg)

Quit any previous copy of Themisto. Open the DMG, drag **Themisto** into **Applications**, then eject the disk image and open Themisto from Applications.

### If macOS blocks Themisto

Themisto v2.0.0 is ad hoc signed and hasn’t been notarised by Apple. Use these steps only if macOS says it can’t verify the developer or check the app for malware, and you trust the download from the [official release](https://github.com/h0w4rdk/Themisto/releases/tag/v2.0.0).

**Stop if macOS says the app is damaged, contains malware or will harm your Mac.** Don’t override those warnings.

1. In **Finder → Applications**, double-click **Themisto**. If the verification warning appears, click **Done** or **Cancel** to dismiss it.
2. Open the **Apple menu → System Settings → Privacy & Security**.
3. Scroll down to **Security**. Find the message naming **Themisto** and click **Open Anyway** beside it.
4. If prompted, use Touch ID or enter your Mac login password in the macOS prompt. Confirm that the dialog names **Themisto**, then click **Open** or **Open Anyway**.

**Can’t see Open Anyway?** The button appears for about an hour after a blocked launch. Try opening Themisto from Applications again, then return to **Privacy & Security**. If your Mac is managed by work or school, you may need to contact your administrator.

This exception applies only to Themisto. You can also [read Apple’s guidance](https://support.apple.com/en-us/102445) or build from source below.

[DMG checksum](https://github.com/h0w4rdk/Themisto/releases/download/v2.0.0/Themisto-v2.0.0.dmg.sha256) · [Build on macOS](#build-on-macos) · [User guide](Documentation/Guide.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [MIT licence](LICENSE)

![Themisto v2.0.0 showing today’s schedule between Overview and Top stories on the left and Email Inbox and Weather on the right](Documentation/dashboard.png)

*Themisto v2.0.0 with fictional events, headlines, messages and weather data.*

## What you can do

- Choose the Dock, menu bar or both. The date, clock and weather stay above the widgets. Click the date to centre Schedule on today.
- Start a countdown, run a stopwatch or adjust volume and brightness in Quick tools. Focus and some brightness controls need [user-created shortcuts](Documentation/Guide.md#quick-tools).
- Connect Apple Music or Spotify to display playback controls when a selected player starts. Both are off by default.
- View five widgets together. Choose from Schedule, Top stories, Email Inbox, Weather, Stock and Overview. Swipe or drag sideways to rotate them. Save their order and starting widget in Settings.
- See calendar clashes, add events and edit recurring appointments through Apple Calendar.
- Read Gmail and iCloud messages through Apple Mail. Open the original in Mail to reply.
- Search Google Finance in a separate browser inside Stock. Save listings locally and choose four side shortcuts. Adjust widget and expanded zoom in Settings → Stock. See [Stock and privacy](Documentation/Guide.md).
- Use the top-right padlock for Secure Lock. The locked screen shows the date and time over full-resolution wallpaper.
- Click the temperature beside the clock to open hourly weather and the seven-day forecast. Expand for sunrise, sunset, visibility and peak UV. Search for a city or use Location Services.
- Choose from 27 sources across UK, US, Asia, World, Finance, Sports and Technology. Open the publisher’s site for the full article.
- Use the bottom-right ChatGPT button for a separate window or connect a Shortcut for in-dashboard replies. Hide the button in Settings.

## Build on macOS

Start with the source folder on a Mac running macOS 14 or later. Install a recent Xcode or Command Line Tools with Swift 6 and a macOS SDK. Run these commands from the project root.

```sh
./build.sh
open "build/Themisto.app"
```

The script builds for your Mac’s architecture. It signs the app locally and leaves any installed copy alone. Node.js is only needed for tests. There are no packages to install.

**Upgrading** · Quit Themisto before replacing the app. v2.0.0 uses the v1.0.0 preferences and Secure Lock setting. Review your login item and permissions after updating.

**First launch** · Choose your starting widget, appearance, app placement and optional alerts in Quick setup. Skip it to keep the defaults. You can reopen it from Settings. Use **Enable News** to review the providers. On a fresh install all providers start unchecked. Upgrades keep previous selections. Pick the feeds you want, then choose **Save and fetch**. Cancelling leaves News off. Alerts, Secure Lock and launch at login are separate choices. Existing macOS login settings are preserved.

Closing the window clears drafts and leaves Themisto running. Click the Dock icon or choose **Open Dashboard** from the menu bar to return or **Quit Themisto** to stop it. Read the [user guide](Documentation/Guide.md) before connecting accounts or editing calendars.

## Development

```sh
./test.sh
```

The offline checks cover JavaScript, native Swift, the dashboard startup paths and privacy controls. Run `./Tools/test-window.sh` after building to exercise the Mac window with fictional data. Read the [validation notes](VALIDATION.md) for coverage and gaps. See the [changelog](CHANGELOG.md) for version history and [security policy](SECURITY.md) for private reporting.

## Licence

Themisto is available under the [MIT licence](LICENSE). Include the licence and copyright notice when redistributing copies or substantial portions. See [third-party services](THIRD_PARTY.md) for data attribution and restrictions, including the non-commercial terms of the free weather API.
