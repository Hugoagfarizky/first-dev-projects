import { getSafeText, isFiniteNumber } from "./utils.js?v=4";

export const FAVORITES_STORAGE_KEY = "movieExplorer.favorites.v1";

const VALID_STATUSES = new Set(["watchlist", "watched"]);
const listeners = new Set();
let favorites = readFavorites();

function normalizeUserRating(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 5) return 0;
  return num;
}

function normalizeStatus(value) {
  return VALID_STATUSES.has(value) ? value : "watchlist";
}

function normalizeStoredMovie(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const title = getSafeText(raw.title, "Judul tidak tersedia");
  const status = normalizeStatus(raw.status);

  return {
    id,
    title,
    overview: getSafeText(raw.overview),
    releaseDate: getSafeText(raw.releaseDate),
    posterPath: getSafeText(raw.posterPath),
    backdropPath: getSafeText(raw.backdropPath),
    voteAverage: isFiniteNumber(raw.voteAverage) ? raw.voteAverage : null,
    voteCount: isFiniteNumber(raw.voteCount) ? raw.voteCount : null,
    popularity: isFiniteNumber(raw.popularity) ? raw.popularity : null,
    runtime: isFiniteNumber(raw.runtime) && raw.runtime > 0 ? Math.round(raw.runtime) : null,
    genreIds: Array.isArray(raw.genreIds)
      ? [...new Set(raw.genreIds.map(Number).filter((value) => Number.isInteger(value) && value > 0))]
      : [],
    originalLanguage: getSafeText(raw.originalLanguage),
    status,
    userRating: normalizeUserRating(raw.userRating),
    note: getSafeText(raw.note).slice(0, 300),
    savedAt: isFiniteNumber(raw.savedAt) ? raw.savedAt : 0,
    watchedAt: status === "watched" && isFiniteNumber(raw.watchedAt) ? raw.watchedAt : 0,
  };
}

function readFavorites() {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed
      .map(normalizeStoredMovie)
      .filter((movie) => {
        if (!movie || seen.has(movie.id)) return false;
        seen.add(movie.id);
        return true;
      });
  } catch {
    return [];
  }
}

function persist(nextFavorites) {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
  } catch {
    throw new Error(
      "Koleksi tidak dapat disimpan. Penyimpanan browser mungkin penuh atau diblokir.",
    );
  }
}

function emit(event) {
  for (const listener of listeners) {
    listener(event);
  }
}

function toStoredMovie(movie, existing = null, patch = {}) {
  const genreIds = Array.isArray(movie.genreIds) && movie.genreIds.length
    ? movie.genreIds
    : Array.isArray(movie.genres)
      ? movie.genres.map((genre) => genre.id)
      : existing?.genreIds || [];

  const nextStatus = patch.status !== undefined
    ? normalizeStatus(patch.status)
    : existing?.status || "watchlist";

  const now = Date.now();
  const nextWatchedAt =
    nextStatus === "watched"
      ? (patch.watchedAt ?? existing?.watchedAt) || now
      : 0;

  return normalizeStoredMovie({
    id: movie.id,
    title: movie.title || existing?.title,
    overview: movie.overview || existing?.overview,
    releaseDate: movie.releaseDate || existing?.releaseDate,
    posterPath: movie.posterPath || existing?.posterPath,
    backdropPath: movie.backdropPath || existing?.backdropPath,
    voteAverage: movie.voteAverage ?? existing?.voteAverage,
    voteCount: movie.voteCount ?? existing?.voteCount,
    popularity: movie.popularity ?? existing?.popularity,
    runtime: patch.runtime ?? movie.runtime ?? existing?.runtime ?? null,
    genreIds,
    originalLanguage: movie.originalLanguage || existing?.originalLanguage,
    status: nextStatus,
    userRating: patch.userRating !== undefined ? patch.userRating : existing?.userRating || 0,
    note: patch.note !== undefined ? patch.note : existing?.note || "",
    savedAt: existing?.savedAt || now,
    watchedAt: nextWatchedAt,
  });
}

export function getFavorites() {
  return favorites.slice();
}

export function getFavoritesCount() {
  return favorites.length;
}

