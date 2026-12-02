const DEFAULT_GREETING = "Your greeting will appear here.";

const siteHeader = document.querySelector("#site-header");
const scrollProgress = document.querySelector("#scroll-progress");
const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));

const liveClockEl = document.querySelector("#live-clock");
const clockHoursEl = document.querySelector("#clock-hours");
const clockMinutesEl = document.querySelector("#clock-minutes");
const sessionLabel = document.querySelector("#session-label");

const studioStage = document.querySelector("#studio-stage");
const stagePathEl = document.querySelector("#stage-path");
const stageMotionBtn = document.querySelector("#stage-motion-btn");
const stageVisual = document.querySelector("#stage-visual");
const stageSpec = document.querySelector("#stage-spec");
const stageHintEl = document.querySelector("#stage-hint");
const stageJumpEl = document.querySelector("#stage-jump");
const stageJumpLabelEl = document.querySelector("#stage-jump-label");
const stageLiveStatus = document.querySelector("#stage-live-status");
const stageChips = Array.from(document.querySelectorAll(".stage-chip[data-track]"));
const orbitNodes = Array.from(document.querySelectorAll(".orbit-node[data-node]"));
const orbitBeams = Array.from(document.querySelectorAll(".orbit-beam[data-beam]"));

const specKeyEls = [
  document.querySelector("#spec-key-1"),
  document.querySelector("#spec-key-2"),
  document.querySelector("#spec-key-3"),
];
const specValEls = [
  document.querySelector("#spec-val-1"),
  document.querySelector("#spec-val-2"),
  document.querySelector("#spec-val-3"),
];
const metricValEls = [
  document.querySelector("#metric-val-1"),
  document.querySelector("#metric-val-2"),
  document.querySelector("#metric-val-3"),
];
const metricLblEls = [
  document.querySelector("#metric-lbl-1"),
  document.querySelector("#metric-lbl-2"),
  document.querySelector("#metric-lbl-3"),
];

const greetingForm = document.querySelector("#greeting-form");
const visitorNameInput = document.querySelector("#visitor-name");
const greetButton = document.querySelector("#greet-button");
const resetButton = document.querySelector("#reset-button");
const greetingOutput = document.querySelector("#greeting");
const greetingMeta = document.querySelector("#greeting-meta");
const yearEl = document.querySelector("#year");

const prefersNoReducedMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");
const hasFinePointer = window.matchMedia("(pointer: fine)");

/* Lightweight fallback for Invoker Commands API (commandfor / command) */
const hasNativeInvokerCommands = "commandForElement" in HTMLButtonElement.prototype;

if (!hasNativeInvokerCommands) {
  if (!globalThis.CommandEvent) {
    globalThis.CommandEvent = class CommandEvent extends Event {
      constructor(type, { source = null, command = "", ...options } = {}) {
        super(type, options);
        this.source = source;
        this.command = command;
      }
    };
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const button = event.composedPath().find((el) => el.matches?.("button[commandfor]"));
    if (!button) return;

    const root = button.getRootNode();
    const targetId = button.getAttribute("commandfor");
    const target = targetId && "getElementById" in root ? root.getElementById(targetId) : null;
    const command = button.getAttribute("command");

    if (target && command) {
      target.dispatchEvent(
        new globalThis.CommandEvent("command", {
          command,
          source: button,
        })
      );
    }
  });
}

/* Exact-minute synchronized live studio clock and time-of-day session label */
function getTimeSalutation(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

function updateClockAndSession() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  if (clockHoursEl && clockMinutesEl) {
    clockHoursEl.textContent = hours;
    clockMinutesEl.textContent = minutes;
  } else if (liveClockEl) {
    liveClockEl.textContent = `${hours}:${minutes}`;
  }

  if (liveClockEl) {
    liveClockEl.setAttribute("datetime", `${hours}:${minutes}`);
  }

  if (sessionLabel) {
    sessionLabel.textContent = `${getTimeSalutation(now)} · Local session`;
  }
}

let clockTimerId = 0;

function scheduleNextClockTick() {
  window.clearTimeout(clockTimerId);
  const now = new Date();
  const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 40;
  clockTimerId = window.setTimeout(() => {
    updateClockAndSession();
    scheduleNextClockTick();
  }, msUntilNextMinute);
}

