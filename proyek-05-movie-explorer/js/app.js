import {
  ApiError,
  discoverMovies,
  getMovieDetails,
  getMovieGenres,
  getPersonDetails,
  getPopularMovies,
  getRandomMovie,
  getTopRatedMovies,
  getTrendingMovies,
  getUpcomingMovies,
  isAbortError,
  isConfigured,
  searchMovies,
} from "./api.js?v=4";
import {
  clearFavorites,
  exportCollectionJson,
  getFavoriteEntry,
  getFavorites,
  getFavoritesCount,
  importCollectionJson,
  isFavorite,
  restoreFavorites,
  subscribeToFavorites,
  syncMovieRuntime,
  toggleFavorite,
  updateFavoriteEntry,
} from "./favorites.js?v=4";
import {
  announce,
  clearTrailerPlayer,
  hideState,
  populateGenreSelect,
  renderCollectionStats,
  renderDialogDetails,
  renderDialogError,
  renderDialogLoading,
  renderFilterChips,
  renderGenrePills,
  renderHeaderSearchDropdown,
  renderHero,
  renderHeroLoading,
  renderHeroUnavailable,
  renderMovieGrid,
  renderPersonDetails,
  renderRecentSearches,
  renderSkeletonGrid,
  renderState,
  renderTrailerPlayer,
  setLoadingButton,
  showToast,
  syncFavoriteButtons,
  updateFavoriteButton,
  updateFavoritesCount,
  updatePersonalLogUI,
} from "./ui.js?v=5";
import {
  debounce,
  filterByGenre,
  filterByLanguage,
  filterByMinRating,
  filterByYear,
  formatNumber,
  getSafeText,
  mergeUniqueMovies,
  sortMovies,
} from "./utils.js?v=4";

const DEFAULT_SORT = "popularity.desc";
const RECENT_SEARCHES_KEY = "movieExplorer.recentSearches.v1";
const MAX_RECENT_SEARCHES = 6;
const HERO_SLIDE_LIMIT = 5;
const HERO_AUTOPLAY_MS = 8000;
const HOME_SECTION_LIMIT = 12;

const SORT_LABELS = {
  "popularity.desc": "Popularitas",
  "vote_average.desc": "Rating tertinggi",
  "primary_release_date.desc": "Rilis terbaru",
  "vote_count.desc": "Suara terbanyak",
};

const YEAR_LABELS = {
  2026: "2026",
  2025: "2025",
  2024: "2024",
  "2020-2023": "2020–2023",
  "2010-2019": "2010–2019",
  classic: "Klasik (< 2010)",
};

const LANGUAGE_LABELS = {
  id: "Indonesia",
  en: "Inggris",
  ko: "Korea",
  ja: "Jepang",
  zh: "Mandarin",
  fr: "Prancis",
  es: "Spanyol",
  hi: "Hindi",
};

const RATING_LABELS = {
  6: "≥ 6,0",
  7: "≥ 7,0",
  8: "≥ 8,0",
};

const DISCOVER_PRESETS = {
  popular: { sortBy: "popularity.desc", genreId: "", yearFilter: "", languageFilter: "", minRating: "" },
  most_voted: { sortBy: "vote_count.desc", genreId: "", yearFilter: "", languageFilter: "", minRating: "" },
  top_rated: { sortBy: "vote_average.desc", genreId: "", yearFilter: "", languageFilter: "", minRating: "" },
  newest: { sortBy: "primary_release_date.desc", genreId: "", yearFilter: "", languageFilter: "", minRating: "" },
};

const SECTION_ENDPOINTS = {
  trending: getTrendingMovies,
  popular: getPopularMovies,
  top_rated: getTopRatedMovies,
  upcoming: getUpcomingMovies,
};

const HOME_SECTIONS = ["trending", "popular", "top_rated", "upcoming"];
const VIEWS = new Set(["home", "discover", "favorites"]);

const dom = {
  header: document.getElementById("site-header"),
  headerSearchWrap: document.getElementById("header-search-wrap"),
  headerSearchForm: document.getElementById("header-search-form"),
  headerSearchInput: document.getElementById("header-search-input"),
  headerSearchDropdown: document.getElementById("header-search-dropdown"),
  menuToggle: document.getElementById("menu-toggle"),
  primaryNav: document.getElementById("primary-nav"),
  navLinks: [...document.querySelectorAll(".nav-link")],
  configNotice: document.getElementById("config-notice"),
  views: {
    home: document.getElementById("view-home"),
    discover: document.getElementById("view-discover"),
    favorites: document.getElementById("view-favorites"),
  },
  hero: document.getElementById("hero"),
  sections: {
    trending: {
      element: document.getElementById("section-trending"),
      grid: document.getElementById("trending-grid"),
      state: document.getElementById("trending-state"),
    },
    popular: {
      element: document.getElementById("section-popular"),
      grid: document.getElementById("popular-grid"),
      state: document.getElementById("popular-state"),
    },
    top_rated: {
      element: document.getElementById("section-top-rated"),
      grid: document.getElementById("top-rated-grid"),
      state: document.getElementById("top-rated-state"),
    },
    upcoming: {
      element: document.getElementById("section-upcoming"),
      grid: document.getElementById("upcoming-grid"),
      state: document.getElementById("upcoming-state"),
    },
  },
  discoverRandomBtn: document.getElementById("discover-random-btn"),
  searchForm: document.getElementById("search-form"),
  searchInput: document.getElementById("search-input"),
  searchButton: document.getElementById("search-button"),
  clearSearch: document.getElementById("clear-search"),
  searchFeedback: document.getElementById("search-feedback"),
  recentSearches: document.getElementById("recent-searches"),
  genrePills: document.getElementById("genre-pills"),
  genreFilter: document.getElementById("genre-filter"),
  languageFilter: document.getElementById("language-filter"),
  yearFilter: document.getElementById("year-filter"),
  ratingFilter: document.getElementById("rating-filter"),
  sortFilter: document.getElementById("sort-filter"),
  clearFilters: document.getElementById("clear-filters"),
  activeFilters: document.getElementById("active-filters"),
  resultsEyebrow: document.getElementById("results-eyebrow"),
  resultsTitle: document.getElementById("results-title"),
  resultsCount: document.getElementById("results-count"),
  discoverGrid: document.getElementById("discover-grid"),
  discoverState: document.getElementById("discover-state"),
  loadMore: document.getElementById("load-more"),
  exportFavorites: document.getElementById("export-favorites"),
  importFavoritesTrigger: document.getElementById("import-favorites-trigger"),
  importFavoritesInput: document.getElementById("import-favorites-input"),
  favoritesStats: document.getElementById("favorites-stats"),
  favoritesTabs: document.getElementById("favorites-tabs"),
  tabCountAll: document.getElementById("tab-count-all"),
  tabCountWatchlist: document.getElementById("tab-count-watchlist"),
  tabCountWatched: document.getElementById("tab-count-watched"),
  favoritesToolbar: document.getElementById("favorites-toolbar"),
  favoritesSearch: document.getElementById("favorites-search"),
  favoritesSort: document.getElementById("favorites-sort"),
  clearFavorites: document.getElementById("clear-favorites"),
  favoritesGrid: document.getElementById("favorites-grid"),
  favoritesState: document.getElementById("favorites-state"),
  favoritesSummary: document.getElementById("favorites-summary"),
  dialog: document.getElementById("movie-dialog"),
  dialogFrame: document.getElementById("dialog-frame"),
  dialogBack: document.getElementById("dialog-back"),
  dialogReroll: document.getElementById("dialog-reroll"),
  dialogClose: document.getElementById("dialog-close"),
  dialogLoading: document.getElementById("dialog-loading"),
  dialogContent: document.getElementById("dialog-content"),
  dialogPersonContent: document.getElementById("dialog-person-content"),
  dialogError: document.getElementById("dialog-error"),
  dialogErrorMessage: document.getElementById("dialog-error-message"),
  dialogRetry: document.getElementById("dialog-retry"),
  dialogErrorClose: document.getElementById("dialog-error-close"),
  dialogTitle: document.getElementById("dialog-title"),
  dialogTagline: document.getElementById("dialog-tagline"),
  dialogMeta: document.getElementById("dialog-meta"),
  dialogOverview: document.getElementById("dialog-overview"),
  dialogOverviewNote: document.getElementById("dialog-overview-note"),
  dialogRelease: document.getElementById("dialog-release"),
  dialogGenres: document.getElementById("dialog-genres"),
  dialogDirector: document.getElementById("dialog-director"),
  dialogLanguage: document.getElementById("dialog-language"),
  dialogStatus: document.getElementById("dialog-status"),
  dialogVotes: document.getElementById("dialog-votes"),
  dialogBackdrop: document.getElementById("dialog-backdrop"),
  dialogPoster: document.getElementById("dialog-poster"),
  dialogFavorite: document.getElementById("dialog-favorite"),
  dialogStatusWatchlist: document.getElementById("dialog-status-watchlist"),
  dialogStatusWatched: document.getElementById("dialog-status-watched"),
  dialogUserStars: document.getElementById("dialog-user-stars"),
  dialogNoteForm: document.getElementById("dialog-note-form"),
  dialogNoteInput: document.getElementById("dialog-note-input"),
  dialogTrailerToggle: document.getElementById("dialog-trailer-toggle"),
  dialogTrailerLink: document.getElementById("dialog-trailer-link"),
  dialogTrailerPanel: document.getElementById("dialog-trailer-panel"),
  dialogProvidersSection: document.getElementById("dialog-providers-section"),
  dialogProvidersBody: document.getElementById("dialog-providers-body"),
  dialogProvidersLink: document.getElementById("dialog-providers-link"),
  dialogCastSection: document.getElementById("dialog-cast-section"),
  dialogCastList: document.getElementById("dialog-cast-list"),
  dialogReviewsSection: document.getElementById("dialog-reviews-section"),
  dialogReviewsList: document.getElementById("dialog-reviews-list"),
  dialogRecsSection: document.getElementById("dialog-recs-section"),
  dialogRecsList: document.getElementById("dialog-recs-list"),
  personAvatar: document.getElementById("person-avatar"),
  personDepartment: document.getElementById("person-department"),
  personName: document.getElementById("person-name"),
  personMeta: document.getElementById("person-meta"),
  personBio: document.getElementById("person-bio"),
  personBioNote: document.getElementById("person-bio-note"),
  personMoviesSection: document.getElementById("person-movies-section"),
  personMoviesList: document.getElementById("person-movies-list"),
};

