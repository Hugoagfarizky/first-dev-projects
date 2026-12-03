import { TelemetryAudio } from "./audio.js";
import { OscilloscopeChart, RadarTopologyCanvas } from "./charts.js";
import { PresenceController } from "./presence.js";

const PRESETS = {
  active: { label: "Active Ops", tpsBase: 142, tpsSpread: 24, rttBase: 19, opsBase: 18.4, ctxPct: 24.1 },
  swarm: { label: "Deep Swarm", tpsBase: 196, tpsSpread: 30, rttBase: 24, opsBase: 29.2, ctxPct: 48.6 },
  overdrive: { label: "Overdrive", tpsBase: 238, tpsSpread: 26, rttBase: 27, opsBase: 36.8, ctxPct: 67.4 },
  standby: { label: "Standby", tpsBase: 34, tpsSpread: 9, rttBase: 15, opsBase: 3.2, ctxPct: 12.8 },
};

const el = {
  announcer: document.getElementById("live-announcer"),
  metaThemeColor: document.getElementById("meta-theme-color"),
  crumbWorkspace: document.getElementById("crumb-workspace"),
  uplinkBadge: document.getElementById("uplink-badge"),
  uplinkText: document.getElementById("uplink-text"),
  hdrRtt: document.getElementById("hdr-rtt"),
  missionClock: document.getElementById("mission-clock"),
  btnPause: document.getElementById("btn-pause"),
  btnSfx: document.getElementById("btn-sfx"),
  btnTheme: document.getElementById("btn-theme"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
  btnFocusInjector: document.getElementById("btn-focus-injector"),
  presetButtons: Array.from(document.querySelectorAll("[data-preset]")),
  timeframeButtons: Array.from(document.querySelectorAll("[data-window]")),

  // Presence
  btnToggleRpc: document.getElementById("btn-toggle-rpc-editor"),
  btnDiscordMore: document.getElementById("btn-discord-more"),
  rpcEditor: document.getElementById("rpc-editor"),
  inputDevice: document.getElementById("input-device"),
  inputWorkspace: document.getElementById("input-workspace"),
  inputModel: document.getElementById("input-model"),
  inputState: document.getElementById("input-state"),
  btnResetTimer: document.getElementById("btn-reset-timer"),
  btnCopyRpc: document.getElementById("btn-copy-rpc"),

  // KPIs & chart summary
  kpiTps: document.getElementById("kpi-tps"),
  kpiTpsDelta: document.getElementById("kpi-tps-delta"),
  kpiRtt: document.getElementById("kpi-rtt"),
  kpiRttDelta: document.getElementById("kpi-rtt-delta"),
  kpiCtx: document.getElementById("kpi-ctx"),
  kpiCtxDelta: document.getElementById("kpi-ctx-delta"),
  kpiOps: document.getElementById("kpi-ops"),
  kpiOpsDelta: document.getElementById("kpi-ops-delta"),
  statPeakTps: document.getElementById("stat-peak-tps"),
  statAvgRtt: document.getElementById("stat-avg-rtt"),

  // Charts & topology
  telemetryCanvas: document.getElementById("telemetry-chart"),
  chartReadout: document.getElementById("chart-readout"),
  radarCanvas: document.getElementById("radar-canvas"),
  radarPkts: document.getElementById("radar-pkts"),
  radarJitter: document.getElementById("radar-jitter"),
  signalDbm: document.getElementById("signal-dbm"),

  // Pipeline & load
  pipelineSteps: Array.from(document.querySelectorAll(".pipe-step")),
  pipelineCycle: document.getElementById("pipeline-cycle"),
  meterContext: document.getElementById("meter-context"),
  valContext: document.getElementById("val-context"),
  meterNeural: document.getElementById("meter-neural"),
  valNeural: document.getElementById("val-neural"),
  meterCpu: document.getElementById("meter-cpu"),
  valCpu: document.getElementById("val-cpu"),
  meterSandbox: document.getElementById("meter-sandbox"),
  valSandbox: document.getElementById("val-sandbox"),

  // Injector
  promptForm: document.getElementById("prompt-form"),
  promptInput: document.getElementById("prompt-input"),
  quickOpButtons: Array.from(document.querySelectorAll("[data-prompt]")),
  injectorStatusText: document.getElementById("injector-status-text"),

  // Terminal
  terminalLog: document.getElementById("terminal-log"),
  logCount: document.getElementById("log-count"),
  logFilterButtons: Array.from(document.querySelectorAll("[data-log-filter]")),
  btnClearLog: document.getElementById("btn-clear-log"),
};

const audio = new TelemetryAudio();
const presence = new PresenceController({
  details: document.getElementById("rpc-details"),
  stateText: document.getElementById("rpc-state-text"),
  elapsed: document.getElementById("rpc-elapsed"),
  specController: document.getElementById("spec-controller"),
  specHost: document.getElementById("spec-host"),
  inputState: el.inputState,
  inputModel: el.inputModel,
});

const oscilloscope = new OscilloscopeChart(el.telemetryCanvas, el.chartReadout);
const radar = new RadarTopologyCanvas(el.radarCanvas);

const state = {
  preset: "active",
  paused: false,
  logFilter: "ALL",
  logs: [],
  pktTx: 4812,
  pktRx: 4809,
  cycle: 42,
  pipelineStage: 2,
  spikeRemaining: 0,
  sequenceQueue: [],
};

function announce(msg) {
  if (!el.announcer) return;
  el.announcer.textContent = msg;
}

function nowWib() {
  return new Date().toLocaleTimeString("id-ID", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function updateClock() {
  if (el.missionClock) el.missionClock.textContent = nowWib();
}

function applyTheme(theme, shouldAnnounce = false) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  if (el.metaThemeColor) {
    el.metaThemeColor.content = next === "dark" ? "#09090b" : "#f5f7fb";
  }
  if (el.btnTheme) {
    el.btnTheme.textContent = next === "dark" ? "Light" : "Dark";
    el.btnTheme.setAttribute("aria-pressed", String(next === "dark"));
  }
  try {
    localStorage.setItem("agy-hud-theme", next);
  } catch {
    // Ignore storage restrictions
  }
  if (shouldAnnounce) {
    announce(next === "dark" ? "Tema gelap diaktifkan" : "Tema terang diaktifkan");
  }
}

function addLog(tag, message) {
  state.logs.push({ ts: nowWib(), tag, message });
  if (state.logs.length > 120) state.logs.shift();
  renderLogs();
}

function renderLogs() {
  const filtered =
    state.logFilter === "ALL" ? state.logs : state.logs.filter((entry) => entry.tag === state.logFilter);

  if (el.logCount) {
    el.logCount.textContent = `${filtered.length} events`;
  }

  const fragment = document.createDocumentFragment();
  for (const entry of filtered) {
    const row = document.createElement("div");
    row.className = "log-line";

    const tsSpan = document.createElement("span");
    tsSpan.className = "log-ts tabular";
    tsSpan.textContent = entry.ts;

    const tagSpan = document.createElement("span");
    tagSpan.className = `log-tag log-tag--${entry.tag}`;
    tagSpan.textContent = `[${entry.tag}]`;

    const msgSpan = document.createElement("span");
    msgSpan.className = "log-msg";
    msgSpan.textContent = entry.message;

    row.append(tsSpan, tagSpan, msgSpan);
    fragment.appendChild(row);
  }

  el.terminalLog.replaceChildren(fragment);
  el.terminalLog.scrollTop = el.terminalLog.scrollHeight;
}

function setPipelineStage(activeStage) {
  state.pipelineStage = activeStage;
  el.pipelineSteps.forEach((stepEl, idx) => {
    const badge = stepEl.querySelector(".pipe-badge");
    if (idx < activeStage) {
      stepEl.dataset.state = "done";
      if (badge) badge.textContent = "Done";
    } else if (idx === activeStage) {
      stepEl.dataset.state = "active";
      if (badge) badge.textContent = "Active";
    } else {
      stepEl.dataset.state = "queued";
      if (badge) badge.textContent = "Queued";
    }
  });
}

function setMeter(progressEl, labelEl, value) {
  const clamped = Math.max(4, Math.min(99, Math.round(value)));
  if (progressEl) progressEl.value = clamped;
  if (labelEl) labelEl.textContent = `${clamped}%`;
}

function setPreset(key) {
  if (!PRESETS[key]) return;
  state.preset = key;
  el.presetButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.preset === key));
  });
  presence.applyPreset(key);
  radar.triggerBurst(4);
  audio.playPreset();
  addLog("TUNNEL", `Mode simulasi beralih ke ${PRESETS[key].label}.`);
  announce(`Mode simulasi diubah ke ${PRESETS[key].label}`);
}

