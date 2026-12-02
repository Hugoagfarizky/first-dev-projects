import {
  BACKDROP_SIZE,
  LOGO_SIZE,
  POSTER_SIZE,
  PROFILE_SIZE,
  createElement,
  formatDate,
  formatDepartment,
  formatLanguage,
  formatNumber,
  formatRating,
  formatRuntime,
  formatStatus,
  formatVoteCount,
  formatYear,
  getImageUrl,
  getInitials,
  setText,
  truncateText,
} from "./utils.js?v=4";

let toastTimer = null;
const scrollerObservers = new WeakMap();

export function createIcon(name, className = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (className) svg.setAttribute("class", className);
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.appendChild(use);
  return svg;
}

export function observeScrollHints(scroller) {
  if (!scroller) return;
  const previous = scrollerObservers.get(scroller);
  if (previous) {
    previous.disconnect();
    scrollerObservers.delete(scroller);
  }
  scroller.classList.remove("more-start", "more-end");

  if (window.CSS?.supports?.("animation-timeline", "scroll()")) return;
  if (typeof IntersectionObserver === "undefined") return;

  const first = scroller.firstElementChild;
  const last = scroller.lastElementChild;
  if (!first || !last || first === last) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === first) {
          scroller.classList.toggle("more-start", entry.intersectionRatio < 1);
        } else if (entry.target === last) {
          scroller.classList.toggle("more-end", entry.intersectionRatio < 1);
        }
      }
    },
    { root: scroller, threshold: 1, rootMargin: "1px" },
  );

  observer.observe(first);
  observer.observe(last);
  scrollerObservers.set(scroller, observer);
}

function createPosterPlaceholder() {
  const placeholder = createElement("div", "poster-placeholder");
  placeholder.appendChild(createIcon("film"));
  placeholder.appendChild(createElement("span", "", "Poster belum tersedia"));
  return placeholder;
}

function createPosterVisual(movie, { lazy = true } = {}) {
  const imageUrl = getImageUrl(movie.posterPath, POSTER_SIZE);
  if (!imageUrl) return createPosterPlaceholder();

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = `Poster ${movie.title}`;
  if (lazy) image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener(
    "error",
    () => {
      image.replaceWith(createPosterPlaceholder());
    },
    { once: true },
  );
  return image;
}

function createRatingChip(movie) {
  const rating = formatRating(movie.voteAverage);
  if (!rating) return null;
  const chip = createElement("span", "poster-rating");
  chip.appendChild(createIcon("star"));
  chip.appendChild(createElement("span", "", rating));
  chip.setAttribute("aria-label", `Rating ${rating} dari 10`);
  return chip;
}

export function updateFavoriteButton(button, favorite, title) {
  if (!button) return;
  button.setAttribute("aria-pressed", favorite ? "true" : "false");
  button.classList.toggle("is-favorite", favorite);
  const label = favorite ? `Hapus ${title} dari koleksi` : `Simpan ${title} ke koleksi`;
  button.setAttribute("aria-label", label);
  button.title = label;
  const text = button.querySelector("[data-favorite-label]");
  if (text) text.textContent = favorite ? "Tersimpan di koleksi" : "Simpan ke koleksi";
}

export function syncFavoriteButtons(root, isFavorite) {
  root.querySelectorAll("[data-favorite-id]").forEach((button) => {
    const id = Number(button.dataset.favoriteId);
    const title = button.dataset.movieTitle || "film ini";
    updateFavoriteButton(button, isFavorite(id), title);
  });
}

export function createMovieCard(
  movie,
  { onOpen, onToggleFavorite, isFavorite, getPrimaryGenre, showPersonalMeta = false },
) {
  const card = createElement("article", "movie-card");
  card.dataset.movieId = String(movie.id);

  const posterWrap = createElement("div", "movie-card-poster-wrap");

  const posterButton = document.createElement("button");
  posterButton.type = "button";
  posterButton.className = "movie-card-poster";
  posterButton.setAttribute("aria-label", `Lihat detail ${movie.title}`);
  posterButton.appendChild(createPosterVisual(movie, { lazy: true }));

  const ratingChip = createRatingChip(movie);
  if (ratingChip) posterButton.appendChild(ratingChip);

  if (showPersonalMeta && movie.status) {
    const isWatched = movie.status === "watched";
    const statusBadge = createElement(
      "span",
      `poster-status-badge ${isWatched ? "is-watched" : "is-watchlist"}`,
    );
    statusBadge.appendChild(createIcon(isWatched ? "check" : "bookmark"));
    statusBadge.appendChild(createElement("span", "", isWatched ? "Ditonton" : "Ingin ditonton"));
    posterButton.appendChild(statusBadge);
  }

  const peek = createElement("span", "card-peek");
  peek.appendChild(createIcon("info"));
  peek.appendChild(createElement("span", "", "Lihat detail"));
  posterButton.appendChild(peek);

  posterButton.addEventListener("click", () => onOpen(movie));

  const favoriteButton = document.createElement("button");
  favoriteButton.type = "button";
  favoriteButton.className = "favorite-button";
  favoriteButton.dataset.favoriteId = String(movie.id);
  favoriteButton.dataset.movieTitle = movie.title;
  favoriteButton.appendChild(createIcon("heart"));
  updateFavoriteButton(favoriteButton, isFavorite(movie.id), movie.title);
  favoriteButton.addEventListener("click", () => onToggleFavorite(movie));

  posterWrap.append(posterButton, favoriteButton);

  const copy = createElement("div", "movie-card-copy");
  const title = createElement("h3", "movie-card-title");
  const titleButton = createElement("button", "movie-card-title-button", movie.title);
  titleButton.type = "button";
  titleButton.addEventListener("click", () => onOpen(movie));
  title.appendChild(titleButton);

  const subline = createElement("div", "movie-card-subline");
  const year = createElement("span", "card-year", formatYear(movie.releaseDate));
  subline.appendChild(year);

  if (showPersonalMeta && movie.userRating > 0) {
    const userRating = createElement("span", "card-user-rating");
    userRating.appendChild(createIcon("star"));
    userRating.appendChild(createElement("span", "", `${movie.userRating}/5`));
    userRating.setAttribute("aria-label", `Rating pribadi ${movie.userRating} dari 5`);
    subline.appendChild(userRating);
  } else {
    const primaryGenre = typeof getPrimaryGenre === "function" ? getPrimaryGenre(movie) : "";
    if (primaryGenre) {
      subline.appendChild(createElement("span", "card-genre", primaryGenre));
    }
  }

  copy.append(title, subline);

  if (showPersonalMeta && movie.note) {
    const noteEl = createElement("p", "card-personal-note", `“${movie.note}”`);
    copy.appendChild(noteEl);
  }

  card.append(posterWrap, copy);
  return card;
}

