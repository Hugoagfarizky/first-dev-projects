import { Asteroid } from "./asteroid.js";
import { playerHitsAsteroid } from "./collision.js";
import { Player } from "./player.js";

const FIXED_STEP_SECONDS = 1 / 120;
const MAX_FRAME_DELTA_SECONDS = 0.1;
const MAX_STEPS_PER_FRAME = 12;
const MAX_ASTEROIDS = 26;
const SCORE_PER_SECOND = 10;
const DIFFICULTY_RAMP_SECONDS = 75;
const INITIAL_SPAWN_DELAY = 0.7;
const MAX_HAZARD_LEVEL = 5;

const AMBIENT_BLUEPRINTS = [
  { xRatio: 0.11, yRatio: 0.22, radius: 19, speed: 18 },
  { xRatio: 0.22, yRatio: 0.62, radius: 13, speed: 24 },
  { xRatio: 0.78, yRatio: 0.34, radius: 15, speed: 20 },
  { xRatio: 0.89, yRatio: 0.72, radius: 22, speed: 16 },
  { xRatio: 0.15, yRatio: 0.84, radius: 11, speed: 26 },
  { xRatio: 0.84, yRatio: 0.15, radius: 12, speed: 22 },
];

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });

    if (!this.context) {
      throw new Error("Canvas 2D tidak tersedia di browser ini.");
    }

    this.onScore = options.onScore ?? (() => {});
    this.onLevel = options.onLevel ?? (() => {});
    this.onStateChange = options.onStateChange ?? (() => {});
    this.onGameOver = options.onGameOver ?? (() => {});
    this.reducedMotion = Boolean(options.reducedMotion);

    this.player = new Player();
    this.asteroids = [];
    this.ambientAsteroids = [];
    this.particles = [];
    this.stars = [];
    this.dustSpecks = [];
    this.shootingStar = null;
    this.shootingStarCooldown = 3.5;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.state = "menu";
    this.input = { left: false, right: false };
    this.score = 0;
    this.level = 1;
    this.elapsed = 0;
    this.spawnTimer = INITIAL_SPAWN_DELAY;
    this.lastSpawnX = null;
    this.impactAsteroid = null;
    this.impactPoint = null;
    this.impactTime = 0;
    this.accumulator = 0;
    this.lastTimestamp = null;
    this.visualTime = 0;
    this.backgroundGradient = null;
    this.nebulaGradient = null;
    this.counterNebulaGradient = null;
    this.dustGradient = null;
    this.horizonGradient = null;
    this.horizonLimb = null;
    this.horizonLimbGradient = null;
    this.planetGradient = null;
    this.planet = null;
    this.moonGradient = null;
    this.moon = null;
    this.rafId = null;
    this.loopBound = this.loop.bind(this);

    this.reset();
    this.rafId = requestAnimationFrame(this.loopBound);
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);

    if (this.reducedMotion) {
      this.particles = [];
      this.shootingStar = null;
      this.player.tilt = 0;
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();

    if (rect.width < 1 || rect.height < 1) {
      return;
    }

    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const backingWidth = Math.max(1, Math.round(width * dpr));
    const backingHeight = Math.max(1, Math.round(height * dpr));
    const previousWidth = this.width;
    const previousHeight = this.height;

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (previousWidth > 0 && previousHeight > 0) {
      const scaleX = width / previousWidth;
      const scaleY = height / previousHeight;
      const objectScale = Math.min(scaleX, scaleY);

      for (const asteroid of this.asteroids) {
        asteroid.x *= scaleX;
        asteroid.y *= scaleY;
        asteroid.radius = Math.max(7, asteroid.radius * objectScale);
      }

      for (const particle of this.particles) {
        particle.x *= scaleX;
        particle.y *= scaleY;
        particle.size = Math.max(1, particle.size * objectScale);
      }

      if (this.impactPoint) {
        this.impactPoint.x *= scaleX;
        this.impactPoint.y *= scaleY;
      }
    }

    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.player.resize(width, height, previousWidth);
    this.createBackground();
    this.syncAmbientAsteroids(previousWidth, previousHeight, width, height);
  }

  syncAmbientAsteroids(previousWidth, previousHeight, width, height) {
    if (this.ambientAsteroids.length === 0) {
      this.ambientAsteroids = AMBIENT_BLUEPRINTS.map(
        (item) =>
          new Asteroid({
            x: width * item.xRatio,
            y: height * item.yRatio,
            radius: item.radius,
            speed: item.speed,
          }),
      );
      return;
    }

    if (previousWidth > 0 && previousHeight > 0) {
      const scaleX = width / previousWidth;
      const scaleY = height / previousHeight;

      for (const asteroid of this.ambientAsteroids) {
        asteroid.x *= scaleX;
        asteroid.y *= scaleY;
      }
    }
  }

  reset() {
    this.player.reset(this.width, this.height);
    this.asteroids = [];
    this.particles = [];
    this.shootingStar = null;
    this.shootingStarCooldown = 3.5;
    this.score = 0;
    this.level = 1;
    this.elapsed = 0;
    this.spawnTimer = INITIAL_SPAWN_DELAY;
    this.lastSpawnX = null;
    this.impactAsteroid = null;
    this.impactPoint = null;
    this.impactTime = 0;
    this.accumulator = 0;
    this.lastTimestamp = null;
    this.input.left = false;
    this.input.right = false;
    this.onScore(0);
    this.onLevel(1);
  }

  start() {
    this.reset();
    this.state = "playing";
    this.onStateChange(this.state);
  }

  pause() {
    if (this.state !== "playing") {
      return;
    }

    this.state = "paused";
    this.input.left = false;
    this.input.right = false;
    this.accumulator = 0;
    this.lastTimestamp = null;
    this.onStateChange(this.state);
  }

  resume() {
    if (this.state !== "paused") {
      return;
    }

    this.state = "playing";
    this.accumulator = 0;
    this.lastTimestamp = null;
    this.onStateChange(this.state);
  }

  setInput(left, right) {
    this.input.left = Boolean(left);
    this.input.right = Boolean(right);
  }

  update(deltaSeconds) {
    this.elapsed += deltaSeconds;

    const nextScore = Math.floor(this.elapsed * SCORE_PER_SECOND);

    if (nextScore !== this.score) {
      this.score = nextScore;
      this.onScore(this.score);
    }

    const difficulty = Math.min(1, this.elapsed / DIFFICULTY_RAMP_SECONDS);
    const nextLevel = Math.min(
      MAX_HAZARD_LEVEL,
      1 + Math.floor(difficulty * (MAX_HAZARD_LEVEL - 1)),
    );

    if (nextLevel !== this.level) {
      this.level = nextLevel;
      this.onLevel(this.level);
    }

    this.player.update(deltaSeconds, this.input, this.reducedMotion);
    this.updateStars(deltaSeconds, difficulty);
    this.updateShootingStar(deltaSeconds);
    this.spawnTimer -= deltaSeconds;

    if (this.spawnTimer <= 0) {
      if (this.asteroids.length < MAX_ASTEROIDS) {
        this.spawnAsteroid();
      }

      const baseInterval = 1.05 - difficulty * 0.7;
      this.spawnTimer = baseInterval * (0.82 + Math.random() * 0.36);
    }

    for (const asteroid of this.asteroids) {
      asteroid.update(deltaSeconds);
    }

    for (let index = this.asteroids.length - 1; index >= 0; index -= 1) {
      if (this.asteroids[index].isOffscreen(this.height)) {
        this.asteroids.splice(index, 1);
      }
    }

    for (const asteroid of this.asteroids) {
      if (playerHitsAsteroid(this.player, asteroid)) {
        this.endGame(asteroid);
        return;
      }
    }

    this.updateParticles(deltaSeconds);
  }

  updateStars(deltaSeconds, difficulty) {
    if (this.reducedMotion || this.height <= 0) {
      return;
    }

    const baseSpeed = 14 + difficulty * 18;

    for (const star of this.stars) {
      star.y += star.depth * baseSpeed * deltaSeconds;

      if (star.y > this.height + 2) {
        star.y = -2;
        star.x = Math.random() * this.width;
      }
    }
  }

  updateShootingStar(deltaSeconds) {
    if (this.reducedMotion || this.width <= 0 || this.height <= 0) {
      return;
    }

    if (this.shootingStar) {
      const s = this.shootingStar;
      s.life -= deltaSeconds;
      s.x += s.vx * deltaSeconds;
      s.y += s.vy * deltaSeconds;

      if (s.life <= 0) {
        this.shootingStar = null;
        this.shootingStarCooldown = 4 + Math.random() * 3.5;
      }
      return;
    }

    this.shootingStarCooldown -= deltaSeconds;

    if (this.shootingStarCooldown <= 0) {
      const fromLeft = Math.random() < 0.5;
      this.shootingStar = {
        x: fromLeft ? this.width * (0.1 + Math.random() * 0.35) : this.width * (0.55 + Math.random() * 0.35),
        y: this.height * (0.06 + Math.random() * 0.28),
        vx: (fromLeft ? 1 : -1) * (240 + Math.random() * 110),
        vy: 85 + Math.random() * 45,
        life: 0.55,
        maxLife: 0.55,
      };
    }
  }

  updateAmbient(deltaSeconds) {
    if (this.reducedMotion || this.height <= 0) {
      return;
    }

    for (const asteroid of this.ambientAsteroids) {
      asteroid.update(deltaSeconds);

      if (asteroid.y - asteroid.radius > this.height + 24) {
        asteroid.y = -asteroid.radius - 16;
      }
    }
  }

  spawnAsteroid() {
    const difficulty = Math.min(1, this.elapsed / DIFFICULTY_RAMP_SECONDS);
    const radius = 10 + Math.random() * 16;
    const margin = radius + 14;
    const minX = margin;
    const maxX = Math.max(minX, this.width - margin);
    let x = minX + Math.random() * (maxX - minX);

    if (this.lastSpawnX !== null && maxX - minX > radius * 4.5) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        if (Math.abs(x - this.lastSpawnX) >= radius * 2.2) {
          break;
        }
        x = minX + Math.random() * (maxX - minX);
      }
    }

    this.lastSpawnX = x;
    const speed = 94 + Math.random() * 44 + difficulty * 118;

    this.asteroids.push(
      new Asteroid({
        x,
        y: -radius - 12,
        radius,
        speed,
      }),
    );
  }

  endGame(collidingAsteroid = null) {
    if (this.state !== "playing") {
      return;
    }

    this.state = "gameover";
    this.input.left = false;
    this.input.right = false;
    this.accumulator = 0;
    this.lastTimestamp = null;
    this.impactAsteroid = collidingAsteroid;
    this.impactPoint = collidingAsteroid
      ? {
          x: (this.player.x + collidingAsteroid.x) * 0.5,
          y: (this.player.y + collidingAsteroid.y) * 0.5,
        }
      : { x: this.player.x, y: this.player.y };
    this.impactTime = 0;
    this.createExplosion();
    this.onGameOver(this.score, {
      elapsed: this.elapsed,
      level: this.level,
    });
    this.onStateChange(this.state);
  }

  createExplosion() {
    if (this.reducedMotion) {
      return;
    }

    const colors = ["#ef5b25", "#ffaa33", "#f4f1ea", "#ff4d4f"];

    for (let index = 0; index < 28; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 130;
      const life = 0.35 + Math.random() * 0.55;

      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 1.5 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  updateParticles(deltaSeconds) {
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life -= deltaSeconds;

      if (particle.life <= 0) {
        this.particles.splice(index, 1);
        continue;
      }

      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vx *= 0.985;
      particle.vy = particle.vy * 0.985 + 55 * deltaSeconds;
    }
  }

  createBackground() {
    const context = this.context;
    const gradient = context.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, "#12161c");
    gradient.addColorStop(0.55, "#0d1116");
    gradient.addColorStop(1, "#080b0f");
    this.backgroundGradient = gradient;

    const nebulaRadius = Math.max(this.width, this.height) * 0.56;
    const nebula = context.createRadialGradient(
      this.width * 0.16,
      this.height * 0.12,
      0,
      this.width * 0.16,
      this.height * 0.12,
      nebulaRadius,
    );
    nebula.addColorStop(0, "rgba(218, 122, 62, 0.19)");
    nebula.addColorStop(0.48, "rgba(130, 82, 54, 0.08)");
    nebula.addColorStop(1, "rgba(8, 11, 15, 0)");
    this.nebulaGradient = nebula;

    const counterRadius = Math.max(this.width, this.height) * 0.54;
    const counterNebula = context.createRadialGradient(
      this.width * 0.88,
      this.height * 0.84,
      0,
      this.width * 0.88,
      this.height * 0.84,
      counterRadius,
    );
    counterNebula.addColorStop(0, "rgba(74, 108, 146, 0.16)");
    counterNebula.addColorStop(0.55, "rgba(38, 60, 88, 0.06)");
    counterNebula.addColorStop(1, "rgba(8, 11, 15, 0)");
    this.counterNebulaGradient = counterNebula;

    const horizon = context.createLinearGradient(0, this.height * 0.68, 0, this.height);
    horizon.addColorStop(0, "rgba(239, 91, 37, 0)");
    horizon.addColorStop(1, "rgba(239, 91, 37, 0.11)");
    this.horizonGradient = horizon;

    const dust = context.createLinearGradient(0, 0, this.width, this.height);
    dust.addColorStop(0, "rgba(0, 0, 0, 0)");
    dust.addColorStop(0.34, "rgba(214, 162, 114, 0.14)");
    dust.addColorStop(0.58, "rgba(116, 134, 162, 0.09)");
    dust.addColorStop(1, "rgba(0, 0, 0, 0)");
    this.dustGradient = dust;

    const limbRadius = Math.max(this.width * 1.15, this.height * 1.6);
    const limbCx = this.width * 0.5;
    const limbCy = this.height * 0.87 + limbRadius;
    const limbGradient = context.createRadialGradient(
      limbCx,
      limbCy,
      limbRadius * 0.88,
      limbCx,
      limbCy,
      limbRadius,
    );
    limbGradient.addColorStop(0, "#14100f");
    limbGradient.addColorStop(0.94, "#241b17");
    limbGradient.addColorStop(0.985, "rgba(239, 132, 68, 0.24)");
    limbGradient.addColorStop(1, "rgba(244, 241, 234, 0.08)");
    this.horizonLimb = { x: limbCx, y: limbCy, radius: limbRadius };
    this.horizonLimbGradient = limbGradient;

    const starCount = Math.round(
      Math.min(220, Math.max(95, (this.width * this.height) / 4800)),
    );
    this.stars = [];

    for (let index = 0; index < starCount; index += 1) {
      const roll = Math.random();
      const depth = roll < 0.22 ? 1.0 : roll < 0.58 ? 0.6 : 0.25;
      const radius =
        depth >= 1.0
          ? 1.15 + Math.random() * 0.85
          : depth >= 0.6
            ? 0.75 + Math.random() * 0.6
            : 0.42 + Math.random() * 0.5;
      const color =
        radius > 1.55 ? "#ffd699" : depth >= 0.6 ? "#fff7ea" : "#dce7f7";

      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius,
        depth,
        color,
        isCross: index < 8,
        alpha: depth >= 1.0 ? 0.58 + Math.random() * 0.37 : 0.35 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.dustSpecks = [];
    const dustScatter = Math.min(this.width, this.height) * 0.22;
    for (let index = 0; index < 90; index += 1) {
      const t = Math.random();
      const spread = (Math.random() + Math.random() - 1) * dustScatter;
      this.dustSpecks.push({
        x: t * this.width - spread * 0.6,
        y: t * this.height + spread * 0.6,
        radius: 0.4 + Math.random() * 0.7,
        alpha: 0.08 + Math.random() * 0.18,
      });
    }

    const moonRadius = Math.min(this.width, this.height) * 0.046;
    const moonX = this.width * 0.15;
    const moonY = this.height * 0.23;
    const moon = context.createRadialGradient(
      moonX - moonRadius * 0.34,
      moonY - moonRadius * 0.36,
      moonRadius * 0.08,
      moonX,
      moonY,
      moonRadius,
    );
    moon.addColorStop(0, "#948e87");
    moon.addColorStop(0.55, "#544f4b");
    moon.addColorStop(1, "#2a2827");
    this.moonGradient = moon;
    this.moon = {
      x: moonX,
      y: moonY,
      radius: moonRadius,
    };

    const planetRadius = Math.min(this.width, this.height) * 0.135;
    const planetX = this.width * 0.85;
    const planetY = this.height * 0.18;
    const planet = context.createRadialGradient(
      planetX - planetRadius * 0.34,
      planetY - planetRadius * 0.38,
      planetRadius * 0.08,
      planetX,
      planetY,
      planetRadius,
    );
    planet.addColorStop(0, "#c8a282");
    planet.addColorStop(0.35, "#8a6850");
    planet.addColorStop(0.74, "#44342b");
    planet.addColorStop(1, "#1c1716");
    this.planetGradient = planet;
    this.planet = {
      x: planetX,
      y: planetY,
      radius: planetRadius,
    };
  }

  render() {
    if (this.width === 0 || this.height === 0) {
      return;
    }

    const context = this.context;
    this.drawBackground(context);

    if (this.state === "menu") {
      for (const asteroid of this.ambientAsteroids) {
        asteroid.draw(context);
      }
    } else {
      for (const asteroid of this.asteroids) {
        asteroid.draw(context, asteroid === this.impactAsteroid);
      }
    }

    this.player.draw(context, this.visualTime, this.reducedMotion);
    this.drawParticles(context);

    if (this.state === "gameover" && this.impactPoint) {
      this.drawImpactMarker(context);
    }
  }

  drawBackground(context) {
    context.fillStyle = this.backgroundGradient;
    context.fillRect(0, 0, this.width, this.height);

    context.fillStyle = this.nebulaGradient;
    context.fillRect(0, 0, this.width, this.height);

    context.fillStyle = this.counterNebulaGradient;
    context.fillRect(0, 0, this.width, this.height);

    context.fillStyle = this.dustGradient;
    context.fillRect(0, 0, this.width, this.height);

    context.fillStyle = "#e8dccb";
    for (const speck of this.dustSpecks) {
      context.globalAlpha = speck.alpha;
      context.beginPath();
      context.arc(speck.x, speck.y, speck.radius, 0, Math.PI * 2);
      context.fill();
    }

    for (const star of this.stars) {
      const twinkle = this.reducedMotion
        ? 1
        : 0.72 + 0.28 * Math.sin(this.visualTime * 1.5 + star.phase);

      context.globalAlpha = star.alpha * twinkle;
      context.fillStyle = star.color;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();

      if (star.isCross) {
        const arm = star.radius * 3.1;
        context.strokeStyle = star.color;
        context.lineWidth = 0.8;
        context.beginPath();
        context.moveTo(star.x - arm, star.y);
        context.lineTo(star.x + arm, star.y);
        context.moveTo(star.x, star.y - arm);
        context.lineTo(star.x, star.y + arm);
        context.stroke();
      }
    }

    context.globalAlpha = 1;

    if (this.shootingStar && !this.reducedMotion && this.state === "playing") {
      const s = this.shootingStar;
      const fade = Math.max(0, s.life / s.maxLife);
      context.save();
      context.globalAlpha = 0.45 * fade;
      context.strokeStyle = "#ffd699";
      context.lineWidth = 1.3;
      context.beginPath();
      context.moveTo(s.x, s.y);
      context.lineTo(s.x - s.vx * 0.08, s.y - s.vy * 0.08);
      context.stroke();
      context.restore();
    }

    if (this.moon) {
      const { x, y, radius } = this.moon;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = this.moonGradient;
      context.fill();
      context.strokeStyle = "rgba(255, 242, 224, 0.32)";
      context.lineWidth = 1;
      context.stroke();

      context.fillStyle = "rgba(20, 18, 17, 0.34)";
      context.beginPath();
      context.arc(x + radius * 0.24, y - radius * 0.14, radius * 0.18, 0, Math.PI * 2);
      context.arc(x - radius * 0.26, y + radius * 0.24, radius * 0.13, 0, Math.PI * 2);
      context.arc(x + radius * 0.05, y + radius * 0.34, radius * 0.1, 0, Math.PI * 2);
      context.fill();
    }

    if (this.planet) {
      const { x, y, radius } = this.planet;

      // Back arc of double concentric rings
      context.save();
      context.translate(x, y);
      context.rotate(-0.28);
      context.beginPath();
      context.ellipse(0, 0, radius * 1.84, radius * 0.36, 0, Math.PI, Math.PI * 2);
      context.strokeStyle = "rgba(226, 216, 200, 0.16)";
      context.lineWidth = Math.max(1.5, radius * 0.07);
      context.stroke();
      context.beginPath();
      context.ellipse(0, 0, radius * 1.56, radius * 0.29, 0, Math.PI, Math.PI * 2);
      context.strokeStyle = "rgba(244, 232, 214, 0.24)";
      context.lineWidth = Math.max(1.8, radius * 0.085);
      context.stroke();
      context.restore();

      // Planet sphere
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = this.planetGradient;
      context.fill();

      // Subtle atmospheric bands clipped inside planet
      context.save();
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.clip();
      context.strokeStyle = "rgba(255, 232, 206, 0.10)";
      context.lineWidth = Math.max(2, radius * 0.11);
      context.beginPath();
      context.ellipse(x, y - radius * 0.24, radius * 1.05, radius * 0.18, -0.15, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(30, 20, 16, 0.18)";
      context.beginPath();
      context.ellipse(x, y + radius * 0.18, radius * 1.05, radius * 0.2, -0.15, 0, Math.PI * 2);
      context.stroke();
      context.restore();

      // Crisp sunlit crescent rim
      context.beginPath();
      context.arc(x, y, radius, Math.PI * 0.85, Math.PI * 1.78);
      context.strokeStyle = "rgba(255, 236, 212, 0.42)";
      context.lineWidth = 1.4;
      context.stroke();

      context.beginPath();
      context.arc(x - radius * 0.26, y - radius * 0.25, radius * 0.17, 0, Math.PI * 2);
      context.fillStyle = "rgba(18, 14, 12, 0.28)";
      context.fill();

      // Front arc of double concentric rings crossing over the planet
      context.save();
      context.translate(x, y);
      context.rotate(-0.28);
      context.beginPath();
      context.ellipse(0, 0, radius * 1.84, radius * 0.36, 0, 0, Math.PI);
      context.strokeStyle = "rgba(226, 216, 200, 0.24)";
      context.lineWidth = Math.max(1.5, radius * 0.07);
      context.stroke();
      context.beginPath();
      context.ellipse(0, 0, radius * 1.56, radius * 0.29, 0, 0, Math.PI);
      context.strokeStyle = "rgba(244, 232, 214, 0.34)";
      context.lineWidth = Math.max(1.8, radius * 0.085);
      context.stroke();
      context.restore();
    }

    if (this.horizonLimb) {
      const { x, y, radius } = this.horizonLimb;
      context.save();
      context.beginPath();
      context.arc(x, y, radius, Math.PI * 1.25, Math.PI * 1.75);
      context.lineTo(this.width, this.height);
      context.lineTo(0, this.height);
      context.closePath();
      context.fillStyle = this.horizonLimbGradient;
      context.fill();

      context.beginPath();
      context.arc(x, y, radius, Math.PI * 1.28, Math.PI * 1.72);
      context.strokeStyle = "rgba(239, 132, 68, 0.26)";
      context.lineWidth = 1.5;
      context.stroke();
      context.restore();
    }

    context.fillStyle = this.horizonGradient;
    context.fillRect(0, this.height * 0.68, this.width, this.height * 0.32);

    this.drawScopeReticles(context);
    context.globalAlpha = 1;
  }

  drawScopeReticles(context) {
    const pad = 14;
    const arm = 13;
    const w = this.width;
    const h = this.height;

    context.save();
    context.strokeStyle = "rgba(244, 241, 234, 0.24)";
    context.lineWidth = 1.1;
    context.beginPath();

    // Top-left & top-right corner brackets
    context.moveTo(pad, pad + arm);
    context.lineTo(pad, pad);
    context.lineTo(pad + arm, pad);

    context.moveTo(w - pad - arm, pad);
    context.lineTo(w - pad, pad);
    context.lineTo(w - pad, pad + arm);

    // Bottom-left & bottom-right corner brackets
    context.moveTo(pad, h - pad - arm);
    context.lineTo(pad, h - pad);
    context.lineTo(pad + arm, h - pad);

    context.moveTo(w - pad - arm, h - pad);
    context.lineTo(w - pad, h - pad);
    context.lineTo(w - pad, h - pad - arm);
    context.stroke();

    // Left & right altitude ruler ticks every 10%
    context.strokeStyle = "rgba(244, 241, 234, 0.14)";
    context.lineWidth = 1;
    context.beginPath();
    for (let step = 1; step <= 9; step += 1) {
      const tickY = Math.round(h * (step * 0.1)) + 0.5;
      const tickLen = step === 5 ? 8 : step % 2 === 0 ? 5 : 3;
      context.moveTo(pad, tickY);
      context.lineTo(pad + tickLen, tickY);
      context.moveTo(w - pad - tickLen, tickY);
      context.lineTo(w - pad, tickY);
    }
    context.stroke();

    // Top & bottom center azimuth index markers + Safety Orange alignment pips
    const midX = Math.round(w * 0.5) + 0.5;
    context.strokeStyle = "rgba(239, 91, 37, 0.55)";
    context.beginPath();
    context.moveTo(midX, pad);
    context.lineTo(midX, pad + 6);
    context.moveTo(midX, h - pad - 6);
    context.lineTo(midX, h - pad);
    context.stroke();

    // Sweeping orbital range arc across upper/mid scope
    context.strokeStyle = "rgba(244, 241, 234, 0.09)";
    context.beginPath();
    context.arc(w * 0.5, h * 1.48, Math.max(w, h) * 1.18, Math.PI * 1.24, Math.PI * 1.76);
    context.stroke();

    // Dashed flight-corridor baseline along the shuttle's lane
    const laneY = Math.round(h - 48) + 0.5;
    context.strokeStyle = "rgba(244, 241, 234, 0.12)";
    context.setLineDash([4, 6]);
    context.beginPath();
    context.moveTo(pad + 18, laneY);
    context.lineTo(w - pad - 18, laneY);
    context.stroke();
    context.setLineDash([]);

    context.restore();
  }

  drawParticles(context) {
    for (const particle of this.particles) {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }

    context.globalAlpha = 1;
  }

  drawImpactMarker(context) {
    const { x, y } = this.impactPoint;
    const pulse = this.reducedMotion ? 0.6 : Math.min(1, this.impactTime / 0.45);
    const radius = 14 + pulse * 18;
    const alpha = this.reducedMotion ? 0.8 : Math.max(0.4, 1 - pulse * 0.42);

    context.save();
    context.globalAlpha = alpha;
    context.strokeStyle = "#ff5a36";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();

    // Crisp calibration crosshair ticks
    const tick = 6;
    context.beginPath();
    context.moveTo(x - radius - tick, y);
    context.lineTo(x - radius + 2, y);
    context.moveTo(x + radius - 2, y);
    context.lineTo(x + radius + tick, y);
    context.moveTo(x, y - radius - tick);
    context.lineTo(x, y - radius + 2);
    context.moveTo(x, y + radius - 2);
    context.lineTo(x, y + radius + tick);
    context.stroke();
    context.restore();
  }

  loop(timestamp) {
    this.rafId = requestAnimationFrame(this.loopBound);

    if (this.lastTimestamp === null) {
      this.lastTimestamp = timestamp;
    }

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    const frameDelta = Math.min(Math.max(rawDelta, 0), MAX_FRAME_DELTA_SECONDS);
    this.lastTimestamp = timestamp;
    this.visualTime += frameDelta;

    if (this.state === "menu") {
      this.updateAmbient(frameDelta);
    } else if (this.state === "playing") {
      this.accumulator += frameDelta;
      let steps = 0;

      while (this.accumulator >= FIXED_STEP_SECONDS && steps < MAX_STEPS_PER_FRAME) {
        this.update(FIXED_STEP_SECONDS);
        this.accumulator -= FIXED_STEP_SECONDS;
        steps += 1;

        if (this.state !== "playing") {
          this.accumulator = 0;
          break;
        }
      }

      if (steps >= MAX_STEPS_PER_FRAME) {
        this.accumulator = 0;
      }
    } else if (this.state === "gameover") {
      this.impactTime += frameDelta;
      this.updateParticles(frameDelta);
    }

    this.render();
  }
}
