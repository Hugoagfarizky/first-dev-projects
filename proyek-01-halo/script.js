const STORAGE_KEY = "color-scheme";
const DEFAULT_GREETING = "Your greeting will appear here.";

const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const themeToggle = document.querySelector("#theme-toggle");
const siteHeader = document.querySelector("#site-header");
const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));

const greetingForm = document.querySelector("#greeting-form");
const visitorNameInput = document.querySelector("#visitor-name");
const greetButton = document.querySelector("#greet-button");
const resetButton = document.querySelector("#reset-button");
const greetingOutput = document.querySelector("#greeting");
const greetingMeta = document.querySelector("#greeting-meta");
const yearEl = document.querySelector("#year");

const prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const prefersNoReducedMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

/* ── Theme toggle (two-state: system default vs opposite override) ── */
function readStoredScheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function writeStoredScheme(value) {
  try {
    if (value === "light" || value === "dark") {
      localStorage.setItem(STORAGE_KEY, value);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., restricted privacy mode) while still updating the DOM.
  }
}

function applyScheme(value) {
  if (!colorSchemeMeta) return;
  colorSchemeMeta.content = value === "light" || value === "dark" ? value : "light dark";
}

function getSystemScheme() {
  return prefersDarkQuery.matches ? "dark" : "light";
}

function getRenderedScheme() {
  const currentMeta = colorSchemeMeta?.content;
  if (currentMeta === "light" || currentMeta === "dark") {
    return currentMeta;
  }
  return getSystemScheme();
}

if (themeToggle && colorSchemeMeta) {
  themeToggle.addEventListener("click", () => {
    const targetScheme = getRenderedScheme() === "dark" ? "light" : "dark";
    const systemScheme = getSystemScheme();

    if (targetScheme !== systemScheme) {
      writeStoredScheme(targetScheme);
      applyScheme(targetScheme);
    } else {
      writeStoredScheme(null);
      applyScheme(null);
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyScheme(readStoredScheme());
    }
  });
}

/* ── Interactive personalized greeting ── */
function getTimeSalutation() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

const greetingTemplates = [
  (name) =>
    name
      ? `${getTimeSalutation()}, ${name} — welcome to my corner of the web.`
      : `${getTimeSalutation()}! Welcome to my corner of the web.`,
  (name) =>
    name
      ? `Nice to meet you, ${name}. Thanks for clicking through.`
      : "Nice to meet you — thanks for clicking through.",
  (name) =>
    name
      ? `Still learning, still building, ${name}. One commit at a time.`
      : "Still learning, still building. One commit at a time.",
  (name) =>
    name
      ? `Plain HTML, CSS, and JS still go a long way — glad you're here, ${name}.`
      : "Plain HTML, CSS, and JS still go a long way.",
  (name) =>
    name
      ? `Thanks for visiting Project 01, ${name}. Nineteen more experiments ahead!`
      : "Thanks for visiting Project 01. Nineteen more experiments ahead!",
];

let nextMessageIndex = 0;

function animateGreeting() {
  if (!greetingOutput) return;
  if (prefersNoReducedMotion.matches && typeof greetingOutput.animate === "function") {
    greetingOutput.animate(
      [
        { opacity: 0.45, transform: "translateY(5px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" }
    );
  }
}

function showNextGreeting() {
  if (!greetingOutput) return;

  const visitorName = visitorNameInput ? visitorNameInput.value.trim() : "";
  const index = nextMessageIndex % greetingTemplates.length;
  const message = greetingTemplates[index](visitorName);

  greetingOutput.textContent = message;
  greetingOutput.classList.add("is-visible");
  animateGreeting();

  if (greetingMeta) {
    greetingMeta.textContent = `${index + 1} / ${greetingTemplates.length}`;
    greetingMeta.classList.add("is-active");
  }

  if (resetButton) {
    resetButton.hidden = false;
  }

  nextMessageIndex += 1;
}

function resetGreeting() {
  if (!greetingOutput) return;

  nextMessageIndex = 0;
  greetingOutput.textContent = DEFAULT_GREETING;
  greetingOutput.classList.remove("is-visible");

  if (greetingMeta) {
    greetingMeta.textContent = "Ready";
    greetingMeta.classList.remove("is-active");
  }

  if (resetButton) {
    resetButton.hidden = true;
  }

  if (greetButton) {
    greetButton.focus();
  }
}

if (greetingForm && greetingOutput) {
  greetingForm.addEventListener("submit", (event) => {
    event.preventDefault();
    showNextGreeting();
  });
}

if (resetButton) {
  resetButton.addEventListener("click", resetGreeting);
}

/* ── Sticky header elevation & active section scrollspy ── */
if (siteHeader) {
  const updateHeaderState = () => {
    siteHeader.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  updateHeaderState();
  window.addEventListener("scroll", updateHeaderState, { passive: true });
}

if (navLinks.length > 0) {
  const sectionPairs = navLinks
    .map((link) => {
      const targetId = link.getAttribute("href")?.slice(1);
      const section = targetId ? document.getElementById(targetId) : null;
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  const setActiveLink = (activeLink) => {
    for (const { link } of sectionPairs) {
      if (link === activeLink) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  };

  let scrollSpyFrame = 0;

  const updateActiveSection = () => {
    scrollSpyFrame = 0;
    if (sectionPairs.length === 0) return;

    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
    if (atBottom) {
      setActiveLink(sectionPairs[sectionPairs.length - 1].link);
      return;
    }

    const headerHeight = siteHeader ? siteHeader.getBoundingClientRect().height : 72;
    const activationLine = headerHeight + 80;
    let activePair = sectionPairs[0];

    for (const pair of sectionPairs) {
      if (pair.section.getBoundingClientRect().top <= activationLine) {
        activePair = pair;
      }
    }

    setActiveLink(activePair.link);
  };

  const scheduleUpdate = () => {
    if (!scrollSpyFrame) {
      scrollSpyFrame = window.requestAnimationFrame(updateActiveSection);
    }
  };

  updateActiveSection();
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });

  for (const { link } of sectionPairs) {
    link.addEventListener("click", () => setActiveLink(link));
  }
}

/* ── Footer year ── */
if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}
