# Using Themisto v2.0.0

Open **Themisto** in Finder. Stable v1.0.0 settings and Secure Lock carry over. Closing the dashboard clears drafts and leaves the app running.

## Quick setup

On first launch, choose a background, starting widget, Dock or menu bar placement, clock seconds and motion. Notification and login switches start off. Enable only the alerts you want, then choose **Open dashboard**. A macOS notification prompt may appear. If permission is declined, the other settings still apply. Move Themisto to Applications before enabling login.

**Skip for now** keeps the defaults. Reopen **Settings → Quick setup** whenever you like. Connect Calendar and Weather separately to supply data for their alerts. Major news alerts become available after choosing news sources. Enable Secure Lock separately if you use it.

## App and clock

Choose **Settings → App and clock**. The default is Menu bar. Choose Dock to use the Dock icon alone, or Dock and menu bar for both. Reopen the dashboard by clicking the Dock icon or choosing **Open Dashboard** from the menu bar star. With the Dock enabled, the Themisto application menu also offers Open Dashboard, Lock Now and Quit. Lock Now requires Secure Lock.

**Show seconds** applies to the dashboard clock. Event and message times keep minute precision. On macOS 26 and later, the Mac app uses AppKit switches. Older versions use a WebKit switch or a compatible fallback.

## Quick tools

Click the circular button in the lower left. The timer and stopwatch can run together. Switching tools, locking or closing the window keeps them running while Themisto is open. Quitting clears them.

- **Timer** accepts up to 23 hours, 59 minutes and 59 seconds. Start, pause, resume or reset. The remaining time and any running stopwatch appear above the button. Click × beside “Time’s up!” to dismiss the timer. Enable **Settings → Notifications and login → Timer completion** for macOS banners. Pause all alerts suppresses banners but keeps the timer sound. When time runs out, Themisto requests the system Glass sound. A sleeping Mac can only signal after waking. The Mac’s audio settings affect whether you hear it.
- **Stopwatch** counts elapsed time, including sleep. Reset clears it.
- **Display & sound** shows live levels. Drag or use the arrow keys to adjust immediately. While the panel is visible, the sliders follow changes from the keyboard and Control Centre about every 0.4 seconds. Volume uses the current output device. Some digital outputs lack a software volume control. The brightness slider has a 5% minimum. Only the active, awake built-in display is eligible for brightness adjustments. External displays are excluded. Volume changes do not switch outputs or change the mute setting.
- **Focus** runs two named shortcuts. In Apple Shortcuts, create **Themisto Focus On** with a Set Focus action that turns your preferred mode on until turned off. Create **Themisto Focus Off** to turn that same mode off. The buttons run the respective shortcut. Check the current mode in Control Centre.
- **Brightness fallback** appears only if the active built-in screen does not report brightness through DisplayServices. It requires an explicit click and never runs during a drag. Create **Themisto Brightness** in Shortcuts. Accept text as Shortcut Input, use Get Numbers from Input, then Set Brightness to the resulting number. Themisto sends a fraction from 0.05 to 1. Choose **Run shortcut** to apply it. Availability depends on the display and the actions supported on your Mac.

