export const IMAGE_BASE_URL = "https://image.tmdb.org/t/p";
export const POSTER_SIZE = "w342";
export const BACKDROP_SIZE = "w1280";
export const PROFILE_SIZE = "w185";
export const LOGO_SIZE = "w92";

const numberFormatter = new Intl.NumberFormat("id-ID");
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const STATUS_LABELS = {
  Released: "Sudah rilis",
  "Post Production": "Pascaproduksi",
  "In Production": "Dalam produksi",
  Planned: "Direncanakan",
  Rumored: "Rumor",
  Canceled: "Dibatalkan",
  Upcoming: "Segera tayang",
};

const DEPARTMENT_LABELS = {
  Acting: "Pemeran",
  Directing: "Sutradara",
  Writing: "Penulis naskah",
  Production: "Produser",
  Sound: "Musik & suara",
  Camera: "Sinematografi",
  Editing: "Penyuntingan",
};

export function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function getImageUrl(path, size = POSTER_SIZE) {
  if (typeof path !== "string") return "";
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) return "";
  return `${IMAGE_BASE_URL}/${size}${trimmed}`;
}

export function formatNumber(value) {
  if (!isFiniteNumber(value)) return "0";
  return numberFormatter.format(Math.round(value));
}

export function formatYear(releaseDate) {
  if (typeof releaseDate !== "string") return "TBA";
  const match = releaseDate.match(/^(\d{4})/);
  return match ? match[1] : "TBA";
}

export function extractYearNumber(releaseDate) {
  if (typeof releaseDate !== "string") return null;
  const match = releaseDate.match(/^(\d{4})/);
  return match ? Number(match[1]) : null;
}