const state = {
  view: "home",
  configured: isConfigured(),
  genres: [],
  genresStatus: "idle",
  genresError: "",
  recentSearches: readRecentSearches(),
  instantSearch: {
    status: "closed",
    query: "",
    movies: [],
    activeIndex: -1,
    controller: null,
    requestId: 0,
  },
  random: {
    busy: false,
    useDiscoverFilters: false,
    seenIds: [],
  },
  home: {
    status: "idle",
    heroMovies: [],
    heroIndex: 0,
    heroTimer: null,
    heroPaused: false,
    sections: Object.fromEntries(
      HOME_SECTIONS.map((name) => [name, { status: "idle", movies: [], error: "" }]),
    ),
  },
  discover: {
    query: "",
    genreId: "",
    languageFilter: "",
    yearFilter: "",
    minRating: "",
    sortBy: DEFAULT_SORT,
    page: 1,
    totalPages: 1,
    totalResults: 0,
    rawItems: [],
    items: [],
    status: "idle",
    error: "",
    controller: null,
    requestId: 0,
  },
  favorites: {
    statusTab: "all",
    query: "",
    sortBy: "saved.desc",
  },
  details: {
    current: null,
    movie: null,
    fromRandom: false,
    history: [],
    controller: null,
    requestId: 0,
    trigger: null,
  },
  detailsCache: new Map(),
  personCache: new Map(),
  menuOpen: false,
};

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
}

async function closeTopLayer(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    if (dialog.hasAttribute("data-closing")) return;
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise((resolve) => window.setTimeout(resolve, 450)),
      ]);
    }
    if (!dialog.hasAttribute("data-closing")) return;
    dialog.removeAttribute("data-closing");
  }
  if (dialog.open) dialog.close();
}

function readRecentSearches() {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => getSafeText(item))
      .filter(Boolean)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearch(query) {
  const clean = getSafeText(query);
  if (clean.length < 2) return;
  const next = [
    clean,
    ...state.recentSearches.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);
  state.recentSearches = next;
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  updateRecentSearchesUI();
}

function removeRecentSearch(query) {
  state.recentSearches = state.recentSearches.filter((item) => item !== query);
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(state.recentSearches));
  } catch {
    // Ignore
  }
  updateRecentSearchesUI();
}

function clearAllRecentSearches() {
  state.recentSearches = [];
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore
  }
  updateRecentSearchesUI();
}

function updateRecentSearchesUI() {
  renderRecentSearches(dom.recentSearches, state.recentSearches, {
    onSelect: (query) => {
      dom.searchInput.value = query;
      dom.headerSearchInput.value = query;
      dom.clearSearch.hidden = false;
      state.discover.query = query;
      saveRecentSearch(query);
      loadDiscover({ reset: true });
    },
    onRemove: removeRecentSearch,
    onClearAll: clearAllRecentSearches,
  });
}

const debouncedSearch = debounce(() => {
  const query = getSafeText(dom.searchInput.value);
  if (!query) return;
  state.discover.query = query;
  dom.headerSearchInput.value = query;
  saveRecentSearch(query);
  loadDiscover({ reset: true });
}, 450);

const debouncedInstantSearch = debounce(() => {
  runInstantSearch();
}, 280);

function closeInstantDropdown() {
  state.instantSearch.controller?.abort();
  state.instantSearch.status = "closed";
  state.instantSearch.activeIndex = -1;
  dom.headerSearchInput.setAttribute("aria-expanded", "false");
  dom.headerSearchInput.removeAttribute("aria-activedescendant");
  dom.headerSearchDropdown.hidden = true;
  dom.headerSearchDropdown.replaceChildren();
}

function renderInstantDropdown() {
  const { status, query, movies, activeIndex } = state.instantSearch;
  renderHeaderSearchDropdown(dom.headerSearchDropdown, {
    status,
    query,
    movies,
    activeIndex,
    onSelectMovie: (movie) => {
      closeInstantDropdown();
      openDetails(movie);
    },
    onSeeAll: () => {
      closeInstantDropdown();
      submitHeaderSearch(query);
    },
  });

  const isOpen = !dom.headerSearchDropdown.hidden;
  dom.headerSearchInput.setAttribute("aria-expanded", isOpen ? "true" : "false");
  if (isOpen && activeIndex >= 0 && movies[activeIndex]) {
    dom.headerSearchInput.setAttribute("aria-activedescendant", `instant-opt-${activeIndex}`);
  } else {
    dom.headerSearchInput.removeAttribute("aria-activedescendant");
  }
}

async function runInstantSearch() {
  if (!state.configured) return;
  const query = getSafeText(dom.headerSearchInput.value);
  if (query.length < 2) {
    closeInstantDropdown();
    return;
  }

  state.instantSearch.controller?.abort();
  const controller = new AbortController();
  state.instantSearch.controller = controller;
  state.instantSearch.requestId += 1;
  const requestId = state.instantSearch.requestId;
  state.instantSearch.query = query;
  state.instantSearch.status = "loading";
  state.instantSearch.activeIndex = -1;
  renderInstantDropdown();

  try {
    const data = await searchMovies({ query, page: 1, signal: controller.signal });
    if (requestId !== state.instantSearch.requestId) return;
    state.instantSearch.movies = data.results.slice(0, 5);
    state.instantSearch.status = "ready";
    state.instantSearch.activeIndex = -1;
    renderInstantDropdown();
  } catch (error) {
    if (isAbortError(error) || requestId !== state.instantSearch.requestId) return;
    state.instantSearch.movies = [];
    state.instantSearch.status = "error";
    renderInstantDropdown();
  }
}

function getGenresById() {
  return new Map(state.genres.map((genre) => [genre.id, genre.name]));
}

function getGenreNameById(id) {
  return getGenresById().get(Number(id)) || "";
}

function getGenreNames(genreIds) {
  if (!Array.isArray(genreIds)) return [];
  const byId = getGenresById();
  return genreIds.map((id) => byId.get(id)).filter(Boolean);
}

function getPrimaryGenre(movie) {
  if (!movie) return "";
  if (Array.isArray(movie.genres) && movie.genres.length) {
    return movie.genres[0].name || "";
  }
  const names = getGenreNames(movie.genreIds);
  return names[0] || "";
}

function setSearchAvailability(enabled) {
  dom.headerSearchInput.disabled = !enabled;
  dom.discoverRandomBtn.disabled = !enabled;
  dom.searchInput.disabled = !enabled;
  dom.searchButton.disabled = !enabled;
  dom.clearSearch.disabled = !enabled;
  dom.genreFilter.disabled = !enabled;
  dom.languageFilter.disabled = !enabled;
  dom.yearFilter.disabled = !enabled;
  dom.ratingFilter.disabled = !enabled;
  dom.sortFilter.disabled = !enabled;
  dom.searchInput.placeholder = enabled
    ? "Cari judul film…"
    : "Aktifkan API key untuk mencari film";
  dom.headerSearchInput.placeholder = enabled ? "Cari judul film…" : "API key belum diatur";
}