export function renderMovieGrid(container, movies, options) {
  container.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const movie of movies) {
    fragment.appendChild(createMovieCard(movie, options));
  }
  container.appendChild(fragment);
  if (container.classList.contains("movie-rail")) {
    observeScrollHints(container);
  }
}

export function renderSkeletonGrid(container, count = 6) {
  container.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const card = createElement("div", "skeleton-card");
    card.setAttribute("aria-hidden", "true");
    const poster = createElement("div", "skeleton-poster skeleton");
    const lines = createElement("div", "skeleton-lines");
    lines.append(createElement("span", "skeleton"), createElement("span", "skeleton"));
    card.append(poster, lines);
    fragment.appendChild(card);
  }
  container.appendChild(fragment);
}

export function renderState(
  container,
  {
    type = "empty",
    title = "Tidak ada data",
    message = "",
    actionLabel = "",
    onAction = null,
    secondaryLabel = "",
    onSecondary = null,
    className = "state-panel",
  } = {},
) {
  container.className = className;
  container.replaceChildren();

  const iconName = type === "error" ? "alert" : type === "loading" ? "refresh" : "search";
  const icon = createElement("span", "state-icon");
  icon.appendChild(createIcon(iconName));
  icon.setAttribute("aria-hidden", "true");

  const heading = createElement("h3", "", title);
  const copy = createElement("p", "", message);
  container.append(icon, heading, copy);

  if ((actionLabel && onAction) || (secondaryLabel && onSecondary)) {
    const actions = createElement("div", "state-actions");
    if (actionLabel && onAction) {
      const button = createElement("button", "button button-secondary", actionLabel);
      button.type = "button";
      button.addEventListener("click", onAction);
      actions.appendChild(button);
    }
    if (secondaryLabel && onSecondary) {
      const button = createElement("button", "button button-ghost", secondaryLabel);
      button.type = "button";
      button.addEventListener("click", onSecondary);
      actions.appendChild(button);
    }
    container.appendChild(actions);
  }

  container.hidden = false;
  return container;
}

export function hideState(container) {
  if (!container) return;
  container.hidden = true;
  container.replaceChildren();
}

export function renderHeaderSearchDropdown(
  container,
  { status, query, movies = [], activeIndex = -1, onSelectMovie, onSeeAll },
) {
  container.replaceChildren();

  if (status === "closed" || !query) {
    container.hidden = true;
    return;
  }

  if (status === "loading") {
    const row = createElement("div", "instant-status", `Mencari “${query}”…`);
    container.appendChild(row);
    container.hidden = false;
    return;
  }

  if (status === "error") {
    const row = createElement("div", "instant-status is-error", "Pencarian cepat sedang gagal. Tekan Enter untuk mencoba di halaman Jelajahi.");
    container.appendChild(row);
    container.hidden = false;
    return;
  }

  if (!movies.length) {
    const row = createElement("div", "instant-status", `Tidak ada hasil cepat untuk “${query}”.`);
    container.appendChild(row);
    container.hidden = false;
    return;
  }

  const fragment = document.createDocumentFragment();
  movies.forEach((movie, index) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "instant-item";
    item.id = `instant-opt-${index}`;
    item.setAttribute("role", "option");
    const isActive = index === activeIndex;
    item.setAttribute("aria-selected", isActive ? "true" : "false");
    item.classList.toggle("is-active", isActive);

    const thumb = createElement("span", "instant-thumb");
    const url = getImageUrl(movie.posterPath, "w92");
    if (url) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      img.decoding = "async";
      img.addEventListener("error", () => img.replaceWith(createIcon("film")), { once: true });
      thumb.appendChild(img);
    } else {
      thumb.appendChild(createIcon("film"));
    }

    const body = createElement("span", "instant-copy");
    body.appendChild(createElement("span", "instant-title", movie.title));
    const rating = formatRating(movie.voteAverage);
    const metaText = [formatYear(movie.releaseDate), rating ? `★ ${rating}` : ""]
      .filter(Boolean)
      .join(" · ");
    body.appendChild(createElement("span", "instant-meta", metaText));

    item.append(thumb, body);
    item.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
    item.addEventListener("click", () => onSelectMovie(movie));
    fragment.appendChild(item);
  });

  const footer = document.createElement("button");
  footer.type = "button";
  footer.className = "instant-see-all";
  footer.appendChild(createElement("span", "", `Lihat semua hasil untuk “${query}”`));
  footer.appendChild(createIcon("arrow-right"));
  footer.addEventListener("mousedown", (event) => event.preventDefault());
  footer.addEventListener("click", onSeeAll);

  fragment.appendChild(footer);
  container.appendChild(fragment);
  container.hidden = false;
}

