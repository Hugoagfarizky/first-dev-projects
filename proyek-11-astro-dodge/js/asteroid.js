const ASTEROID_PALETTES = [
  {
    base: "#69635c",
    highlight: "#9e968c",
    shadow: "#2e2b28",
    rim: "rgba(244, 241, 234, 0.42)",
    crater: "rgba(18, 16, 15, 0.46)",
    craterRim: "rgba(218, 211, 200, 0.2)",
  },
  {
    base: "#7a6657",
    highlight: "#b39782",
    shadow: "#362c25",
    rim: "rgba(248, 234, 218, 0.4)",
    crater: "rgba(24, 18, 14, 0.46)",
    craterRim: "rgba(226, 204, 184, 0.18)",
  },
];

export class Asteroid {
  constructor({ x, y, radius, speed }) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.speed = speed;
    this.rotation = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 1.3;
    this.palette = ASTEROID_PALETTES[Math.random() < 0.6 ? 0 : 1];
    this.points = this.createOutline();
    this.craters = this.createCraters();
  }

  createOutline() {
    const pointCount = 9 + Math.floor(Math.random() * 4);
    const points = [];

    for (let index = 0; index < pointCount; index += 1) {
      const angle = (index / pointCount) * Math.PI * 2;
      const distance = 0.76 + Math.random() * 0.28;
      points.push({ angle, distance });
    }

    return points;
  }

  createCraters() {
    const craterCount = 2 + Math.floor(Math.random() * 3);
    const craters = [];

    for (let index = 0; index < craterCount; index += 1) {
      craters.push({
        x: (Math.random() - 0.5) * 1.02,
        y: (Math.random() - 0.5) * 1.02,
        size: 0.09 + Math.random() * 0.13,
      });
    }

    return craters;
  }

  update(deltaSeconds) {
    this.y += this.speed * deltaSeconds;
    this.rotation += this.spin * deltaSeconds;
  }

  isOffscreen(arenaHeight) {
    return this.y - this.radius > arenaHeight + 24;
  }

  traceOutline(context, scale = 1, offsetX = 0, offsetY = 0) {
    context.beginPath();

    for (let index = 0; index < this.points.length; index += 1) {
      const point = this.points[index];
      const pointX = offsetX + Math.cos(point.angle) * this.radius * point.distance * scale;
      const pointY = offsetY + Math.sin(point.angle) * this.radius * point.distance * scale;

      if (index === 0) {
        context.moveTo(pointX, pointY);
      } else {
        context.lineTo(pointX, pointY);
      }
    }

    context.closePath();
  }

  draw(context, isImpact = false) {
    const { palette } = this;

    context.save();
    context.translate(this.x, this.y);

    if (isImpact) {
      context.beginPath();
      context.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      context.strokeStyle = "rgba(255, 90, 54, 0.88)";
      context.lineWidth = 2;
      context.stroke();
    }

    context.rotate(this.rotation);

    // Base lunar basalt / ochre meteoroid silhouette
    this.traceOutline(context);
    context.fillStyle = palette.shadow;
    context.fill();

    // Sunlit upper-left rock face clipped inside silhouette
    context.save();
    context.clip();

    this.traceOutline(context, 0.94, -this.radius * 0.12, -this.radius * 0.14);
    context.fillStyle = palette.base;
    context.fill();

    context.beginPath();
    context.arc(-this.radius * 0.28, -this.radius * 0.32, this.radius * 0.56, 0, Math.PI * 2);
    context.fillStyle = palette.highlight;
    context.globalAlpha = 0.52;
    context.fill();
    context.globalAlpha = 1;

    for (const crater of this.craters) {
      context.beginPath();
      context.arc(
        crater.x * this.radius,
        crater.y * this.radius,
        crater.size * this.radius,
        0,
        Math.PI * 2,
      );
      context.fillStyle = palette.crater;
      context.fill();
      context.strokeStyle = palette.craterRim;
      context.lineWidth = 1;
      context.stroke();
    }

    context.restore();

    // Crisp outer rim
    this.traceOutline(context);
    context.strokeStyle = isImpact ? "#ff5a36" : palette.rim;
    context.lineWidth = isImpact ? 1.8 : 1.2;
    context.stroke();

    context.restore();
  }
}
