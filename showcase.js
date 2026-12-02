try {
  localStorage.removeItem("firstdev-showcase-theme");
} catch {
  // Ignore storage restrictions
}
delete document.documentElement.dataset.theme;

const cards = Array.from(document.querySelectorAll(".project-card"));
const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
const searchInput = document.getElementById("project-search");
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");
const resetButton = document.getElementById("reset-filters");

let activeCategory = "all";
let searchQuery = "";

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

applyFilters();