export function renderHero(
  heroElement,
  movies,
  activeIndex,
  { getGenreNames, onOpen, onToggleFavorite, isFavorite, onSelectSlide, onStepSlide, onPickRandom },
) {
  const movie = movies[activeIndex] || movies[0];
  if (!movie) return;

  heroElement.className = "hero";
  heroElement.setAttribute("aria-busy", "false");
  heroElement.replaceChildren();

  const backdropUrl = getImageUrl(movie.backdropPath, BACKDROP_SIZE);
  const media = createElement("div", "hero-media");
  if (backdropUrl) {
    const image = document.createElement("img");
    image.src = backdropUrl;
    image.alt = "";
    image.decoding = "async";
    image.setAttribute("fetchpriority", "high");
    image.addEventListener(
      "error",
      () => {
        image.remove();
      },
      { once: true },
    );
    media.appendChild(image);
  }
  media.appendChild(createElement("div", "hero-scrim"));

  const inner = createElement("div", "hero-inner shell");
  const copy = createElement("div", "hero-copy");

  const badge = createElement("span", "hero-badge");
  const slideNumber = String(activeIndex + 1).padStart(2, "0");
  const slideTotal = String(movies.length).padStart(2, "0");
  badge.appendChild(
    createElement(
      "span",
      "",
      movies.length > 1 ? `Sorotan ${slideNumber} / ${slideTotal}` : "Film pilihan",
    ),
  );
  copy.appendChild(badge);

  const title = createElement("h1", "", movie.title);
  title.id = "hero-title";
  copy.appendChild(title);

  const meta = createElement("div", "hero-meta");
  const rating = formatRating(movie.voteAverage);
  if (rating) {
    const ratingItem = createElement("span", "rating");
    ratingItem.appendChild(createIcon("star"));
    ratingItem.appendChild(createElement("span", "", `${rating} / 10`));
    meta.appendChild(ratingItem);
  }
  meta.appendChild(createElement("span", "", formatYear(movie.releaseDate)));
  const genres = getGenreNames(movie.genreIds).slice(0, 2).join(" · ");
  if (genres) meta.appendChild(createElement("span", "", genres));
  copy.appendChild(meta);

  const overview = createElement(
    "p",
    "hero-overview",
    movie.overview || "Sinopsis dalam bahasa Indonesia belum tersedia. Buka detail untuk melihat informasi lengkap.",
  );
  copy.appendChild(overview);

  const actions = createElement("div", "hero-actions");
  const detailButton = createElement("button", "button button-primary", "Lihat detail");
  detailButton.type = "button";
  detailButton.prepend(createIcon("info"));
  detailButton.addEventListener("click", () => onOpen(movie));
  actions.appendChild(detailButton);

  const favoriteButton = createElement("button", "button button-secondary hero-favorite");
  favoriteButton.type = "button";
  favoriteButton.dataset.favoriteId = String(movie.id);
  favoriteButton.dataset.movieTitle = movie.title;
  favoriteButton.appendChild(createIcon("heart"));
  const favoriteLabel = createElement("span", "", "Simpan ke koleksi");
  favoriteLabel.dataset.favoriteLabel = "";
  favoriteButton.appendChild(favoriteLabel);
  updateFavoriteButton(favoriteButton, isFavorite(movie.id), movie.title);
  favoriteButton.addEventListener("click", () => onToggleFavorite(movie));
  actions.appendChild(favoriteButton);

  if (typeof onPickRandom === "function") {
    const randomBtn = createElement("button", "button button-ghost hero-random");
    randomBtn.type = "button";
    randomBtn.appendChild(createIcon("dice"));
    randomBtn.appendChild(createElement("span", "", "Acak film"));
    randomBtn.addEventListener("click", () => onPickRandom(randomBtn));
    actions.appendChild(randomBtn);
  }

  copy.appendChild(actions);
  inner.appendChild(copy);

  if (movies.length > 1) {
    const controls = createElement("div", "hero-controls");
    controls.setAttribute("aria-label", "Navigasi film sorotan");

    const dots = createElement("div", "hero-dots");
    movies.forEach((slideMovie, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "hero-dot";
      const isActive = index === activeIndex;
      dot.classList.toggle("is-active", isActive);
      dot.setAttribute("aria-label", `Tampilkan sorotan ${index + 1}: ${slideMovie.title}`);
      if (isActive) dot.setAttribute("aria-current", "true");
      dot.addEventListener("click", () => onSelectSlide(index));
      dots.appendChild(dot);
    });

    const stepGroup = createElement("div", "hero-steps");
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "hero-step";
    prevBtn.setAttribute("aria-label", "Film sorotan sebelumnya");
    prevBtn.appendChild(createIcon("chevron-left"));
    prevBtn.addEventListener("click", () => onStepSlide(-1));

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "hero-step";
    nextBtn.setAttribute("aria-label", "Film sorotan berikutnya");
    nextBtn.appendChild(createIcon("chevron-right"));
    nextBtn.addEventListener("click", () => onStepSlide(1));

    stepGroup.append(prevBtn, nextBtn);
    controls.append(dots, stepGroup);
    inner.appendChild(controls);
  }

  heroElement.append(media, inner);
}