export function formatDate(dateString) {
  if (typeof dateString !== "string") return "—";
  const isoMatch = dateString.match(/^(\d{4}-\d{2}-\d{2})/);
  if (!isoMatch) return "—";
  const date = new Date(`${isoMatch[1]}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function formatRating(value) {
  if (!isFiniteNumber(value) || value <= 0) return null;
  return value.toFixed(1).replace(".", ",");
}

export function formatVoteCount(value) {
  if (!isFiniteNumber(value) || value < 0) return "—";
  return numberFormatter.format(value);
}

export function formatRuntime(minutes) {
  if (!isFiniteNumber(minutes) || minutes <= 0) return "—";
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const remaining = total % 60;
  if (hours === 0) return `${remaining} menit`;
  if (remaining === 0) return `${hours} jam`;
  return `${hours} jam ${remaining} menit`;
}

export function formatLanguage(code) {
  if (typeof code !== "string" || !code.trim()) return "—";
  try {
    const displayNames = new Intl.DisplayNames(["id"], { type: "language" });
    return displayNames.of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function formatStatus(status) {
  const safe = getSafeText(status);
  if (!safe) return "Status belum tersedia.";
  return STATUS_LABELS[safe] || safe;
}

export function formatDepartment(department) {
  const safe = getSafeText(department);
  if (!safe) return "Insan perfilman";
  return DEPARTMENT_LABELS[safe] || safe;
}

export function formatPopularity(value) {
  if (!isFiniteNumber(value)) return "—";
  return numberFormatter.format(Math.round(value));
}

export function getInitials(name) {
  const safe = getSafeText(name);
  if (!safe) return "?";
  const parts = safe.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getSafeText(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export function truncateText(text, maxLength = 280) {
  const safe = getSafeText(text);
  if (safe.length <= maxLength) return safe;
  return `${safe.slice(0, maxLength).replace(/\s+\S*$/, "")}…`;
}

export function debounce(callback, delay) {
  let timer = null;
  const debounced = (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      callback(...args);
    }, delay);
  };
  debounced.cancel = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };
  return debounced;
}

export function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}

export function setText(element, value, fallback = "—") {
  if (!element) return;
  const text = getSafeText(value, fallback);
  element.textContent = text;
}

export function mergeUniqueMovies(existing, incoming) {
  const seen = new Set();
  const merged = [];
  for (const movie of [...existing, ...incoming]) {
    if (!movie || !Number.isInteger(movie.id) || seen.has(movie.id)) continue;
    seen.add(movie.id);
    merged.push(movie);
  }
  return merged;
}

export function getYearBounds(yearFilter) {
  const value = getSafeText(yearFilter);
  if (!value) return { gte: "", lte: "" };
  if (/^\d{4}$/.test(value)) {
    return { gte: `${value}-01-01`, lte: `${value}-12-31` };
  }
  const rangeMatch = value.match(/^(\d{4})-(\d{4})$/);
  if (rangeMatch) {
    return { gte: `${rangeMatch[1]}-01-01`, lte: `${rangeMatch[2]}-12-31` };
  }
  if (value === "classic") {
    return { gte: "", lte: "2009-12-31" };
  }
  return { gte: "", lte: "" };
}

export function filterByYear(movies, yearFilter) {
  const value = getSafeText(yearFilter);
  if (!value) return [...movies];

  if (/^\d{4}$/.test(value)) {
    const targetYear = Number(value);
    return movies.filter((movie) => extractYearNumber(movie.releaseDate) === targetYear);
  }

  const rangeMatch = value.match(/^(\d{4})-(\d{4})$/);
  if (rangeMatch) {
    const min = Number(rangeMatch[1]);
    const max = Number(rangeMatch[2]);
    return movies.filter((movie) => {
      const year = extractYearNumber(movie.releaseDate);
      return year !== null && year >= min && year <= max;
    });
  }

  if (value === "classic") {
    return movies.filter((movie) => {
      const year = extractYearNumber(movie.releaseDate);
      return year !== null && year <= 2009;
    });
  }

  return [...movies];
}

export function filterByLanguage(movies, languageFilter) {
  const lang = getSafeText(languageFilter).toLowerCase();
  if (!lang) return [...movies];
  return movies.filter(
    (movie) => getSafeText(movie.originalLanguage).toLowerCase() === lang,
  );
}

export function filterByMinRating(movies, minRating) {
  const threshold = Number(minRating);
  if (!Number.isFinite(threshold) || threshold <= 0) return [...movies];
  return movies.filter(
    (movie) => isFiniteNumber(movie.voteAverage) && movie.voteAverage >= threshold,
  );
}

export function sortMovies(movies, sortBy) {
  const sorted = [...movies];

  if (sortBy === "vote_average.desc") {
    sorted.sort((a, b) => {
      const ratingA = isFiniteNumber(a.voteAverage) ? a.voteAverage : 0;
      const ratingB = isFiniteNumber(b.voteAverage) ? b.voteAverage : 0;
      if (ratingB !== ratingA) return ratingB - ratingA;
      const votesA = isFiniteNumber(a.voteCount) ? a.voteCount : 0;
      const votesB = isFiniteNumber(b.voteCount) ? b.voteCount : 0;
      return votesB - votesA;
    });
    return sorted;
  }

  if (sortBy === "user_rating.desc") {
    sorted.sort((a, b) => {
      const userA = isFiniteNumber(a.userRating) ? a.userRating : 0;
      const userB = isFiniteNumber(b.userRating) ? b.userRating : 0;
      if (userB !== userA) return userB - userA;
      const tmdbA = isFiniteNumber(a.voteAverage) ? a.voteAverage : 0;
      const tmdbB = isFiniteNumber(b.voteAverage) ? b.voteAverage : 0;
      return tmdbB - tmdbA;
    });
    return sorted;
  }

  if (sortBy === "primary_release_date.desc") {
    sorted.sort((a, b) => {
      const dateA = getSafeText(a.releaseDate, "0000-00-00");
      const dateB = getSafeText(b.releaseDate, "0000-00-00");
      return dateB.localeCompare(dateA);
    });
    return sorted;
  }

  if (sortBy === "vote_count.desc") {
    sorted.sort((a, b) => {
      const votesA = isFiniteNumber(a.voteCount) ? a.voteCount : 0;
      const votesB = isFiniteNumber(b.voteCount) ? b.voteCount : 0;
      if (votesB !== votesA) return votesB - votesA;
      const ratingA = isFiniteNumber(a.voteAverage) ? a.voteAverage : 0;
      const ratingB = isFiniteNumber(b.voteAverage) ? b.voteAverage : 0;
      return ratingB - ratingA;
    });
    return sorted;
  }

  if (sortBy === "title.asc") {
    sorted.sort((a, b) => getSafeText(a.title).localeCompare(getSafeText(b.title), "id"));
    return sorted;
  }

  if (sortBy === "saved.desc") {
    sorted.sort((a, b) => {
      const savedA = isFiniteNumber(a.savedAt) ? a.savedAt : 0;
      const savedB = isFiniteNumber(b.savedAt) ? b.savedAt : 0;
      return savedB - savedA;
    });
    return sorted;
  }

  sorted.sort((a, b) => {
    const popularityA = isFiniteNumber(a.popularity) ? a.popularity : 0;
    const popularityB = isFiniteNumber(b.popularity) ? b.popularity : 0;
    return popularityB - popularityA;
  });
  return sorted;
}

export function filterByGenre(movies, genreId) {
  const numericId = Number(genreId);
  if (!Number.isInteger(numericId) || numericId <= 0) return [...movies];
  return movies.filter((movie) => Array.isArray(movie.genreIds) && movie.genreIds.includes(numericId));
}