export function getFavoriteEntry(movieId) {
  const id = Number(movieId);
  return favorites.find((movie) => movie.id === id) || null;
}

export function isFavorite(movieId) {
  return Boolean(getFavoriteEntry(movieId));
}

export function toggleFavorite(movie) {
  const existing = getFavoriteEntry(movie?.id);
  const stored = toStoredMovie(movie, existing);
  if (!stored) throw new Error("Film tidak dapat disimpan karena datanya tidak lengkap.");

  const exists = Boolean(existing);
  const nextFavorites = exists
    ? favorites.filter((favorite) => favorite.id !== stored.id)
    : [stored, ...favorites];

  persist(nextFavorites);
  favorites = nextFavorites;
  emit({ type: exists ? "removed" : "added", movie: stored });
  return { added: !exists, entry: exists ? null : stored, favorites: getFavorites() };
}

export function updateFavoriteEntry(movie, patch = {}) {
  if (!movie || !Number.isInteger(Number(movie.id))) {
    throw new Error("Data film tidak valid untuk diperbarui.");
  }
  const existing = getFavoriteEntry(movie.id);
  const updated = toStoredMovie(movie, existing, patch);
  if (!updated) throw new Error("Catatan film tidak dapat disimpan.");

  const nextFavorites = existing
    ? favorites.map((item) => (item.id === updated.id ? updated : item))
    : [updated, ...favorites];

  persist(nextFavorites);
  favorites = nextFavorites;
  emit({ type: existing ? "updated" : "added", movie: updated });
  return { added: !existing, entry: updated, favorites: getFavorites() };
}

export function syncMovieRuntime(movieId, runtime) {
  if (!isFiniteNumber(runtime) || runtime <= 0) return;
  const existing = getFavoriteEntry(movieId);
  if (!existing || existing.runtime === Math.round(runtime)) return;
  const nextFavorites = favorites.map((item) =>
    item.id === existing.id ? { ...item, runtime: Math.round(runtime) } : item,
  );
  try {
    persist(nextFavorites);
    favorites = nextFavorites;
  } catch {
    // Ignore non-critical runtime backfill
  }
}

export function removeFavorite(movieId) {
  const id = Number(movieId);
  const exists = favorites.some((movie) => movie.id === id);
  if (!exists) return false;
  const nextFavorites = favorites.filter((movie) => movie.id !== id);
  persist(nextFavorites);
  favorites = nextFavorites;
  emit({ type: "removed", movie: { id } });
  return true;
}

export function clearFavorites() {
  if (!favorites.length) return [];
  const previous = favorites.slice();
  persist([]);
  favorites = [];
  emit({ type: "cleared" });
  return previous;
}

export function restoreFavorites(list) {
  if (!Array.isArray(list)) return;
  const normalized = list.map(normalizeStoredMovie).filter(Boolean);
  persist(normalized);
  favorites = normalized;
  emit({ type: "restored" });
}

export function exportCollectionJson() {
  return JSON.stringify(
    {
      app: "Movie Explorer",
      version: 1,
      exportedAt: new Date().toISOString(),
      items: favorites,
    },
    null,
    2,
  );
}

export function importCollectionJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("File JSON tidak valid atau rusak.");
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
      ? parsed.items
      : null;

  if (!rawItems) {
    throw new Error("Format berkas tidak dikenali. Gunakan berkas ekspor dari Movie Explorer.");
  }

  const incoming = rawItems.map(normalizeStoredMovie).filter(Boolean);
  if (!incoming.length) {
    throw new Error("Tidak ada data film valid di dalam berkas JSON.");
  }

  const byId = new Map(favorites.map((item) => [item.id, item]));
  let added = 0;
  let updated = 0;

  for (const item of incoming) {
    if (byId.has(item.id)) {
      byId.set(item.id, item);
      updated += 1;
    } else {
      byId.set(item.id, item);
      added += 1;
    }
  }

  const merged = [...byId.values()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  persist(merged);
  favorites = merged;
  emit({ type: "imported" });
  return { added, updated, total: merged.length };
}

export function subscribeToFavorites(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== FAVORITES_STORAGE_KEY) return;
    favorites = readFavorites();
    emit({ type: "external" });
  });
}