function togglePause() {
  state.paused = !state.paused;
  radar.setPaused(state.paused);
  el.btnPause.setAttribute("aria-pressed", String(state.paused));
  el.btnPause.textContent = state.paused ? "Resume" : "Pause";
  el.uplinkBadge.dataset.state = state.paused ? "paused" : "locked";
  el.uplinkText.textContent = state.paused ? "Paused" : "Connected";
  audio.playClick();
  announce(state.paused ? "Telemetri dijeda" : "Telemetri dilanjutkan");
}

function toggleRpcEditor() {
  const isHidden = el.rpcEditor.hidden;
  el.rpcEditor.hidden = !isHidden;
  const expanded = String(isHidden);
  el.btnToggleRpc.setAttribute("aria-expanded", expanded);
  el.btnDiscordMore.setAttribute("aria-expanded", expanded);
  audio.playClick();
}

function dispatchRemotePrompt(rawPrompt) {
  const promptText = rawPrompt.trim();
  if (!promptText) return;

  if (state.paused) togglePause();

  state.cycle += 1;
  if (el.pipelineCycle) {
    el.pipelineCycle.textContent = `Cycle #${String(state.cycle).padStart(3, "0")}`;
  }

  state.spikeRemaining = 9;
  radar.triggerBurst(10);
  audio.playPacket();

  if (el.injectorStatusText) {
    el.injectorStatusText.textContent = `Active · "${promptText}"`;
  }

  addLog("IPHONE", `Payload diterima via antigravity.google.com: "${promptText}"`);
  announce(`Prompt dikirim dari iPhone: ${promptText}`);

  state.sequenceQueue = [
    {
      delayTicks: 1,
      stage: 0,
      rpcState: "Menerima prompt",
      tag: "TUNNEL",
      msg: "E2E packet verified via sgp1.tunnel (TLS 1.3 · 0% loss).",
    },
    {
      delayTicks: 2,
      stage: 1,
      rpcState: "Membaca konteks",
      tag: "TOOL",
      msg: `read_file & workspace scan pada ${presence.data.workspace || "firstdev"} selesai.`,
    },
    {
      delayTicks: 4,
      stage: 2,
      rpcState: "Menulis kode",
      tag: "GEMINI",
      msg: `${presence.data.model || "Gemini 4 Neon"} streaming synthesis untuk "${promptText}".`,
    },
    {
      delayTicks: 6,
      stage: 3,
      rpcState: "Verifikasi browser",
      tag: "TOOL",
      msg: "Headless browser smoke check: 0 console errors, layout verified.",
    },
    {
      delayTicks: 8,
      stage: 4,
      rpcState: "Git commit & push",
      tag: "GIT",
      msg: `Committed & pushed ke origin/main — push notification terkirim ke ${presence.data.device || "iPhone"}.`,
      complete: true,
    },
  ];
}

