# Privacy in Themisto

The dashboard runs on your Mac. You do not need a Themisto account. The app has no developer-operated backend, analytics SDK or automatic crash uploader. It does contact external services.

## What leaves the Mac

| Feature | Data and destination |
| --- | --- |
| News | News starts off with an empty selection. An upgrade keeps previously approved sources and leaves additions unchecked. Opening the local picker makes no request. Only **Save and fetch** permits the selected [publishers or Google News feeds](THIRD_PARTY.md) to refresh. Separately enabled news alerts can refresh those same feeds in the background. Providers receive normal network metadata, including your IP address. Opening an article launches its website. |
| Stock | After first-use consent, centring Stock loads the selected listing in an isolated browser. Google and its page resources can receive network metadata, including your IP address. Google sees searches, opened listings and interactions. No dashboard data is attached. Choose Watchlist → Disconnect Google Finance to stop automatic loading. Open in Browser uses your default browser and its existing account state. |
| Weather | City search sends the text you enter to Open-Meteo. Weather and news redirects are limited to the original HTTPS host and port. Forecast requests include coordinates rounded to two decimal places. This can still identify a neighbourhood. You can leave weather unconfigured. The top bar and Weather widget use the same forecast, including visibility, peak UV and daylight times. Opening the forecast uses the cached response. Hiding Weather leaves the location setting unchanged. |
| Calendar | EventKit requires full calendar access. The picker lists calendar names and sources. Only saved selections are used for events and clashes. Disconnecting forgets identifiers, events and drafts. Edits, deletions and changes to recurring events can sync through your provider and affect shared calendars. |
| Mail | Automation lets Themisto ask Apple Mail for matching accounts and inbox headers. Opening a message requests its text. The inbox filter affects display only. Mail handles account authentication and provider connections. |
| Media | Apple Music and Spotify are individually opt-in. The dashboard checks selected running players via Automation for playback state, track title, artist and repeat mode. It sends playback actions to the active player only. There is no audio capture, artwork download, browser monitoring or playback history database. A player can communicate with its own services. |
| Quick tools | Timers and the stopwatch stay in process memory until quit. The countdown can sound while locked. If enabled, a local timer notification contains no dashboard details and can appear while locked. While Display & sound is visible, Themisto reads built-in brightness, output volume and a temporary audio device identifier locally. It does not record audio, capture the screen, log levels or send these readings over the network. Moving a direct slider immediately changes the corresponding setting. Focus runs one of two fixed shortcuts. The brightness fallback passes a single fractional value to a fixed shortcut. Review any shortcut with a matching name, including its network actions. |
| Chat | Copy and open places your draft on the system clipboard. You choose where to paste it. Sending through **Themisto Chat** passes your question and up to four earlier exchanges to your shortcut. Check its actions and provider settings first. Themisto does not automatically attach your inbox or calendar. |

Apple, your browser, clipboard managers, shortcut actions and providers can have their own storage and sync behaviour.

## Local storage and access

- Themisto uses the same preferences domain as stable v1.0.0. Existing connections, approved news providers, alerts and Secure Lock settings can carry over. On new installations alerts and login are opt-in.
- Stock saves consent, ticker and exchange pairs, the selected pair, zoom levels and shortcut choices in local preferences. The stable watchlist starts empty on upgrade from v1.0.0. The separate browser uses a nonpersistent website store without the dashboard’s Mac service bridge. Themisto reads the listing identifier from the page URL when saving. It does not extract quotes. During carousel motion the dashboard briefly displays an in-memory image of the visible Finance page. Themisto discards it after the transition or on lock and does not save or transmit it. After the first visit, the page stays connected while cycling through widgets and can continue sending requests. Locking, closing the dashboard, disabling Stock or disconnecting removes the browser.
- The lock cover uses a full-resolution copy of the decorative wallpaper in memory and the Mac clock. It never takes a screenshot of the dashboard.
- macOS preferences hold appearance (including placement, seconds, ChatGPT button visibility and saved widget positions), selected calendar identifiers, connection flags, enabled news providers and media players, lock preferences, alert settings, notification deduplication records and a manually selected place. Device-derived coordinates are held in memory.
- The native window uses a nonpersistent WebKit store. The app keeps chat and message content in memory. Hiding the ChatGPT button preserves the current draft until the window closes. It caches inbox lists, news and forecasts in memory. Message bodies and chat transcripts are not written to a Themisto database.
- The bundled Mac dashboard uses a direct WebKit connection. There is no browser server. Quit the older app and close any old tabs during upgrade.
- Optional Secure Lock uses macOS authentication. Themisto receives the outcome. It does not store credentials or encrypt preferences. Drafts stay in memory while locked and are discarded when the window closes. Clipboard copies, completed actions and provider histories may outlive the window.
- Locking clears the playback panel and blocks new control requests. Already issued commands or shortcuts may finish. Disabling a media player clears current playback information and prevents new requests to it. Automation grants are managed separately by macOS.
- Login starts off on a new installation. Upgrades leave the system setting unchanged. Notification text is generic. Alerts can run while the window is closed or locked.
- Hiding a widget does not disconnect its service. Pausing alerts stops alert checks. Connected services can still refresh in an open dashboard. Turn off News to cancel pending loads, clear cached stories and saved providers and turn off news alerts. Disconnect Mail or Calendar and remove the weather location separately.

## Removing access

Turn off login and alerts in Settings and quit Themisto. Revoke permissions in macOS System Settings under Privacy & Security. Disconnecting a service in the app and revoking a system permission are separate actions. See [removal instructions](Documentation/Guide.md#disable-or-uninstall) to clear preferences. Removing the app does not undo changes already synced to a calendar.

Use fictional data for screenshots. Report sensitive issues [privately](SECURITY.md).
