import { getSafeText, getYearBounds, isFiniteNumber, mergeUniqueMovies } from "./utils.js?v=4";

const API_BASE_URL = "https://api.themoviedb.org/3";
const LANGUAGE = "id-ID";
const FALLBACK_LANGUAGE = "en-US";
const REGION = "ID";
const REQUEST_TIMEOUT_MS = 12000;

const ALLOWED_DISCOVER_SORTS = new Set([
  "popularity.desc",
  "vote_average.desc",
  "primary_release_date.desc",
  "vote_count.desc",
]);

/**
 * TMDB's id-ID genre localization maps Crime (80) and War (10752)
 * (and occasionally Thriller 53) to "Kejahatan". Override known
 * duplicate labels so genre filters and card tags stay accurate.
 */
const GENRE_NAME_OVERRIDES = {
  53: "Thriller",
  10752: "Perang",
};

export class ApiError extends Error {
  constructor(message, { code = "API", status = 0, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export function isAbortError(error) {
  return error instanceof ApiError && error.code === "ABORT";
}

export function getApiKey() {
  const configured = window.MOVIE_EXPLORER_CONFIG;
  if (!configured || typeof configured !== "object") return "";
  return getSafeText(configured.tmdbApiKey);
}

export function isConfigured() {
  return Boolean(getApiKey());
}

export function buildApiUrl(path, params = {}, apiKey = getApiKey()) {
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new ApiError("Path endpoint TMDB tidak valid.", { code: "CONFIG" });
  }
  const url = new URL(`${API_BASE_URL}${path}`);
  if (!apiKey) {
    throw new ApiError(
      "TMDB API key belum diatur. Salin config.example.js menjadi config.js dan isi tmdbApiKey.",
      { code: "CONFIG" },
    );
  }
  url.searchParams.set("api_key", apiKey);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url;
}

async function request(path, params = {}, { signal } = {}) {
  const url = buildApiUrl(path, params);
  let timedOut = false;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();

  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", abortFromCaller, { once: true });
  }

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw new ApiError("Permintaan dibatalkan.", { code: "ABORT", cause: error });
    }
    if (timedOut) {
      throw new ApiError(
        "Permintaan ke TMDB melewati batas waktu. Periksa koneksi lalu coba lagi.",
        { code: "TIMEOUT", cause: error },
      );
    }
    throw new ApiError(
      "Tidak dapat terhubung ke TMDB. Periksa koneksi internet lalu coba lagi.",
      { code: "NETWORK", cause: error },
    );
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(
        "TMDB menolak API key. Periksa nilai tmdbApiKey di config.js.",
        { code: "AUTH", status: response.status },
      );
    }
    if (response.status === 404) {
      throw new ApiError("Data yang diminta tidak ditemukan di TMDB.", {
        code: "NOT_FOUND",
        status: response.status,
      });
    }
    if (response.status === 429) {
      throw new ApiError(
        "Batas permintaan TMDB tercapai. Tunggu sebentar lalu coba lagi.",
        { code: "RATE_LIMIT", status: response.status },
      );
    }
    if (response.status >= 500) {
      throw new ApiError(
        "Server TMDB sedang bermasalah. Coba lagi beberapa saat.",
        { code: "SERVER", status: response.status },
      );
    }
    throw new ApiError(
      `Permintaan TMDB gagal (HTTP ${response.status}). Coba lagi.`,
      { code: "HTTP", status: response.status },
    );
  }

  try {
    return await response.json();
  } catch (error) {
    throw new ApiError("Respons TMDB tidak dapat dibaca sebagai JSON.", {
      code: "PARSE",
      status: response.status,
      cause: error,
    });
  }
}

function normalizeId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeGenreIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
}

function normalizeGenreName(id, rawName) {
  const safe = getSafeText(rawName);
  if (!safe) return "";
  if (GENRE_NAME_OVERRIDES[id] && safe.toLowerCase() === "kejahatan") {
    return GENRE_NAME_OVERRIDES[id];
  }
  return safe;
}