function applyConfigurationState() {
  dom.configNotice.hidden = state.configured;
  setSearchAvailability(state.configured);
  HOME_SECTIONS.forEach((name) => {
    dom.sections[name].element.hidden =
      !state.configured || (name === "upcoming" && state.home.sections[name].status === "idle");
    if (!state.configured) {
      dom.sections[name].grid.replaceChildren();
      dom.sections[name].element.hidden = true;
    }
  });

  if (!state.configured) {
    renderHeroUnavailable(dom.hero, {
      configured: false,
      message:
        "Tambahkan API key TMDB di config.js untuk mulai menjelajahi film, poster, dan detail dari katalog TMDB.",
    });
    hideState(dom.discoverState);
    dom.discoverGrid.replaceChildren();
    dom.discoverGrid.hidden = true;
    dom.loadMore.hidden = true;
    dom.resultsCount.textContent = "";
    renderState(dom.discoverState, {
      type: "error",
      title: "API key TMDB belum diatur",
      message:
        "Salin config.example.js menjadi config.js, lalu isi tmdbApiKey. Setelah itu muat ulang halaman.",
      className: "state-panel",
    });
    dom.searchFeedback.textContent =
      "Pencarian memerlukan API key TMDB. Lihat petunjuk konfigurasi di bagian atas halaman.";
  }
}