export function renderHeroLoading(heroElement) {
  heroElement.className = "hero";
  heroElement.setAttribute("aria-busy", "true");
  heroElement.replaceChildren();

  const media = createElement("div", "hero-media skeleton");
  const inner = createElement("div", "hero-inner shell");
  const loading = createElement("div", "hero-loading");
  const copy = createElement("div", "hero-loading-copy");
  copy.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 4; index += 1) copy.appendChild(createElement("span", "skeleton"));
  const heading = createElement("h1", "visually-hidden", "Memuat film pilihan");
  heading.id = "hero-title";
  loading.append(copy, heading);
  inner.appendChild(loading);
  heroElement.append(media, inner);
}

export function renderHeroUnavailable(heroElement, { configured = true, message = "" } = {}) {
  heroElement.className = "hero hero-unavailable";
  heroElement.setAttribute("aria-busy", "false");
  heroElement.replaceChildren();

  const inner = createElement("div", "hero-inner shell");
  const copy = createElement("div", "hero-copy");
  const eyebrow = createElement("p", "eyebrow", configured ? "Ruang film" : "Mulai dari sini");
  const title = createElement(
    "h1",
    "",
    configured ? "Film pilihan belum tersedia." : "Temukan film berikutnya.",
  );
  title.id = "hero-title";
  const copyText = createElement(
    "p",
    "",
    message ||
      (configured
        ? "Data film sedang tidak dapat dimuat. Coba lagi dari bagian di bawah."
        : "Tambahkan API key TMDB di config.js untuk mulai menjelajahi film, poster, dan detail dari katalog TMDB."),
  );
  copy.append(eyebrow, title, copyText);
  inner.appendChild(copy);
  heroElement.appendChild(inner);
}

export function renderDialogLoading(elements) {
  elements.loading.hidden = false;
  elements.content.hidden = true;
  elements.personContent.hidden = true;
  elements.error.hidden = true;
  clearTrailerPlayer(elements.trailerPanel, elements.trailerToggle);
}

export function renderDialogError(elements, message, onRetry) {
  elements.loading.hidden = true;
  elements.content.hidden = true;
  elements.personContent.hidden = true;
  elements.error.hidden = false;
  elements.errorMessage.textContent = message;
  elements.retry.onclick = onRetry;
}

export function clearTrailerPlayer(panel, toggleButton) {
  if (panel) {
    panel.hidden = true;
    panel.replaceChildren();
  }
  if (toggleButton) {
    toggleButton.setAttribute("aria-expanded", "false");
    const label = toggleButton.querySelector("span");
    if (label) label.textContent = "Putar trailer";
  }
}