export function normalizeMovie(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = normalizeId(raw.id);
  if (!id) return null;

  const title =
    getSafeText(raw.title) ||
    getSafeText(raw.original_title) ||
    "Judul tidak tersedia";

  return {
    id,
    title,
    originalTitle: getSafeText(raw.original_title),
    overview: getSafeText(raw.overview),
    releaseDate: getSafeText(raw.release_date),
    posterPath: getSafeText(raw.poster_path),
    backdropPath: getSafeText(raw.backdrop_path),
    voteAverage: isFiniteNumber(raw.vote_average) ? raw.vote_average : null,
    voteCount: isFiniteNumber(raw.vote_count) ? raw.vote_count : null,
    popularity: isFiniteNumber(raw.popularity) ? raw.popularity : null,
    genreIds: normalizeGenreIds(raw.genre_ids),
    originalLanguage: getSafeText(raw.original_language),
    adult: raw.adult === true,
  };
}

export function normalizeMovieList(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.results)) {
    throw new ApiError("Respons daftar film dari TMDB tidak valid.", { code: "PARSE" });
  }

  const page = Number(payload.page);
  const totalPages = Number(payload.total_pages);
  const totalResults = Number(payload.total_results);

  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    totalPages: Number.isInteger(totalPages) && totalPages > 0 ? totalPages : 1,
    totalResults: Number.isInteger(totalResults) && totalResults >= 0 ? totalResults : 0,
    results: payload.results.map(normalizeMovie).filter(Boolean),
  };
}

export function normalizeGenres(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.genres)) {
    throw new ApiError("Daftar genre dari TMDB tidak valid.", { code: "PARSE" });
  }

  const seenIds = new Set();
  const seenNames = new Map();

  const normalized = payload.genres
    .map((genre) => {
      if (!genre || typeof genre !== "object") return null;
      const id = normalizeId(genre.id);
      if (!id || seenIds.has(id)) return null;
      const name = normalizeGenreName(id, genre.name);
      if (!name) return null;
      seenIds.add(id);
      return { id, name };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  return normalized.map((genre) => {
    const key = genre.name.toLowerCase();
    const count = (seenNames.get(key) || 0) + 1;
    seenNames.set(key, count);
    return count > 1 ? { ...genre, name: `${genre.name} (${genre.id})` } : genre;
  });
}

function pickBestTrailer(videosPayload) {
  const list = Array.isArray(videosPayload?.results) ? videosPayload.results : [];
  const youtubeVideos = list.filter(
    (item) =>
      item &&
      typeof item === "object" &&
      getSafeText(item.site).toLowerCase() === "youtube" &&
      /^[A-Za-z0-9_-]{6,20}$/.test(getSafeText(item.key)),
  );
  if (!youtubeVideos.length) return null;

  const score = (video) => {
    let points = 0;
    const type = getSafeText(video.type).toLowerCase();
    if (type === "trailer") points += 50;
    else if (type === "teaser") points += 25;
    if (video.official === true) points += 20;
    if (getSafeText(video.iso_639_1).toLowerCase() === "id") points += 6;
    else if (getSafeText(video.iso_639_1).toLowerCase() === "en") points += 4;
    return points;
  };

  const best = [...youtubeVideos].sort((a, b) => score(b) - score(a))[0];
  return {
    key: getSafeText(best.key),
    name: getSafeText(best.name, "Trailer resmi"),
    type: getSafeText(best.type, "Trailer"),
  };
}

function normalizeCast(creditsPayload) {
  const list = Array.isArray(creditsPayload?.cast) ? creditsPayload.cast : [];
  return list
    .filter((person) => person && typeof person === "object" && getSafeText(person.name))
    .slice(0, 10)
    .map((person) => ({
      id: normalizeId(person.id) || 0,
      name: getSafeText(person.name),
      character: getSafeText(person.character, "Pemeran"),
      profilePath: getSafeText(person.profile_path),
    }));
}

function extractDirectors(creditsPayload) {
  const crew = Array.isArray(creditsPayload?.crew) ? creditsPayload.crew : [];
  const seen = new Set();
  const directors = [];
  for (const person of crew) {
    if (!person || person.job !== "Director") continue;
    const id = normalizeId(person.id) || 0;
    const name = getSafeText(person.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    directors.push({ id, name });
    if (directors.length >= 2) break;
  }
  return directors;
}

function normalizeRecommendations(recPayload) {
  const list = Array.isArray(recPayload?.results) ? recPayload.results : [];
  return list.map(normalizeMovie).filter(Boolean).slice(0, 8);
}

function normalizeProviderItems(items) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const id = normalizeId(item.provider_id);
      const name = getSafeText(item.provider_name);
      if (!id || !name || seen.has(id)) return null;
      seen.add(id);
      return {
        id,
        name,
        logoPath: getSafeText(item.logo_path),
      };
    })
    .filter(Boolean)
    .slice(0, 8);
}