function runTelemetryTick() {
  updateClock();
  if (state.paused) return;

  presence.tick(false);

  const cfg = PRESETS[state.preset];
  const spikeBoost = state.spikeRemaining > 0 ? 58 + Math.sin(state.spikeRemaining) * 18 : 0;
  if (state.spikeRemaining > 0) state.spikeRemaining -= 1;

  const tps = Math.max(
    12,
    Math.round((cfg.tpsBase + spikeBoost + (Math.random() - 0.5) * cfg.tpsSpread) * 10) / 10
  );
  const rtt = Math.max(10, Math.round(cfg.rttBase + (Math.random() - 0.5) * 6 + (spikeBoost > 0 ? 4 : 0)));
  const ops = Math.max(1, Math.round((cfg.opsBase + (spikeBoost > 0 ? 9.5 : 0) + (Math.random() - 0.5) * 3.4) * 10) / 10);
  const ctxK = Math.round((cfg.ctxPct * 2 + Math.random() * 1.4) * 10) / 10;

  oscilloscope.pushSample(tps, rtt);
  const summary = oscilloscope.getSummary();

  // Header & KPIs
  el.hdrRtt.textContent = `${rtt} ms`;
  el.kpiTps.textContent = tps.toFixed(1);
  el.kpiTpsDelta.textContent =
    spikeBoost > 0 ? "Burst +38%" : `${tps >= cfg.tpsBase ? "+" : ""}${(tps - cfg.tpsBase).toFixed(1)} Δ`;
  el.kpiRtt.textContent = `${rtt} ms`;
  el.kpiRttDelta.textContent = rtt <= 24 ? "Nominal" : "Elevated";
  el.kpiCtx.textContent = `${ctxK}K`;
  el.kpiCtxDelta.textContent = `${cfg.ctxPct.toFixed(1)}% used`;
  el.kpiOps.textContent = ops.toFixed(1);
  el.kpiOpsDelta.textContent = state.preset === "standby" ? "Idle bus" : "Tool bus";

  if (el.statPeakTps) el.statPeakTps.textContent = `${summary.peakTps.toFixed(1)} tok/s`;
  if (el.statAvgRtt) el.statAvgRtt.textContent = `${summary.avgRtt} ms`;

  // Topology & signal
  const txDelta = state.preset === "standby" ? 1 : spikeBoost > 0 ? 9 : 3;
  state.pktTx += txDelta;
  state.pktRx += txDelta;
  el.radarPkts.textContent = `${state.pktTx.toLocaleString("en-US")} / ${state.pktRx.toLocaleString("en-US")}`;
  el.radarJitter.textContent = `${(1.1 + Math.random() * 0.9).toFixed(1)} ms`;
  el.signalDbm.textContent = `-${39 + Math.floor(Math.random() * 6)} dBm`;

  // Progress meters
  const neuralLoad = Math.min(97, (tps / 255) * 100);
  const cpuLoad = Math.min(92, 16 + (ops / 45) * 58 + (Math.random() - 0.5) * 6);
  const sandboxLoad = Math.min(94, 24 + (spikeBoost > 0 ? 35 : 0) + (Math.random() - 0.5) * 8);
  setMeter(el.meterContext, el.valContext, cfg.ctxPct + 32);
  setMeter(el.meterNeural, el.valNeural, neuralLoad);
  setMeter(el.meterCpu, el.valCpu, cpuLoad);
  setMeter(el.meterSandbox, el.valSandbox, sandboxLoad);

  if (state.sequenceQueue.length > 0) {
    const nextStep = state.sequenceQueue[0];
    nextStep.delayTicks -= 1;
    if (nextStep.delayTicks <= 0) {
      state.sequenceQueue.shift();
      setPipelineStage(nextStep.stage);
      presence.update({ state: nextStep.rpcState });
      if (el.inputState) el.inputState.value = nextStep.rpcState;
      addLog(nextStep.tag, nextStep.msg);
      radar.triggerBurst(4);

      if (nextStep.complete) {
        audio.playComplete();
        if (el.injectorStatusText) {
          el.injectorStatusText.textContent = "Complete · siap menerima payload berikutnya";
        }
        setTimeout(() => {
          if (!state.paused && state.sequenceQueue.length === 0) {
            presence.applyPreset(state.preset);
            setPipelineStage(2);
          }
        }, 2500);
      }
    }
  } else if (Math.random() < 0.35) {
    const ambientEvents = [
      ["TUNNEL", `Heartbeat ACK diterima dari ${presence.data.device || "iPhone"} PWA (${rtt} ms).`],
      ["GEMINI", `${presence.data.model || "Gemini 4 Neon"} streaming ${tps.toFixed(1)} tok/s pada workspace ${presence.data.workspace || "firstdev"}.`],
      ["TOOL", "Workspace file watcher nominal · tidak ada konflik worktree."],
      ["IPHONE", "Push channel WebPush siap · status keep-awake host PC aktif."],
    ];
    const picked = ambientEvents[Math.floor(Math.random() * ambientEvents.length)];
    addLog(picked[0], picked[1]);
  }
}

