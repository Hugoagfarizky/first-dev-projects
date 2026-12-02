(() => {
  "use strict";

  const GEOCODING_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
  const FORECAST_ENDPOINT = "https://api.open-meteo.com/v1/forecast";
  const STORAGE_UNIT_KEY = "cuaca-kita:unit";
  const STORAGE_SAVED_KEY = "cuaca-kita:saved-cities";
  const STORAGE_LAST_LOCATION_KEY = "cuaca-kita:last-location";
  const MAX_SAVED_CITIES = 8;
  const AUTOCOMPLETE_DELAY = 280;
  const KMH_TO_MPH = 0.621371;

  const DEFAULT_LOCATION = Object.freeze({
    id: "default-jakarta",
    name: "Jakarta",
    admin1: "DKI Jakarta",
    country: "Indonesia",
    latitude: -6.2088,
    longitude: 106.8456,
    timezone: "Asia/Jakarta",
  });

  const STARTER_SAVED_CITIES = Object.freeze([
    DEFAULT_LOCATION,
    Object.freeze({
      id: "starter-bandung",
      name: "Bandung",
      admin1: "Jawa Barat",
      country: "Indonesia",
      latitude: -6.9175,
      longitude: 107.6191,
      timezone: "Asia/Jakarta",
    }),
    Object.freeze({
      id: "starter-yogyakarta",
      name: "Yogyakarta",
      admin1: "DI Yogyakarta",
      country: "Indonesia",
      latitude: -7.7956,
      longitude: 110.3695,
      timezone: "Asia/Jakarta",
    }),
  ]);

  const REQUEST_TIMEOUT = 15000;
  const GEOLOCATION_TIMEOUT = 10000;
  const MAX_QUERY_LENGTH = 80;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const COMPASS_POINTS = [
    "Utara",
    "Timur Laut",
    "Timur",
    "Tenggara",
    "Selatan",
    "Barat Daya",
    "Barat",
    "Barat Laut",
  ];

  const WEATHER_CODES = {
    0: { label: "Cerah", icon: "clear" },
    1: { label: "Sebagian besar cerah", icon: "clear" },
    2: { label: "Berawan sebagian", icon: "partly" },
    3: { label: "Mendung", icon: "cloudy" },
    45: { label: "Berkabut", icon: "fog" },
    48: { label: "Kabut tebal", icon: "fog" },
    51: { label: "Gerimis ringan", icon: "drizzle" },
    53: { label: "Gerimis", icon: "drizzle" },
    55: { label: "Gerimis lebat", icon: "drizzle" },
    56: { label: "Gerimis beku ringan", icon: "drizzle" },
    57: { label: "Gerimis beku", icon: "drizzle" },
    61: { label: "Hujan ringan", icon: "rain" },
    63: { label: "Hujan", icon: "rain" },
    65: { label: "Hujan lebat", icon: "rain" },
    66: { label: "Hujan beku ringan", icon: "rain" },
    67: { label: "Hujan beku lebat", icon: "rain" },
    71: { label: "Salju ringan", icon: "snow" },
    73: { label: "Salju", icon: "snow" },
    75: { label: "Salju lebat", icon: "snow" },
    77: { label: "Butiran salju", icon: "snow" },
    80: { label: "Hujan lokal ringan", icon: "rain" },
    81: { label: "Hujan lokal", icon: "rain" },
    82: { label: "Hujan lokal lebat", icon: "rain" },
    85: { label: "Hujan salju ringan", icon: "snow" },
    86: { label: "Hujan salju lebat", icon: "snow" },
    95: { label: "Badai petir", icon: "thunder" },
    96: { label: "Badai petir dengan hujan es ringan", icon: "thunder" },
    99: { label: "Badai petir dengan hujan es lebat", icon: "thunder" },
  };

  const FALLBACK_WEATHER = { label: "Kondisi tidak diketahui", icon: "unknown" };

  const numberFormatter = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 1,
  });
  const intFormatter = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  });
  const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const weekdayFormatter = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "UTC",
  });
  const clockFormatter = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const el = {
    unitCButton: document.querySelector("#unit-c-button"),
    unitFButton: document.querySelector("#unit-f-button"),
    refreshWeatherButton: document.querySelector("#refresh-weather-button"),
    searchForm: document.querySelector("#search-form"),
    cityInput: document.querySelector("#city-input"),
    suggestSpinner: document.querySelector("#suggest-spinner"),
    searchButton: document.querySelector("#search-button"),
    searchError: document.querySelector("#search-error"),
    savedCitiesList: document.querySelector("#saved-cities-list"),
    savedEmpty: document.querySelector("#saved-empty"),
    searchResults: document.querySelector("#search-results"),
    searchResultsTitle: document.querySelector("#search-results-title"),
    searchResultsCount: document.querySelector("#search-results-count"),
    closeResultsButton: document.querySelector("#close-results-button"),
    searchResultsList: document.querySelector("#search-results-list"),
    loadingPanel: document.querySelector("#loading-panel"),
    loadingTitle: document.querySelector("#loading-title"),
    loadingMessage: document.querySelector("#loading-message"),
    errorPanel: document.querySelector("#error-panel"),
    errorTitle: document.querySelector("#error-title"),
    errorMessage: document.querySelector("#error-message"),
    retryButton: document.querySelector("#retry-button"),
    dashboard: document.querySelector("#dashboard"),
    currentCard: document.querySelector("#current-card"),
    locationName: document.querySelector("#location-name"),
    locationRegion: document.querySelector("#location-region"),
    saveCityButton: document.querySelector("#save-city-button"),
    saveCityLabel: document.querySelector("#save-city-label"),
    dayBadge: document.querySelector("#day-badge"),
    currentIcon: document.querySelector("#current-icon"),
    currentTemperature: document.querySelector("#current-temperature"),
    temperatureUnit: document.querySelector("#temperature-unit"),
    currentDescription: document.querySelector("#current-description"),
    observationTime: document.querySelector("#observation-time"),
    weatherInsightText: document.querySelector("#weather-insight-text"),
    feelsLike: document.querySelector("#feels-like"),
    humidity: document.querySelector("#humidity"),
    windSpeed: document.querySelector("#wind-speed"),
    sunArcStatus: document.querySelector("#sun-arc-status"),
    sunArcVisual: document.querySelector("#sun-arc-visual"),
    sunrise: document.querySelector("#sunrise"),
    sunset: document.querySelector("#sunset"),
    uvIndex: document.querySelector("#uv-index"),
    precipitation: document.querySelector("#precipitation"),
    pressure: document.querySelector("#pressure"),
    cloudCover: document.querySelector("#cloud-cover"),
    timezoneLabel: document.querySelector("#timezone-label"),
    updatedAt: document.querySelector("#updated-at"),
    chartReadout: document.querySelector("#chart-readout"),
    hourlyChart: document.querySelector("#hourly-chart"),
    hourlyList: document.querySelector("#hourly-list"),
    hourlyPrevButton: document.querySelector("#hourly-prev-button"),
    hourlyNextButton: document.querySelector("#hourly-next-button"),
    dailyList: document.querySelector("#daily-list"),
    srStatus: document.querySelector("#sr-status"),
    myLocationButton: document.querySelector("#my-location-button"),
    resetLocationButton: document.querySelector("#reset-location-button"),
  };

  const state = {
    loading: false,
    unit: "C",
    savedCities: [],
    currentLocation: null,
    currentWeather: null,
    selectedHourIndex: 0,
    retryAction: null,
    suggestResults: [],
    suggestHighlightIndex: -1,
    suggestTimer: null,
    suggestController: null,
  };

  class WeatherAppError extends Error {
    constructor(message) {
      super(message);
      this.name = "WeatherAppError";
    }
  }

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function isValidCoordinate(latitude, longitude) {
    return (
      isFiniteNumber(latitude) &&
      isFiniteNumber(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    );
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota or private-mode restrictions.
    }
  }

  function loadStoredUnit() {
    const raw = safeStorageGet(STORAGE_UNIT_KEY);
    return raw === "F" ? "F" : "C";
  }

  function loadStoredCities() {
    const raw = safeStorageGet(STORAGE_SAVED_KEY);
    if (raw === null) {
      return STARTER_SAVED_CITIES.map((city) => ({ ...city }));
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return STARTER_SAVED_CITIES.map((city) => ({ ...city }));
      }
      return parsed.map(normalizeLocation).filter(Boolean).slice(0, MAX_SAVED_CITIES);
    } catch {
      return STARTER_SAVED_CITIES.map((city) => ({ ...city }));
    }
  }

  function loadLastLocation() {
    const raw = safeStorageGet(STORAGE_LAST_LOCATION_KEY);
    if (!raw) return DEFAULT_LOCATION;
    try {
      const parsed = JSON.parse(raw);
      return normalizeLocation(parsed) || DEFAULT_LOCATION;
    } catch {
      return DEFAULT_LOCATION;
    }
  }

  function persistLastLocation(location) {
    if (!location || location.isCurrentLocation) return;
    safeStorageSet(
      STORAGE_LAST_LOCATION_KEY,
      JSON.stringify({
        id: location.id,
        name: location.name,
        admin1: location.admin1 || "",
        country: location.country || "",
        latitude: location.latitude,
        longitude: location.longitude,
        timezone: location.timezone || "",
      })
    );
  }

  function persistSavedCities() {
    safeStorageSet(STORAGE_SAVED_KEY, JSON.stringify(state.savedCities));
  }

  function locationMatches(a, b) {
    if (!a || !b) return false;
    if (a.id && b.id && a.id === b.id) return true;
    const sameCoords =
      Math.abs(a.latitude - b.latitude) < 0.08 && Math.abs(a.longitude - b.longitude) < 0.08;
    const sameName = a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
    return sameCoords && sameName;
  }

  function convertTemperature(celsius) {
    if (!isFiniteNumber(celsius)) return null;
    return state.unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  }

  function formatNumber(value) {
    if (!isFiniteNumber(value)) return "—";
    return numberFormatter.format(value);
  }

  function formatTemperature(celsius, { withUnit = false } = {}) {
    const converted = convertTemperature(celsius);
    if (!isFiniteNumber(converted)) return "—";
    const rounded = Math.round(converted);
    return withUnit ? `${rounded}°${state.unit}` : `${rounded}°`;
  }

  function windDirectionLabel(degrees) {
    if (!isFiniteNumber(degrees)) return "";
    const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
    return COMPASS_POINTS[index];
  }

  function formatWind(kmh, degrees = null) {
    if (!isFiniteNumber(kmh)) return "—";
    const speed = state.unit === "F" ? kmh * KMH_TO_MPH : kmh;
    const unit = state.unit === "F" ? "mph" : "km/jam";
    const dir = windDirectionLabel(degrees);
    return dir ? `${dir} · ${formatNumber(speed)} ${unit}` : `${formatNumber(speed)} ${unit}`;
  }

  function formatPrecipitation(value) {
    if (!isFiniteNumber(value)) return "—";
    return `${formatNumber(value)} mm`;
  }

  function formatProbability(value) {
    if (!isFiniteNumber(value)) return "—";
    return `${Math.round(value)}%`;
  }

  function formatPressure(hpa) {
    if (!isFiniteNumber(hpa)) return "—";
    return `${intFormatter.format(Math.round(hpa))} hPa`;
  }

  function formatCloudCover(percent) {
    if (!isFiniteNumber(percent)) return "—";
    return `${Math.round(percent)}%`;
  }

  function uvInfo(value) {
    if (!isFiniteNumber(value)) return null;
    const rounded = Math.round(value * 10) / 10;
    if (rounded < 3) return { value: formatNumber(rounded), label: "Rendah", cls: "is-low" };
    if (rounded < 6) return { value: formatNumber(rounded), label: "Sedang", cls: "is-mod" };
    if (rounded < 8) return { value: formatNumber(rounded), label: "Tinggi", cls: "is-high" };
    if (rounded < 11) {
      return { value: formatNumber(rounded), label: "Sangat tinggi", cls: "is-vhigh" };
    }
    return { value: formatNumber(rounded), label: "Ekstrem", cls: "is-vhigh" };
  }

  function formatDateParts(isoDate) {
    if (typeof isoDate !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
    if (
      date.getUTCFullYear() !== Number(match[1]) ||
      date.getUTCMonth() !== Number(match[2]) - 1 ||
      date.getUTCDate() !== Number(match[3])
    ) {
      return null;
    }
    return date;
  }

  function formatDayName(isoDate, index) {
    const date = formatDateParts(isoDate);
    if (!date) return "Hari";
    if (index === 0) return "Hari ini";
    if (index === 1) return "Besok";
    return weekdayFormatter.format(date);
  }

  function formatDateOnly(isoDate) {
    const date = formatDateParts(isoDate);
    return date ? shortDateFormatter.format(date) : "—";
  }

  function formatHour(isoDateTime) {
    if (typeof isoDateTime !== "string" || isoDateTime.length < 16) return "—";
    return isoDateTime.slice(11, 16).replace(":", ".");
  }

  function parseMinutesOfDay(isoDateTime) {
    if (typeof isoDateTime !== "string" || isoDateTime.length < 16) return null;
    const hours = Number(isoDateTime.slice(11, 13));
    const minutes = Number(isoDateTime.slice(14, 16));
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
    return hours * 60 + minutes;
  }

  function formatDurationMinutes(totalMinutes) {
    const clamped = Math.max(0, Math.round(totalMinutes));
    const hours = Math.floor(clamped / 60);
    const mins = clamped % 60;
    if (hours > 0 && mins > 0) return `${hours} jam ${mins} mnt`;
    if (hours > 0) return `${hours} jam`;
    return `${mins} mnt`;
  }

  function formatObservationTime(isoDateTime) {
    if (typeof isoDateTime !== "string") return "Waktu pengamatan belum tersedia.";
    const datePart = isoDateTime.slice(0, 10);
    const date = formatDateParts(datePart);
    if (!date) return "Waktu pengamatan belum tersedia.";
    const time = formatHour(isoDateTime);
    return `Waktu pengamatan: ${dateFormatter.format(date)} pukul ${time}.`;
  }

  function formatCoordinate(value, positive, negative) {
    if (!isFiniteNumber(value)) return "—";
    const direction = value >= 0 ? positive : negative;
    return `${Math.abs(value).toFixed(4).replace(".", ",")}° ${direction}`;
  }

  function formatRegion(location) {
    if (location.isCurrentLocation) {
      return `Koordinat GPS · ${formatCoordinate(location.latitude, "LU", "LS")}, ${formatCoordinate(
        location.longitude,
        "BT",
        "BB"
      )}`;
    }
    const parts = [location.admin1, location.country].filter(
      (part, index, list) => Boolean(part) && part !== location.name && list.indexOf(part) === index
    );
    return parts.length ? parts.join(" · ") : "Lokasi pilihan";
  }

  function weatherFor(code, isDay = true) {
    const weather = WEATHER_CODES[Number(code)] || FALLBACK_WEATHER;
    let icon = weather.icon;
    let theme = "cloudy-day";

    if (weather.icon === "clear") {
      icon = isDay ? "clear-day" : "clear-night";
      theme = isDay ? "clear-day" : "clear-night";
    } else if (weather.icon === "partly") {
      icon = isDay ? "partly-day" : "partly-night";
      theme = isDay ? "cloudy-day" : "cloudy-night";
    } else if (weather.icon === "cloudy") {
      icon = "cloudy";
      theme = isDay ? "cloudy-day" : "cloudy-night";
    } else if (weather.icon === "fog") {
      theme = "fog";
    } else if (weather.icon === "drizzle" || weather.icon === "rain") {
      theme = "rain";
    } else if (weather.icon === "snow") {
      theme = "snow";
    } else if (weather.icon === "thunder") {
      theme = "storm";
    }

    return { label: weather.label, icon, theme };
  }

  function normalizeLocation(result) {
    if (!result || typeof result !== "object") return null;
    const latitude = Number(result.latitude);
    const longitude = Number(result.longitude);
    if (!isValidCoordinate(latitude, longitude)) return null;
    const name = typeof result.name === "string" && result.name.trim() ? result.name.trim() : "Lokasi";
    return {
      id: result.id !== undefined && result.id !== null ? String(result.id) : `${latitude},${longitude}`,
      name,
      admin1: typeof result.admin1 === "string" ? result.admin1 : "",
      country: typeof result.country === "string" ? result.country : "",
      latitude,
      longitude,
      timezone: typeof result.timezone === "string" ? result.timezone : "",
    };
  }

  function parseGeocodingResults(payload) {
    if (!payload || typeof payload !== "object") {
      throw new WeatherAppError("Respons pencarian lokasi tidak valid. Coba lagi.");
    }
    if (payload.results === undefined || payload.results === null) return [];
    if (!Array.isArray(payload.results)) {
      throw new WeatherAppError("Respons pencarian lokasi tidak valid. Coba lagi.");
    }
    const results = payload.results.map(normalizeLocation).filter(Boolean).slice(0, 5);
    if (payload.results.length > 0 && results.length === 0) {
      throw new WeatherAppError("Hasil pencarian lokasi tidak lengkap. Coba kata kunci lain.");
    }
    return results;
  }

  function parseForecast(payload) {
    if (!payload || typeof payload !== "object" || !payload.current || !payload.hourly || !payload.daily) {
      throw new WeatherAppError("Respons layanan cuaca tidak valid. Coba lagi.");
    }

    const current = payload.current;
    if (
      typeof current.time !== "string" ||
      !isFiniteNumber(current.temperature_2m) ||
      !isFiniteNumber(current.relative_humidity_2m) ||
      !isFiniteNumber(current.wind_speed_10m) ||
      !isFiniteNumber(current.weather_code)
    ) {
      throw new WeatherAppError("Data cuaca saat ini tidak lengkap. Coba lagi.");
    }

    const hourly = buildHourlyForecast(payload.hourly, current.time);
    const daily = buildDailyForecast(payload.daily);
    if (!hourly.length || !daily.length) {
      throw new WeatherAppError("Prakiraan cuaca tidak lengkap. Coba lagi.");
    }

    const currentUv = isFiniteNumber(hourly[0]?.uvIndex) ? hourly[0].uvIndex : null;

    return {
      current: {
        time: current.time,
        temperature: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        apparentTemperature: isFiniteNumber(current.apparent_temperature)
          ? current.apparent_temperature
          : null,
        precipitation: isFiniteNumber(current.precipitation) ? current.precipitation : null,
        weatherCode: current.weather_code,
        windSpeed: current.wind_speed_10m,
        windDirection: isFiniteNumber(current.wind_direction_10m) ? current.wind_direction_10m : null,
        pressure: isFiniteNumber(current.surface_pressure) ? current.surface_pressure : null,
        cloudCover: isFiniteNumber(current.cloud_cover) ? current.cloud_cover : null,
        uvIndex: currentUv,
        isDay: Number(current.is_day) !== 0,
      },
      hourly,
      daily,
      timezone: typeof payload.timezone === "string" ? payload.timezone : "",
      timezoneAbbreviation:
        typeof payload.timezone_abbreviation === "string" ? payload.timezone_abbreviation : "",
    };
  }

  function buildHourlyForecast(hourly, currentTime) {
    if (!hourly || !Array.isArray(hourly.time)) return [];
    const times = hourly.time;
    const currentHour = typeof currentTime === "string" ? `${currentTime.slice(0, 13)}:00` : "";
    let start = times.findIndex((time) => typeof time === "string" && time >= currentHour);
    if (start < 0) {
      start = times.findIndex((time) => typeof time === "string" && time >= currentTime);
    }
    if (start < 0) start = 0;

    const items = [];
    for (let index = start; index < times.length && items.length < 24; index += 1) {
      const time = times[index];
      const temperature = hourly.temperature_2m?.[index];
      const code = hourly.weather_code?.[index];
      if (typeof time !== "string" || !isFiniteNumber(temperature) || !isFiniteNumber(code)) continue;
      items.push({
        time,
        temperature,
        weatherCode: code,
        precipitationProbability: isFiniteNumber(hourly.precipitation_probability?.[index])
          ? hourly.precipitation_probability[index]
          : null,
        uvIndex: isFiniteNumber(hourly.uv_index?.[index]) ? hourly.uv_index[index] : null,
        isDay: Number(hourly.is_day?.[index]) !== 0,
      });
    }
    return items;
  }

  function buildDailyForecast(daily) {
    if (!daily || !Array.isArray(daily.time)) return [];
    const items = [];
    for (let index = 0; index < daily.time.length && items.length < 7; index += 1) {
      const time = daily.time[index];
      const code = daily.weather_code?.[index];
      const max = daily.temperature_2m_max?.[index];
      const min = daily.temperature_2m_min?.[index];
      if (
        typeof time !== "string" ||
        !isFiniteNumber(code) ||
        !isFiniteNumber(max) ||
        !isFiniteNumber(min)
      ) {
        continue;
      }
      items.push({
        time,
        weatherCode: code,
        max,
        min,
        precipitationProbability: isFiniteNumber(daily.precipitation_probability_max?.[index])
          ? daily.precipitation_probability_max[index]
          : null,
        precipitationSum: isFiniteNumber(daily.precipitation_sum?.[index])
          ? daily.precipitation_sum[index]
          : null,
        uvIndexMax: isFiniteNumber(daily.uv_index_max?.[index]) ? daily.uv_index_max[index] : null,
        windSpeedMax: isFiniteNumber(daily.wind_speed_10m_max?.[index])
          ? daily.wind_speed_10m_max[index]
          : null,
        windDirectionDominant: isFiniteNumber(daily.wind_direction_10m_dominant?.[index])
          ? daily.wind_direction_10m_dominant[index]
          : null,
        sunrise: typeof daily.sunrise?.[index] === "string" ? daily.sunrise[index] : "",
        sunset: typeof daily.sunset?.[index] === "string" ? daily.sunset[index] : "",
      });
    }
    return items;
  }

  function buildGeocodingUrl(query) {
    const url = new URL(GEOCODING_ENDPOINT);
    url.search = new URLSearchParams({
      name: query,
      count: "5",
      language: "id",
      format: "json",
    }).toString();
    return url.toString();
  }

  function buildForecastUrl(location) {
    const url = new URL(FORECAST_ENDPOINT);
    url.search = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover,is_day",
      hourly: "temperature_2m,weather_code,precipitation_probability,uv_index,is_day",
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max,wind_direction_10m_dominant",
      timezone: "auto",
      forecast_days: "7",
      temperature_unit: "celsius",
      wind_speed_unit: "kmh",
    }).toString();
    return url.toString();
  }

  async function fetchJson(url, label, { signal: externalSignal } = {}) {
    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }

    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT);

    let response;
    try {
      response = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      if (externalSignal?.aborted) {
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }
      if (error && error.name === "AbortError" && timedOut) {
        throw new WeatherAppError(
          `Permintaan ${label.toLowerCase()} memakan waktu terlalu lama. Coba lagi.`
        );
      }
      if (error && error.name === "AbortError") {
        throw new WeatherAppError("Permintaan dibatalkan. Silakan coba lagi.");
      }
      throw new WeatherAppError(
        "Tidak dapat terhubung ke layanan cuaca. Periksa koneksi internet Anda, lalu coba lagi."
      );
    } finally {
      window.clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
    }

    if (!response.ok) {
      throw new WeatherAppError(
        `${label} gagal (HTTP ${response.status}). Coba lagi beberapa saat lagi.`
      );
    }

    try {
      return await response.json();
    } catch {
      throw new WeatherAppError(`Respons ${label.toLowerCase()} tidak valid. Coba lagi.`);
    }
  }

  function createSvgElement(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, String(value));
    }
    return node;
  }

  function createSpriteIcon(iconId, className = "", viewBox = "0 0 24 24") {
    const svg = createSvgElement("svg", {
      viewBox,
      "aria-hidden": "true",
      focusable: "false",
    });
    if (className) svg.setAttribute("class", className);
    svg.append(createSvgElement("use", { href: `#${iconId}` }));
    return svg;
  }

  function createWeatherIcon(iconName, className) {
    return createSpriteIcon(`icon-${iconName}`, className, "0 0 64 64");
  }

  function setRetryAction(action) {
    state.retryAction = typeof action === "function" ? action : null;
    el.retryButton.hidden = !state.retryAction;
  }

  function beginLoading(message) {
    state.loading = true;
    el.loadingPanel.hidden = false;
    el.errorPanel.hidden = true;
    el.dashboard.hidden = true;
    el.loadingTitle.textContent = "Memuat data cuaca...";
    el.loadingMessage.textContent = message;
    el.searchButton.disabled = true;
    el.myLocationButton.disabled = true;
    el.refreshWeatherButton.disabled = true;
    el.resetLocationButton.disabled = true;
    el.searchForm.setAttribute("aria-busy", "true");
    setRetryAction(null);
  }

  function updateLoadingMessage(message) {
    el.loadingMessage.textContent = message;
  }

  function finishLoading() {
    state.loading = false;
    el.loadingPanel.hidden = true;
    el.searchButton.disabled = false;
    el.myLocationButton.disabled = false;
    el.refreshWeatherButton.disabled = false;
    el.resetLocationButton.disabled = false;
    el.searchForm.setAttribute("aria-busy", "false");
  }

  function showError(message, retryAction = null) {
    el.loadingPanel.hidden = true;
    el.dashboard.hidden = true;
    el.errorMessage.textContent = message;
    el.errorPanel.hidden = false;
    setRetryAction(retryAction);
  }

  function showDashboard(location) {
    el.loadingPanel.hidden = true;
    el.errorPanel.hidden = true;
    el.dashboard.hidden = false;
    el.srStatus.textContent = `Cuaca untuk ${location.name} berhasil dimuat.`;
  }

  function showSearchError(message) {
    el.searchError.textContent = message;
    el.searchError.hidden = false;
    el.cityInput.setAttribute("aria-invalid", "true");
    el.cityInput.focus();
  }

  function clearSearchError() {
    el.searchError.textContent = "";
    el.searchError.hidden = true;
    el.cityInput.removeAttribute("aria-invalid");
  }

  function cancelPendingSuggest() {
    if (state.suggestTimer) {
      window.clearTimeout(state.suggestTimer);
      state.suggestTimer = null;
    }
    if (state.suggestController) {
      state.suggestController.abort();
      state.suggestController = null;
    }
    el.suggestSpinner.hidden = true;
  }

  function hideSearchResults() {
    state.suggestResults = [];
    state.suggestHighlightIndex = -1;
    el.searchResults.hidden = true;
    el.searchResultsList.replaceChildren();
    el.searchResultsCount.textContent = "";
    el.cityInput.setAttribute("aria-expanded", "false");
    el.cityInput.removeAttribute("aria-activedescendant");
  }

  /* Unit Switcher (°C / km/jam ↔ °F / mph) */
  function syncUnitButtons() {
    const isCelsius = state.unit === "C";
    el.unitCButton.classList.toggle("is-active", isCelsius);
    el.unitCButton.setAttribute("aria-pressed", String(isCelsius));
    el.unitFButton.classList.toggle("is-active", !isCelsius);
    el.unitFButton.setAttribute("aria-pressed", String(!isCelsius));
    el.temperatureUnit.textContent = `°${state.unit}`;
  }

  function setUnit(nextUnit) {
    const normalized = nextUnit === "F" ? "F" : "C";
    if (state.unit === normalized) return;
    state.unit = normalized;
    safeStorageSet(STORAGE_UNIT_KEY, normalized);
    syncUnitButtons();
    if (state.currentWeather && state.currentLocation) {
      renderWeather(state.currentWeather, state.currentLocation, { keepSelection: true });
      el.srStatus.textContent = `Satuan diubah ke ${
        normalized === "F" ? "Fahrenheit dan mph" : "Celsius dan km/jam"
      }.`;
    }
  }

  /* Saved / Favorite Cities */
  function isCurrentLocationSaved() {
    if (!state.currentLocation || state.currentLocation.isCurrentLocation) return false;
    return state.savedCities.some((city) => locationMatches(city, state.currentLocation));
  }

  function syncSaveButton() {
    const location = state.currentLocation;
    if (!location || location.isCurrentLocation) {
      el.saveCityButton.disabled = true;
      el.saveCityButton.classList.remove("is-saved");
      el.saveCityButton.setAttribute("aria-pressed", "false");
      el.saveCityButton.setAttribute("aria-label", "Cari nama kota untuk menyimpannya ke favorit");
      el.saveCityLabel.textContent = "GPS";
      el.saveCityButton.querySelector("use")?.setAttribute("href", "#icon-star");
      return;
    }

    const saved = isCurrentLocationSaved();
    el.saveCityButton.disabled = false;
    el.saveCityButton.classList.toggle("is-saved", saved);
    el.saveCityButton.setAttribute("aria-pressed", String(saved));
    el.saveCityButton.setAttribute(
      "aria-label",
      saved
        ? `Hapus ${location.name} dari kota tersimpan`
        : `Simpan ${location.name} ke kota tersimpan`
    );
    el.saveCityLabel.textContent = saved ? "Tersimpan" : "Simpan";
    el.saveCityButton
      .querySelector("use")
      ?.setAttribute("href", saved ? "#icon-star-filled" : "#icon-star");
  }

  function renderSavedCities() {
    el.savedCitiesList.replaceChildren();
    const hasCities = state.savedCities.length > 0;
    el.savedCitiesList.hidden = !hasCities;
    el.savedEmpty.hidden = hasCities;

    for (const city of state.savedCities) {
      const active = locationMatches(city, state.currentLocation);
      const item = document.createElement("li");
      item.className = `saved-chip${active ? " is-active" : ""}`;

      const selectButton = document.createElement("button");
      selectButton.type = "button";
      selectButton.className = "saved-chip-select";
      selectButton.setAttribute("aria-pressed", String(active));

      const nameSpan = document.createElement("span");
      nameSpan.textContent = city.name;
      selectButton.append(nameSpan);

      if (city.country && city.country !== "Indonesia") {
        const subSpan = document.createElement("span");
        subSpan.className = "saved-chip-sub";
        subSpan.textContent = city.country;
        selectButton.append(subSpan);
      }

      selectButton.addEventListener("click", () => {
        if (state.loading) return;
        cancelPendingSuggest();
        clearSearchError();
        hideSearchResults();
        el.cityInput.value = "";
        loadForecastFor(city, { message: `Mengambil data cuaca untuk ${city.name}...` });
      });

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "saved-chip-remove";
      removeButton.setAttribute("aria-label", `Hapus ${city.name} dari kota tersimpan`);
      removeButton.append(createSpriteIcon("icon-close"));
      removeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        removeSavedCity(city);
      });

      item.append(selectButton, removeButton);
      el.savedCitiesList.append(item);
    }

    syncSaveButton();
  }

  function removeSavedCity(targetCity) {
    state.savedCities = state.savedCities.filter((city) => !locationMatches(city, targetCity));
    persistSavedCities();
    renderSavedCities();
    el.srStatus.textContent = `${targetCity.name} dihapus dari kota tersimpan.`;
  }

  function toggleSaveCurrentCity() {
    const location = state.currentLocation;
    if (!location || location.isCurrentLocation) return;

    const alreadySaved = isCurrentLocationSaved();
    if (alreadySaved) {
      removeSavedCity(location);
      return;
    }

    const entry = {
      id: location.id,
      name: location.name,
      admin1: location.admin1 || "",
      country: location.country || "",
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone || "",
    };

    state.savedCities = [entry, ...state.savedCities.filter((c) => !locationMatches(c, entry))].slice(
      0,
      MAX_SAVED_CITIES
    );
    persistSavedCities();
    renderSavedCities();
    el.srStatus.textContent = `${location.name} disimpan ke daftar kota favorit.`;
  }

  /* Live Autocomplete & Search Results */
  function syncHighlightState() {
    const buttons = el.searchResultsList.querySelectorAll(".result-button");
    buttons.forEach((button, index) => {
      const highlighted = index === state.suggestHighlightIndex;
      button.classList.toggle("is-highlighted", highlighted);
      button.setAttribute("aria-selected", String(highlighted));
      if (highlighted) {
        el.cityInput.setAttribute("aria-activedescendant", button.id);
        button.scrollIntoView({ block: "nearest" });
      }
    });
    if (state.suggestHighlightIndex < 0) {
      el.cityInput.removeAttribute("aria-activedescendant");
    }
  }

  function selectSuggestedLocation(location) {
    if (state.loading) return;
    cancelPendingSuggest();
    clearSearchError();
    hideSearchResults();
    el.cityInput.value = "";
    loadForecastFor(location, {
      message: `Mengambil data cuaca untuk ${location.name}...`,
    });
  }

  function renderSearchResults(results, { title = "Pilih lokasi yang sesuai" } = {}) {
    el.searchResultsList.replaceChildren();
    state.suggestResults = results;
    state.suggestHighlightIndex = -1;

    if (!results.length) {
      hideSearchResults();
      return;
    }

    el.searchResultsTitle.textContent = title;
    el.searchResultsCount.textContent = `${results.length} hasil`;

    results.forEach((location, index) => {
      const item = document.createElement("li");
      item.setAttribute("role", "presentation");
      const button = document.createElement("button");
      button.type = "button";
      button.id = `search-option-${index}`;
      button.className = "result-button";
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", "false");
      button.dataset.locationId = location.id;
      const isActive = locationMatches(location, state.currentLocation);
      button.classList.toggle("is-active", isActive);

      const copy = document.createElement("span");
      copy.className = "result-copy";
      const name = document.createElement("strong");
      name.className = "result-name";
      name.textContent = location.name;
      const region = document.createElement("span");
      region.className = "result-region";
      region.textContent = formatRegion(location);
      copy.append(name, region);

      const mark = document.createElement("span");
      mark.className = "result-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = isActive ? "Aktif" : "Pilih";

      button.append(copy, mark);
      button.addEventListener("click", () => selectSuggestedLocation(location));
      button.addEventListener("mouseenter", () => {
        state.suggestHighlightIndex = index;
        syncHighlightState();
      });

      item.append(button);
      el.searchResultsList.append(item);
    });

    el.searchResults.hidden = false;
    el.cityInput.setAttribute("aria-expanded", "true");
  }

  async function fetchAutocompleteSuggestions(query) {
    cancelPendingSuggest();
    const controller = new AbortController();
    state.suggestController = controller;
    el.suggestSpinner.hidden = false;

    try {
      const payload = await fetchJson(buildGeocodingUrl(query), "Saran lokasi", {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const results = parseGeocodingResults(payload);
      if (el.cityInput.value.trim() !== query) return;
      if (results.length) {
        renderSearchResults(results, { title: "Saran lokasi" });
      } else {
        hideSearchResults();
      }
    } catch {
      // Ignore autocomplete network or abort errors silently; submit handles full errors.
    } finally {
      if (state.suggestController === controller) {
        state.suggestController = null;
        el.suggestSpinner.hidden = true;
      }
    }
  }

  /* Practical 1-Line Weather Advisory */
  function buildWeatherInsight(weather) {
    const current = weather.current;
    const nextSix = weather.hourly.slice(0, 6);
    const currentInfo = weatherFor(current.weatherCode, current.isDay);

    const stormHour = nextSix.find((h) => [95, 96, 99].includes(Number(h.weatherCode)));
    if (stormHour || currentInfo.icon === "thunder") {
      return "Potensi badai petir dalam beberapa jam ke depan — utamakan aktivitas di dalam ruangan.";
    }

    if (currentInfo.icon === "rain" || currentInfo.icon === "drizzle") {
      const clearingHour = nextSix.find(
        (h, idx) =>
          idx > 0 &&
          isFiniteNumber(h.precipitationProbability) &&
          h.precipitationProbability < 35 &&
          !["rain", "drizzle", "thunder"].includes(weatherFor(h.weatherCode, h.isDay).icon)
      );
      if (clearingHour) {
        return `Hujan turun saat ini — siapkan payung, diperkirakan mereda sekitar pukul ${formatHour(
          clearingHour.time
        )}.`;
      }
      return "Hujan sedang berlangsung — bawa payung atau jas hujan sebelum bepergian.";
    }

    const highRainHour = nextSix.find(
      (h) => isFiniteNumber(h.precipitationProbability) && h.precipitationProbability >= 60
    );
    if (highRainHour) {
      return `Peluang hujan tinggi (${Math.round(
        highRainHour.precipitationProbability
      )}%) sekitar pukul ${formatHour(highRainHour.time)} — sebaiknya siapkan payung.`;
    }

    if (current.isDay && isFiniteNumber(current.uvIndex) && current.uvIndex >= 6) {
      return `Indeks UV ${formatNumber(
        Math.round(current.uvIndex * 10) / 10
      )} (tinggi) — gunakan tabir surya atau pelindung kepala saat di luar.`;
    }

    if (isFiniteNumber(current.windSpeed) && current.windSpeed >= 30) {
      return "Angin bertiup cukup kencang — berhati-hati saat berkendara atau berada di ruang terbuka.";
    }

    if (isFiniteNumber(current.apparentTemperature) && current.apparentTemperature >= 36) {
      return "Udara terasa cukup terik dan lembap — jaga hidrasi dan hindari paparan langsung terlalu lama.";
    }

    if (isFiniteNumber(current.temperature) && current.temperature <= 14) {
      return "Udara terasa sejuk — kenakan jaket atau pakaian hangat bila beraktivitas di luar.";
    }

    return current.isDay
      ? "Cuaca relatif bersahabat untuk aktivitas luar hingga beberapa jam ke depan."
      : "Malam cenderung tenang — kondisi langit relatif stabil hingga dini hari.";
  }

  /* Daylight Sun Path SVG Arc */
  function renderSunArc(currentTime, sunrise, sunset) {
    el.sunArcVisual.replaceChildren();
    const nowMin = parseMinutesOfDay(currentTime);
    const riseMin = parseMinutesOfDay(sunrise);
    const setMin = parseMinutesOfDay(sunset);

    let progress = null;
    let statusText = "Data tidak tersedia";

    if (nowMin !== null && riseMin !== null && setMin !== null && setMin > riseMin) {
      if (nowMin < riseMin) {
        progress = 0;
        statusText = `Terbit ${formatDurationMinutes(riseMin - nowMin)} lagi`;
      } else if (nowMin > setMin) {
        progress = 1;
        statusText = "Matahari sudah terbenam";
      } else {
        progress = (nowMin - riseMin) / (setMin - riseMin);
        statusText = `Sisa ${formatDurationMinutes(setMin - nowMin)} siang`;
      }
    }

    el.sunArcStatus.textContent = statusText;

    const svg = createSvgElement("svg", {
      class: "sun-arc-svg",
      viewBox: "0 0 220 70",
      "aria-hidden": "true",
    });

    const cx = 110;
    const cy = 60;
    const rx = 90;
    const ry = 48;

    // Horizon baseline
    svg.append(
      createSvgElement("line", {
        x1: "12",
        y1: String(cy),
        x2: "208",
        y2: String(cy),
        stroke: "#d8dfd9",
        "stroke-width": "1.4",
        "stroke-linecap": "round",
      })
    );

    // Full dashed semicircle track
    svg.append(
      createSvgElement("path", {
        d: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`,
        fill: "none",
        stroke: "#d3dbd5",
        "stroke-width": "2",
        "stroke-dasharray": "4 4",
      })
    );

    // Horizon endpoint ticks
    svg.append(
      createSvgElement("circle", { cx: String(cx - rx), cy: String(cy), r: "2.6", fill: "#b8c7be" }),
      createSvgElement("circle", { cx: String(cx + rx), cy: String(cy), r: "2.6", fill: "#b8c7be" })
    );

    if (progress !== null) {
      const clamped = Math.max(0, Math.min(1, progress));
      const angle = Math.PI * (1 - clamped);
      const sunX = cx + rx * Math.cos(angle);
      const sunY = cy - ry * Math.sin(angle);

      if (clamped > 0.01) {
        const progressArc = createSvgElement("path", {
          d: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 1 ${sunX.toFixed(1)} ${sunY.toFixed(1)}`,
          fill: "none",
          stroke: "#d99a2b",
          "stroke-width": "2.6",
          "stroke-linecap": "round",
        });
        svg.append(progressArc);
      }

      const isDaylight = progress > 0 && progress < 1;
      if (isDaylight) {
        svg.append(
          createSvgElement("circle", {
            cx: sunX.toFixed(1),
            cy: sunY.toFixed(1),
            r: "9.5",
            fill: "rgba(217, 154, 43, 0.22)",
          }),
          createSvgElement("circle", {
            cx: sunX.toFixed(1),
            cy: sunY.toFixed(1),
            r: "5",
            fill: "#e5a632",
            stroke: "#fffdf8",
            "stroke-width": "2",
          })
        );
      } else {
        svg.append(
          createSvgElement("circle", {
            cx: sunX.toFixed(1),
            cy: sunY.toFixed(1),
            r: "4",
            fill: "#586b67",
            stroke: "#fffdf8",
            "stroke-width": "1.6",
          })
        );
      }
    }

    el.sunArcVisual.append(svg);
  }

  /* 24-Hour Interactive Temperature & Rain SVG Chart */
  function buildSmoothPath(points) {
    if (!points.length) return "";
    if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(
        1
      )}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return path;
  }

  function renderChartReadout(hourly, index) {
    const hour = hourly[index];
    if (!hour) {
      el.chartReadout.replaceChildren();
      return;
    }
    const weather = weatherFor(hour.weatherCode, hour.isDay);
    const timeLabel = index === 0 ? "Sekarang" : `Pukul ${formatHour(hour.time)}`;

    const main = document.createElement("div");
    main.className = "readout-main";

    const timeBadge = document.createElement("span");
    timeBadge.className = "readout-time";
    timeBadge.textContent = timeLabel;

    const tempSpan = document.createElement("span");
    tempSpan.className = "readout-temp";
    tempSpan.textContent = formatTemperature(hour.temperature, { withUnit: true });

    const descSpan = document.createElement("span");
    descSpan.className = "readout-desc";
    descSpan.textContent = weather.label;

    const rainSpan = document.createElement("span");
    rainSpan.className = "readout-rain";
    rainSpan.append(
      createSpriteIcon("icon-droplet"),
      document.createTextNode(
        hour.precipitationProbability === null
          ? "Hujan —"
          : `Hujan ${formatProbability(hour.precipitationProbability)}`
      )
    );

    main.append(timeBadge, tempSpan, descSpan, rainSpan);

    const hint = document.createElement("span");
    hint.className = "readout-hint";
    hint.textContent = "Arahkan atau klik titik jam untuk detail";

    el.chartReadout.replaceChildren(main, hint);
  }

  function selectHour(index, { scrollCard = false } = {}) {
    const hourly = state.currentWeather?.hourly;
    if (!hourly || index < 0 || index >= hourly.length) return;
    state.selectedHourIndex = index;

    renderChartReadout(hourly, index);

    const svg = el.hourlyChart.querySelector("svg");
    if (svg) {
      const cursorLine = svg.querySelector(".chart-cursor-line");
      const activePoint = svg.querySelector(`.chart-point-group[data-index="${index}"]`);
      if (cursorLine && activePoint) {
        cursorLine.setAttribute("x1", activePoint.dataset.x);
        cursorLine.setAttribute("x2", activePoint.dataset.x);
      }

      for (const bar of svg.querySelectorAll(".chart-rain-bar")) {
        bar.classList.toggle("is-active", Number(bar.dataset.index) === index);
      }
      for (const dot of svg.querySelectorAll(".chart-point-dot")) {
        const isActive = Number(dot.dataset.index) === index;
        dot.classList.toggle("is-active", isActive);
        dot.setAttribute("r", isActive ? "5.2" : "3.1");
      }
      for (const label of svg.querySelectorAll(".chart-point-label")) {
        label.style.opacity = Number(label.dataset.index) === index ? "1" : "0";
      }
    }

    const cards = el.hourlyList.querySelectorAll(".hour-card");
    cards.forEach((card, cardIndex) => {
      card.classList.toggle("is-selected", cardIndex === index);
    });

    if (scrollCard && cards[index]) {
      const card = cards[index];
      const targetLeft = Math.max(
        0,
        card.offsetLeft - (el.hourlyList.clientWidth - card.clientWidth) / 2
      );
      el.hourlyList.scrollTo({ left: targetLeft, behavior: "smooth" });
    }
  }

  function renderHourlyChart(hourly) {
    el.hourlyChart.replaceChildren();
    if (!hourly.length) return;

    const width = 920;
    const height = 176;
    const padLeft = 40;
    const padRight = 18;
    const padTop = 26;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baselineY = padTop + plotH;

    const temps = hourly.map((h) => convertTemperature(h.temperature));
    const minTempRaw = Math.min(...temps);
    const maxTempRaw = Math.max(...temps);
    const padding = Math.max(1.5, (maxTempRaw - minTempRaw) * 0.18);
    const minTemp = minTempRaw - padding;
    const maxTemp = maxTempRaw + padding;
    const tempSpan = Math.max(1, maxTemp - minTemp);

    const stepX = hourly.length > 1 ? plotW / (hourly.length - 1) : 0;
    const points = hourly.map((hour, index) => {
      const tempVal = temps[index];
      const x = padLeft + index * stepX;
      const ratio = (tempVal - minTemp) / tempSpan;
      const y = padTop + (1 - ratio) * plotH;
      return {
        index,
        x,
        y,
        temp: tempVal,
        rain: isFiniteNumber(hour.precipitationProbability) ? hour.precipitationProbability : 0,
        hour,
      };
    });

    const svg = createSvgElement("svg", {
      class: "weather-chart-svg",
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": `Grafik tren suhu (${state.unit === "F" ? "Fahrenheit" : "Celsius"}) dan peluang hujan 24 jam ke depan`,
    });

    const defs = createSvgElement("defs");
    const strokeGrad = createSvgElement("linearGradient", {
      id: "chart-temp-stroke",
      x1: "0%",
      y1: "0%",
      x2: "100%",
      y2: "0%",
    });
    strokeGrad.append(
      createSvgElement("stop", { offset: "0%", "stop-color": "#2f7797" }),
      createSvgElement("stop", { offset: "52%", "stop-color": "#175c4f" }),
      createSvgElement("stop", { offset: "100%", "stop-color": "#d99a2b" })
    );

    const areaGrad = createSvgElement("linearGradient", {
      id: "chart-temp-fill",
      x1: "0%",
      y1: "0%",
      x2: "0%",
      y2: "100%",
    });
    areaGrad.append(
      createSvgElement("stop", { offset: "0%", "stop-color": "#d99a2b", "stop-opacity": "0.22" }),
      createSvgElement("stop", { offset: "65%", "stop-color": "#175c4f", "stop-opacity": "0.07" }),
      createSvgElement("stop", { offset: "100%", "stop-color": "#175c4f", "stop-opacity": "0" })
    );

    defs.append(strokeGrad, areaGrad);
    svg.append(defs);

    const gridLevels = [
      { y: padTop, label: `${Math.round(maxTempRaw)}°` },
      { y: padTop + plotH / 2, label: `${Math.round((maxTempRaw + minTempRaw) / 2)}°` },
      { y: baselineY, label: `${Math.round(minTempRaw)}°` },
    ];
    for (const level of gridLevels) {
      svg.append(
        createSvgElement("line", {
          class: "chart-grid-line",
          x1: padLeft,
          y1: level.y.toFixed(1),
          x2: width - padRight,
          y2: level.y.toFixed(1),
        })
      );
      const axisText = createSvgElement("text", {
        class: "chart-axis-label",
        x: padLeft - 8,
        y: (level.y + 3.5).toFixed(1),
        "text-anchor": "end",
      });
      axisText.textContent = level.label;
      svg.append(axisText);
    }

    const maxBarHeight = plotH * 0.56;
    const barWidth = Math.max(8, Math.min(18, stepX * 0.44));
    const rainGroup = createSvgElement("g", { class: "chart-rain-group" });
    for (const pt of points) {
      const rainHeight = Math.max(pt.rain > 0 ? 3 : 0, (pt.rain / 100) * maxBarHeight);
      if (rainHeight > 0) {
        rainGroup.append(
          createSvgElement("rect", {
            class: "chart-rain-bar",
            "data-index": pt.index,
            x: (pt.x - barWidth / 2).toFixed(1),
            y: (baselineY - rainHeight).toFixed(1),
            width: barWidth.toFixed(1),
            height: rainHeight.toFixed(1),
            rx: "3.5",
          })
        );
      }
    }
    svg.append(rainGroup);

    const linePath = buildSmoothPath(points);
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(
      1
    )} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

    svg.append(
      createSvgElement("path", {
        class: "chart-temp-area",
        d: areaPath,
        fill: "url(#chart-temp-fill)",
      }),
      createSvgElement("path", {
        class: "chart-temp-line",
        d: linePath,
        stroke: "url(#chart-temp-stroke)",
      })
    );

    const initialIndex = Math.min(state.selectedHourIndex, points.length - 1);
    const cursorLine = createSvgElement("line", {
      class: "chart-cursor-line",
      x1: points[initialIndex].x.toFixed(1),
      y1: padTop - 4,
      x2: points[initialIndex].x.toFixed(1),
      y2: baselineY,
    });
    svg.append(cursorLine);

    for (const pt of points) {
      if (pt.index % 3 !== 0 && pt.index !== points.length - 1) continue;
      const label = createSvgElement("text", {
        class: "chart-axis-label",
        x: pt.x.toFixed(1),
        y: height - 6,
        "text-anchor": pt.index === 0 ? "start" : pt.index === points.length - 1 ? "end" : "middle",
      });
      label.textContent = pt.index === 0 ? "Skrg" : formatHour(pt.hour.time);
      svg.append(label);
    }

    const hitWidth = Math.max(18, stepX || 32);
    for (const pt of points) {
      const weather = weatherFor(pt.hour.weatherCode, pt.hour.isDay);
      const group = createSvgElement("g", {
        class: "chart-point-group",
        "data-index": pt.index,
        "data-x": pt.x.toFixed(1),
        tabindex: "0",
        role: "button",
        "aria-label": `${pt.index === 0 ? "Sekarang" : formatHour(pt.hour.time)}, ${
          weather.label
        }, ${formatTemperature(pt.hour.temperature, { withUnit: true })}, peluang hujan ${formatProbability(
          pt.hour.precipitationProbability
        )}`,
      });

      const focusRing = createSvgElement("circle", {
        class: "chart-point-focus-ring",
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: "9.5",
      });

      const dot = createSvgElement("circle", {
        class: "chart-point-dot",
        "data-index": pt.index,
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: "3.1",
      });

      const tempLabel = createSvgElement("text", {
        class: "chart-point-label",
        "data-index": pt.index,
        x: pt.x.toFixed(1),
        y: Math.max(13, pt.y - 11).toFixed(1),
      });
      tempLabel.textContent = formatTemperature(pt.hour.temperature);
      tempLabel.style.opacity = "0";

      const hitRect = createSvgElement("rect", {
        class: "chart-point-hit",
        x: Math.max(0, pt.x - hitWidth / 2).toFixed(1),
        y: "0",
        width: hitWidth.toFixed(1),
        height: String(height - 14),
      });

      group.addEventListener("mouseenter", () => selectHour(pt.index));
      group.addEventListener("focus", () => selectHour(pt.index));
      group.addEventListener("click", () => selectHour(pt.index, { scrollCard: true }));
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectHour(pt.index, { scrollCard: true });
        }
      });

      group.append(focusRing, dot, tempLabel, hitRect);
      svg.append(group);
    }

    el.hourlyChart.append(svg);
    selectHour(initialIndex);
  }

  function updateHourlyScrollButtons() {
    if (!el.hourlyPrevButton || !el.hourlyNextButton) return;
    const maxScroll = el.hourlyList.scrollWidth - el.hourlyList.clientWidth;
    el.hourlyPrevButton.disabled = el.hourlyList.scrollLeft <= 4;
    el.hourlyNextButton.disabled = maxScroll <= 4 || el.hourlyList.scrollLeft >= maxScroll - 4;
  }

  function renderCurrentIcon(weather) {
    el.currentIcon.replaceChildren(createWeatherIcon(weather.icon, "current-icon-svg"));
  }

  function renderUvElement(container, uvValue) {
    container.replaceChildren();
    const info = uvInfo(uvValue);
    if (!info) {
      container.textContent = "—";
      return;
    }
    const valSpan = document.createElement("span");
    valSpan.textContent = info.value;
    const badge = document.createElement("span");
    badge.className = `uv-badge ${info.cls}`;
    badge.textContent = info.label;
    container.append(valSpan, badge);
  }

  function renderWeather(weather, location, { keepSelection = false } = {}) {
    if (!keepSelection) {
      state.selectedHourIndex = 0;
    }

    const currentInfo = weatherFor(weather.current.weatherCode, weather.current.isDay);
    el.currentCard.dataset.theme = currentInfo.theme;
    el.locationName.textContent = location.name;
    el.locationRegion.textContent = formatRegion(location);
    el.dayBadge.textContent = weather.current.isDay ? "Siang" : "Malam";
    renderCurrentIcon(currentInfo);

    const convertedCurrent = convertTemperature(weather.current.temperature);
    el.currentTemperature.textContent = formatNumber(Math.round(convertedCurrent));
    el.temperatureUnit.textContent = `°${state.unit}`;

    el.currentDescription.textContent = currentInfo.label;
    el.observationTime.textContent = formatObservationTime(weather.current.time);
    el.weatherInsightText.textContent = buildWeatherInsight(weather);

    el.feelsLike.textContent = formatTemperature(weather.current.apparentTemperature, {
      withUnit: true,
    });
    el.humidity.textContent = `${Math.round(weather.current.humidity)}%`;
    el.windSpeed.textContent = formatWind(weather.current.windSpeed, weather.current.windDirection);

    const today = weather.daily[0];
    el.sunrise.textContent = today ? formatHour(today.sunrise) : "—";
    el.sunset.textContent = today ? formatHour(today.sunset) : "—";
    renderSunArc(weather.current.time, today?.sunrise, today?.sunset);

    renderUvElement(el.uvIndex, weather.current.uvIndex);
    el.precipitation.textContent = formatPrecipitation(weather.current.precipitation);
    el.pressure.textContent = formatPressure(weather.current.pressure);
    el.cloudCover.textContent = formatCloudCover(weather.current.cloudCover);

    const timezone = [weather.timezone, weather.timezoneAbbreviation].filter(Boolean).join(" · ");
    el.timezoneLabel.textContent = timezone || "Waktu setempat";
    el.updatedAt.textContent = `Diperbarui pukul ${clockFormatter
      .format(new Date())
      .replace(":", ".")} waktu perangkat.`;

    renderHourly(weather.hourly);
    renderHourlyChart(weather.hourly);
    renderDaily(weather.daily);
    renderSavedCities();
    document.title = `Cuaca ${location.name} (${formatTemperature(weather.current.temperature, {
      withUnit: true,
    })}) — Cuaca Kita`;
    window.requestAnimationFrame(updateHourlyScrollButtons);
  }

  function renderHourly(hourly) {
    el.hourlyList.replaceChildren();
    hourly.forEach((hour, index) => {
      const weather = weatherFor(hour.weatherCode, hour.isDay);
      const item = document.createElement("li");
      item.className = `hour-card${index === 0 ? " is-now" : ""}`;
      const probability = hour.precipitationProbability;
      item.setAttribute(
        "aria-label",
        `${index === 0 ? "Sekarang" : formatHour(hour.time)}, ${weather.label}, ${formatTemperature(
          hour.temperature,
          { withUnit: true }
        )}, peluang hujan ${formatProbability(probability)}`
      );

      const time = document.createElement("span");
      time.className = "hour-time";
      time.textContent = index === 0 ? "Sekarang" : formatHour(hour.time);

      const icon = createWeatherIcon(weather.icon, "hour-icon");

      const temperature = document.createElement("span");
      temperature.className = "hour-temperature";
      temperature.textContent = formatTemperature(hour.temperature);

      const rain = document.createElement("span");
      rain.className = "hour-rain";
      rain.textContent = probability === null ? "—" : formatProbability(probability);

      item.addEventListener("mouseenter", () => selectHour(index));
      item.addEventListener("click", () => selectHour(index));

      item.append(time, icon, temperature, rain);
      el.hourlyList.append(item);
    });
  }

  function createDayDetailCell(iconId, label, valueText) {
    const cell = document.createElement("div");
    cell.className = "day-detail-cell";
    const dt = document.createElement("dt");
    dt.append(createSpriteIcon(iconId), document.createTextNode(label));
    const dd = document.createElement("dd");
    dd.textContent = valueText;
    cell.append(dt, dd);
    return cell;
  }

  function renderDaily(daily) {
    const openDates = new Set(
      Array.from(el.dailyList.querySelectorAll("details.day-accordion[open]")).map(
        (node) => node.dataset.date
      )
    );

    el.dailyList.replaceChildren();
    const minimums = daily.map((day) => day.min);
    const maximums = daily.map((day) => day.max);
    const globalMin = Math.min(...minimums);
    const globalMax = Math.max(...maximums);
    const spread = globalMax - globalMin;

    daily.forEach((day, index) => {
      const weather = weatherFor(day.weatherCode, true);
      const details = document.createElement("details");
      details.className = "day-accordion";
      details.dataset.date = day.time;
      if (openDates.has(day.time)) {
        details.open = true;
      }

      const summary = document.createElement("summary");
      summary.className = "day-row";

      const dayNameWrap = document.createElement("div");
      dayNameWrap.className = "day-name-wrap";
      const chevron = createSpriteIcon("icon-chevron-right", "day-chevron");

      const dayName = document.createElement("div");
      dayName.className = "day-name";
      const name = document.createElement("strong");
      name.textContent = formatDayName(day.time, index);
      const date = document.createElement("span");
      date.className = "day-date";
      date.textContent = formatDateOnly(day.time);
      dayName.append(name, date);
      dayNameWrap.append(chevron, dayName);

      const icon = createWeatherIcon(weather.icon, "day-icon");

      const condition = document.createElement("div");
      condition.className = "day-condition";
      const conditionLabel = document.createElement("strong");
      conditionLabel.textContent = weather.label;
      const rain = document.createElement("span");
      rain.className = "day-rain";
      rain.append(
        createSpriteIcon("icon-droplet"),
        document.createTextNode(
          day.precipitationProbability === null
            ? "Peluang hujan —"
            : `Peluang hujan ${formatProbability(day.precipitationProbability)}`
        )
      );
      condition.append(conditionLabel, rain);

      const range = document.createElement("div");
      range.className = "temp-range";
      const min = document.createElement("span");
      min.className = "temp-min";
      min.textContent = formatTemperature(day.min);
      const track = document.createElement("span");
      track.className = "temp-track";
      const fill = document.createElement("span");
      fill.className = "temp-fill";
      const start = spread === 0 ? 0 : ((day.min - globalMin) / spread) * 100;
      const width = spread === 0 ? 100 : ((day.max - day.min) / spread) * 100;
      fill.style.left = `${Math.max(0, Math.min(100, start))}%`;
      fill.style.width = `${Math.max(4, Math.min(100 - start, width))}%`;
      track.append(fill);
      const max = document.createElement("span");
      max.className = "temp-max";
      max.textContent = formatTemperature(day.max);
      range.append(min, track, max);

      summary.append(dayNameWrap, icon, condition, range);

      const body = document.createElement("div");
      body.className = "day-details-body";
      const grid = document.createElement("dl");
      grid.className = "day-details-grid";

      const uvMax = uvInfo(day.uvIndexMax);
      const uvText = uvMax ? `${uvMax.value} (${uvMax.label})` : "—";
      const sunText =
        day.sunrise && day.sunset
          ? `${formatHour(day.sunrise)} · ${formatHour(day.sunset)}`
          : "—";

      grid.append(
        createDayDetailCell("icon-droplet", "Total hujan", formatPrecipitation(day.precipitationSum)),
        createDayDetailCell(
          "icon-wind",
          "Angin maks",
          formatWind(day.windSpeedMax, day.windDirectionDominant)
        ),
        createDayDetailCell("icon-sun-uv", "UV maks", uvText),
        createDayDetailCell("icon-sunrise", "Terbit · Terbenam", sunText)
      );
      body.append(grid);

      details.append(summary, body);
      el.dailyList.append(details);
    });
  }

  async function loadAndRender(location) {
    const payload = await fetchJson(buildForecastUrl(location), "Data cuaca");
    const weather = parseForecast(payload);
    state.currentWeather = weather;
    state.currentLocation = location;
    persistLastLocation(location);
    renderWeather(weather, location);
    showDashboard(location);
  }

  async function loadForecastFor(location, { message = "Mengambil data cuaca terbaru..." } = {}) {
    if (state.loading) return;
    beginLoading(message);
    try {
      await loadAndRender(location);
    } catch (error) {
      showError(error.message || "Data cuaca belum bisa dimuat. Coba lagi.", () =>
        loadForecastFor(location, { message: "Mencoba memuat ulang data cuaca..." })
      );
    } finally {
      finishLoading();
    }
  }

  async function runSearch(query) {
    if (state.loading) return;
    cancelPendingSuggest();
    clearSearchError();
    hideSearchResults();
    beginLoading(`Mencari lokasi "${query}"...`);

    let pendingLocation = null;
    try {
      const payload = await fetchJson(buildGeocodingUrl(query), "Pencarian lokasi");
      const results = parseGeocodingResults(payload);
      if (!results.length) {
        showError(
          `Kota "${query}" tidak ditemukan. Periksa ejaan atau coba nama kota yang lebih lengkap.`,
          null
        );
        return;
      }

      pendingLocation = results[0];
      updateLoadingMessage(`Mengambil data cuaca untuk ${pendingLocation.name}...`);
      await loadAndRender(pendingLocation);
      if (results.length > 1) {
        renderSearchResults(results, { title: "Lokasi lain yang cocok" });
      }
    } catch (error) {
      const message = error.message || "Layanan cuaca belum bisa dihubungi. Coba lagi.";
      if (pendingLocation) {
        showError(message, () =>
          loadForecastFor(pendingLocation, {
            message: `Mencoba memuat ulang cuaca untuk ${pendingLocation.name}...`,
          })
        );
      } else {
        showError(message, () => runSearch(query));
      }
    } finally {
      finishLoading();
    }
  }

  function refreshCurrentWeather() {
    if (state.loading) return;
    const target = state.currentLocation || DEFAULT_LOCATION;
    clearSearchError();
    hideSearchResults();
    loadForecastFor(target, { message: `Memperbarui cuaca untuk ${target.name}...` });
  }

  function resetToDefault() {
    if (state.loading) return;
    cancelPendingSuggest();
    clearSearchError();
    hideSearchResults();
    el.cityInput.value = "";
    loadForecastFor(DEFAULT_LOCATION, { message: "Mengambil cuaca untuk Jakarta..." });
  }

  function geolocationErrorMessage(error) {
    if (!error || typeof error.code !== "number") {
      return "Lokasi tidak dapat ditentukan. Coba lagi atau cari kota secara manual.";
    }
    if (error.code === 1) {
      return "Akses lokasi ditolak. Izinkan akses lokasi di pengaturan browser atau cari kota secara manual.";
    }
    if (error.code === 2) {
      return "Lokasi tidak tersedia saat ini. Coba lagi atau cari kota secara manual.";
    }
    if (error.code === 3) {
      return "Waktu permintaan lokasi habis. Coba lagi atau cari kota secara manual.";
    }
    return "Lokasi tidak dapat ditentukan. Coba lagi atau cari kota secara manual.";
  }

  function useMyLocation() {
    if (state.loading) return;
    cancelPendingSuggest();
    clearSearchError();
    hideSearchResults();
    el.cityInput.value = "";

    if (!("geolocation" in navigator)) {
      showError("Browser ini tidak mendukung geolokasi. Cari kota secara manual.", null);
      return;
    }

    beginLoading("Mendeteksi lokasi Anda...");
    try {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const latitude = Number(position.coords.latitude);
          const longitude = Number(position.coords.longitude);
          if (!isValidCoordinate(latitude, longitude)) {
            showError("Koordinat lokasi tidak valid. Coba lagi atau cari kota secara manual.", null);
            finishLoading();
            return;
          }

          const location = {
            id: "current-location",
            name: "Lokasi saat ini",
            admin1: "",
            country: "",
            latitude,
            longitude,
            timezone: "",
            isCurrentLocation: true,
          };

          try {
            updateLoadingMessage("Mengambil data cuaca untuk lokasi Anda...");
            await loadAndRender(location);
          } catch (error) {
            showError(error.message || "Data cuaca belum bisa dimuat. Coba lagi.", () =>
              useMyLocation()
            );
          } finally {
            finishLoading();
          }
        },
        (error) => {
          showError(
            geolocationErrorMessage(error),
            error && (error.code === 2 || error.code === 3) ? () => useMyLocation() : null
          );
          finishLoading();
        },
        {
          enableHighAccuracy: false,
          timeout: GEOLOCATION_TIMEOUT,
          maximumAge: 300000,
        }
      );
    } catch {
      showError("Lokasi tidak dapat diminta oleh browser ini. Cari kota secara manual.", null);
      finishLoading();
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    if (state.loading) return;

    if (
      !el.searchResults.hidden &&
      state.suggestHighlightIndex >= 0 &&
      state.suggestResults[state.suggestHighlightIndex]
    ) {
      selectSuggestedLocation(state.suggestResults[state.suggestHighlightIndex]);
      return;
    }

    const query = el.cityInput.value.trim();
    if (!query) {
      showSearchError("Masukkan nama kota terlebih dahulu.");
      return;
    }
    if (query.length > MAX_QUERY_LENGTH) {
      showSearchError("Nama kota terlalu panjang. Gunakan maksimal 80 karakter.");
      return;
    }
    clearSearchError();
    runSearch(query);
  }

  function handleCityInput() {
    const query = el.cityInput.value.trim();
    if (query) clearSearchError();
    cancelPendingSuggest();
    if (query.length < 2 || query.length > MAX_QUERY_LENGTH) {
      hideSearchResults();
      return;
    }
    state.suggestTimer = window.setTimeout(() => {
      fetchAutocompleteSuggestions(query);
    }, AUTOCOMPLETE_DELAY);
  }

  function handleCityKeydown(event) {
    if (el.searchResults.hidden || !state.suggestResults.length) {
      if (event.key === "Escape") {
        cancelPendingSuggest();
        hideSearchResults();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      state.suggestHighlightIndex =
        (state.suggestHighlightIndex + 1) % state.suggestResults.length;
      syncHighlightState();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      state.suggestHighlightIndex =
        state.suggestHighlightIndex <= 0
          ? state.suggestResults.length - 1
          : state.suggestHighlightIndex - 1;
      syncHighlightState();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelPendingSuggest();
      hideSearchResults();
    }
  }

  function init() {
    state.unit = loadStoredUnit();
    state.savedCities = loadStoredCities();
    const initialLocation = loadLastLocation();
    syncUnitButtons();
    renderSavedCities();

    el.unitCButton.addEventListener("click", () => setUnit("C"));
    el.unitFButton.addEventListener("click", () => setUnit("F"));
    el.saveCityButton.addEventListener("click", toggleSaveCurrentCity);
    el.refreshWeatherButton.addEventListener("click", refreshCurrentWeather);
    el.closeResultsButton.addEventListener("click", () => {
      cancelPendingSuggest();
      hideSearchResults();
    });

    el.searchForm.addEventListener("submit", handleSearchSubmit);
    el.cityInput.addEventListener("input", handleCityInput);
    el.cityInput.addEventListener("keydown", handleCityKeydown);

    el.retryButton.addEventListener("click", () => {
      if (state.loading || !state.retryAction) return;
      const action = state.retryAction;
      state.retryAction = null;
      el.retryButton.hidden = true;
      action();
    });
    el.myLocationButton.addEventListener("click", useMyLocation);
    el.resetLocationButton.addEventListener("click", resetToDefault);

    el.hourlyPrevButton.addEventListener("click", () => {
      el.hourlyList.scrollBy({ left: -320, behavior: "smooth" });
    });
    el.hourlyNextButton.addEventListener("click", () => {
      el.hourlyList.scrollBy({ left: 320, behavior: "smooth" });
    });
    el.hourlyList.addEventListener("scroll", updateHourlyScrollButtons, { passive: true });
    window.addEventListener("resize", updateHourlyScrollButtons, { passive: true });

    loadForecastFor(initialLocation, {
      message: `Mengambil cuaca untuk ${initialLocation.name}...`,
    });
  }

  init();
})();
