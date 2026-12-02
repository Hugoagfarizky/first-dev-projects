# Project 04 — Weather Dashboard (Cuaca Kita)

Cuaca Kita is a browser-based weather dashboard that shows current conditions and forecasts from Open-Meteo. Users can search for a city, pick one of the geocoding results, view the 24-hour and 7-day forecasts, or use the device location if permission is granted.

## Features

- Compact above-the-fold layout so the current weather card is visible immediately on load, paired with a full-width unified search and saved-cities bar.
- **Live city autocomplete** through the Open-Meteo Geocoding API (debounced as you type ≥2 characters, with `ArrowUp`/`ArrowDown`/`Enter`/`Escape` keyboard navigation, auto-close on selection, and a close button).
- **Temperature & wind unit switcher (`°C` / `°F`)** that converts temperatures (`°C` ↔ `°F`) and wind speeds (`km/jam` ↔ `mph`) instantaneously across all panels without extra network requests, persisted in `localStorage`.
- **Saved / favorite cities & last-viewed location persistence** with quick-switch chips, save/unsave toggle on the current weather card, per-chip removal (pre-seeded with Jakarta, Bandung, and Yogyakarta on first visit, up to 8 cities), and automatic reload of your last viewed city (`localStorage`).
- **Practical 1-line weather advisory** summarizing actionable conditions (rain timing, thunderstorm risk, high UV, strong wind, or heat) directly from real forecast data.
- **Today's Details & Sun Path Arc**: semicircular daylight progress visual between sunrise and sunset, UV index with risk badge, precipitation, wind compass direction, surface pressure (`hPa`), and cloud cover (`%`).
- **Interactive 24-hour temperature & rain chart** built with pure SVG (smooth temperature curve + precipitation probability bars + interactive hover/focus/click readout synced to the scrollable hourly cards and prev/next buttons, with a clean circular keyboard focus halo).
- **Expandable 7-day forecast accordion** (`<details>`/`<summary>`) showing min/max temperature range bars and expanding to reveal daily total precipitation, max wind speed & dominant direction, max UV index, and sunrise/sunset times.
- Bespoke geometric SVG brand logo and local SVG weather icons mapped from WMO weather codes.
- **Use my location** button with permission/timeout handling, **Refresh** button for the active city, and **Jakarta** reset button.
- Loading state, skeleton, specific error messages, retry support, and strict response validation (never displays fabricated data).
- Responsive layout for desktop, tablet, and small screens, with keyboard navigation, `aria-live` updates, `role="alert"` for errors, and `prefers-reduced-motion` support.

## Tech stack and API

- HTML5
- CSS3
- Vanilla JavaScript (no framework or build tool)
- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api)
- [Open-Meteo Forecast API](https://open-meteo.com/en/docs)

### Geocoding endpoint

```text
GET https://geocoding-api.open-meteo.com/v1/search
  ?name=Bandung
  &count=5
  &language=id
  &format=json
```

The `name` parameter is filled from the user's keyword. The app uses up to five results, then shows a list if there is more than one.

### Forecast endpoint

```text
GET https://api.open-meteo.com/v1/forecast
  ?latitude=-6.2088
  &longitude=106.8456
  &current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover,is_day
  &hourly=temperature_2m,weather_code,precipitation_probability,uv_index,is_day
  &daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max,wind_direction_10m_dominant
  &timezone=auto
  &forecast_days=7
  &temperature_unit=celsius
  &wind_speed_unit=kmh
```

Requested and displayed units:

- Temperature: fetched in degrees Celsius (`°C`) and switchable in the UI between `°C` and `°F` (saved in `localStorage`).
- Wind speed: fetched in `km/h`, displayed with Indonesian compass direction, and automatically switches between `km/jam` (`°C` mode) and `mph` (`°F` mode).
- Humidity & cloud cover: percent (`%`).
- Surface pressure: hectopascals (`hPa`).
- Precipitation: millimeters (`mm`).
- UV index: numeric value paired with risk category badge (`Rendah`, `Sedang`, `Tinggi`, `Sangat tinggi`, `Ekstrem`).
- Time zone: automatically follows the location (`timezone=auto`), shown together with the time zone abbreviation from the API.

No API key required. The app only sends requests to the two Open-Meteo hosts above and uses no CDN, external fonts, analytics services, or additional frontend dependencies.

## Prerequisites

- A modern browser supporting JavaScript and `fetch`.
- An internet connection to access Open-Meteo.
- No API key, dependencies, or build process.

## Running

The app requires no installation, build, or API key.

1. Open the `proyek-04-weather-dashboard/` folder.
2. Open `index.html` directly in the browser, or run a local static server:

   ```bash
   cd proyek-04-weather-dashboard
   python -m http.server 8000
   ```

3. Open `http://localhost:8000` in the browser.

A local static server is recommended, especially for testing geolocation. Some browsers restrict geolocation on `file://` pages, although the page can still be opened directly. The app remains usable through city search without geolocation.

## Directory structure

```text
proyek-04-weather-dashboard/
├── index.html   # Page structure, search form, status panels, and SVG icon sprite
├── style.css    # Visual theme, weather cards, responsive layout, animations, and reduced motion
├── script.js    # API requests, response validation, search, geolocation, and rendering
└── README.md    # This project's documentation
```

No images or external assets. Weather icons are stored as an SVG sprite inside `index.html`.

## Short flow

1. On open, the app loads Jakarta weather as the initial location.
2. Search sends the keyword to the Geocoding API. The first result loads automatically and other results can be selected.
3. The selected coordinates are sent to the Forecast API with `timezone=auto`.
4. The response is validated before rendering. If the response is incomplete, empty, or fails, the app shows an error and never displays fabricated data.
5. The hourly forecast starts from the current observation hour. The daily forecast shows up to seven days.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Open the app and confirm Jakarta weather shows as the initial location.
2. Search a city, pick a geocoding result, then check the 24-hour and 7-day forecasts.
3. Try the **Use my location** button with permission granted, denied, and timed out.
4. Disconnect or block requests to check the error state and retry button.
5. Test the **Reset** button plus desktop and phone layouts.
6. Check keyboard navigation and `prefers-reduced-motion`.

This documentation update did not run browser or live API integration tests.

## Data source

Weather and geocoding data come from [Open-Meteo](https://open-meteo.com/), through the [Geocoding API](https://open-meteo.com/en/docs/geocoding-api) and [Forecast API](https://open-meteo.com/en/docs). The app requires no API key and stores only your unit preference (`cuaca-kita:unit`), saved favorite cities (`cuaca-kita:saved-cities`), and last viewed location (`cuaca-kita:last-location`) locally in browser `localStorage`.

## Limitations and notes

- The app requires an internet connection to access Open-Meteo.
- Geolocation requires browser permission and is usually only available in a secure context (`https://` or `localhost`). If access is denied, users can search for a city manually.
- The Open-Meteo Geocoding API used here is name-based search, not reverse geocoding. Because of that, geolocation mode shows **"Lokasi saat ini"** with GPS coordinates instead of a city and country name, and saving to favorites requires searching by city name.
- Weather forecasts are informational and not official weather warnings.