function normalizeWatchProviders(providersPayload) {
  const regionData = providersPayload?.results?.[REGION];
  if (!regionData || typeof regionData !== "object") {
    return { region: REGION, link: "", flatrate: [], rent: [], buy: [] };
  }
  return {
    region: REGION,
    link: getSafeText(regionData.link),
    flatrate: normalizeProviderItems(regionData.flatrate),
    rent: normalizeProviderItems(regionData.rent),
    buy: normalizeProviderItems(regionData.buy),
  };
}

function extractCertification(releaseDatesPayload) {
  const results = Array.isArray(releaseDatesPayload?.results) ? releaseDatesPayload.results : [];
  for (const country of [REGION, "US"]) {
    const entry = results.find((item) => item?.iso_3166_1 === country);
    const dates = Array.isArray(entry?.release_dates) ? entry.release_dates : [];
    const match = dates.find((item) => getSafeText(item?.certification));
    if (match) {
      return {
        label: getSafeText(match.certification),
        region: country,
      };
    }
  }
  return { label: "", region: "" };
}

function normalizeReviews(reviewsPayload) {
  const list = Array.isArray(reviewsPayload?.results) ? reviewsPayload.results : [];
  return list
    .filter((item) => item && typeof item === "object" && getSafeText(item.content))
    .slice(0, 3)
    .map((item) => {
      const rating = item.author_details?.rating;
      return {
        id: getSafeText(item.id) || getSafeText(item.author),
        author: getSafeText(item.author_details?.name) || getSafeText(item.author, "Penonton TMDB"),
        rating: isFiniteNumber(rating) && rating > 0 ? rating : null,
        content: getSafeText(item.content),
        createdAt: getSafeText(item.created_at),
        url: getSafeText(item.url),
      };
    });
}

export function normalizeMovieDetails(payload) {
  const base = normalizeMovie(payload);
  if (!base) return null;

  const genres = Array.isArray(payload.genres)
    ? payload.genres
        .map((genre) => {
          if (!genre || typeof genre !== "object") return null;
          const id = normalizeId(genre.id);
          const name = normalizeGenreName(id, genre.name);
          return id && name ? { id, name } : null;
        })
        .filter(Boolean)
    : [];

  const directors = extractDirectors(payload.credits);
  const certification = extractCertification(payload.release_dates);

  return {
    ...base,
    genreIds: base.genreIds.length ? base.genreIds : genres.map((genre) => genre.id),
    genres,
    runtime: isFiniteNumber(payload.runtime) && payload.runtime > 0 ? payload.runtime : null,
    status: getSafeText(payload.status),
    tagline: getSafeText(payload.tagline),
    directors,
    director: directors.map((d) => d.name).join(", "),
    cast: normalizeCast(payload.credits),
    trailer: pickBestTrailer(payload.videos),
    recommendations: normalizeRecommendations(payload.recommendations),
    watchProviders: normalizeWatchProviders(payload["watch/providers"]),
    certification: certification.label,
    certificationRegion: certification.region,
    reviews: normalizeReviews(payload.reviews),
    overviewLanguage: base.overview ? "id" : "",
  };
}

