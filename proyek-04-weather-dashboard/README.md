# Project 04 — Weather Dashboard (Cuaca Kita)

Cuaca Kita is a browser-based weather dashboard that shows current conditions and forecasts from Open-Meteo. Users can search for a city, pick one of the geocoding results, view the 24-hour and 7-day forecasts, or use the device location if permission is granted.

## Features

- City search through the Open-Meteo Geocoding API.
- Location selection list when search returns more than one result; the top result loads automatically.
- City name, administrative region, and country for search results.
- Current temperature, weather condition, humidity, wind speed, feels-like temperature, precipitation, observation time, and sunrise/sunset times.
- Hourly forecast for the next 24 hours starting from the current observation hour.
- Daily forecast up to 7 days, with minimum temperature, maximum temperature, and rain probability.
- Local SVG weather icons mapped from WMO weather codes.
- **Use my location** button with permission, timeout, and geolocation failure handling.
- **Reset** button to reload the initial location, Jakarta.
- Loading state, skeleton, specific error messages, and a retry button for retryable failures.
- Response validation so empty, broken, or incomplete data is never replaced with fabricated data.
- Responsive layout for desktop, tablet, and small screens.
- Keyboard navigation, `aria-live` for loading states, `role="alert"` for errors, and `prefers-reduced-motion` support.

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
  &current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day
  &hourly=temperature_2m,weather_code,precipitation_probability,is_day
  &daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max
  &timezone=auto
  &forecast_days=7
  &temperature_unit=celsius
  &wind_speed_unit=kmh
```

Requested and displayed units:

- Temperature: degrees Celsius (`°C`).
- Wind speed: kilometers per hour (`km/h`).
- Humidity: percent (`%`).
- Precipitation: millimeters (`mm`).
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

Weather and geocoding data come from [Open-Meteo](https://open-meteo.com/), through the [Geocoding API](https://open-meteo.com/en/docs/geocoding-api) and [Forecast API](https://open-meteo.com/en/docs). The app requires no API key and stores no weather or location history.

## Limitations and notes

- The app requires an internet connection to access Open-Meteo.
- Geolocation requires browser permission and is usually only available in a secure context (`https://` or `localhost`). If access is denied, users can search for a city manually.
- The Open-Meteo Geocoding API used here is name-based search, not reverse geocoding. Because of that, geolocation mode shows **"Current location"** with GPS coordinates instead of a city and country name. To see a city and country name, use city search.
- Weather forecasts are informational and not official weather warnings.
- Weather and geocoding data come from Open-Meteo. The app does not store weather or location history.
