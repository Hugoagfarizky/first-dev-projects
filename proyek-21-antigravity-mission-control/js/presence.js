/**
 * Manages the simulated Discord Rich Presence card, live elapsed timer,
 * collapsible configurator inputs, and RPC JSON export payload.
 */
export class PresenceController {
  constructor(elements) {
    this.el = elements;
    this.data = {
      device: "iPhone",
      workspace: "firstdev",
      model: "Gemini 4 Neon",
      state: "Agen bekerja",
      // Matches the initial 5:23:36 elapsed timer from the reference presence card.
      elapsedSeconds: 5 * 3600 + 23 * 60 + 36,
    };
    this.render();
  }

  tick(paused = false) {
    if (paused) return;
    this.data.elapsedSeconds += 1;
    this.renderElapsed();
  }

  update(patch) {
    Object.assign(this.data, patch);
    this.render();
  }

  resetTimer() {
    this.data.elapsedSeconds = 0;
    this.renderElapsed();
  }

  applyPreset(presetKey) {
    const presetMap = {
      active: { state: "Agen bekerja", model: "Gemini 4 Neon" },
      swarm: { state: "Swarm 3 subagent", model: "Gemini 4 Neon" },
      overdrive: { state: "Build & verify loop", model: "Gemini 4 Neon" },
      standby: { state: "Menunggu prompt", model: "Gemini 4 Neon" },
    };
    const next = presetMap[presetKey];
    if (!next) return;
    this.data.state = next.state;
    this.data.model = next.model;
    if (this.el.inputState) this.el.inputState.value = next.state;
    if (this.el.inputModel) this.el.inputModel.value = next.model;
    this.render();
  }

  render() {
    const device = this.data.device.trim() || "iPhone";
    const workspace = this.data.workspace.trim() || "firstdev";
    const model = this.data.model.trim() || "Gemini 4 Neon";
    const state = this.data.state.trim() || "Agen bekerja";

    this.el.details.textContent = `Remote Control from ${device} · ${workspace}`;
    this.el.stateText.textContent = `${state} · ${model}`;
    if (this.el.specController) {
      this.el.specController.textContent = `${device} · Safari PWA`;
    }
    if (this.el.specHost) {
      this.el.specHost.textContent = `WIN11-ACER · ${workspace}`;
    }
    this.renderElapsed();
  }

  renderElapsed() {
    const total = Math.max(0, Math.floor(this.data.elapsedSeconds));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const formatted = `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    this.el.elapsed.textContent = formatted;
  }

  toDiscordRpcPayload() {
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      application_id: "antigravity-remote-hud",
      name: "antigravity",
      type: 0,
      details: `Remote Control from ${this.data.device || "iPhone"} · ${this.data.workspace || "firstdev"}`,
      state: `✦ ${this.data.state || "Agen bekerja"} · ${this.data.model || "Gemini 4 Neon"}`,
      timestamps: {
        start: nowSec - this.data.elapsedSeconds,
      },
      assets: {
        large_image: "antigravity_arch",
        large_text: "Antigravity Remote Control",
        small_image: "gemini_4_neon",
        small_text: this.data.model || "Gemini 4 Neon",
      },
    };
  }
}