export function normalizePersonDetails(payload) {
  if (!payload || typeof payload !== "object") return null;
  const id = normalizeId(payload.id);
  const name = getSafeText(payload.name);
  if (!id || !name) return null;

  const acting = Array.isArray(payload.movie_credits?.cast)
    ? payload.movie_credits.cast.map(normalizeMovie).filter(Boolean)
    : [];
  const directing = Array.isArray(payload.movie_credits?.crew)
    ? payload.movie_credits.crew
        .filter((item) => item && item.job === "Director")
        .map(normalizeMovie)
        .filter(Boolean)
    : [];

  const combined = mergeUniqueMovies(acting, directing)
    .filter((movie) => movie.posterPath || movie.voteCount > 10)
    .sort((a, b) => {
      const scoreA = (a.popularity || 0) + Math.min((a.voteCount || 0) / 100, 30);
      const scoreB = (b.popularity || 0) + Math.min((b.voteCount || 0) / 100, 30);
      return scoreB - scoreA;
    })
    .slice(0, 10);

  return {
    id,
    name,
    biography: getSafeText(payload.biography),
    biographyLanguage: getSafeText(payload.biography) ? "id" : "",
    birthday: getSafeText(payload.birthday),
    deathday: getSafeText(payload.deathday),
    placeOfBirth: getSafeText(payload.place_of_birth),
    knownForDepartment: getSafeText(payload.known_for_department),
    profilePath: getSafeText(payload.profile_path),
    movies: combined,
  };
}

export async function getTrendingMovies({ page = 1, signal } = {}) {
  const payload = await request(
    "/trending/movie/week",
    { language: LANGUAGE, page },
    { signal },
  );
  return normalizeMovieList(payload);
}

export async function getPopularMovies({ page = 1, signal } = {}) {
  const payload = await request(
    "/movie/popular",
    { language: LANGUAGE, page, region: REGION },
    { signal },
  );
  return normalizeMovieList(payload);
}

export async function getTopRatedMovies({ page = 1, signal } = {}) {
  const payload = await request(
    "/movie/top_rated",
    { language: LANGUAGE, page, region: REGION },
    { signal },
  );
  return normalizeMovieList(payload);
}

export async function getUpcomingMovies({ page = 1, signal } = {}) {
  const payload = await request(
    "/movie/upcoming",
    { language: LANGUAGE, page, region: REGION },
    { signal },
  );
  return normalizeMovieList(payload);
}

export async function searchMovies({ query, page = 1, signal } = {}) {
  const cleanQuery = getSafeText(query);
  if (!cleanQuery) {
    throw new ApiError("Masukkan judul film terlebih dahulu.", { code: "QUERY" });
  }
  const payload = await request(
    "/search/movie",
    {
      query: cleanQuery,
      page,
      include_adult: "false",
      language: LANGUAGE,
      region: REGION,
    },
    { signal },
  );
  return normalizeMovieList(payload);
}

export async function discoverMovies({
  genreId = "",
  sortBy = "popularity.desc",
  yearFilter = "",
  languageFilter = "",
  minRating = "",
  page = 1,
  signal,
} = {}) {
  const safeSort = ALLOWED_DISCOVER_SORTS.has(sortBy) ? sortBy : "popularity.desc";
  const numericGenre = Number(genreId);
  const numericMinRating = Number(minRating);
  const safeLang = getSafeText(languageFilter).toLowerCase();
  const { gte, lte } = getYearBounds(yearFilter);

  const params = {
    page,
    include_adult: "false",
    language: LANGUAGE,
    region: REGION,
    sort_by: safeSort,
  };

  if (Number.isInteger(numericGenre) && numericGenre > 0) {
    params.with_genres = numericGenre;
  }

  if (/^[a-z]{2}$/.test(safeLang)) {
    params.with_original_language = safeLang;
  }

  if (gte) params["primary_release_date.gte"] = gte;
  if (lte) params["primary_release_date.lte"] = lte;

  if (Number.isFinite(numericMinRating) && numericMinRating > 0) {
    params["vote_average.gte"] = numericMinRating;
    params["vote_count.gte"] = 50;
  }

  if (safeSort === "vote_average.desc") {
    params["vote_count.gte"] = Math.max(Number(params["vote_count.gte"] || 0), 100);
  } else if (safeSort === "primary_release_date.desc") {
    if (!lte) {
      params["primary_release_date.lte"] = new Date().toISOString().slice(0, 10);
    }
    params["vote_count.gte"] = Math.max(Number(params["vote_count.gte"] || 0), 10);
  }

  const payload = await request("/discover/movie", params, { signal });
  return normalizeMovieList(payload);
}