export function renderTrailerPlayer(panel, toggleButton, movie) {
  if (!panel || !movie?.trailer?.key) return;
  const isOpen = !panel.hidden;
  if (isOpen) {
    clearTrailerPlayer(panel, toggleButton);
    return;
  }

  panel.replaceChildren();
  const frameWrap = createElement("div", "trailer-embed-wrap");
  const iframe = document.createElement("iframe");
  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(movie.trailer.key)}?autoplay=1&rel=0`;
  iframe.title = `${movie.trailer.name} — ${movie.title}`;
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  frameWrap.appendChild(iframe);
  panel.appendChild(frameWrap);
  panel.hidden = false;

  if (toggleButton) {
    toggleButton.setAttribute("aria-expanded", "true");
    const label = toggleButton.querySelector("span");
    if (label) label.textContent = "Tutup trailer";
  }
}

export function updatePersonalLogUI(elements, entry) {
  const status = entry?.status || "";
  const userRating = entry?.userRating || 0;
  const note = entry?.note || "";

  elements.statusWatchlist.setAttribute("aria-pressed", status === "watchlist" ? "true" : "false");
  elements.statusWatchlist.classList.toggle("is-active", status === "watchlist");

  elements.statusWatched.setAttribute("aria-pressed", status === "watched" ? "true" : "false");
  elements.statusWatched.classList.toggle("is-active", status === "watched");

  elements.userStars.querySelectorAll(".star-btn").forEach((btn) => {
    const value = Number(btn.dataset.star);
    const active = value <= userRating;
    btn.classList.toggle("is-filled", active);
    btn.setAttribute("aria-pressed", value === userRating ? "true" : "false");
  });

  if (document.activeElement !== elements.noteInput) {
    elements.noteInput.value = note;
  }
}

function createMetaItem(iconName, text, className = "") {
  const item = createElement("span", className);
  item.appendChild(createIcon(iconName));
  item.appendChild(createElement("span", "", text));
  return item;
}

function renderWatchProviders(section, body, linkEl, watchProviders) {
  body.replaceChildren();
  const hasFlatrate = Boolean(watchProviders?.flatrate?.length);
  const hasRent = Boolean(watchProviders?.rent?.length);
  const hasBuy = Boolean(watchProviders?.buy?.length);

  if (watchProviders?.link) {
    linkEl.href = watchProviders.link;
    linkEl.hidden = false;
  } else {
    linkEl.href = "#";
    linkEl.hidden = true;
  }

  if (!hasFlatrate && !hasRent && !hasBuy) {
    body.appendChild(
      createElement(
        "p",
        "providers-empty",
        "Belum tercatat tersedia di layanan streaming, sewa, atau beli digital wilayah Indonesia.",
      ),
    );
    section.hidden = false;
    return;
  }

  const groups = [
    { label: "Langganan", items: watchProviders.flatrate },
    { label: "Sewa", items: watchProviders.rent },
    { label: "Beli", items: watchProviders.buy },
  ];

  for (const group of groups) {
    if (!group.items.length) continue;
    const block = createElement("div", "provider-group");
    block.appendChild(createElement("p", "provider-group-label", group.label));
    const list = createElement("div", "provider-list");

    for (const provider of group.items) {
      const chip = createElement("span", "provider-chip");
      const logoUrl = getImageUrl(provider.logoPath, LOGO_SIZE);
      if (logoUrl) {
        const img = document.createElement("img");
        img.src = logoUrl;
        img.alt = "";
        img.width = 28;
        img.height = 28;
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", () => img.remove(), { once: true });
        chip.appendChild(img);
      } else {
        chip.appendChild(createIcon("tv"));
      }
      chip.appendChild(createElement("span", "", provider.name));
      list.appendChild(chip);
    }

    block.appendChild(list);
    body.appendChild(block);
  }

  section.hidden = false;
}

function renderCastList(section, container, cast = [], onOpenPerson) {
  container.replaceChildren();
  if (!Array.isArray(cast) || !cast.length) {
    section.hidden = true;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const person of cast) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "cast-card";
    item.setAttribute("aria-label", `Lihat profil dan filmografi ${person.name}`);

    const avatar = createElement("span", "cast-avatar");
    const photoUrl = getImageUrl(person.profilePath, PROFILE_SIZE);
    if (photoUrl) {
      const img = document.createElement("img");
      img.src = photoUrl;
      img.alt = person.name;
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener(
        "error",
        () => {
          img.replaceWith(createElement("span", "cast-initials", getInitials(person.name)));
        },
        { once: true },
      );
      avatar.appendChild(img);
    } else {
      avatar.appendChild(createElement("span", "cast-initials", getInitials(person.name)));
    }

    const name = createElement("span", "cast-name", person.name);
    const role = createElement("span", "cast-role", person.character);
    item.append(avatar, name, role);

    if (person.id && typeof onOpenPerson === "function") {
      item.addEventListener("click", () => onOpenPerson(person));
    } else {
      item.disabled = true;
    }

    fragment.appendChild(item);
  }

  container.appendChild(fragment);
  section.hidden = false;
  observeScrollHints(container);
}

function renderReviewsList(section, container, reviews = []) {
  container.replaceChildren();
  if (!Array.isArray(reviews) || !reviews.length) {
    section.hidden = true;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const review of reviews) {
    const card = createElement("article", "review-card");
    const head = createElement("header", "review-head");

    const authorWrap = createElement("div", "review-author");
    authorWrap.appendChild(createElement("span", "review-avatar", getInitials(review.author)));
    const authorMeta = createElement("div");
    authorMeta.appendChild(createElement("p", "review-author-name", review.author));
    if (review.createdAt) {
      authorMeta.appendChild(createElement("p", "review-date", formatDate(review.createdAt)));
    }
    authorWrap.appendChild(authorMeta);
    head.appendChild(authorWrap);

    if (review.rating) {
      const badge = createElement("span", "review-rating");
      badge.appendChild(createIcon("star"));
      badge.appendChild(createElement("span", "", `${review.rating}/10`));
      head.appendChild(badge);
    }

    card.appendChild(head);

    if (review.content.length > 320) {
      const preview = createElement("p", "review-excerpt", truncateText(review.content, 290));
      const details = createElement("details", "review-more");
      details.appendChild(createElement("summary", "", "Baca ulasan lengkap"));
      details.appendChild(createElement("p", "review-full", review.content));
      card.append(preview, details);
    } else {
      card.appendChild(createElement("p", "review-excerpt", review.content));
    }

    fragment.appendChild(card);
  }

  container.appendChild(fragment);
  section.hidden = false;
}

function renderMovieRailItems(section, container, movies = [], onOpenMovie) {
  container.replaceChildren();
  if (!Array.isArray(movies) || !movies.length) {
    section.hidden = true;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const movie of movies) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rec-card";
    btn.setAttribute("aria-label", `Buka detail ${movie.title}`);

    const poster = createElement("div", "rec-poster");
    poster.appendChild(createPosterVisual(movie, { lazy: true }));
    const rating = formatRating(movie.voteAverage);
    if (rating) {
      const pill = createElement("span", "rec-rating");
      pill.appendChild(createIcon("star"));
      pill.appendChild(createElement("span", "", rating));
      poster.appendChild(pill);
    }

    const title = createElement("span", "rec-title", movie.title);
    const year = createElement("span", "rec-year", formatYear(movie.releaseDate));
    btn.append(poster, title, year);
    btn.addEventListener("click", () => onOpenMovie(movie));
    fragment.appendChild(btn);
  }

  container.appendChild(fragment);
  section.hidden = false;
  observeScrollHints(container);
}

export function renderDialogDetails(
  elements,
  movie,
  { genreNames = [], entry = null, isFavorite, onOpenRecommendation, onOpenPerson },
) {
  elements.loading.hidden = true;
  elements.error.hidden = true;
  elements.personContent.hidden = true;
  elements.content.hidden = false;

  clearTrailerPlayer(elements.trailerPanel, elements.trailerToggle);

  setText(elements.title, movie.title, "Judul tidak tersedia");

  if (movie.tagline) {
    elements.tagline.textContent = `“${movie.tagline}”`;
    elements.tagline.hidden = false;
  } else {
    elements.tagline.textContent = "";
    elements.tagline.hidden = true;
  }

  setText(
    elements.overview,
    movie.overview,
    "Sinopsis belum tersedia untuk film ini.",
  );
  elements.overviewNote.hidden = movie.overviewLanguage !== "en";

  setText(elements.release, formatDate(movie.releaseDate));
  setText(elements.genres, genreNames.join(", "), "Genre belum tersedia.");
  setText(elements.language, formatLanguage(movie.originalLanguage));
  setText(elements.status, formatStatus(movie.status));

  elements.director.replaceChildren();
  if (Array.isArray(movie.directors) && movie.directors.length) {
    movie.directors.forEach((director, idx) => {
      if (idx > 0) elements.director.appendChild(document.createTextNode(", "));
      if (director.id && typeof onOpenPerson === "function") {
        const btn = createElement("button", "inline-person-link", director.name);
        btn.type = "button";
        btn.addEventListener("click", () => onOpenPerson(director));
        elements.director.appendChild(btn);
      } else {
        elements.director.appendChild(document.createTextNode(director.name));
      }
    });
  } else {
    elements.director.textContent = "Belum tersedia";
  }

  const votes = formatVoteCount(movie.voteCount);
  setText(
    elements.votes,
    movie.voteCount ? `${votes} suara` : "Belum ada suara",
  );

  elements.meta.replaceChildren();
  const rating = formatRating(movie.voteAverage);
  if (rating) elements.meta.appendChild(createMetaItem("star", `${rating} / 10`, "rating"));
  if (movie.certification) {
    const cert = createElement("span", "cert-pill", movie.certification);
    cert.title = `Klasifikasi usia (${movie.certificationRegion || "TMDB"})`;
    elements.meta.appendChild(cert);
  }
  elements.meta.appendChild(createMetaItem("calendar", formatYear(movie.releaseDate)));
  if (movie.runtime) elements.meta.appendChild(createMetaItem("clock", formatRuntime(movie.runtime)));

  const backdropUrl = getImageUrl(movie.backdropPath, BACKDROP_SIZE);
  elements.backdrop.style.backgroundImage = backdropUrl ? `url("${backdropUrl}")` : "none";

  elements.poster.replaceChildren();
  const imageUrl = getImageUrl(movie.posterPath, POSTER_SIZE);
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = `Poster ${movie.title}`;
    image.decoding = "async";
    image.addEventListener(
      "error",
      () => {
        elements.poster.replaceChildren(createPosterPlaceholder());
      },
      { once: true },
    );
    elements.poster.appendChild(image);
  } else {
    elements.poster.appendChild(createPosterPlaceholder());
  }

  elements.favorite.dataset.favoriteId = String(movie.id);
  elements.favorite.dataset.movieTitle = movie.title;
  updateFavoriteButton(elements.favorite, isFavorite(movie.id), movie.title);
  elements.favorite.hidden = false;

  updatePersonalLogUI(elements, entry);

  if (movie.trailer?.key) {
    elements.trailerToggle.hidden = false;
    elements.trailerLink.hidden = false;
    elements.trailerLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(movie.trailer.key)}`;
  } else {
    elements.trailerToggle.hidden = true;
    elements.trailerLink.hidden = true;
    elements.trailerLink.href = "#";
  }

  renderWatchProviders(
    elements.providersSection,
    elements.providersBody,
    elements.providersLink,
    movie.watchProviders,
  );
  renderCastList(elements.castSection, elements.castList, movie.cast, onOpenPerson);
  renderReviewsList(elements.reviewsSection, elements.reviewsList, movie.reviews);
  renderMovieRailItems(
    elements.recsSection,
    elements.recsList,
    movie.recommendations,
    onOpenRecommendation,
  );
}