// Event wiring
el.presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => setPreset(btn.dataset.preset));
});

el.timeframeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const win = Number(btn.dataset.window) || 60;
    el.timeframeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    oscilloscope.setWindow(win);
    audio.playClick();
  });
});

el.btnPause.addEventListener("click", togglePause);

el.btnSfx.addEventListener("click", () => {
  const on = audio.toggle();
  el.btnSfx.setAttribute("aria-pressed", String(on));
  el.btnSfx.textContent = on ? "Audio: On" : "Audio: Off";
  announce(on ? "Efek suara telemetri aktif" : "Efek suara telemetri dimatikan");
});

if (el.btnTheme) {
  el.btnTheme.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    applyTheme(current === "dark" ? "light" : "dark", true);
    audio.playClick();
  });
}

if (el.btnFocusInjector) {
  el.btnFocusInjector.addEventListener("click", () => {
    el.promptInput.scrollIntoView({ behavior: "smooth", block: "center" });
    el.promptInput.focus();
    audio.playClick();
  });
}

el.btnFullscreen.addEventListener("click", async () => {
  audio.playClick();
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    announce("Mode layar penuh tidak didukung oleh browser ini");
  }
});

document.addEventListener("fullscreenchange", () => {
  const active = Boolean(document.fullscreenElement);
  el.btnFullscreen.setAttribute("aria-pressed", String(active));
  el.btnFullscreen.textContent = active ? "Exit Full" : "Fullscreen";
});