export async function getRandomMovie({
  genreId = "",
  yearFilter = "",
  languageFilter = "",
  minRating = "",
  excludeIds = [],
  signal,
} = {}) {
  const targetRating = Number(minRating) > 0 ? minRating : "7";
  const firstPage = await discoverMovies({
    genreId,
    yearFilter,
    languageFilter,
    minRating: targetRating,
    sortBy: "popularity.desc",
    page: 1,
    signal,
  });

  if (!firstPage.results.length) {
    throw new ApiError(
      "Tidak ada film acak yang cocok dengan filter aktif. Coba longgarkan filter lalu acak lagi.",
      { code: "NOT_FOUND" },
    );
  }

  let pool = firstPage.results;
  const maxPage = Math.min(firstPage.totalPages, 10);
  if (maxPage > 1) {
    const randomPage = Math.floor(Math.random() * maxPage) + 1;
    if (randomPage > 1) {
      try {
        const pickedPage = await discoverMovies({
          genreId,
          yearFilter,
          languageFilter,
          minRating: targetRating,
          sortBy: "popularity.desc",
          page: randomPage,
          signal,
        });
        if (pickedPage.results.length) pool = pickedPage.results;
      } catch (error) {
        if (isAbortError(error)) throw error;
      }
    }
  }

  const excluded = new Set(excludeIds);
  const candidates = pool.filter((movie) => !excluded.has(movie.id) && movie.posterPath);
  const finalPool = candidates.length ? candidates : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

export async function getMovieDetails(movieId, { signal } = {}) {
  const id = normalizeId(movieId);
  if (!id) {
    throw new ApiError("ID film tidak valid.", { code: "PARSE" });
  }

  const payload = await request(
    `/movie/${id}`,
    {
      language: LANGUAGE,
      append_to_response: "videos,credits,recommendations,watch/providers,release_dates,reviews",
      include_video_language: "id,en,null",
    },
    { signal },
  );

  const details = normalizeMovieDetails(payload);
  if (!details) {
    throw new ApiError("Detail film dari TMDB tidak lengkap.", { code: "PARSE" });
  }

  if (!details.overview || !details.trailer || !details.reviews.length) {
    try {
      const fallback = await request(
        `/movie/${id}`,
        {
          language: FALLBACK_LANGUAGE,
          append_to_response: "videos,reviews",
        },
        { signal },
      );
      const fallbackOverview = getSafeText(fallback?.overview);
      const fallbackTagline = getSafeText(fallback?.tagline);
      const fallbackTrailer = pickBestTrailer(fallback?.videos);
      const fallbackReviews = normalizeReviews(fallback?.reviews);

      if (!details.overview && fallbackOverview) {
        details.overview = fallbackOverview;
        details.overviewLanguage = "en";
      }
      if (!details.tagline && fallbackTagline) {
        details.tagline = fallbackTagline;
      }
      if (!details.trailer && fallbackTrailer) {
        details.trailer = fallbackTrailer;
      }
      if (!details.reviews.length && fallbackReviews.length) {
        details.reviews = fallbackReviews;
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
    }
  }

  return details;
}

export async function getPersonDetails(personId, { signal } = {}) {
  const id = normalizeId(personId);
  if (!id) {
    throw new ApiError("ID tokoh film tidak valid.", { code: "PARSE" });
  }

  const payload = await request(
    `/person/${id}`,
    {
      language: LANGUAGE,
      append_to_response: "movie_credits",
    },
    { signal },
  );

  const person = normalizePersonDetails(payload);
  if (!person) {
    throw new ApiError("Profil tokoh dari TMDB tidak lengkap.", { code: "PARSE" });
  }

  if (!person.biography) {
    try {
      const fallback = await request(`/person/${id}`, { language: FALLBACK_LANGUAGE }, { signal });
      const fallbackBio = getSafeText(fallback?.biography);
      if (fallbackBio) {
        person.biography = fallbackBio;
        person.biographyLanguage = "en";
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
    }
  }

  return person;
}

export async function getMovieGenres({ signal } = {}) {
  const payload = await request("/genre/movie/list", { language: LANGUAGE }, { signal });
  return normalizeGenres(payload);
}