Check the contents of each shortcut before using it. A shortcut with the same name can perform additional actions. Themisto never installs shortcuts. See [Apple’s guide to running shortcuts](https://support.apple.com/en-gb/guide/shortcuts-mac/apd455c82f02/mac).

## Media playback

Enable Apple Music or Spotify individually in **Settings → Media playback**. Open the desktop player and start playback. Approve Automation access for that player if prompted. While the dashboard is visible, it checks selected running players about every four seconds. If both are playing, the first enabled playing source takes priority.

The bottom bar shows the current title and artist. Use previous, play or pause, next and repeat. Music cycles through off, all and one. Spotify supports repeat on or off when available. Pausing keeps the controls available for about a minute, or longer while focused. The bar disappears when playback stops. Other applications and browser tabs are outside this integration.

If access fails, check **System Settings → Privacy & Security → Automation**, then choose **Check players**. Disable a player in Themisto to stop checking it. Revoke its macOS permission separately if desired.

## News and providers

News starts off on a fresh install. Previously confirmed selections from stable v1.0.0 carry over. New providers stay unchecked. A visible widget or a previous alert setting grants no access. Choose **Enable News** in Top stories or **Settings → News → Enable News**. The picker is local. Choose from 27 providers grouped under UK, US, Asia, World, Finance, Sports and Technology. The first time you enable News, every box is empty. **Select all** and **Clear all** affect all seven groups. The counter shows the total selected and how many use Google News. Requests begin only when you choose **Save and fetch** with at least one provider selected. Cancel to leave News off.

**Settings → News → Choose providers** shows saved selections. They continue to apply until you save changes. Requests to Google News are used only for the feeds marked **Via Google News**. Choose only **Direct feed** options to avoid Google News feed requests. Opening an article separately visits its website. **Turn off News** cancels pending loads, clears stories, forgets the list and disables news alerts. Enabling again starts with an empty selection.

## Secure Lock

Enable **Settings → Secure Lock** to require Mac authentication when the dashboard starts or unlocks. macOS confirms enabling and disabling. When enabled, **Lock Now** in the menu bar works even during an edit. The same action is available in Settings. Closing the window, Mac sleep and switching user accounts trigger locking by default. Switching apps and inactivity start off. Choose triggers independently and set inactivity to 1, 5, 15 or 30 minutes. Dashboard interactions reset the timer. Refreshes and alerts do not.

Choose **Unlock Themisto** or **Open Dashboard** to authenticate. You can retry after cancellation or quit. Locking an open window keeps unsent chat text and calendar edits in memory. Unsaved News and Calendar choices survive a lock if access and the available options stay the same. Unlocking leaves them unsaved. Changes to an appointment may require review. Loss of calendar access clears that draft. Closing, quitting, a crash or a WebKit restart can lose drafts. With locking on close disabled, reopening within the same process is possible until another trigger locks it.

Secure Lock protects the dashboard only. Enabled alerts continue, preferences remain on disk and the Mac stays unlocked. Use the Mac screen lock before leaving the computer.

## First use

- **Connect Calendar** asks macOS for full access. Tick the calendars you want and choose **Save selection**. Disconnecting forgets the selection and clears event details and edits. Reconnect, choose calendars again and save before events or clashes can appear. View day has a date chooser. Events appear in the Mac’s time zone. Open an event to edit it or confirm removal. Repeat options distinguish this occurrence and future occurrences where Calendar permits it. Use a disposable test calendar to check live writes before editing important events.
- **Set location** offers location permission or city search. Themisto sends coordinates rounded to two decimal places to [Open-Meteo](https://open-meteo.com/). The device position is held in memory. Choosing a city saves that choice locally. Click the temperature to see the next seven days.
- **Connect Mail** uses Apple Mail. Open Mail, then allow Automation for Themisto if prompted. Gmail and iCloud inboxes load independently. Choose a message to read its full plain text, or use **Open in Mail** for the original, replies and attachments. If an account is missing, check Mail’s account settings and use **Refresh accounts**. No email password is requested.
- **ChatGPT** has two routes. Click the bottom-right **ChatGPT** button to expand the conversation. Close it with the cross or Escape. **Settings → ChatGPT → Show ChatGPT button** controls its visibility. Closing the panel or hiding the button keeps the draft in this window. Choose **Open ChatGPT** for a separate conversation. With a draft, the button becomes **Copy and open ChatGPT**. Paste and send it in your chosen conversation. No thread synchronisation is assumed.
- **In-dashboard replies** require a Mac shortcut called **Themisto Chat**. Create it in Apple Shortcuts, accept Text as Shortcut Input, add **Use Model** with **Extension Model (ChatGPT)**, insert the Shortcut Input variable as the prompt, turn off Follow Up, and return the response using **Stop and Output**. Check **Settings → ChatGPT → Check shortcut**, then try a question and follow-up. This check confirms the name only. The shortcut receives the question and up to four prior exchanges from the current local chat. Use New chat to reset the local context. Apple Intelligence and extension availability, prompts, account history and usage limits depend on this Mac. See [Apple’s model instructions](https://support.apple.com/guide/shortcuts-mac/use-apple-intelligence-in-shortcuts-mchl91750563/mac) and [the command-line guide](https://support.apple.com/en-gb/guide/shortcuts-mac/apd455c82f02/mac).
- **Settings → Notifications and login** shows the macOS startup setting. Approve Themisto in Login Items if requested. Enable individual alerts to prompt for notification permission. Automatic checks run only while the Mac is awake. Calendar alerts need selected calendars. Rain alerts need a recent forecast. Launch at login is opt-in. Upgrades respect the macOS setting. A login launch uses the saved placement without opening the dashboard. Pausing alerts leaves dashboard refreshes enabled.

## Using the widgets

Swipe left with two fingers on a trackpad or drag sideways to the left. The next card moves into the centre. The cycle wraps after the last enabled card. Reverse the gesture to go back. With keyboard focus on the widgets, press Right to centre the next widget or Left for the previous one. Escape closes an open chat first, then restores the saved layout.

**Settings → Widgets and motion** lets you show, hide and reorder Schedule, Top stories, Email Inbox, Weather, Stock and Overview. Choose a starting widget and keep at least one enabled. The dashboard displays up to five enabled cards. On wide windows they form a row. On smaller windows the side cards stack. Click a side title to bring that widget to the centre. With six enabled, rotate to reach the remaining card. This screen also controls reduced motion, opacity and weather beside the clock. **Settings → Background** offers Nature, Silk and Contour. Nature keeps the landscape previously called Peak District. The clock shows seconds by default.

The date and time above the widgets follow your Mac’s clock. Click the date to centre Schedule on today. If Schedule is hidden, it appears for one visit without changing the saved layout. Choose a weekday to browse that day’s events. Click the heading inside Schedule for the full day view.

**Stock** starts with an empty watchlist on upgrade from v1.0.0. Centre Stock, choose **Add stock** and review the Google Finance connection prompt. Search by ticker in Google Finance, select a result and check the name and exchange. Click the bookmark icon (**Save this listing**) at the top right and confirm the ticker and exchange. You can save more than four listings on your Mac. Use **Watchlist** to add, switch or remove listings and disconnect Google Finance.

**Settings → Stock** controls widget zoom (50%) and expanded zoom (85%) separately. Both range from 35% to 125%. The side view uses widget zoom. During a carousel move, a temporary image of the page scales with the card. The live browser fades back in when the card settles. After you open Stock, its page stays connected as you rotate through the carousel. Locking, disconnecting, hiding Stock in Settings or closing the window ends that session.

The first four saved listings become shortcuts in order. Use the shortcut menus to replace or swap them. Matching ticker labels can represent different exchanges. Hover to check the exchange, or see it in Settings. **Restore first added** returns to automatic order.

Click a side ticker to centre Stock. The same shortcuts sit at the lower left of the focused card. Use the circular controls at the top right to reload, save or expand the page. Returning to Stock opens the last saved selection after consent. **Expand** gives the original page more space. Closing the panel returns to the card. Market coverage, currency, delays and trading hours depend on Google and the exchange. The app does not compute prices or guarantee real-time data.

For loading or verification issues, click the reload icon or **Open in Browser ↗**. Your browser may be signed in. Only supported Google Finance quote links can be saved. Keep any sign-in outside the dashboard.

**Locked view** shows the date, clock and **Unlock** over the same full-resolution artwork as the dashboard. The open padlock at the top right opens Secure Lock setup if needed. Once enabled, click it to lock immediately. Click the closed padlock or **Unlock** to authenticate. Locking closes the separate market browser. Use macOS authentication to return. Cancelling leaves the dashboard covered.

Click the temperature to the right of the clock to centre Weather from any widget. Click it again for more details. If you have no location, choose **Set city** to get started. When Weather is hidden, it stays for one visit. Navigate away to resume your usual cycle. Scroll horizontally through the next 24 hours and compare the daily rain chances and temperature ranges. Choose **More details** for visibility, peak UV, sunrise, sunset and refresh. A dash means the reading is unavailable. The forecast uses the city’s time zone.

Hiding a widget changes the layout only. Connected services can still refresh. Disconnect Mail or Calendar, remove the location or turn off News in Settings to stop those services. Filtering the inbox changes which messages are visible. It leaves all connected accounts available for refresh.

The briefing and headline ranking run locally. The [provider list](../THIRD_PARTY.md) explains which feeds use Google News. Themisto groups similar titles and considers lead placement, recency and distinct coverage. An identical headline does not add another vote. Ranking is approximate and publication times vary. Use **News sources** to check coverage. There is no paid news account or API key. Breaking alerts require coverage from at least three publishers and may miss developing stories.

## Privacy and recovery

The Mac window loads the bundled website with a private WebKit data store. Only the bundled main page can call the Mac services directly. If startup stalls for 12 seconds, choose **Try again**. If that fails, quit Themisto in the menu bar and reopen it from Applications.

The dashboard keeps settings in the macOS defaults domain `local.h0w4rdk.Themisto`. It does not save email bodies or chats. Calendar edits sync through the selected account. Your browser, providers and Apple services have their own retention rules. Forecast and news calls share in-memory caches. No private calendar or email content is added to chat automatically. Notifications use generic descriptions.

## Disable or uninstall

Turn off **Start Themisto when I log in**, then choose **Quit Themisto** from the menu bar star or the application menu. Move the installed copy of **Themisto.app** to the Bin. You can permanently clear the stable preferences with `defaults delete local.h0w4rdk.Themisto` after quitting. Remove Themisto Chat separately in Shortcuts if you created it solely for this dashboard. To revoke permissions, use System Settings → Privacy & Security. Uninstalling Themisto leaves Apple Mail, mail accounts, calendars and their data intact.