export function renderPersonDetails(elements, person, { onOpenMovie }) {
  elements.loading.hidden = true;
  elements.error.hidden = true;
  elements.content.hidden = true;
  elements.personContent.hidden = false;

  clearTrailerPlayer(elements.trailerPanel, elements.trailerToggle);

  elements.personDepartment.textContent = formatDepartment(person.knownForDepartment);
  setText(elements.personName, person.name, "Nama tidak tersedia");
  setText(elements.title, person.name, "Profil tokoh");

  elements.personAvatar.replaceChildren();
  const photoUrl = getImageUrl(person.profilePath, POSTER_SIZE);
  if (photoUrl) {
    const img = document.createElement("img");
    img.src = photoUrl;
    img.alt = person.name;
    img.decoding = "async";
    img.addEventListener(
      "error",
      () => {
        elements.personAvatar.replaceChildren(
          createElement("span", "cast-initials person-initials", getInitials(person.name)),
        );
      },
      { once: true },
    );
    elements.personAvatar.appendChild(img);
  } else {
    elements.personAvatar.appendChild(
      createElement("span", "cast-initials person-initials", getInitials(person.name)),
    );
  }

  elements.personMeta.replaceChildren();
  if (person.birthday) {
    elements.personMeta.appendChild(createMetaItem("calendar", `Lahir ${formatDate(person.birthday)}`));
  }
  if (person.placeOfBirth) {
    elements.personMeta.appendChild(createElement("span", "", person.placeOfBirth));
  }

  setText(
    elements.personBio,
    person.biography ? truncateText(person.biography, 720) : "",
    "Biografi belum tersedia di TMDB.",
  );
  elements.personBioNote.hidden = person.biographyLanguage !== "en";

  renderMovieRailItems(
    elements.personMoviesSection,
    elements.personMoviesList,
    person.movies,
    onOpenMovie,
  );
}

