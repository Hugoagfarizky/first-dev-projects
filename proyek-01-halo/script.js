const STORAGE_KEY = "color-scheme";
const DEFAULT_GREETING = "Your greeting will appear here.";

const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const themeToggle = document.querySelector("#theme-toggle");
const siteHeader = document.querySelector("#site-header");
const scrollProgress = document.querySelector("#scroll-progress");
const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));

const liveClockEl = document.querySelector("#live-clock");
const stageThemeVal = document.querySelector("#stage-theme-val");
const sessionLabel = document.querySelector("#session-label");

const greetingForm = document.querySelector("#greeting-form");
const visitorNameInput = document.querySelector("#visitor-name");
const greetButton = document.querySelector("#greet-button");
const resetButton = document.querySelector("#reset-button");
const greetingOutput = document.querySelector("#greeting");
const greetingMeta = document.querySelector("#greeting-meta");
const yearEl = document.querySelector("#year");

const prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const prefersNoReducedMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

/* Theme toggle (two-state: system default vs opposite override) */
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

function updateStageThemeLabel() {
  if (!stageThemeVal) return;
  const currentMeta = colorSchemeMeta?.content;
  if (currentMeta === "dark") {
    stageThemeVal.textContent = '"dark-override"';
  } else if (currentMeta === "light") {
    stageThemeVal.textContent = '"light-override"';
  } else {
    stageThemeVal.textContent = `"system · ${getSystemScheme()}"`;
  }
}

function applyScheme(value) {
  if (!colorSchemeMeta) return;
  colorSchemeMeta.content = value === "light" || value === "dark" ? value : "light dark";
  updateStageThemeLabel();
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
  updateStageThemeLabel();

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

  prefersDarkQuery.addEventListener("change", updateStageThemeLabel);

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyScheme(readStoredScheme());
    }
  });
}

/* Live studio clock and time-of-day session label */
function getTimeSalutation() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

function updateClockAndSession() {
  const now = new Date();
  if (liveClockEl) {
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    liveClockEl.textContent = `${hours}:${minutes}`;
  }
  if (sessionLabel) {
    sessionLabel.textContent = `${getTimeSalutation()} · Local session`;
  }
}

updateClockAndSession();
window.setInterval(updateClockAndSession, 30000);

/* Interactive personalized greeting */
const greetingTemplates = [
  (name) =>
    name
      ? `${getTimeSalutation()}, ${name}. Welcome to my corner of the web.`
      : `${getTimeSalutation()}! Welcome to my corner of the web.`,
  (name) =>
    name
      ? `Nice to meet you, ${name}. Thanks for clicking through.`
      : "Nice to meet you. Thanks for clicking through.",
  (name) =>
    name
      ? `Still learning, still building, ${name}. One commit at a time.`
      : "Still learning, still building. One commit at a time.",
  (name) =>
    name
      ? `Plain HTML, CSS, and JS still go a long way. Glad you're here, ${name}.`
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

/* Sticky header elevation, scroll progress, and active section scrollspy */
const sectionPairs = navLinks
  .map((link) => {
    const targetId = link.getAttribute("href")?.slice(1);
    const section = targetId ? document.getElementById(targetId) : null;
    return section ? { link, section } : null;
  })
  .filter(Boolean);

function setActiveLink(activeLink) {
  for (const { link } of sectionPairs) {
    if (link === activeLink) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

let scrollFrame = 0;

function updateScrollUI() {
  scrollFrame = 0;

  if (siteHeader) {
    siteHeader.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  if (scrollProgress) {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    scrollProgress.style.setProperty("--scroll-progress", progress.toFixed(4));
  }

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
}

function scheduleScrollUI() {
  if (!scrollFrame) {
    scrollFrame = window.requestAnimationFrame(updateScrollUI);
  }
}

updateScrollUI();
window.addEventListener("scroll", scheduleScrollUI, { passive: true });
window.addEventListener("resize", scheduleScrollUI, { passive: true });

for (const { link } of sectionPairs) {
  link.addEventListener("click", () => setActiveLink(link));
}

/* Footer year */
if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}