updateClockAndSession();
scheduleNextClockTick();

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateClockAndSession();
    scheduleNextClockTick();
  }
});

/* Interactive Hero Studio Specimen Card */
const STAGE_TRACKS = {
  core: {
    path: "hugo.dev / project-01",
    specs: [
      ["entry", '"halo-vibecoding"'],
      ["runtime", '"browser · zero-deps"'],
      ["status", '"shipping · 01/20"'],
    ],
    hint: "Select a chip or orbit node",
    jumpLabel: "View pillars",
    jumpHref: "#experiments",
    pillarId: null,
    metrics: [
      ["20+", "Repos"],
      ["06", "Pillars"],
      ["00", "Deps"],
    ],
    announcement: "Studio overview selected: Project 01, 20 plus repos, 6 pillars, zero dependencies.",
  },
  web: {
    path: "hugo.dev / web",
    specs: [
      ["focus", '"frontend & full-stack"'],
      ["stack", '"html · react · next · prisma"'],
      ["pillar", '"02 / experiments"'],
    ],
    hint: "Pillar 02 · Web interfaces",
    jumpLabel: "Jump to pillar 02",
    jumpHref: "#pillar-web",
    pillarId: "pillar-web",
    metrics: [
      ["HTML5", "Core"],
      ["PWA", "Offline"],
      ["Full", "Stack"],
    ],
    announcement: "Web track selected: Frontend and Full-Stack, Pillar 02.",
  },
  "3d": {
    path: "hugo.dev / 3d",
    specs: [
      ["focus", '"3d & scroll motion"'],
      ["stack", '"three.js · webgl · gsap"'],
      ["pillar", '"03 / experiments"'],
    ],
    hint: "Pillar 03 · Visuals & WebGL",
    jumpLabel: "Jump to pillar 03",
    jumpHref: "#pillar-3d",
    pillarId: "pillar-3d",
    metrics: [
      ["60fps", "Target"],
      ["WebGL", "Scenes"],
      ["GSAP", "Motion"],
    ],
    announcement: "3D track selected: 3D and Motion, Pillar 03.",
  },
  local: {
    path: "hugo.dev / local-first",
    specs: [
      ["focus", '"desktop & offline vaults"'],
      ["stack", '"tauri · sqlite · mcp"'],
      ["pillar", '"04 / experiments"'],
    ],
    hint: "Pillar 04 · Local systems",
    jumpLabel: "Jump to pillar 04",
    jumpHref: "#pillar-local",
    pillarId: "pillar-local",
    metrics: [
      ["0ms", "Local"],
      ["No", "Account"],
      ["MCP", "Ready"],
    ],
    announcement: "Local-First track selected: Local-First and Desktop, Pillar 04.",
  },
};

let activeTrackKey = "core";
let spotlightTimerId = 0;