function getRouteFromHash() {
  const route = window.location.hash.replace(/^#/, "").split("/")[0];
  return VIEWS.has(route) ? route : "home";
}

function setDocumentTitle() {
  if (state.view === "discover") {
    document.title = state.discover.query
      ? `Cari “${state.discover.query}” — Movie Explorer`
      : "Jelajahi katalog — Movie Explorer";
    return;
  }
  if (state.view === "favorites") {
    document.title = "Koleksi pribadi — Movie Explorer";
    return;
  }
  document.title = "Movie Explorer — Temukan film berikutnya";
}

function renderView(route) {
  state.view = route;
  Object.entries(dom.views).forEach(([name, element]) => {
    element.hidden = name !== route;
  });
  dom.navLinks.forEach((link) => {
    if (link.dataset.nav === route) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  closeMenu();
  closeInstantDropdown();
  setDocumentTitle();

  if (route === "home") {
    if (state.configured) {
      loadHome();
      startHeroAutoplay();
    }
  } else {
    stopHeroAutoplay();
    if (route === "discover") {
      if (state.configured) {
        ensureGenres();
        updateRecentSearchesUI();
        if (state.discover.status === "idle") loadDiscover({ reset: true });
        else renderDiscoverState();
      }
    } else if (route === "favorites") {
      renderFavorites();
    }
  }
}

function handleRouteChange() {
  const route = getRouteFromHash();
  renderView(route);
  if (window.scrollY > 24) window.scrollTo({ top: 0, behavior: "auto" });
}

function refreshVisibleCardsGenres() {
  if (state.home.status === "ready") {
    HOME_SECTIONS.forEach((name) => {
      const section = state.home.sections[name];
      if (section.status === "ready" && section.movies.length) {
        const displayMovies = getDisplaySectionMovies(name, section.movies);
        renderMovieGrid(dom.sections[name].grid, displayMovies, {
          onOpen: openDetails,
          onToggleFavorite: handleFavoriteToggle,
          isFavorite,
          getPrimaryGenre,
        });
        updateRailArrowState(dom.sections[name].grid);
      }
    });
  }
  if (state.view === "discover" && state.discover.status === "ready" && state.discover.items.length) {
    renderDiscoverGrid();
  }
  if (state.view === "favorites") {
    renderFavorites();
  }
}

async function ensureGenres() {
  if (!state.configured || state.genresStatus === "loading" || state.genresStatus === "ready") {
    return;
  }
  state.genresStatus = "loading";
  state.genresError = "";
  dom.genreFilter.disabled = true;
  try {
    state.genres = await getMovieGenres();
    state.genresStatus = "ready";
    populateGenreSelect(dom.genreFilter, state.genres, state.discover.genreId);
    dom.genreFilter.disabled = false;
    updateGenrePillsUI();
    if (state.home.heroMovies.length) renderHomeHero();
    refreshVisibleCardsGenres();
    if (state.view === "discover") updateFilterUI();
  } catch (error) {
    state.genresStatus = "error";
    state.genresError = error instanceof ApiError ? error.message : "Genre tidak dapat dimuat.";
    populateGenreSelect(dom.genreFilter, [], "");
    dom.genreFilter.disabled = true;
    dom.genrePills.hidden = true;
    if (state.view === "discover") {
      showToast("Daftar genre tidak dapat dimuat. Pencarian tetap tersedia.", "error");
    }
  }
}

function updateGenrePillsUI() {
  renderGenrePills(dom.genrePills, state.genres, state.discover.genreId, (genreId) => {
    state.discover.genreId = state.discover.genreId === genreId ? "" : genreId;
    handleFilterChange();
  });
}

function setSectionLoading(name) {
  const section = state.home.sections[name];
  const refs = dom.sections[name];
  section.status = "loading";
  section.error = "";
  refs.element.hidden = false;
  refs.grid.hidden = false;
  hideState(refs.state);
  renderSkeletonGrid(refs.grid, 6);
}

function getDisplaySectionMovies(name, movies) {
  if (name !== "trending") return movies.slice(0, HOME_SECTION_LIMIT);
  const heroPrimaryId = state.home.heroMovies[0]?.id;
  const filtered = heroPrimaryId
    ? movies.filter((movie) => movie.id !== heroPrimaryId)
    : movies;
  return (filtered.length ? filtered : movies).slice(0, HOME_SECTION_LIMIT);
}

function renderSectionResult(name, result) {
  const refs = dom.sections[name];
  const section = state.home.sections[name];

  if (result.status === "fulfilled") {
    const movies = result.value.results;
    section.status = movies.length ? "ready" : "empty";
    section.movies = movies;
    section.error = "";
    refs.element.hidden = name === "upcoming" && movies.length === 0;
    refs.grid.hidden = false;
    hideState(refs.state);
    if (movies.length) {
      renderMovieGrid(refs.grid, getDisplaySectionMovies(name, movies), {
        onOpen: openDetails,
        onToggleFavorite: handleFavoriteToggle,
        isFavorite,
        getPrimaryGenre,
      });
      updateRailArrowState(refs.grid);
    } else {
      refs.grid.replaceChildren();
      renderState(refs.state, {
        type: "empty",
        title: "Belum ada film di daftar ini",
        message: "TMDB tidak mengembalikan film untuk bagian ini saat ini.",
        className: "shelf-state",
      });
    }
    return;
  }

  section.status = "error";
  section.movies = [];
  section.error =
    result.reason instanceof ApiError
      ? result.reason.message
      : "Daftar film tidak dapat dimuat.";
  refs.element.hidden = name === "upcoming";
  refs.grid.replaceChildren();
  refs.grid.hidden = true;
  if (name !== "upcoming") {
    renderState(refs.state, {
      type: "error",
      title: "Bagian ini belum bisa dimuat",
      message: section.error,
      actionLabel: "Coba lagi",
      onAction: () => retryHomeSection(name),
      className: "shelf-state",
    });
  }
}

function pickHeroMovies() {
  const pool = [
    ...state.home.sections.trending.movies,
    ...state.home.sections.popular.movies,
    ...state.home.sections.top_rated.movies,
  ];
  const unique = mergeUniqueMovies([], pool);
  const withBackdropAndOverview = unique.filter((movie) => movie.backdropPath && movie.overview);
  const withBackdrop = unique.filter((movie) => movie.backdropPath);
  const prioritized = mergeUniqueMovies(withBackdropAndOverview, withBackdrop);
  const fallback = prioritized.length ? prioritized : unique;
  return fallback.slice(0, HERO_SLIDE_LIMIT);
}

function stopHeroAutoplay() {
  if (state.home.heroTimer !== null) {
    window.clearInterval(state.home.heroTimer);
    state.home.heroTimer = null;
  }
}

function startHeroAutoplay() {
  stopHeroAutoplay();
  if (
    state.view !== "home" ||
    state.home.heroPaused ||
    state.home.heroMovies.length <= 1 ||
    reducedMotionQuery.matches ||
    dom.dialog.open
  ) {
    return;
  }
  state.home.heroTimer = window.setInterval(() => {
    stepHeroSlide(1, false);
  }, HERO_AUTOPLAY_MS);
}

function selectHeroSlide(index) {
  if (!state.home.heroMovies.length) return;
  const total = state.home.heroMovies.length;
  state.home.heroIndex = ((index % total) + total) % total;
  renderHomeHero();
  startHeroAutoplay();
}

function stepHeroSlide(delta, restartTimer = true) {
  if (!state.home.heroMovies.length) return;
  const total = state.home.heroMovies.length;
  state.home.heroIndex = ((state.home.heroIndex + delta) % total + total) % total;
  renderHomeHero();
  if (restartTimer) startHeroAutoplay();
}

async function handlePickRandomMovie({ useDiscoverFilters = false, triggerButton = null } = {}) {
  if (!state.configured || state.random.busy) return;
  state.random.busy = true;
  state.random.useDiscoverFilters = useDiscoverFilters;
  if (triggerButton) setLoadingButton(triggerButton, true, "Memilih…");

  try {
    const movie = await getRandomMovie({
      genreId: useDiscoverFilters ? state.discover.genreId : "",
      yearFilter: useDiscoverFilters ? state.discover.yearFilter : "",
      languageFilter: useDiscoverFilters ? state.discover.languageFilter : "",
      minRating: useDiscoverFilters ? state.discover.minRating : "7",
      excludeIds: state.random.seenIds,
    });
    state.random.seenIds = [...state.random.seenIds.slice(-14), movie.id];
    openDetails(movie, { pushHistory: false, fromRandom: true });
    showToast(`Pilihan acak untukmu: ${movie.title}`);
  } catch (error) {
    if (!isAbortError(error)) {
      showToast(error.message || "Belum berhasil memilih film acak.", "error");
    }
  } finally {
    state.random.busy = false;
    if (triggerButton) setLoadingButton(triggerButton, false);
  }
}

function renderHomeHero() {
  const movies = state.home.heroMovies;
  if (!movies.length) {
    renderHeroUnavailable(dom.hero, {
      configured: true,
      message: "Data film sedang tidak dapat dimuat. Coba lagi dari bagian di bawah.",
    });
    return;
  }
  renderHero(dom.hero, movies, state.home.heroIndex, {
    getGenreNames,
    onOpen: openDetails,
    onToggleFavorite: handleFavoriteToggle,
    isFavorite,
    onSelectSlide: selectHeroSlide,
    onStepSlide: stepHeroSlide,
    onPickRandom: (btn) => handlePickRandomMovie({ useDiscoverFilters: false, triggerButton: btn }),
  });
}

async function loadHome() {
  if (!state.configured) return;
  if (state.home.status === "loading" || state.home.status === "ready") return;
  state.home.status = "loading";
  renderHeroLoading(dom.hero);
  HOME_SECTIONS.forEach((name) => {
    if (name === "upcoming") dom.sections[name].element.hidden = false;
    setSectionLoading(name);
  });

  const results = await Promise.allSettled(
    HOME_SECTIONS.map((name) => SECTION_ENDPOINTS[name]()),
  );

  HOME_SECTIONS.forEach((name, index) => {
    const res = results[index];
    if (res.status === "fulfilled") {
      state.home.sections[name].movies = res.value.results;
    }
  });

  state.home.heroMovies = pickHeroMovies();
  state.home.heroIndex = 0;

  HOME_SECTIONS.forEach((name, index) => {
    renderSectionResult(name, results[index]);
  });

  renderHomeHero();
  state.home.status = state.home.heroMovies.length ? "ready" : "error";
  startHeroAutoplay();

  if (!state.home.heroMovies.length) {
    renderHeroUnavailable(dom.hero, {
      configured: true,
      message: "TMDB belum mengembalikan data film yang bisa ditampilkan. Coba lagi nanti.",
    });
  }
}

async function retryHomeSection(name) {
  if (!state.configured) return;
  setSectionLoading(name);
  try {
    const data = await SECTION_ENDPOINTS[name]();
    state.home.sections[name].movies = data.results;
    if (!state.home.heroMovies.length) {
      state.home.heroMovies = pickHeroMovies();
      state.home.heroIndex = 0;
      renderHomeHero();
      startHeroAutoplay();
    }
    renderSectionResult(name, { status: "fulfilled", value: data });
    state.home.status = "ready";
  } catch (error) {
    renderSectionResult(name, { status: "rejected", reason: error });
  }
}

function updateRailArrowState(rail) {
  if (!rail) return;
  const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
  const atStart = rail.scrollLeft <= 4;
  const atEnd = maxScroll <= 4 || rail.scrollLeft >= maxScroll - 4;

  const prevBtn = document.querySelector(`[data-rail-target="${rail.id}"][data-rail-dir="prev"]`);
  const nextBtn = document.querySelector(`[data-rail-target="${rail.id}"][data-rail-dir="next"]`);
  if (prevBtn) prevBtn.disabled = atStart;
  if (nextBtn) nextBtn.disabled = atEnd;
}

function scrollRail(railId, direction) {
  const rail = document.getElementById(railId);
  if (!rail) return;
  const delta = Math.max(260, Math.round(rail.clientWidth * 0.8));
  rail.scrollBy({
    left: direction === "next" ? delta : -delta,
    behavior: reducedMotionQuery.matches ? "auto" : "smooth",
  });
}

function getMode() {
  return state.discover.query ? "search" : "discover";
}

function applyLocalFilters() {
  if (getMode() === "discover") return [...state.discover.rawItems];
  const byGenre = filterByGenre(state.discover.rawItems, state.discover.genreId);
  const byLang = filterByLanguage(byGenre, state.discover.languageFilter);
  const byYear = filterByYear(byLang, state.discover.yearFilter);
  const byRating = filterByMinRating(byYear, state.discover.minRating);
  return sortMovies(byRating, state.discover.sortBy);
}

function getActiveGenreName() {
  return state.genres.find((genre) => String(genre.id) === String(state.discover.genreId))?.name || "";
}

function hasActiveDiscoverFilters() {
  return Boolean(
    state.discover.genreId ||
    state.discover.languageFilter ||
    state.discover.yearFilter ||
    state.discover.minRating ||
    state.discover.sortBy !== DEFAULT_SORT,
  );
}

function updateResultsHeading() {
  if (state.discover.query) {
    dom.resultsEyebrow.textContent = "Hasil pencarian";
    dom.resultsTitle.textContent = `“${state.discover.query}”`;
  } else {
    const genreName = getActiveGenreName();
    const langLabel = LANGUAGE_LABELS[state.discover.languageFilter] || "";
    const eyebrowParts = [
      genreName ? `Genre ${genreName}` : "",
      langLabel ? `Film ${langLabel}` : "",
    ].filter(Boolean);
    dom.resultsEyebrow.textContent = eyebrowParts.length ? eyebrowParts.join(" · ") : "Koleksi pilihan";
    const sortTitle = {
      "popularity.desc": "Film populer",
      "vote_average.desc": "Rating tertinggi",
      "primary_release_date.desc": "Rilis terbaru",
      "vote_count.desc": "Paling banyak dinilai",
    }[state.discover.sortBy] || "Film populer";
    dom.resultsTitle.textContent = sortTitle;
  }

  if (state.discover.status === "loading" || state.discover.status === "idle" || state.discover.status === "error") {
    dom.resultsCount.textContent = "";
    return;
  }

  const displayed = state.discover.items.length;
  const loaded = state.discover.rawItems.length;
  const total = state.discover.totalResults;
  if (getMode() === "search" && loaded > displayed) {
    dom.resultsCount.textContent = `${formatNumber(displayed)} cocok dari ${formatNumber(loaded)} hasil yang dimuat`;
  } else if (total > 0) {
    dom.resultsCount.textContent = `${formatNumber(displayed)} film dimuat dari ${formatNumber(total)} hasil`;
  } else {
    dom.resultsCount.textContent = displayed ? `${formatNumber(displayed)} film` : "";
  }
}

function updateFilterUI() {
  dom.genreFilter.value = state.discover.genreId;
  dom.languageFilter.value = state.discover.languageFilter;
  dom.yearFilter.value = state.discover.yearFilter;
  dom.ratingFilter.value = state.discover.minRating;
  dom.sortFilter.value = state.discover.sortBy;
  updateGenrePillsUI();

  dom.clearFilters.hidden = !hasActiveDiscoverFilters();

  renderFilterChips(dom.activeFilters, {
    genreName: getActiveGenreName(),
    languageLabel: LANGUAGE_LABELS[state.discover.languageFilter] || "",
    yearLabel: state.discover.yearFilter ? YEAR_LABELS[state.discover.yearFilter] || state.discover.yearFilter : "",
    ratingLabel: RATING_LABELS[state.discover.minRating] || "",
    sortLabel: state.discover.sortBy !== DEFAULT_SORT ? SORT_LABELS[state.discover.sortBy] : "",
    onRemoveGenre: () => {
      state.discover.genreId = "";
      handleFilterChange();
    },
    onRemoveLanguage: () => {
      state.discover.languageFilter = "";
      handleFilterChange();
    },
    onRemoveYear: () => {
      state.discover.yearFilter = "";
      handleFilterChange();
    },
    onRemoveRating: () => {
      state.discover.minRating = "";
      handleFilterChange();
    },
    onRemoveSort: () => {
      state.discover.sortBy = DEFAULT_SORT;
      handleFilterChange();
    },
  });

  updateResultsHeading();
}

function renderDiscoverGrid() {
  if (!state.discover.items.length) {
    dom.discoverGrid.replaceChildren();
    dom.discoverGrid.hidden = true;
    return;
  }
  dom.discoverGrid.hidden = false;
  renderMovieGrid(dom.discoverGrid, state.discover.items, {
    onOpen: openDetails,
    onToggleFavorite: handleFavoriteToggle,
    isFavorite,
    getPrimaryGenre,
  });
}

function renderDiscoverEmpty() {
  const hasFilters = hasActiveDiscoverFilters();
  const hasMore = state.discover.page < state.discover.totalPages;

  if (!state.discover.items.length) {
    if (state.discover.query) {
      renderState(dom.discoverState, {
        type: "empty",
        title: "Tidak ada hasil yang cocok",
        message: hasFilters
          ? "Tidak ada film pada hasil yang dimuat yang cocok dengan filter ini. Coba hapus filter atau muat lebih banyak."
          : `TMDB tidak menemukan film untuk “${state.discover.query}”. Coba kata kunci lain.`,
        actionLabel: hasFilters ? "Reset filter" : "Hapus pencarian",
        onAction: hasFilters ? resetFilters : clearSearchAndReload,
        className: "state-panel",
      });
    } else {
      renderState(dom.discoverState, {
        type: "empty",
        title: "Belum ada film",
        message: hasFilters
          ? "Kombinasi filter ini tidak mengembalikan film. Coba ubah genre, bahasa, tahun, atau rating minimal."
          : "TMDB belum mengembalikan film untuk katalog ini.",
        actionLabel: hasFilters ? "Reset filter" : "",
        onAction: hasFilters ? resetFilters : null,
        className: "state-panel",
      });
    }
    if (hasMore) {
      dom.loadMore.hidden = false;
    }
    return;
  }

  hideState(dom.discoverState);
}

function renderDiscoverState() {
  if (state.discover.status === "loading" || state.discover.status === "idle") {
    dom.discoverGrid.hidden = false;
    hideState(dom.discoverState);
    dom.loadMore.hidden = true;
    renderSkeletonGrid(dom.discoverGrid, 12);
    updateResultsHeading();
    updateFilterUI();
    return;
  }

  if (state.discover.status === "error") {
    dom.discoverGrid.hidden = true;
    dom.discoverGrid.replaceChildren();
    dom.loadMore.hidden = true;
    renderState(dom.discoverState, {
      type: "error",
      title: "Pencarian belum berhasil",
      message: state.discover.error || "Data film tidak dapat dimuat.",
      actionLabel: "Coba lagi",
      onAction: () => loadDiscover({ reset: true }),
      className: "state-panel",
    });
    updateResultsHeading();
    updateFilterUI();
    return;
  }

  renderDiscoverGrid();
  renderDiscoverEmpty();
  dom.loadMore.hidden = !(state.discover.page < state.discover.totalPages);
  updateResultsHeading();
  updateFilterUI();
}

async function loadDiscover({ reset = true } = {}) {
  if (!state.configured) return;
  if (state.discover.status === "loading" && !reset) return;
  if (!reset && state.discover.page >= state.discover.totalPages) return;

  state.discover.controller?.abort();
  const controller = new AbortController();
  state.discover.controller = controller;
  state.discover.requestId += 1;
  const requestId = state.discover.requestId;
  const page = reset ? 1 : state.discover.page + 1;
  const query = state.discover.query;
  const mode = getMode();

  if (reset) {
    state.discover.status = "loading";
    state.discover.items = [];
    state.discover.rawItems = [];
    dom.discoverGrid.hidden = false;
    dom.discoverGrid.setAttribute("aria-busy", "true");
    hideState(dom.discoverState);
    dom.loadMore.hidden = true;
    renderSkeletonGrid(dom.discoverGrid, 12);
  } else {
    state.discover.status = "loading-more";
    dom.discoverGrid.setAttribute("aria-busy", "true");
    setLoadingButton(dom.loadMore, true, "Memuat…");
  }

  setDocumentTitle();
  updateResultsHeading();
  updateFilterUI();

  try {
    const data =
      mode === "search"
        ? await searchMovies({ query, page, signal: controller.signal })
        : await discoverMovies({
            genreId: state.discover.genreId,
            languageFilter: state.discover.languageFilter,
            yearFilter: state.discover.yearFilter,
            minRating: state.discover.minRating,
            sortBy: state.discover.sortBy,
            page,
            signal: controller.signal,
          });

    if (requestId !== state.discover.requestId) return;

    state.discover.rawItems = reset
      ? data.results
      : mergeUniqueMovies(state.discover.rawItems, data.results);
    state.discover.items =
      mode === "search" ? applyLocalFilters() : [...state.discover.rawItems];
    state.discover.page = data.page || page;
    state.discover.totalPages = data.totalPages || 1;
    state.discover.totalResults = data.totalResults || 0;
    state.discover.status = "ready";
    state.discover.error = "";
    dom.discoverGrid.setAttribute("aria-busy", "false");
    setLoadingButton(dom.loadMore, false);

    const loadedCount = state.discover.items.length;
    announce(loadedCount ? `${loadedCount} film ditampilkan.` : "Tidak ada film ditemukan.");
    renderDiscoverState();
  } catch (error) {
    if (isAbortError(error) || requestId !== state.discover.requestId) return;
    setLoadingButton(dom.loadMore, false);
    dom.discoverGrid.setAttribute("aria-busy", "false");
    const message =
      error instanceof ApiError ? error.message : "Terjadi kesalahan saat mengambil data film.";
    if (reset) {
      state.discover.status = "error";
      state.discover.error = message;
      state.discover.items = [];
      state.discover.rawItems = [];
      renderDiscoverState();
    } else {
      state.discover.status = "ready";
      showToast(message, "error");
      renderDiscoverState();
    }
  }
}

function applyDiscoverPreset(presetKey) {
  const preset = DISCOVER_PRESETS[presetKey];
  if (!preset) return;
  debouncedSearch.cancel();
  state.discover.query = "";
  state.discover.genreId = preset.genreId;
  state.discover.languageFilter = preset.languageFilter;
  state.discover.yearFilter = preset.yearFilter;
  state.discover.minRating = preset.minRating;
  state.discover.sortBy = preset.sortBy;
  dom.searchInput.value = "";
  dom.headerSearchInput.value = "";
  dom.clearSearch.hidden = true;
  if (window.location.hash !== "#discover") {
    state.discover.status = "idle";
    window.location.hash = "#discover";
  } else {
    loadDiscover({ reset: true });
  }
}

function handleFilterChange() {
  if (!state.configured) return;
  if (getMode() === "search") {
    state.discover.items = applyLocalFilters();
    state.discover.status = "ready";
    renderDiscoverState();
    return;
  }
  loadDiscover({ reset: true });
}

function resetFilters() {
  state.discover.genreId = "";
  state.discover.languageFilter = "";
  state.discover.yearFilter = "";
  state.discover.minRating = "";
  state.discover.sortBy = DEFAULT_SORT;
  updateFilterUI();
  if (state.configured) {
    if (getMode() === "search") {
      state.discover.items = applyLocalFilters();
      renderDiscoverState();
    } else {
      loadDiscover({ reset: true });
    }
  }
}

function clearSearchAndReload() {
  debouncedSearch.cancel();
  dom.searchInput.value = "";
  dom.headerSearchInput.value = "";
  dom.clearSearch.hidden = true;
  state.discover.query = "";
  setSearchFeedback("Tekan Enter atau tombol Cari. Pencarian berjalan otomatis saat Anda berhenti mengetik.");
  if (state.configured) loadDiscover({ reset: true });
  dom.searchInput.focus();
}

function setSearchFeedback(message, isError = false) {
  dom.searchFeedback.textContent = message;
  dom.searchFeedback.classList.toggle("is-error", isError);
  dom.searchInput.setAttribute("aria-invalid", isError ? "true" : "false");
}

function handleSearchInput() {
  const query = getSafeText(dom.searchInput.value);
  dom.clearSearch.hidden = !dom.searchInput.value;
  dom.headerSearchInput.value = dom.searchInput.value;
  if (dom.searchInput.value && !query) {
    debouncedSearch.cancel();
    return;
  }
  setSearchFeedback(
    query
      ? "Pencarian berjalan otomatis saat Anda berhenti mengetik."
      : "Tekan Enter atau tombol Cari. Pencarian berjalan otomatis saat Anda berhenti mengetik.",
  );
  debouncedSearch.cancel();
  if (!query) {
    if (state.discover.query) {
      state.discover.query = "";
      if (state.configured) loadDiscover({ reset: true });
    }
    return;
  }
  debouncedSearch();
}

function handleSearchSubmit(event) {
  event.preventDefault();
  debouncedSearch.cancel();
  const query = getSafeText(dom.searchInput.value);
  if (!query) {
    setSearchFeedback("Masukkan judul film terlebih dahulu.", true);
    dom.searchInput.focus();
    return;
  }
  setSearchFeedback("Tekan Enter atau tombol Cari. Pencarian berjalan otomatis saat Anda berhenti mengetik.");
  state.discover.query = query;
  dom.headerSearchInput.value = query;
  saveRecentSearch(query);
  loadDiscover({ reset: true });
}

function submitHeaderSearch(queryOverride) {
  if (!state.configured) return;
  const query = getSafeText(queryOverride ?? dom.headerSearchInput.value);
  closeInstantDropdown();
  dom.searchInput.value = query;
  dom.headerSearchInput.value = query;
  dom.clearSearch.hidden = !query;
  state.discover.query = query;
  if (query) saveRecentSearch(query);

  if (state.view !== "discover") {
    state.discover.status = "idle";
    window.location.hash = "#discover";
  } else {
    loadDiscover({ reset: true });
  }
}

function handleHeaderSearchSubmit(event) {
  event.preventDefault();
  const { status, movies, activeIndex } = state.instantSearch;
  if (status === "ready" && activeIndex >= 0 && movies[activeIndex]) {
    closeInstantDropdown();
    openDetails(movies[activeIndex]);
    return;
  }
  submitHeaderSearch();
}

function handleHeaderSearchKeydown(event) {
  if (dom.headerSearchDropdown.hidden) return;
  const count = state.instantSearch.movies.length;
  if (event.key === "Escape") {
    event.preventDefault();
    closeInstantDropdown();
    return;
  }
  if (!count) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.instantSearch.activeIndex = (state.instantSearch.activeIndex + 1) % count;
    renderInstantDropdown();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.instantSearch.activeIndex =
      state.instantSearch.activeIndex <= 0 ? count - 1 : state.instantSearch.activeIndex - 1;
    renderInstantDropdown();
  }
}

function renderFavorites() {
  const allFavorites = getFavorites();
  const count = allFavorites.length;
  const watchedCount = allFavorites.filter((m) => m.status === "watched").length;
  const watchlistCount = count - watchedCount;

  dom.favoritesSummary.textContent = count
    ? `${formatNumber(count)} film tersimpan · ${formatNumber(watchedCount)} sudah ditonton · ${formatNumber(watchlistCount)} ingin ditonton.`
    : "Belum ada film di koleksi pribadimu.";
  updateFavoritesCount(count);
  dom.exportFavorites.disabled = count === 0;
  dom.favoritesTabs.hidden = count === 0;
  dom.favoritesToolbar.hidden = count === 0;
  dom.tabCountAll.textContent = String(count);
  dom.tabCountWatchlist.textContent = String(watchlistCount);
  dom.tabCountWatched.textContent = String(watchedCount);

  dom.favoritesTabs.querySelectorAll("[data-status-tab]").forEach((tab) => {
    const active = tab.dataset.statusTab === state.favorites.statusTab;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });

  renderCollectionStats(dom.favoritesStats, allFavorites, getGenreNameById);

  if (!count) {
    state.favorites.query = "";
    state.favorites.statusTab = "all";
    dom.favoritesSearch.value = "";
    dom.favoritesGrid.hidden = true;
    dom.favoritesGrid.replaceChildren();
    renderState(dom.favoritesState, {
      type: "empty",
      title: "Koleksi pribadimu masih kosong",
      message:
        "Tekan ikon hati pada kartu film atau atur status tontonan di detail film untuk mulai membangun daftar tontonmu.",
      actionLabel: "Jelajahi katalog",
      onAction: () => {
        window.location.hash = "#discover";
      },
      className: "state-panel",
    });
    return;
  }

  let filtered = allFavorites;
  if (state.favorites.statusTab === "watched") {
    filtered = filtered.filter((movie) => movie.status === "watched");
  } else if (state.favorites.statusTab === "watchlist") {
    filtered = filtered.filter((movie) => movie.status !== "watched");
  }

  const filterQuery = getSafeText(state.favorites.query).toLowerCase();
  if (filterQuery) {
    filtered = filtered.filter(
      (movie) =>
        movie.title.toLowerCase().includes(filterQuery) ||
        (movie.note && movie.note.toLowerCase().includes(filterQuery)),
    );
  }

  const sorted = sortMovies(filtered, state.favorites.sortBy);

  if (!sorted.length) {
    dom.favoritesGrid.hidden = true;
    dom.favoritesGrid.replaceChildren();
    const isTabEmpty = !filterQuery && state.favorites.statusTab !== "all";
    renderState(dom.favoritesState, {
      type: "empty",
      title: isTabEmpty
        ? state.favorites.statusTab === "watched"
          ? "Belum ada film yang ditandai sudah ditonton"
          : "Daftar ingin ditonton masih kosong"
        : "Tidak ada film yang cocok",
      message: isTabEmpty
        ? "Buka detail film mana saja untuk mengubah status tontonan, memberi rating 1–5 bintang, atau menulis catatan."
        : `Tidak ada film atau catatan tersimpan untuk “${state.favorites.query}”.`,
      actionLabel: isTabEmpty ? "Lihat semua koleksi" : "Hapus saringan",
      onAction: () => {
        if (isTabEmpty) {
          state.favorites.statusTab = "all";
        } else {
          state.favorites.query = "";
          dom.favoritesSearch.value = "";
        }
        renderFavorites();
      },
      className: "state-panel",
    });
    return;
  }

  hideState(dom.favoritesState);
  dom.favoritesGrid.hidden = false;
  renderMovieGrid(dom.favoritesGrid, sorted, {
    onOpen: openDetails,
    onToggleFavorite: handleFavoriteToggle,
    isFavorite,
    getPrimaryGenre,
    showPersonalMeta: true,
  });
}

function handleExportFavorites() {
  if (!getFavoritesCount()) {
    showToast("Belum ada data koleksi untuk diekspor.", "error");
    return;
  }
  const json = exportCollectionJson();
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `movie-explorer-koleksi-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Koleksi berhasil diekspor ke file JSON.");
}

async function handleImportFavoritesFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const result = importCollectionJson(text);
    const parts = [];
    if (result.added) parts.push(`${result.added} film ditambahkan`);
    if (result.updated) parts.push(`${result.updated} diperbarui`);
    showToast(`Impor selesai: ${parts.join(", ") || `${result.total} film dimuat`}.`);
  } catch (error) {
    showToast(error.message || "Gagal mengimpor file JSON.", "error");
  }
}

function handleClearAllFavorites() {
  const previous = clearFavorites();
  if (!previous.length) return;
  showToast(`${previous.length} film di koleksi dihapus.`, {
    actionLabel: "Urungkan",
    duration: 5500,
    onAction: () => {
      restoreFavorites(previous);
      showToast("Koleksi pribadi dipulihkan.");
    },
  });
}

function handleFavoriteToggle(movie) {
  try {
    const result = toggleFavorite(movie);
    updateFavoritesCount(result.favorites.length);
    syncFavoriteButtons(document, isFavorite);
    if (state.details.movie?.id === movie.id) {
      updateFavoriteButton(dom.dialogFavorite, isFavorite(movie.id), movie.title);
      updatePersonalLogUI(getDialogElements(), result.entry);
    }
    if (state.view === "favorites") renderFavorites();
    showToast(
      result.added
        ? `${movie.title} disimpan ke koleksi.`
        : `${movie.title} dihapus dari koleksi.`,
    );
  } catch (error) {
    showToast(error.message || "Koleksi tidak dapat diperbarui.", "error");
  }
}

function handlePersonalStatusUpdate(status) {
  const movie = state.details.movie;
  if (!movie) return;
  try {
    const result = updateFavoriteEntry(movie, { status });
    updatePersonalLogUI(getDialogElements(), result.entry);
    updateFavoriteButton(dom.dialogFavorite, true, movie.title);
    showToast(
      status === "watched"
        ? `${movie.title} ditandai sudah ditonton.`
        : `${movie.title} masuk daftar ingin ditonton.`,
    );
  } catch (error) {
    showToast(error.message || "Status tontonan gagal diperbarui.", "error");
  }
}

function handlePersonalRatingUpdate(starValue) {
  const movie = state.details.movie;
  if (!movie) return;
  const current = getFavoriteEntry(movie.id)?.userRating || 0;
  const nextRating = current === starValue ? 0 : starValue;
  try {
    const result = updateFavoriteEntry(movie, { userRating: nextRating });
    updatePersonalLogUI(getDialogElements(), result.entry);
    updateFavoriteButton(dom.dialogFavorite, true, movie.title);
    showToast(
      nextRating > 0
        ? `Rating pribadi ${nextRating}/5 disimpan untuk ${movie.title}.`
        : `Rating pribadi untuk ${movie.title} dihapus.`,
    );
  } catch (error) {
    showToast(error.message || "Rating pribadi gagal disimpan.", "error");
  }
}

function handlePersonalNoteSubmit(event) {
  event.preventDefault();
  const movie = state.details.movie;
  if (!movie) return;
  const note = getSafeText(dom.dialogNoteInput.value);
  try {
    const result = updateFavoriteEntry(movie, { note });
    updatePersonalLogUI(getDialogElements(), result.entry);
    updateFavoriteButton(dom.dialogFavorite, true, movie.title);
    showToast(note ? "Catatan pribadi disimpan." : "Catatan pribadi dikosongkan.");
  } catch (error) {
    showToast(error.message || "Catatan pribadi gagal disimpan.", "error");
  }
}

function getDialogElements() {
  return {
    loading: dom.dialogLoading,
    content: dom.dialogContent,
    personContent: dom.dialogPersonContent,
    error: dom.dialogError,
    errorMessage: dom.dialogErrorMessage,
    retry: dom.dialogRetry,
    title: dom.dialogTitle,
    tagline: dom.dialogTagline,
    meta: dom.dialogMeta,
    overview: dom.dialogOverview,
    overviewNote: dom.dialogOverviewNote,
    release: dom.dialogRelease,
    genres: dom.dialogGenres,
    director: dom.dialogDirector,
    language: dom.dialogLanguage,
    status: dom.dialogStatus,
    votes: dom.dialogVotes,
    backdrop: dom.dialogBackdrop,
    poster: dom.dialogPoster,
    favorite: dom.dialogFavorite,
    statusWatchlist: dom.dialogStatusWatchlist,
    statusWatched: dom.dialogStatusWatched,
    userStars: dom.dialogUserStars,
    noteInput: dom.dialogNoteInput,
    trailerToggle: dom.dialogTrailerToggle,
    trailerLink: dom.dialogTrailerLink,
    trailerPanel: dom.dialogTrailerPanel,
    providersSection: dom.dialogProvidersSection,
    providersBody: dom.dialogProvidersBody,
    providersLink: dom.dialogProvidersLink,
    castSection: dom.dialogCastSection,
    castList: dom.dialogCastList,
    reviewsSection: dom.dialogReviewsSection,
    reviewsList: dom.dialogReviewsList,
    recsSection: dom.dialogRecsSection,
    recsList: dom.dialogRecsList,
    personAvatar: dom.personAvatar,
    personDepartment: dom.personDepartment,
    personName: dom.personName,
    personMeta: dom.personMeta,
    personBio: dom.personBio,
    personBioNote: dom.personBioNote,
    personMoviesSection: dom.personMoviesSection,
    personMoviesList: dom.personMoviesList,
  };
}

function updateDialogTopControls() {
  dom.dialogBack.hidden = state.details.history.length === 0;
  dom.dialogReroll.hidden = !state.details.fromRandom || state.details.current?.type !== "movie";
}

function openDetails(movie, { pushHistory = false, fromRandom = false } = {}) {
  if (!movie) return;

  if (pushHistory && state.details.current) {
    state.details.history.push(state.details.current);
  } else if (!pushHistory && !dom.dialog.open) {
    state.details.history = [];
    state.details.trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  state.details.fromRandom = fromRandom;
  state.details.current = { type: "movie", data: movie };
  state.details.movie = movie;
  updateDialogTopControls();
  renderDialogLoading(getDialogElements());
  dom.dialogTitle.textContent = movie.title;
  dom.dialogFrame.scrollTop = 0;

  if (!dom.dialog.open) {
    stopHeroAutoplay();
    dom.dialog.showModal();
    dom.dialogClose.focus();
  }

  const cached = state.detailsCache.get(movie.id);
  if (cached) {
    renderDialogMovie(cached);
    return;
  }

  if (!state.configured) {
    renderDialogError(
      getDialogElements(),
      "Detail film memerlukan API key TMDB. Isi config.js lalu muat ulang halaman.",
      () => openDetails(movie, { pushHistory: false, fromRandom }),
    );
    return;
  }

  loadDetails(movie);
}

async function loadDetails(movie) {
  state.details.controller?.abort();
  const controller = new AbortController();
  state.details.controller = controller;
  state.details.requestId += 1;
  const requestId = state.details.requestId;
  renderDialogLoading(getDialogElements());

  try {
    const details = await getMovieDetails(movie.id, { signal: controller.signal });
    if (requestId !== state.details.requestId) return;
    state.detailsCache.set(movie.id, details);
    state.details.current = { type: "movie", data: details };
    state.details.movie = details;
    if (details.runtime) syncMovieRuntime(details.id, details.runtime);
    renderDialogMovie(details);
  } catch (error) {
    if (isAbortError(error) || requestId !== state.details.requestId) return;
    renderDialogError(
      getDialogElements(),
      error instanceof ApiError ? error.message : "Detail film tidak dapat dimuat.",
      () => loadDetails(movie),
    );
  }
}

function renderDialogMovie(movie) {
  state.details.current = { type: "movie", data: movie };
  state.details.movie = movie;
  updateDialogTopControls();
  renderDialogDetails(getDialogElements(), movie, {
    genreNames: Array.isArray(movie.genres)
      ? movie.genres.map((genre) => genre.name).filter(Boolean)
      : getGenreNames(movie.genreIds),
    entry: getFavoriteEntry(movie.id),
    isFavorite,
    onOpenRecommendation: (recMovie) => openDetails(recMovie, { pushHistory: true }),
    onOpenPerson: (person) => openPerson(person, { pushHistory: true }),
  });
}

function openPerson(person, { pushHistory = true } = {}) {
  if (!person?.id) return;

  if (pushHistory && state.details.current) {
    state.details.history.push(state.details.current);
  }

  state.details.current = { type: "person", data: person };
  updateDialogTopControls();
  renderDialogLoading(getDialogElements());
  dom.dialogFrame.scrollTop = 0;

  const cached = state.personCache.get(person.id);
  if (cached) {
    renderDialogPerson(cached);
    return;
  }

  loadPerson(person);
}

async function loadPerson(person) {
  state.details.controller?.abort();
  const controller = new AbortController();
  state.details.controller = controller;
  state.details.requestId += 1;
  const requestId = state.details.requestId;
  renderDialogLoading(getDialogElements());

  try {
    const details = await getPersonDetails(person.id, { signal: controller.signal });
    if (requestId !== state.details.requestId) return;
    state.personCache.set(person.id, details);
    state.details.current = { type: "person", data: details };
    renderDialogPerson(details);
  } catch (error) {
    if (isAbortError(error) || requestId !== state.details.requestId) return;
    renderDialogError(
      getDialogElements(),
      error instanceof ApiError ? error.message : "Profil tokoh belum dapat dimuat.",
      () => loadPerson(person),
    );
  }
}

function renderDialogPerson(person) {
  state.details.current = { type: "person", data: person };
  updateDialogTopControls();
  renderPersonDetails(getDialogElements(), person, {
    onOpenMovie: (movie) => openDetails(movie, { pushHistory: true }),
  });
}

function navigateDialogBack() {
  const previous = state.details.history.pop();
  updateDialogTopControls();
  if (!previous) return;
  if (previous.type === "person") {
    openPerson(previous.data, { pushHistory: false });
  } else {
    openDetails(previous.data, { pushHistory: false, fromRandom: state.details.fromRandom });
  }
}

function closeDetails() {
  clearTrailerPlayer(dom.dialogTrailerPanel, dom.dialogTrailerToggle);
  closeTopLayer(dom.dialog);
}

function toggleMenu(force) {
  const open = typeof force === "boolean" ? force : !state.menuOpen;
  state.menuOpen = open;
  dom.menuToggle.setAttribute("aria-expanded", String(open));
  dom.primaryNav.classList.toggle("is-open", open);
  dom.menuToggle.querySelector(".visually-hidden").textContent = open
    ? "Tutup menu navigasi"
    : "Buka menu navigasi";
}

function closeMenu() {
  if (state.menuOpen) toggleMenu(false);
}

function isEditableElement(element) {
  if (!(element instanceof HTMLElement)) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

function bindEvents() {
  window.addEventListener("hashchange", handleRouteChange);

  dom.menuToggle.addEventListener("click", () => toggleMenu());
  dom.navLinks.forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("click", (event) => {
    if (state.menuOpen && !dom.header.contains(event.target)) closeMenu();
    if (!dom.headerSearchWrap.contains(event.target)) closeInstantDropdown();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.menuOpen) {
      closeMenu();
      dom.menuToggle.focus();
      return;
    }

    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !dom.dialog.open &&
      !isEditableElement(document.activeElement)
    ) {
      if (!state.configured) return;
      event.preventDefault();
      if (state.view === "discover") {
        dom.searchInput.focus();
        dom.searchInput.select();
      } else {
        dom.headerSearchInput.focus();
        dom.headerSearchInput.select();
      }
    }
  });

  window.addEventListener(
    "resize",
    () => {
      if (window.innerWidth > 960) closeMenu();
      HOME_SECTIONS.forEach((name) => updateRailArrowState(dom.sections[name].grid));
    },
    { passive: true },
  );

  window.addEventListener(
    "scroll",
    () => {
      dom.header.classList.toggle("is-scrolled", window.scrollY > 8);
    },
    { passive: true },
  );

  dom.hero.addEventListener("mouseenter", () => {
    state.home.heroPaused = true;
    stopHeroAutoplay();
  });
  dom.hero.addEventListener("mouseleave", () => {
    state.home.heroPaused = false;
    startHeroAutoplay();
  });
  dom.hero.addEventListener("focusin", () => {
    state.home.heroPaused = true;
    stopHeroAutoplay();
  });
  dom.hero.addEventListener("focusout", (event) => {
    if (!dom.hero.contains(event.relatedTarget)) {
      state.home.heroPaused = false;
      startHeroAutoplay();
    }
  });

  document.querySelectorAll("[data-rail-target]").forEach((button) => {
    button.addEventListener("click", () => {
      scrollRail(button.dataset.railTarget, button.dataset.railDir);
    });
  });

  HOME_SECTIONS.forEach((name) => {
    const rail = dom.sections[name].grid;
    rail.addEventListener("scroll", () => updateRailArrowState(rail), { passive: true });
  });

  document.querySelectorAll("[data-discover-preset]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      applyDiscoverPreset(link.dataset.discoverPreset);
    });
  });

  dom.headerSearchForm.addEventListener("submit", handleHeaderSearchSubmit);
  dom.headerSearchInput.addEventListener("input", () => {
    const q = getSafeText(dom.headerSearchInput.value);
    if (q.length < 2) {
      debouncedInstantSearch.cancel();
      closeInstantDropdown();
      return;
    }
    debouncedInstantSearch();
  });
  dom.headerSearchInput.addEventListener("keydown", handleHeaderSearchKeydown);
  dom.headerSearchInput.addEventListener("focus", () => {
    const q = getSafeText(dom.headerSearchInput.value);
    if (q.length >= 2 && state.instantSearch.query === q && state.instantSearch.movies.length) {
      state.instantSearch.status = "ready";
      renderInstantDropdown();
    }
  });

  dom.discoverRandomBtn.addEventListener("click", () => {
    handlePickRandomMovie({ useDiscoverFilters: true, triggerButton: dom.discoverRandomBtn });
  });

  dom.dialogReroll.addEventListener("click", () => {
    handlePickRandomMovie({
      useDiscoverFilters: state.random.useDiscoverFilters,
      triggerButton: dom.dialogReroll,
    });
  });

  dom.searchForm.addEventListener("submit", handleSearchSubmit);
  dom.searchInput.addEventListener("input", handleSearchInput);
  dom.clearSearch.addEventListener("click", clearSearchAndReload);

  dom.genreFilter.addEventListener("change", () => {
    state.discover.genreId = dom.genreFilter.value;
    handleFilterChange();
  });

  dom.languageFilter.addEventListener("change", () => {
    state.discover.languageFilter = dom.languageFilter.value;
    handleFilterChange();
  });

  dom.yearFilter.addEventListener("change", () => {
    state.discover.yearFilter = dom.yearFilter.value;
    handleFilterChange();
  });

  dom.ratingFilter.addEventListener("change", () => {
    state.discover.minRating = dom.ratingFilter.value;
    handleFilterChange();
  });

  dom.sortFilter.addEventListener("change", () => {
    state.discover.sortBy = dom.sortFilter.value;
    handleFilterChange();
  });

  dom.clearFilters.addEventListener("click", resetFilters);
  dom.loadMore.addEventListener("click", () => loadDiscover({ reset: false }));

  dom.favoritesTabs.querySelectorAll("[data-status-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.favorites.statusTab = tab.dataset.statusTab;
      renderFavorites();
    });
  });

  dom.favoritesSearch.addEventListener("input", () => {
    state.favorites.query = dom.favoritesSearch.value;
    renderFavorites();
  });

  dom.favoritesSort.addEventListener("change", () => {
    state.favorites.sortBy = dom.favoritesSort.value;
    renderFavorites();
  });

  dom.clearFavorites.addEventListener("click", handleClearAllFavorites);
  dom.exportFavorites.addEventListener("click", handleExportFavorites);
  dom.importFavoritesTrigger.addEventListener("click", () => dom.importFavoritesInput.click());
  dom.importFavoritesInput.addEventListener("change", handleImportFavoritesFile);

  dom.dialogBack.addEventListener("click", navigateDialogBack);
  dom.dialogClose.addEventListener("click", closeDetails);
  dom.dialogErrorClose.addEventListener("click", closeDetails);

  dom.dialogTrailerToggle.addEventListener("click", () => {
    if (state.details.movie) {
      renderTrailerPlayer(dom.dialogTrailerPanel, dom.dialogTrailerToggle, state.details.movie);
    }
  });

  dom.dialogStatusWatchlist.addEventListener("click", () => handlePersonalStatusUpdate("watchlist"));
  dom.dialogStatusWatched.addEventListener("click", () => handlePersonalStatusUpdate("watched"));

  dom.dialogUserStars.querySelectorAll(".star-btn").forEach((btn) => {
    btn.addEventListener("click", () => handlePersonalRatingUpdate(Number(btn.dataset.star)));
  });

  dom.dialogNoteForm.addEventListener("submit", handlePersonalNoteSubmit);

  // Fallback for browsers without native <dialog closedby="any"> (e.g. Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dom.dialog.addEventListener("click", (event) => {
      if (event.target !== dom.dialog) return;
      const rect = dom.dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) closeDetails();
    });
  }

  dom.dialog.addEventListener("cancel", (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeDetails();
    }
  });

  dom.dialog.addEventListener("close", () => {
    clearTrailerPlayer(dom.dialogTrailerPanel, dom.dialogTrailerToggle);
    state.details.controller?.abort();
    state.details.history = [];
    state.details.current = null;
    state.details.fromRandom = false;
    updateDialogTopControls();
    const trigger = state.details.trigger;
    if (trigger && document.contains(trigger)) trigger.focus();
    startHeroAutoplay();
  });

  dom.dialogFavorite.addEventListener("click", () => {
    const movie = state.details.movie;
    if (movie) handleFavoriteToggle(movie);
  });

  subscribeToFavorites(() => {
    updateFavoritesCount(getFavoritesCount());
    syncFavoriteButtons(document, isFavorite);
    if (state.details.movie) {
      updateFavoriteButton(
        dom.dialogFavorite,
        isFavorite(state.details.movie.id),
        state.details.movie.title,
      );
      updatePersonalLogUI(getDialogElements(), getFavoriteEntry(state.details.movie.id));
    }
    if (state.view === "favorites") renderFavorites();
  });
}

function initialize() {
  bindEvents();
  updateFavoritesCount(getFavoritesCount());
  applyConfigurationState();
  if (state.configured) ensureGenres();
  renderView(getRouteFromHash());
  if (!window.location.hash) {
    window.history.replaceState(null, "", "#home");
  }
}

initialize();

export { state };
