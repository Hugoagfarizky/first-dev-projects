import { clamp } from "./collision.js";

const PLAYER_WIDTH = 38;
const PLAYER_HEIGHT = 48;
const PLAYER_SPEED = 470;
const SIDE_MARGIN = 22;
const MAX_TILT_RAD = 0.14;

export class Player {
  constructor() {
    this.arenaWidth = 0;
    this.arenaHeight = 0;
    this.x = 0;
    this.y = 0;
    this.tilt = 0;
    this.isMoving = false;
    this.bodyGradient = null;
    this.glowGradient = null;
    this.reset(0, 0);
  }

  reset(width, height) {
    this.arenaWidth = width;
    this.arenaHeight = height;
    this.x = width / 2;
    this.y = Math.max(0, height - 48);
    this.tilt = 0;
    this.isMoving = false;
    this.clampPosition();
  }

  resize(width, height, previousWidth = 0) {
    if (previousWidth > 0) {
      this.x = (this.x / previousWidth) * width;
    } else if (this.arenaWidth === 0) {
      this.x = width / 2;
    }

    this.arenaWidth = width;
    this.arenaHeight = height;
    this.y = Math.max(0, height - 48);
    this.clampPosition();
  }

  update(deltaSeconds, input, reducedMotion = false) {
    let direction = 0;

    if (input.left) {
      direction -= 1;
    }

    if (input.right) {
      direction += 1;
    }

    this.isMoving = direction !== 0;
    this.x += direction * PLAYER_SPEED * deltaSeconds;
    this.clampPosition();

    if (reducedMotion) {
      this.tilt = 0;
    } else {
      const targetTilt = direction * MAX_TILT_RAD;
      const blend = Math.min(1, deltaSeconds * 16);
      this.tilt += (targetTilt - this.tilt) * blend;
    }
  }

  clampPosition() {
    const minX = SIDE_MARGIN;
    const maxX = Math.max(SIDE_MARGIN, this.arenaWidth - SIDE_MARGIN);
    this.x = clamp(this.x, minX, maxX);
  }

  getHitbox() {
    const width = PLAYER_WIDTH * 0.58;
    const height = PLAYER_HEIGHT * 0.52;

    return {
      x: this.x - width / 2,
      y: this.y - height / 2,
      width,
      height,
    };
  }

  ensureGradients(context) {
    if (!this.bodyGradient) {
      const bodyGradient = context.createLinearGradient(0, -24, 0, 18);
      bodyGradient.addColorStop(0, "#f0f9ff");
      bodyGradient.addColorStop(0.38, "#6eeaff");
      bodyGradient.addColorStop(1, "#187aa8");
      this.bodyGradient = bodyGradient;
    }

    if (!this.glowGradient) {
      const glowGradient = context.createRadialGradient(0, 2, 4, 0, 2, 32);
      glowGradient.addColorStop(0, "rgba(76, 232, 255, 0.28)");
      glowGradient.addColorStop(0.6, "rgba(76, 232, 255, 0.08)");
      glowGradient.addColorStop(1, "rgba(76, 232, 255, 0)");
      this.glowGradient = glowGradient;
    }
  }

  draw(context, visualTime, reducedMotion) {
    this.ensureGradients(context);

    const baseFlame = this.isMoving ? 13 : 9;
    const flameLength = reducedMotion ? baseFlame : baseFlame + Math.sin(visualTime * 18) * 3.5;

    context.save();
    context.translate(this.x, this.y);
    context.rotate(this.tilt);

    // Lightweight radial ship halo (replaces expensive per-frame shadowBlur)
    context.fillStyle = this.glowGradient;
    context.beginPath();
    context.arc(0, 2, 32, 0, Math.PI * 2);
    context.fill();

    // Primary delta hull
    context.beginPath();
    context.moveTo(0, -PLAYER_HEIGHT / 2);
    context.lineTo(PLAYER_WIDTH / 2, PLAYER_HEIGHT / 2 - 8);
    context.lineTo(0, PLAYER_HEIGHT / 2 - 14);
    context.lineTo(-PLAYER_WIDTH / 2, PLAYER_HEIGHT / 2 - 8);
    context.closePath();

    context.fillStyle = this.bodyGradient;
    context.fill();
    context.strokeStyle = "rgba(218, 250, 255, 0.85)";
    context.lineWidth = 1.25;
    context.stroke();

    // Wing telemetry trim lines
    context.beginPath();
    context.moveTo(-4, -10);
    context.lineTo(-14, 11);
    context.moveTo(4, -10);
    context.lineTo(14, 11);
    context.strokeStyle = "rgba(4, 19, 29, 0.35)";
    context.lineWidth = 1.2;
    context.stroke();

    // Cockpit canopy
    context.beginPath();
    context.ellipse(0, -4, 4.8, 7.6, 0, 0, Math.PI * 2);
    context.fillStyle = "#061421";
    context.fill();
    context.strokeStyle = "rgba(186, 246, 255, 0.78)";
    context.lineWidth = 1;
    context.stroke();

    // Outer amber flame + bright core
    context.beginPath();
    context.moveTo(-5.2, 16.5);
    context.lineTo(0, 16.5 + flameLength);
    context.lineTo(5.2, 16.5);
    context.closePath();
    context.fillStyle = "#ffbe55";
    context.fill();

    context.beginPath();
    context.moveTo(-2.4, 16.5);
    context.lineTo(0, 16.5 + flameLength * 0.55);
    context.lineTo(2.4, 16.5);
    context.closePath();
    context.fillStyle = "#fff5d6";
    context.fill();

    context.restore();
  }
}
