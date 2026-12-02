const STORAGE_KEY = "firstdev-showcase-theme";

const cards = Array.from(document.querySelectorAll(".project-card"));
const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
const searchInput = document.getElementById("project-search");
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");
const resetButton = document.getElementById("reset-filters");
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const themeLabel = document.getElementById("theme-label");

let activeCategory = "all";
let searchQuery = "";

const MOON_PATH =
  "M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z";
const SUN_PATH =
  "M12 4V2m0 20v-2M4.93 4.93 3.51 3.51m16.98 16.98-1.42-1.42M4 12H2m20 0h-2M4.93 19.07l-1.42 1.42M20.49 3.51l-1.42 1.42M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z";

function getEffectiveTheme() {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "dark" || explicit === "light") {
    return explicit;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function syncThemeControl() {
  if (!themeToggle || !themeIcon || !themeLabel) return;
  const current = getEffectiveTheme();
  const isDark = current === "dark";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme"
  );
  themeLabel.textContent = isDark ? "Light" : "Dark";
  themeIcon.setAttribute("d", isDark ? SUN_PATH : MOON_PATH);
}

function applyFilters() {
  const query = searchQuery.trim().toLowerCase();
  let visible = 0;

  for (const card of cards) {
    const category = card.dataset.category || "";
    const text = (card.dataset.search || card.textContent || "").toLowerCase();
    const matchesCategory = activeCategory === "all" || category === activeCategory;
    const matchesQuery = !query || text.includes(query);
    const show = matchesCategory && matchesQuery;

    card.hidden = !show;
    if (show) visible += 1;
  }

  if (resultsCount) {
    resultsCount.textContent =
      visible === cards.length
        ? `${cards.length} projects`
        : `Showing ${visible} of ${cards.length}`;
  }

  if (emptyState) {
    emptyState.hidden = visible > 0;
  }
}

for (const btn of filterButtons) {
  btn.addEventListener("click", () => {
    activeCategory = btn.dataset.filter || "all";
    for (const item of filterButtons) {
      item.setAttribute("aria-pressed", String(item === btn));
    }
    applyFilters();
  });
}

if (searchInput) {
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    applyFilters();
  });
}

if (resetButton) {
  resetButton.addEventListener("click", () => {
    activeCategory = "all";
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    for (const item of filterButtons) {
      item.setAttribute("aria-pressed", String(item.dataset.filter === "all"));
    }
    applyFilters();
  });
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures in restricted contexts
    }
    syncThemeControl();
  });
}

document.addEventListener("keydown", (event) => {
  if (!searchInput) return;

  if (
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    document.activeElement?.tagName !== "INPUT" &&
    document.activeElement?.tagName !== "TEXTAREA"
  ) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && document.activeElement === searchInput) {
    if (searchInput.value) {
      searchInput.value = "";
      searchQuery = "";
      applyFilters();
    } else {
      searchInput.blur();
    }
  }
});

window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", () => {
    if (!document.documentElement.dataset.theme) {
      syncThemeControl();
    }
  });

syncThemeControl();
applyFilters();