export function renderCollectionStats(container, favorites, getGenreNameById) {
  container.replaceChildren();
  if (!favorites.length) {
    container.hidden = true;
    return;
  }

  const watched = favorites.filter((movie) => movie.status === "watched");
  const watchlist = favorites.filter((movie) => movie.status !== "watched");
  const totalMinutes = watched.reduce(
    (sum, movie) => sum + (typeof movie.runtime === "number" && movie.runtime > 0 ? movie.runtime : 0),
    0,
  );

  const genreCounts = new Map();
  for (const movie of favorites) {
    for (const id of movie.genreIds || []) {
      genreCounts.set(id, (genreCounts.get(id) || 0) + 1);
    }
  }
  let topGenreName = "—";
  let topGenreCount = 0;
  for (const [id, count] of genreCounts.entries()) {
    const name = getGenreNameById(id);
    if (name && count > topGenreCount) {
      topGenreName = name;
      topGenreCount = count;
    }
  }

  const rated = favorites.filter((movie) => movie.userRating > 0);
  const avgUserRating = rated.length
    ? (rated.reduce((sum, movie) => sum + movie.userRating, 0) / rated.length)
        .toFixed(1)
        .replace(".", ",")
    : "";

  const stats = [
    {
      label: "Total koleksi",
      value: formatNumber(favorites.length),
      sub: rated.length ? `Rata-rata ratingmu ★ ${avgUserRating}/5` : "Belum ada rating pribadi",
    },
    {
      label: "Sudah ditonton",
      value: formatNumber(watched.length),
      sub: totalMinutes > 0 ? `Durasi tercatat ${formatRuntime(totalMinutes)}` : "Buka detail untuk mencatat durasi",
    },
    {
      label: "Ingin ditonton",
      value: formatNumber(watchlist.length),
      sub: watchlist.length ? "Siap untuk malam ini" : "Semua sudah ditonton",
    },
    {
      label: "Genre favorit",
      value: topGenreName,
      sub: topGenreCount ? `${topGenreCount} film di koleksimu` : "Genre belum tersedia",
    },
  ];

  const fragment = document.createDocumentFragment();
  for (const stat of stats) {
    const card = createElement("div", "stat-card");
    card.appendChild(createElement("p", "stat-label", stat.label));
    card.appendChild(createElement("p", "stat-value", stat.value));
    card.appendChild(createElement("p", "stat-sub", stat.sub));
    fragment.appendChild(card);
  }

  container.appendChild(fragment);
  container.hidden = false;
}

export function populateGenreSelect(select, genres, selectedValue = "") {
  const current = String(selectedValue || "");
  select.replaceChildren();
  const all = document.createElement("option");
  all.value = "";
  all.textContent = "Semua genre";
  select.appendChild(all);

  for (const genre of genres) {
    const option = document.createElement("option");
    option.value = String(genre.id);
    option.textContent = genre.name;
    select.appendChild(option);
  }
  select.value = genres.some((genre) => String(genre.id) === current) ? current : "";
}

export function renderGenrePills(container, genres, selectedGenreId, onSelect) {
  container.replaceChildren();
  if (!genres.length) {
    container.hidden = true;
    return;
  }

  const fragment = document.createDocumentFragment();
  const makePill = (id, label) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "genre-pill";
    const active = String(selectedGenreId || "") === String(id);
    pill.classList.toggle("is-active", active);
    pill.setAttribute("aria-pressed", active ? "true" : "false");
    pill.textContent = label;
    pill.addEventListener("click", () => onSelect(String(id)));
    return pill;
  };

  fragment.appendChild(makePill("", "Semua genre"));
  for (const genre of genres) {
    fragment.appendChild(makePill(genre.id, genre.name));
  }

  container.appendChild(fragment);
  container.hidden = false;
  observeScrollHints(container);
}