el.btnToggleRpc.addEventListener("click", toggleRpcEditor);
el.btnDiscordMore.addEventListener("click", toggleRpcEditor);

[
  [el.inputDevice, "device"],
  [el.inputWorkspace, "workspace"],
  [el.inputModel, "model"],
  [el.inputState, "state"],
].forEach(([inputEl, key]) => {
  if (!inputEl) return;
  inputEl.addEventListener("input", () => {
    presence.update({ [key]: inputEl.value });
    if (key === "workspace" && el.crumbWorkspace) {
      el.crumbWorkspace.textContent = inputEl.value.trim() || "firstdev";
    }
  });
});

el.btnResetTimer.addEventListener("click", () => {
  presence.resetTimer();
  audio.playClick();
  addLog("TUNNEL", "Discord Rich Presence elapsed timer direset ke 0:00:00.");
});

el.btnCopyRpc.addEventListener("click", async () => {
  const payload = JSON.stringify(presence.toDiscordRpcPayload(), null, 2);
  try {
    await navigator.clipboard.writeText(payload);
    addLog("TOOL", "Discord RPC JSON payload berhasil disalin ke clipboard.");
    announce("Discord RPC JSON disalin ke clipboard");
  } catch {
    addLog("TOOL", "Clipboard diblokir browser — lihat payload di devtools.");
  }
  audio.playClick();
});

el.promptForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = el.promptInput.value;
  if (!val.trim()) return;
  dispatchRemotePrompt(val);
  el.promptInput.value = "";
});

el.quickOpButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    dispatchRemotePrompt(btn.dataset.prompt || btn.textContent);
  });
});

el.logFilterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.logFilter = btn.dataset.logFilter || "ALL";
    el.logFilterButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    renderLogs();
    audio.playClick();
  });
});

el.btnClearLog.addEventListener("click", () => {
  state.logs = [];
  renderLogs();
  audio.playClick();
  announce("Stream log dibersihkan");
});

document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.code === "Space") {
    e.preventDefault();
    togglePause();
  } else if (e.key === "f" || e.key === "F") {
    e.preventDefault();
    el.btnFullscreen.click();
  } else if (e.key === "t" || e.key === "T") {
    e.preventDefault();
    el.btnTheme?.click();
  } else if (e.key === "1") {
    setPreset("active");
  } else if (e.key === "2") {
    setPreset("swarm");
  } else if (e.key === "3") {
    setPreset("overdrive");
  } else if (e.key === "4") {
    setPreset("standby");
  }
});

// Initial bootstrap
applyTheme(document.documentElement.dataset.theme || "light", false);
updateClock();
addLog("TUNNEL", "Uplink encrypted via sgp1.tunnel.antigravity.google (ChaCha20-Poly1305).");
addLog("IPHONE", "Remote Control session attached: iPhone · workspace firstdev.");
addLog("GEMINI", "Gemini 4 Neon siap menerima instruksi — elapsed 5:23:36.");
radar.triggerBurst(6);

setInterval(runTelemetryTick, 1000);

let lastFrame = performance.now();
function animate(now) {
  const delta = now - lastFrame;
  lastFrame = now;
  oscilloscope.draw(now);
  radar.draw(delta);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