function animateStageSpec() {
  if (!stageSpec) return;
  if (prefersNoReducedMotion.matches && typeof stageSpec.animate === "function") {
    stageSpec.animate(
      [
        { opacity: 0.6, transform: "translateY(3px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 220, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" }
    );
  }
}

function selectStageTrack(trackKey, announce = true) {
  const track = STAGE_TRACKS[trackKey];
  if (!studioStage || !track) return;

  activeTrackKey = trackKey;
  studioStage.dataset.track = trackKey;

  if (stagePathEl) {
    stagePathEl.textContent = track.path;
  }

  track.specs.forEach(([key, val], i) => {
    if (specKeyEls[i]) specKeyEls[i].textContent = key;
    if (specValEls[i]) specValEls[i].textContent = val;
  });

  track.metrics.forEach(([val, lbl], i) => {
    if (metricValEls[i]) metricValEls[i].textContent = val;
    if (metricLblEls[i]) metricLblEls[i].textContent = lbl;
  });

  if (stageHintEl) {
    stageHintEl.textContent = track.hint;
  }

  if (stageJumpEl) {
    stageJumpEl.setAttribute("href", track.jumpHref);
    if (stageJumpLabelEl) {
      stageJumpLabelEl.textContent = track.jumpLabel;
    }
  }

  for (const chip of stageChips) {
    chip.setAttribute("aria-pressed", String(chip.dataset.track === trackKey));
  }

  for (const node of orbitNodes) {
    node.classList.toggle("is-active", node.dataset.node === trackKey);
  }

  for (const beam of orbitBeams) {
    beam.classList.toggle("is-active", beam.dataset.beam === trackKey);
  }

  animateStageSpec();

  if (announce && stageLiveStatus) {
    stageLiveStatus.textContent = track.announcement;
  }
}

function syncMotionControlVisibility() {
  if (!stageMotionBtn) return;
  stageMotionBtn.hidden = !prefersNoReducedMotion.matches;
}

function toggleStageMotion() {
  if (!studioStage || !stageMotionBtn) return;

  const isPaused = studioStage.dataset.motion === "paused";
  const nextState = isPaused ? "running" : "paused";
  studioStage.dataset.motion = nextState;

  const labelEl = stageMotionBtn.querySelector(".motion-label");
  if (labelEl) {
    labelEl.textContent = nextState === "paused" ? "Play" : "Pause";
  }

  stageMotionBtn.setAttribute(
    "aria-label",
    nextState === "paused" ? "Play orbit animation" : "Pause orbit animation"
  );

  if (nextState === "paused") {
    studioStage.style.setProperty("--stage-px", "0px");
    studioStage.style.setProperty("--stage-py", "0px");
  }

  if (stageLiveStatus) {
    stageLiveStatus.textContent =
      nextState === "paused" ? "Orbit animation paused." : "Orbit animation playing.";
  }
}

syncMotionControlVisibility();
prefersNoReducedMotion.addEventListener("change", syncMotionControlVisibility);

const stageCommandRegistry = {
  "--select-core": () => selectStageTrack("core", true),
  "--select-web": () => selectStageTrack("web", true),
  "--select-3d": () => selectStageTrack("3d", true),
  "--select-local": () => selectStageTrack("local", true),
  "--toggle-motion": () => toggleStageMotion(),
};

if (studioStage) {
  studioStage.addEventListener("command", (event) => {
    const action = stageCommandRegistry[event.command];
    if (action) {
      action();
    }
  });
}

if (stageVisual) {
  stageVisual.addEventListener("click", (event) => {
    const node = event.target.closest?.(".orbit-node[data-node]");
    if (!node) return;
    const nodeTrack = node.dataset.node;
    if (nodeTrack && STAGE_TRACKS[nodeTrack]) {
      selectStageTrack(nodeTrack, true);
    }
  });

  let parallaxFrame = 0;
  let pendingX = 0;
  let pendingY = 0;

  function applyStageParallax() {
    parallaxFrame = 0;
    if (!studioStage) return;
    studioStage.style.setProperty("--stage-px", `${pendingX.toFixed(2)}px`);
    studioStage.style.setProperty("--stage-py", `${pendingY.toFixed(2)}px`);
  }

  stageVisual.addEventListener(
    "pointermove",
    (event) => {
      if (
        !studioStage ||
        !prefersNoReducedMotion.matches ||
        !hasFinePointer.matches ||
        studioStage.dataset.motion === "paused"
      ) {
        return;
      }

      const rect = stageVisual.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const normX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const normY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      pendingX = normX * 6;
      pendingY = normY * 4;

      if (!parallaxFrame) {
        parallaxFrame = window.requestAnimationFrame(applyStageParallax);
      }
    },
    { passive: true }
  );

  stageVisual.addEventListener("pointerleave", () => {
    if (!studioStage) return;
    pendingX = 0;
    pendingY = 0;
    if (!parallaxFrame) {
      parallaxFrame = window.requestAnimationFrame(applyStageParallax);
    }
  });
}

if (stageJumpEl) {
  stageJumpEl.addEventListener("click", () => {
    const pillarId = STAGE_TRACKS[activeTrackKey]?.pillarId;
    if (!pillarId) return;

    const card = document.getElementById(pillarId);
    if (!card) return;

    const details = card.querySelector(".card-details");
    if (details) {
      details.open = true;
    }

    document.querySelectorAll(".experiment-card.is-spotlight").forEach((el) => {
      el.classList.remove("is-spotlight");
    });

    card.classList.add("is-spotlight");
    window.clearTimeout(spotlightTimerId);
    spotlightTimerId = window.setTimeout(() => {
      card.classList.remove("is-spotlight");
    }, 2400);
  });
}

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
