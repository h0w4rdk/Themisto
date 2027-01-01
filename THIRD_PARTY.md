# Services and attribution

The [MIT licence](LICENSE) covers Themisto’s own software. Service terms, data licences and rights to third-party names and content remain separate.

## Weather and city search

[Open-Meteo](https://open-meteo.com/) provides the forecast under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Themisto rounds temperatures for display, converts timestamps to local labels, maps weather codes to icons and text, and calculates rain alerts. City search uses Open-Meteo’s [geocoding API](https://open-meteo.com/en/docs/geocoding-api) with place data from [GeoNames](https://www.geonames.org/).

The free hosted endpoint is for non-commercial use and has request limits. Check the [Open-Meteo terms](https://open-meteo.com/en/terms) before distributing a commercial build or running at scale. Arrange appropriate service access or replace the endpoint for that use.

## Headlines

Only selected feeds are requested after **Save and fetch**. Themisto shows the route beside every option.

- Direct RSS feeds include BBC News, BBC Manchester, Manchester Evening News, Daily Mail, NBC News, Financial Times, [The Guardian](https://www.theguardian.com/help/feeds) and [CNA Asia](https://www.channelnewsasia.com/rss). The Guardian and CNA describe personal, non-commercial RSS use.
- Publisher-specific Google News searches cover The Sun, CNN, Associated Press, NPR, The Japan Times, The Straits Times, South China Morning Post, Reuters, Al Jazeera, France 24, Bloomberg, CNBC, MarketWatch, ESPN, Sky Sports, Motorsport.com, The Verge, Ars Technica and TechCrunch.

Publishers retain rights in their content. The app groups headlines locally and links to the original reports. Access may require a subscription. Check the applicable provider terms before reusing feeds or republishing content.

## Integrations

Apple frameworks, Mail, Calendar, Shortcuts, Apple Music, Spotify and ChatGPT are separate products and services. Their own terms apply. The project does not include a model, a ChatGPT subscription or an Apple Shortcut. The playback integration uses the desktop players’ scripting interfaces. No tracks, cover art or player SDKs are bundled. The dashboard screenshot uses sample data and invented stories.

## Google Finance

Themisto opens the original [Google Finance](https://www.google.com/finance/) site in an isolated browser after consent. Google and its providers control availability, coverage, delays and data rights. The MIT licence covers no third-party data. Read the [Google Finance disclaimer](https://www.google.com/googlefinance/disclaimer/) and [Google brand guidance](https://about.google/brand-resource-center/guidance/). No affiliation or endorsement is claimed. The app uses an in-memory page image during carousel transitions. The watchlist stores ticker and exchange identifiers locally.
