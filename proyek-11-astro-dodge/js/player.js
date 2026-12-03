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
      bodyGradient.addColorStop(0, "#faf8f2");
      bodyGradient.addColorStop(0.45, "#e6e1d6");
      bodyGradient.addColorStop(1, "#b6afa1");
      this.bodyGradient = bodyGradient;
    }

    if (!this.glowGradient) {
      const glowGradient = context.createRadialGradient(0, 6, 4, 0, 6, 32);
      glowGradient.addColorStop(0, "rgba(239, 91, 37, 0.24)");
      glowGradient.addColorStop(0.55, "rgba(255, 170, 51, 0.08)");
      glowGradient.addColorStop(1, "rgba(255, 170, 51, 0)");
      this.glowGradient = glowGradient;
    }
  }

  draw(context, visualTime, reducedMotion) {
    this.ensureGradients(context);

    const baseFlame = this.isMoving ? 14 : 9.5;
    const flameLength = reducedMotion ? baseFlame : baseFlame + Math.sin(visualTime * 18) * 3.5;

    context.save();
    context.translate(this.x, this.y);
    context.rotate(this.tilt);

    // Subtle warm thruster illumination
    context.fillStyle = this.glowGradient;
    context.beginPath();
    context.arc(0, 6, 32, 0, Math.PI * 2);
    context.fill();

    // Primary Apollo ceramic delta hull
    context.beginPath();
    context.moveTo(0, -PLAYER_HEIGHT / 2);
    context.lineTo(PLAYER_WIDTH / 2, PLAYER_HEIGHT / 2 - 8);
    context.lineTo(0, PLAYER_HEIGHT / 2 - 14);
    context.lineTo(-PLAYER_WIDTH / 2, PLAYER_HEIGHT / 2 - 8);
    context.closePath();

    context.fillStyle = this.bodyGradient;
    context.fill();
    context.strokeStyle = "rgba(255, 255, 255, 0.85)";
    context.lineWidth = 1.2;
    context.stroke();

    // Safety Orange nose-cone chevron
    context.beginPath();
    context.moveTo(0, -PLAYER_HEIGHT / 2);
    context.lineTo(6.8, -10.5);
    context.lineTo(-6.8, -10.5);
    context.closePath();
    context.fillStyle = "#ef5b25";
    context.fill();

    // Wing telemetry trim lines
    context.beginPath();
    context.moveTo(-6.2, -9.5);
    context.lineTo(-14.5, 11);
    context.moveTo(6.2, -9.5);
    context.lineTo(14.5, 11);
    context.strokeStyle = "rgba(24, 27, 32, 0.34)";
    context.lineWidth = 1.25;
    context.stroke();

    // Matte charcoal cockpit canopy
    context.beginPath();
    context.ellipse(0, -3.5, 4.6, 7.2, 0, 0, Math.PI * 2);
    context.fillStyle = "#15191f";
    context.fill();
    context.strokeStyle = "rgba(244, 241, 234, 0.72)";
    context.lineWidth = 1;
    context.stroke();

    // Multi-stage booster flame (Safety Orange -> Amber -> Cream core)
    context.beginPath();
    context.moveTo(-5.4, 16.5);
    context.lineTo(0, 16.5 + flameLength);
    context.lineTo(5.4, 16.5);
    context.closePath();
    context.fillStyle = "#ef5b25";
    context.fill();

    context.beginPath();
    context.moveTo(-3.4, 16.5);
    context.lineTo(0, 16.5 + flameLength * 0.75);
    context.lineTo(3.4, 16.5);
    context.closePath();
    context.fillStyle = "#ffbe42";
    context.fill();

    context.beginPath();
    context.moveTo(-1.8, 16.5);
    context.lineTo(0, 16.5 + flameLength * 0.42);
    context.lineTo(1.8, 16.5);
    context.closePath();
    context.fillStyle = "#fff7db";
    context.fill();

    context.restore();
  }
}