export function renderRecentSearches(container, queries, { onSelect, onRemove, onClearAll }) {
  container.replaceChildren();
  if (!Array.isArray(queries) || !queries.length) {
    container.hidden = true;
    return;
  }

  const label = createElement("span", "recent-label", "Terakhir dicari:");
  container.appendChild(label);

  for (const query of queries) {
    const chip = createElement("span", "recent-chip");
    const trigger = createElement("button", "recent-chip-trigger", query);
    trigger.type = "button";
    trigger.addEventListener("click", () => onSelect(query));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "recent-chip-remove";
    remove.setAttribute("aria-label", `Hapus riwayat pencarian ${query}`);
    remove.appendChild(createIcon("close"));
    remove.addEventListener("click", () => onRemove(query));

    chip.append(trigger, remove);
    container.appendChild(chip);
  }

  const clearBtn = createElement("button", "recent-clear-all", "Hapus riwayat");
  clearBtn.type = "button";
  clearBtn.addEventListener("click", onClearAll);
  container.appendChild(clearBtn);

  container.hidden = false;
}

export function renderFilterChips(
  container,
  {
    genreName,
    languageLabel,
    yearLabel,
    ratingLabel,
    sortLabel,
    onRemoveGenre,
    onRemoveLanguage,
    onRemoveYear,
    onRemoveRating,
    onRemoveSort,
  },
) {
  container.replaceChildren();
  const chips = [];

  const addChip = (text, ariaLabel, onRemove) => {
    const chip = createElement("span", "filter-chip");
    chip.appendChild(createElement("span", "", text));
    const remove = createElement("button");
    remove.type = "button";
    remove.setAttribute("aria-label", ariaLabel);
    remove.appendChild(createIcon("close"));
    remove.addEventListener("click", onRemove);
    chip.appendChild(remove);
    chips.push(chip);
  };

  if (genreName) {
    addChip(`Genre: ${genreName}`, `Hapus filter genre ${genreName}`, onRemoveGenre);
  }
  if (languageLabel) {
    addChip(`Bahasa: ${languageLabel}`, `Hapus filter bahasa ${languageLabel}`, onRemoveLanguage);
  }
  if (yearLabel) {
    addChip(`Tahun: ${yearLabel}`, `Hapus filter tahun ${yearLabel}`, onRemoveYear);
  }
  if (ratingLabel) {
    addChip(`Rating: ${ratingLabel}`, `Hapus filter rating ${ratingLabel}`, onRemoveRating);
  }
  if (sortLabel) {
    addChip(`Urutan: ${sortLabel}`, "Kembalikan urutan ke popularitas", onRemoveSort);
  }

  container.append(...chips);
  container.hidden = chips.length === 0;
}

export function showToast(message, options = "success") {
  const toast = document.getElementById("toast");
  const messageEl = document.getElementById("toast-message");
  const actionEl = document.getElementById("toast-action");
  if (!toast || !messageEl || !actionEl) return;

  const normalized =
    typeof options === "string"
      ? { tone: options, actionLabel: "", onAction: null, duration: 3200 }
      : {
          tone: options.tone || "success",
          actionLabel: options.actionLabel || "",
          onAction: options.onAction || null,
          duration: options.duration || 3400,
        };

  window.clearTimeout(toastTimer);
  messageEl.textContent = message;
  toast.classList.toggle("is-error", normalized.tone === "error");

  if (normalized.actionLabel && typeof normalized.onAction === "function") {
    actionEl.textContent = normalized.actionLabel;
    actionEl.hidden = false;
    actionEl.onclick = () => {
      window.clearTimeout(toastTimer);
      toast.classList.remove("is-visible");
      normalized.onAction();
    };
  } else {
    actionEl.hidden = true;
    actionEl.onclick = null;
  }

  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, normalized.duration);
}

export function announce(message) {
  const region = document.getElementById("sr-status");
  if (!region) return;
  region.textContent = "";
  window.setTimeout(() => {
    region.textContent = message;
  }, 20);
}

export function setLoadingButton(button, loading, loadingLabel = "Memuat…") {
  if (!button) return;
  if (loading) {
    button.dataset.originalLabel = button.textContent.trim();
    const labelSpan = button.querySelector("span");
    if (labelSpan) labelSpan.textContent = loadingLabel;
    else button.textContent = loadingLabel;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  } else {
    const labelSpan = button.querySelector("span");
    const restored = button.dataset.originalLabel || button.textContent;
    if (labelSpan) labelSpan.textContent = restored;
    else button.textContent = restored;
    button.disabled = false;
    button.removeAttribute("aria-busy");
    delete button.dataset.originalLabel;
  }
}

export function updateFavoritesCount(count) {
  const badge = document.getElementById("favorites-count");
  if (!badge) return;
  badge.textContent = String(count);
  badge.hidden = count === 0;
}
