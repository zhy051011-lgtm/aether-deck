(function (AD) {
  'use strict';

  class CanvasStage {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.time = 0;
      this.lastTs = performance.now();

      this.stars = [];
      this.nebulae = [];
      this.ambientShips = [];
      this.asteroids = [];
      this.embers = [];
      this.riftShards = [];
      this.meteors = [];
      this._meteorTimer = 1.6;

      // Rich VFX queues
      this.particles = [];
      this.beams = [];
      this.rings = [];
      this.slashes = [];
      this.projectiles = [];
      this.lightnings = [];
      this.orbitals = [];
      this.vortices = [];
      this.sigils = [];
      this.floatTexts = [];
      // 5-Class Exclusive VFX queues (v12)
      this.shieldWaves = [];
      this.afterimages = [];
      this.constellations = [];
      this.solarFlares = [];
      this.chronoRipples = [];
      this.execCuts = [];
      this.dimAlpha = 0;

      this.shakeTime = 0;
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.flashColor = '#38bdf8';

      this.mode = 'title';
      this.actTheme = 1;
      this.combatRef = null;
      this.aimState = null;
      this.safeBounds = { top: 64, bottom: 256 };
      this.shipAnims = {
        player: { recoilX: 0, flash: 0, shieldPulse: 0, charge: 0, chargeColor: '#38bdf8' },
        enemies: new Map()
      };

      this.shipSprites = {};
      this._preloadShipSprites();
      this._initBackdrop();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => this.resize());
      }
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _loadSprite(id) {
      if (this.shipSprites[id]) return;
      const img = new Image();
      img.decoding = 'async';
      img._retries = 0;
      img.onerror = () => {
        if (img._retries < 2) {
          img._retries++;
          setTimeout(() => { img.src = `assets/ships/${id}.png?r=${img._retries}`; }, 600 * img._retries);
        }
      };
      img.src = `assets/ships/${id}.png`;
      this.shipSprites[id] = img;
    }

    _preloadShipSprites() {
      // Priority 1: Player warships + Act 1 early enemies (loads fast on mobile WeChat!)
      const priority = [
        'aegis', 'helios', 'bastion', 'spectre', 'nexus',
        'scout_drone', 'corsair_raider', 'shield_sentinel', 'jammer_probe',
        'plasma_destroyer', 'phantom_assassin'
      ];
      // Priority 2: Elites & Acts 2-4 Bosses
      const secondary = [
        'elite_valkyrie', 'elite_prism', 'void_drone', 'void_leviathan',
        'magma_gunship', 'gravity_binder', 'darkmatter_dreadnought',
        'solar_devourer', 'astral_sentinel', 'omega_sovereign'
      ];
      priority.forEach(id => this._loadSprite(id));
      setTimeout(() => secondary.forEach(id => this._loadSprite(id)), 450);
    }

    setActTheme(actNum) {
      this.actTheme = actNum || 1;
      const themes = {
        1: ['rgba(56, 189, 248, 0.14)', 'rgba(99, 102, 241, 0.13)', 'rgba(14, 165, 233, 0.09)'],
        2: ['rgba(251, 146, 60, 0.18)', 'rgba(225, 29, 72, 0.15)', 'rgba(250, 204, 21, 0.11)'],
        3: ['rgba(168, 85, 247, 0.18)', 'rgba(232, 121, 249, 0.14)', 'rgba(56, 189, 248, 0.10)'],
        4: ['rgba(244, 63, 94, 0.20)', 'rgba(250, 204, 21, 0.15)', 'rgba(168, 85, 247, 0.14)']
      };
      const cols = themes[this.actTheme] || themes[1];
      if (this.nebulae && this.nebulae.length >= 3) {
        this.nebulae[0].color = cols[0];
        this.nebulae[1].color = cols[1];
        this.nebulae[2].color = cols[2];
      }
    }

    _initBackdrop() {
      this.stars = [];
      for (let i = 0; i < 165; i++) {
        const layer = Math.random() < 0.16 ? 3 : Math.random() < 0.46 ? 2 : 1;
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          r: layer === 3 ? 1.8 + Math.random() * 1.1 : layer === 2 ? 1.1 + Math.random() * 0.6 : 0.55 + Math.random() * 0.45,
          speed: layer * 0.0046 + Math.random() * 0.004,
          twinkle: Math.random() * Math.PI * 2,
          color: layer === 3 && Math.random() < 0.4 ? '#93c5fd' : (Math.random() < 0.22 ? '#f5d0fe' : '#e2e8f0')
        });
      }
      this.nebulae = [
        { x: 0.18, y: 0.26, rx: 0.42, color: 'rgba(56, 189, 248, 0.14)', phase: 0.2 },
        { x: 0.82, y: 0.34, rx: 0.44, color: 'rgba(99, 102, 241, 0.13)', phase: 1.9 },
        { x: 0.50, y: 0.78, rx: 0.36, color: 'rgba(14, 165, 233, 0.09)', phase: 3.4 }
      ];
      this.ambientShips = [
        { x: 0.1, y: 0.18, speed: 0.032, scale: 0.42, color: '#38bdf8' },
        { x: 0.6, y: 0.78, speed: 0.022, scale: 0.32, color: '#818cf8' },
        { x: 0.85, y: 0.26, speed: 0.027, scale: 0.36, color: '#fb923c' }
      ];

      // Act 1 drifting parallax asteroids
      this.asteroids = [];
      for (let i = 0; i < 12; i++) {
        const verts = [];
        const n = 6 + (i % 3);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          verts.push({ a, r: 0.65 + (((i * 17 + k * 29) % 35) / 100) });
        }
        this.asteroids.push({
          x: Math.random(),
          y: 0.12 + Math.random() * 0.68,
          size: 7 + (i % 5) * 4.5,
          speed: 0.008 + (i % 4) * 0.0045,
          rot: Math.random() * Math.PI * 2,
          rotSpd: (i % 2 === 0 ? 1 : -1) * (0.15 + Math.random() * 0.28),
          depth: i < 5 ? 0.45 : 0.85,
          verts
        });
      }

      // Act 2 rising molten solar embers & Act 4 converging stardust
      this.embers = [];
      for (let i = 0; i < 32; i++) {
        this.embers.push({
          x: Math.random(),
          y: Math.random(),
          vx: -0.018 - Math.random() * 0.028,
          vy: -0.022 - Math.random() * 0.036,
          r: 1.2 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          gold: Math.random() < 0.42
        });
      }

      // Act 3 floating arcane rift crystal shards
      this.riftShards = [];
      for (let i = 0; i < 14; i++) {
        this.riftShards.push({
          x: Math.random(),
          y: 0.10 + Math.random() * 0.72,
          len: 10 + (i % 4) * 7,
          wid: 3 + (i % 3) * 2,
          rot: Math.random() * Math.PI,
          rotSpd: (i % 2 === 0 ? 1 : -1) * 0.32,
          speed: 0.006 + (i % 3) * 0.004,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    resize() {
      const cw = Math.max(200, Math.round(this.canvas.clientWidth || window.innerWidth || 375));
      const ch = Math.max(200, Math.round(this.canvas.clientHeight || window.innerHeight || 667));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.floor(cw * dpr);
      const ph = Math.floor(ch * dpr);
      if (this.w === cw && this.h === ch && this.dpr === dpr && this.canvas.width === pw && this.canvas.height === ph) {
        return;
      }
      this.w = cw;
      this.h = ch;
      this.dpr = dpr;
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.onResize) this.onResize();
    }

    setMode(mode, combatRef = null) {
      this.mode = mode;
      this.combatRef = combatRef;
      if (mode !== 'combat') this.aimState = null;
    }

    setSafeBounds(topPx, bottomPx) {
      this.safeBounds = {
        top: Math.max(40, topPx || 64),
        bottom: Math.max(150, bottomPx || 240)
      };
    }

    isMobilePortrait() {
      return this.w <= 760 && this.h > this.w;
    }

    isCompactLandscape() {
      return this.h <= 520;
    }

    getShipScale() {
      if (this.isMobilePortrait()) {
        const usableH = Math.max(220, this.h - this.safeBounds.top - this.safeBounds.bottom);
        return Math.max(0.42, Math.min(0.62, Math.min(this.w / 640, usableH / 540)));
      }
      if (this.isCompactLandscape()) return Math.max(0.45, Math.min(0.70, this.h / 660));
      const usableH = Math.max(180, this.h - this.safeBounds.top - this.safeBounds.bottom);
      return Math.max(0.50, Math.min(1.06, Math.min(this.w / 1380, usableH / 520)));
    }

    getPlayerAnchor() {
      const sc = this.getShipScale();
      if (this.isMobilePortrait()) {
        const topSafe = this.safeBounds.top + 48;
        const botSafe = this.h - this.safeBounds.bottom - Math.round(78 * sc + 38);
        const arenaH = Math.max(110, botSafe - topSafe);
        return {
          x: Math.max(74, this.w * 0.23),
          y: Math.min(botSafe, topSafe + arenaH * 0.86),
          r: Math.round(74 * sc)
        };
      }
      if (this.isCompactLandscape()) {
        const topSafe = this.safeBounds.top + 30;
        const botSafe = this.h - this.safeBounds.bottom - 52;
        return { x: Math.max(105, this.w * 0.19), y: (topSafe + botSafe) * 0.52, r: Math.round(74 * sc) };
      }
      const x = Math.max(Math.round(120 * sc), Math.min(this.w * 0.21, 335));
      const topSafe = this.safeBounds.top + Math.round(92 * sc);
      const botSafe = this.h - this.safeBounds.bottom - Math.round(88 * sc);
      const y = Math.max(topSafe, Math.min(this.h * 0.44, botSafe));
      return { x, y, r: Math.round(78 * sc) };
    }

    getEnemyAnchor(index, total) {
      const sc = this.getShipScale();
      if (this.isMobilePortrait()) {
        const topSafe = this.safeBounds.top + Math.round(64 * sc + 36);
        const botSafe = this.h - this.safeBounds.bottom - Math.round(76 * sc + 42);
        const arenaH = Math.max(90, botSafe - topSafe);

        if (total <= 1) {
          return { x: this.w * 0.72, y: topSafe + arenaH * 0.26, r: Math.round(88 * sc) };
        }
        if (total === 2) {
          const pts = [
            { x: this.w * 0.36, y: topSafe + arenaH * 0.10 },
            { x: this.w * 0.77, y: topSafe + arenaH * 0.44 }
          ];
          const p = pts[index] || pts[1];
          return { x: p.x, y: p.y, r: Math.round(68 * sc) };
        }
        const pts3 = [
          { x: this.w * 0.27, y: topSafe + arenaH * 0.08 },
          { x: this.w * 0.75, y: topSafe + arenaH * 0.08 },
          { x: this.w * 0.76, y: topSafe + arenaH * 0.56 }
        ];
        const p3 = pts3[index] || pts3[2];
        return { x: p3.x, y: p3.y, r: Math.round(60 * sc) };
      }
      const topSafe = this.safeBounds.top + Math.round(96 * sc);
      const botSafe = this.h - this.safeBounds.bottom - Math.round(92 * sc);
      const baseY = this.isCompactLandscape()
        ? (this.safeBounds.top + (this.h - this.safeBounds.bottom)) * 0.48
        : Math.max(topSafe, Math.min(this.h * 0.43, botSafe));
      if (total <= 1) {
        return { x: Math.min(this.w - Math.round(115 * sc), Math.max(this.w * 0.75, this.w - 355)), y: baseY, r: Math.round(92 * sc) };
      }
      if (total === 2) {
        const xs = [this.w * 0.60, this.w * 0.82];
        const ys = [baseY - 24 * sc, baseY + 28 * sc];
        return { x: xs[index], y: ys[index], r: Math.round(74 * sc) };
      }
      const xs = [this.w * 0.54, this.w * 0.71, this.w * 0.87];
      const ys = [baseY + 28 * sc, baseY - 38 * sc, baseY + 20 * sc];
      return { x: xs[index] || xs[2], y: ys[index] || baseY, r: Math.round(66 * sc) };
    }

    _enemyAnim(uid) {
      if (!this.shipAnims.enemies.has(uid)) {
        this.shipAnims.enemies.set(uid, { recoilX: 0, flash: 0, shieldPulse: 0, charge: 0, chargeColor: '#f43f5e' });
      }
      return this.shipAnims.enemies.get(uid);
    }

    shake(mag = 8, duration = 0.24) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    screenFlash(color = '#38bdf8', alpha = 0.22) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    spawnParticles(x, y, color, count = 18, opts = {}) {
      const speedMin = opts.speedMin || 55;
      const speedMax = opts.speedMax || 260;
      const sizeMin = opts.sizeMin || 2;
      const sizeMax = opts.sizeMax || 5;
      const lifeMax = opts.life || 0.65;
      for (let i = 0; i < count; i++) {
        const ang = (opts.angle != null)
          ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1.2)
          : Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color,
          life: lifeMax * (0.55 + Math.random() * 0.45),
          maxLife: lifeMax,
          drag: opts.drag || 0.94,
          shape: opts.shape || 'dot',
          gravity: opts.gravity || 0
        });
      }
    }

    spawnRing(x, y, color, maxR = 90, duration = 0.4, lineWidth = 3) {
      this.rings.push({ x, y, color, r: 8, maxR, life: duration, maxLife: duration, lineWidth });
    }

    spawnBeam(x1, y1, x2, y2, color = '#38bdf8', width = 6, duration = 0.26, helix = false) {
      this.beams.push({ x1, y1, x2, y2, color, width, life: duration, maxLife: duration, helix });
    }

    spawnSlash(x, y, color = '#f43f5e', scale = 1, angle = null) {
      this.slashes.push({
        x, y, color, scale,
        angle: angle != null ? angle : (-0.65 + Math.random() * 0.6),
        life: 0.34, maxLife: 0.34
      });
    }

    spawnProjectile(x1, y1, x2, y2, color = '#fb923c', opts = {}) {
      const midX = (x1 + x2) * 0.5;
      const arcY = opts.arc != null ? opts.arc : -90 - Math.random() * 40;
      this.projectiles.push({
        x1, y1, x2, y2,
        cx: midX, cy: Math.min(y1, y2) + arcY,
        color,
        radius: opts.radius || 9,
        t: 0,
        duration: opts.duration || 0.24,
        trail: [],
        onImpact: opts.onImpact || null
      });
    }

    spawnLightning(x1, y1, x2, y2, color = '#38bdf8', duration = 0.32) {
      const pts = [];
      const segs = 9;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const jx = (i === 0 || i === segs) ? 0 : (Math.random() - 0.5) * 34;
        const jy = (i === 0 || i === segs) ? 0 : (Math.random() - 0.5) * 44;
        pts.push({ x: x1 + (x2 - x1) * t + jx, y: y1 + (y2 - y1) * t + jy });
      }
      this.lightnings.push({ pts, color, life: duration, maxLife: duration });
    }

    spawnOrbital(x, y, color = '#fb923c', duration = 0.48) {
      this.orbitals.push({ x, y, color, life: duration, maxLife: duration });
    }

    spawnVortex(x, y, color = '#a855f7', duration = 0.72) {
      this.vortices.push({ x, y, color, life: duration, maxLife: duration });
    }

    spawnSigil(x, y, color = '#38bdf8', kind = 'shield', duration = 0.6) {
      this.sigils.push({ x, y, color, kind, life: duration, maxLife: duration });
    }

    spawnFloatingText(x, y, text, color = '#f8fafc', size = 24) {
      this.floatTexts.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 22,
        vy: -76,
        text,
        color,
        size,
        life: 1.05,
        maxLife: 1.05
      });
    }

    // === 5-CLASS EXCLUSIVE VFX SPAWNERS (v12, 100% GPU-safe, ZERO ctx.filter) ===
    dimScreen(alpha = 0.44) {
      this.dimAlpha = Math.max(this.dimAlpha, alpha);
    }

    spawnShieldWave(x1, y1, x2, y2, color = '#2dd4bf', radius = 58, duration = 0.34) {
      this.shieldWaves.push({ x1, y1, x2, y2, color, radius, t: 0, duration });
    }

    spawnAfterimages(x1, y1, x2, y2, shipId, color = '#e879f9', count = 4, duration = 0.38) {
      for (let i = 0; i < count; i++) {
        const frac = (i + 1) / (count + 0.5);
        const ix = x1 + (x2 - x1) * frac;
        const iy = y1 + (y2 - y1) * frac + (i % 2 === 0 ? -10 : 10);
        this.afterimages.push({
          x: ix, y: iy, shipId, color,
          life: duration * (0.55 + frac * 0.5),
          maxLife: duration * (0.55 + frac * 0.5),
          scale: 0.72 + frac * 0.25
        });
      }
    }

    spawnConstellation(points, color = '#38bdf8', duration = 0.68) {
      if (!points || points.length < 2) return;
      this.constellations.push({ points, color, life: duration, maxLife: duration });
    }

    spawnSolarFlare(x, y, maxR = 135, duration = 0.58) {
      this.solarFlares.push({ x, y, maxR, life: duration, maxLife: duration });
    }

    spawnChronoRipple(x, y, maxR = 230, color = '#34d399', duration = 0.72) {
      this.chronoRipples.push({ x, y, maxR, color, life: duration, maxLife: duration });
    }

    spawnExecCut(x, y, angle = -0.45, color = '#e879f9', length = 260, duration = 0.44) {
      this.execCuts.push({ x, y, angle, color, length, life: duration, maxLife: duration });
    }

    getDronePositions() {
      const combat = this.combatRef;
      if (!combat) return [];
      const droneLv = combat.player.status.drone || 0;
      if (droneLv <= 0) return [];
      const pa = this.getPlayerAnchor();
      const msc = this.getShipScale();
      const hoverY = Math.sin(this.time * 2.4) * 6;
      const count = Math.min(8, Math.max(1, Math.ceil(droneLv / 2)));
      const out = [];
      for (let i = 0; i < count; i++) {
        const outer = i >= 4;
        const ringCount = outer ? Math.max(1, count - 4) : Math.min(4, count);
        const ringIdx = outer ? i - 4 : i;
        const speed = outer ? -1.65 : 2.15;
        const ang = this.time * speed + (ringIdx * Math.PI * 2) / ringCount + (outer ? 0.55 : 0);
        const rx = (outer ? 104 : 74) * msc;
        const ry = (outer ? 48 : 34) * msc;
        out.push({
          x: pa.x + Math.cos(ang) * rx,
          y: pa.y + hoverY + Math.sin(ang) * ry - 12 * msc,
          ang,
          outer
        });
      }
      return out;
    }

    playDroneVolley(targetAnchor) {
      if (!targetAnchor) return;
      const drones = this.getDronePositions();
      const p = this.getPlayerAnchor();
      const sources = drones.length ? drones : [{ x: p.x + 25, y: p.y - 28 }];
      sources.forEach((d, idx) => {
        const jx = (Math.random() - 0.5) * 18;
        const jy = (Math.random() - 0.5) * 18;
        this.spawnBeam(d.x, d.y, targetAnchor.x + jx, targetAnchor.y + jy, idx % 2 === 0 ? '#34d399' : '#6ee7b7', 4.5, 0.24);
        this.spawnRing(d.x, d.y, '#6ee7b7', 24, 0.2, 2);
      });
      this.spawnRing(targetAnchor.x, targetAnchor.y, '#34d399', 82, 0.34, 3.2);
      this.spawnParticles(targetAnchor.x, targetAnchor.y, '#6ee7b7', 18, { speedMax: 240, shape: 'shard' });
      this.shake(5, 0.16);
    }

    playMarkLock(x, y) {
      this.spawnRing(x, y, '#f43f5e', 92, 0.32, 3.2);
      this.spawnRing(x, y, '#e879f9', 56, 0.26, 2.4);
      this.spawnParticles(x, y, '#e879f9', 16, { speedMax: 180, shape: 'shard' });
    }

    triggerPlayerCharge(color = '#fb923c', intensity = 1) {
      this.shipAnims.player.charge = intensity;
      this.shipAnims.player.chargeColor = color;
      const p = this.getPlayerAnchor();
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 55 + Math.random() * 40;
        const sx = p.x + 36 + Math.cos(ang) * dist;
        const sy = p.y + Math.sin(ang) * dist;
        this.particles.push({
          x: sx, y: sy,
          vx: -Math.cos(ang) * dist * 3.4,
          vy: -Math.sin(ang) * dist * 3.4,
          size: 2.5 + Math.random() * 2,
          color,
          life: 0.24, maxLife: 0.24, drag: 0.98, shape: 'dot', gravity: 0
        });
      }
    }

    triggerEnemyCharge(enemyUid, x, y, color = '#f43f5e') {
      const a = this._enemyAnim(enemyUid);
      a.charge = 1;
      a.chargeColor = color;
      this.spawnRing(x, y, color, 88, 0.28, 2.5);
      for (let i = 0; i < 12; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 54 + Math.random() * 34;
        this.particles.push({
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist,
          vx: -Math.cos(ang) * dist * 3.2,
          vy: -Math.sin(ang) * dist * 3.2,
          size: 2.4 + Math.random() * 2,
          color,
          life: 0.24, maxLife: 0.24, drag: 0.98, shape: 'dot', gravity: 0
        });
      }
    }

    triggerPlayerLunge(dir = 1) {
      this.shipAnims.player.recoilX = dir * 26;
    }

    triggerPlayerHit(blocked = false) {
      if (blocked) {
        this.shipAnims.player.shieldPulse = 1;
        const p = this.getPlayerAnchor();
        this.spawnSigil(p.x, p.y, '#38bdf8', 'shield', 0.38);
        this.spawnRing(p.x, p.y, '#38bdf8', 96, 0.34, 3.5);
      } else {
        this.shipAnims.player.flash = 1;
        this.shipAnims.player.recoilX = -24;
        this.shake(11, 0.26);
        this.screenFlash('#f43f5e', 0.22);
      }
    }

    triggerEnemyLunge(enemyUid) {
      this._enemyAnim(enemyUid).recoilX = -30;
    }

    triggerEnemyHit(enemyUid, x, y, blocked = false) {
      const a = this._enemyAnim(enemyUid);
      if (blocked) {
        a.shieldPulse = 1;
        this.spawnRing(x, y, '#38bdf8', 78, 0.3, 3);
      } else {
        a.flash = 1;
        a.recoilX = 22;
      }
    }

    playCardVfx(vfx, fromPos, toPos, isAll, enemyAnchors, classId = null) {
      const p = fromPos || this.getPlayerAnchor();
      const targets = (enemyAnchors && enemyAnchors.length) ? enemyAnchors : (toPos ? [toPos] : []);
      const cid = classId || (this.combatRef && this.combatRef.ship ? this.combatRef.ship.id : 'aegis');
      const classPalette = {
        aegis:   { primary: '#38bdf8', accent: '#fde047', soft: '#bae6fd' },
        helios:  { primary: '#fb923c', accent: '#fde047', soft: '#fed7aa' },
        bastion: { primary: '#2dd4bf', accent: '#7dd3fc', soft: '#99f6e4' },
        spectre: { primary: '#e879f9', accent: '#f43f5e', soft: '#f5d0fe' },
        nexus:   { primary: '#34d399', accent: '#a855f7', soft: '#a7f3d0' },
        neutral: { primary: '#38bdf8', accent: '#c084fc', soft: '#e0f2fe' }
      };
      const pal = classPalette[cid] || classPalette.aegis;

      switch (vfx) {
        // ===== CLASS-THEMED DEFENSIVE / UTILITY =====
        case 'shield': {
          this.shipAnims.player.shieldPulse = 1;
          this.spawnSigil(p.x, p.y, pal.primary, 'shield', 0.64);
          this.spawnRing(p.x, p.y, pal.primary, 114, 0.46, 3.8);
          this.spawnParticles(p.x, p.y, pal.soft, 26, { speedMax: 185, life: 0.6 });
          if (cid === 'helios') {
            this.spawnParticles(p.x, p.y + 10, '#fb923c', 18, { speedMax: 160, gravity: -170, life: 0.72 });
          } else if (cid === 'bastion') {
            this.spawnRing(p.x, p.y, '#99f6e4', 142, 0.54, 4.4);
          } else if (cid === 'nexus') {
            this.spawnChronoRipple(p.x, p.y, 145, '#34d399', 0.52);
          }
          break;
        }

        case 'fortress_dome': {
          // Bastion Exclusive: Triple-Layer Emerald Hexagonal Fortress Dome + Electric Thorns
          this.shipAnims.player.shieldPulse = 1.35;
          this.spawnSigil(p.x, p.y, '#2dd4bf', 'shield', 0.85);
          this.spawnRing(p.x, p.y, '#2dd4bf', 152, 0.56, 5.0);
          this.spawnRing(p.x, p.y, '#7dd3fc', 112, 0.42, 3.2);
          this.spawnParticles(p.x, p.y, '#99f6e4', 36, { speedMax: 210, life: 0.72, shape: 'shard' });
          this.screenFlash('#2dd4bf', 0.14);
          this.shake(6, 0.2);
          break;
        }

        case 'warp': {
          this.triggerPlayerLunge(0.65);
          this.spawnSigil(p.x, p.y, pal.primary, 'warp', 0.58);
          this.spawnRing(p.x, p.y, pal.accent, 124, 0.44, 3.2);
          if (cid === 'spectre') {
            this.spawnAfterimages(p.x - 42, p.y, p.x + 24, p.y, 'spectre', '#e879f9', 3, 0.34);
            this.spawnParticles(p.x, p.y, '#e879f9', 26, { speedMax: 240, shape: 'shard' });
          } else if (cid === 'aegis') {
            this.spawnAfterimages(p.x - 48, p.y, p.x + 28, p.y, 'aegis', '#38bdf8', 3, 0.32);
            this.spawnParticles(p.x - 20, p.y, '#7dd3fc', 28, { angle: Math.PI, spread: 0.65, speedMax: 310, life: 0.55 });
          } else {
            this.spawnParticles(p.x - 20, p.y, pal.primary, 24, { angle: Math.PI, spread: 0.7, speedMax: 280, life: 0.55 });
          }
          break;
        }

        case 'power':
        case 'buff': {
          this.spawnSigil(p.x, p.y, pal.primary, 'power', 0.74);
          this.spawnRing(p.x, p.y, pal.accent, 145, 0.54, 3.8);
          this.spawnParticles(p.x, p.y, pal.primary, 32, { speedMax: 230, life: 0.72, gravity: -130 });
          if (cid === 'aegis') {
            this.spawnConstellation([
              { x: p.x - 75, y: p.y - 52 }, { x: p.x, y: p.y - 84 },
              { x: p.x + 78, y: p.y - 44 }, { x: p.x + 42, y: p.y + 58 }, { x: p.x - 56, y: p.y + 46 }
            ], '#38bdf8', 0.65);
          } else if (cid === 'helios') {
            this.spawnSolarFlare(p.x, p.y, 128, 0.52);
          } else if (cid === 'nexus') {
            this.spawnChronoRipple(p.x, p.y, 195, '#34d399', 0.66);
          }
          this.screenFlash(pal.primary, 0.12);
          break;
        }

        case 'heal': {
          this.spawnSigil(p.x, p.y, '#34d399', 'heal', 0.75);
          this.spawnRing(p.x, p.y, '#34d399', 112, 0.52, 3.2);
          this.spawnParticles(p.x, p.y + 18, '#6ee7b7', 30, { speedMax: 160, life: 0.85, gravity: -150 });
          break;
        }

        // ===== CLASS 1: AEGIS (星轨连击 / 曲速残影 / 星座爆裂) =====
        case 'star_pulse': {
          if (toPos) {
            this.triggerPlayerLunge(0.95);
            [-14, 0, 14].forEach((dy, i) => {
              this.spawnBeam(p.x + 42, p.y + dy * 0.45, toPos.x, toPos.y + dy, i === 1 ? '#fde047' : '#38bdf8', i === 1 ? 6 : 4.5, 0.24, i === 1);
            });
            this.spawnRing(toPos.x, toPos.y, '#38bdf8', 78, 0.30, 3);
            this.spawnParticles(toPos.x, toPos.y, '#bae6fd', 24, { speedMax: 280, shape: 'shard' });
            this.shake(6, 0.16);
          }
          break;
        }

        case 'star_slash': {
          if (toPos) {
            this.triggerPlayerLunge(1.15);
            this.spawnAfterimages(p.x, p.y, toPos.x - 54, toPos.y, 'aegis', '#38bdf8', 3, 0.32);
            this.spawnBeam(p.x + 40, p.y, toPos.x, toPos.y, '#38bdf8', 6, 0.22);
            this.spawnSlash(toPos.x, toPos.y, '#38bdf8', 1.25, -0.52);
            this.spawnSlash(toPos.x, toPos.y, '#fde047', 1.05, 0.58);
            this.spawnRing(toPos.x, toPos.y, '#7dd3fc', 98, 0.36, 3.5);
            this.spawnParticles(toPos.x, toPos.y, '#bae6fd', 30, { speedMax: 310, shape: 'shard' });
            this.shake(8, 0.2);
          }
          break;
        }

        case 'star_salvo': {
          if (toPos) {
            this.triggerPlayerLunge(1.3);
            this.spawnConstellation([
              { x: p.x - 30, y: p.y - 75 }, { x: p.x + 48, y: p.y - 45 },
              { x: p.x + 64, y: p.y }, { x: p.x + 48, y: p.y + 45 }, { x: p.x - 30, y: p.y + 75 }
            ], '#7dd3fc', 0.55);
            [-36, -18, 0, 18, 36].forEach((dy, i) => {
              this.spawnBeam(p.x + 44, p.y + dy, toPos.x, toPos.y + dy * 0.45, i % 2 === 0 ? '#38bdf8' : '#fde047', i === 2 ? 13 : 6.5, 0.34, i === 2);
            });
            this.spawnRing(toPos.x, toPos.y, '#fde047', 148, 0.45, 4.6);
            this.spawnRing(toPos.x, toPos.y, '#38bdf8', 185, 0.55, 3.2);
            this.spawnParticles(toPos.x, toPos.y, '#bae6fd', 44, { speedMax: 360, sizeMax: 6, shape: 'shard' });
            this.shake(12, 0.3);
            this.screenFlash('#38bdf8', 0.18);
          }
          break;
        }

        // ===== CLASS 2: HELIOS (日冕烈焰 / 热核塌缩 / 恒星聚变炮) =====
        case 'solar_fire': {
          if (toPos) {
            this.triggerPlayerLunge(0.85);
            this.spawnProjectile(p.x + 44, p.y, toPos.x, toPos.y, '#fb923c', {
              radius: 12, duration: 0.21, arc: -88,
              onImpact: () => {
                this.spawnSolarFlare(toPos.x, toPos.y, 92, 0.42);
                this.spawnRing(toPos.x, toPos.y, '#f97316', 105, 0.38, 4.0);
                this.spawnParticles(toPos.x, toPos.y, '#fb923c', 32, { speedMax: 290, gravity: -90 });
                this.spawnParticles(toPos.x, toPos.y, '#fef08a', 18, { speedMax: 200, gravity: -60 });
                this.shake(9, 0.22);
              }
            });
          }
          break;
        }

        case 'solar_sweep': {
          this.triggerPlayerLunge(1.1);
          this.screenFlash('#fb923c', 0.2);
          this.shake(12, 0.34);
          targets.forEach(ea => {
            this.spawnOrbital(ea.x, ea.y, '#fb923c', 0.54);
            this.spawnSolarFlare(ea.x, ea.y, 128, 0.52);
            this.spawnRing(ea.x, ea.y, '#f43f5e', 124, 0.48, 4.2);
            this.spawnParticles(ea.x, ea.y, '#fde047', 34, { speedMax: 320, gravity: -110, life: 0.78 });
          });
          break;
        }

        case 'solar_detonate': {
          if (toPos) {
            this.spawnSolarFlare(toPos.x, toPos.y, 175, 0.64);
            this.spawnRing(toPos.x, toPos.y, '#fef08a', 165, 0.46, 5.4);
            this.spawnRing(toPos.x, toPos.y, '#f43f5e', 215, 0.62, 3.8);
            this.spawnParticles(toPos.x, toPos.y, '#fb923c', 52, { speedMax: 410, sizeMax: 6.8, gravity: -80, shape: 'shard' });
            this.spawnParticles(toPos.x, toPos.y, '#fef08a', 28, { speedMax: 290, sizeMax: 5 });
            this.shake(16, 0.38);
            this.screenFlash('#fb923c', 0.26);
          }
          break;
        }

        case 'solar_beam': {
          if (toPos) {
            this.triggerPlayerLunge(1.35);
            this.spawnSolarFlare(p.x + 56, p.y, 82, 0.42);
            this.spawnBeam(p.x + 48, p.y, toPos.x, toPos.y, '#fb923c', 26, 0.48, true);
            this.spawnBeam(p.x + 48, p.y, toPos.x, toPos.y, '#f43f5e', 14, 0.44, false);
            this.spawnSolarFlare(toPos.x, toPos.y, 165, 0.58);
            this.spawnRing(toPos.x, toPos.y, '#fef08a', 165, 0.48, 5.4);
            this.spawnParticles(toPos.x, toPos.y, '#fde047', 52, { speedMax: 420, sizeMax: 6.5, shape: 'shard' });
            this.shake(17, 0.4);
            this.screenFlash('#fb923c', 0.26);
          }
          break;
        }

        // ===== CLASS 3: BASTION (巨盾墙冲撞 / 铁壁震荡波) =====
        case 'shield_ram': {
          if (toPos) {
            this.triggerPlayerLunge(1.4);
            this.shipAnims.player.shieldPulse = 1.2;
            this.spawnShieldWave(p.x + 36, p.y, toPos.x, toPos.y, '#2dd4bf', 66, 0.30);
            this.spawnRing(toPos.x, toPos.y, '#2dd4bf', 132, 0.42, 4.8);
            this.spawnRing(toPos.x, toPos.y, '#7dd3fc', 96, 0.34, 3.2);
            this.spawnParticles(toPos.x, toPos.y, '#99f6e4', 36, { speedMax: 340, sizeMax: 6, shape: 'shard' });
            this.shake(13, 0.3);
            this.screenFlash('#2dd4bf', 0.16);
          }
          break;
        }

        case 'shield_wave': {
          this.triggerPlayerLunge(1.3);
          this.shipAnims.player.shieldPulse = 1.3;
          this.spawnRing(p.x, p.y, '#2dd4bf', 260, 0.54, 5.2);
          this.screenFlash('#2dd4bf', 0.22);
          this.shake(14, 0.34);
          targets.forEach(ea => {
            this.spawnShieldWave(p.x + 42, p.y, ea.x, ea.y, '#2dd4bf', 74, 0.34);
            this.spawnRing(ea.x, ea.y, '#7dd3fc', 135, 0.46, 4.4);
            this.spawnParticles(ea.x, ea.y, '#99f6e4', 32, { speedMax: 340, shape: 'shard' });
          });
          break;
        }

        // ===== CLASS 4: SPECTRE (暗影瞬步 / 狙击锁定 / 电影“一闪”绝杀斩) =====
        case 'shadow_dart': {
          if (toPos) {
            this.triggerPlayerLunge(0.95);
            this.spawnAfterimages(p.x - 16, p.y, p.x + 46, p.y, 'spectre', '#e879f9', 2, 0.26);
            [-16, 0, 16].forEach((dy, i) => {
              this.spawnBeam(p.x + 42, p.y + dy * 0.4, toPos.x, toPos.y + dy, i === 1 ? '#f43f5e' : '#e879f9', 4.5, 0.22);
            });
            this.playMarkLock(toPos.x, toPos.y);
            this.shake(6, 0.16);
          }
          break;
        }

        case 'shadow_mark': {
          targets.forEach(ea => {
            this.spawnBeam(p.x + 36, p.y, ea.x, ea.y, '#e879f9', 3.5, 0.24);
            this.playMarkLock(ea.x, ea.y);
            this.spawnSigil(ea.x, ea.y, '#f43f5e', 'shield', 0.46);
          });
          this.shake(6, 0.18);
          break;
        }

        case 'shadow_execute': {
          if (toPos) {
            this.triggerPlayerLunge(1.3);
            this.dimScreen(0.46);
            this.spawnAfterimages(p.x, p.y, toPos.x - 42, toPos.y, 'spectre', '#e879f9', 4, 0.38);
            this.spawnExecCut(toPos.x, toPos.y, -0.48, '#f43f5e', 280, 0.44);
            this.spawnExecCut(toPos.x, toPos.y, 0.56, '#e879f9', 250, 0.40);
            this.spawnSlash(toPos.x, toPos.y, '#f43f5e', 1.5, -0.52);
            this.spawnSlash(toPos.x, toPos.y, '#e879f9', 1.35, 0.58);
            this.spawnRing(toPos.x, toPos.y, '#f43f5e', 135, 0.38, 4.2);
            this.spawnParticles(toPos.x, toPos.y, '#e879f9', 42, { speedMax: 360, sizeMax: 5.5, shape: 'shard' });
            this.shake(13, 0.28);
            this.screenFlash('#e879f9', 0.18);
          }
          break;
        }

        // ===== CLASS 5: NEXUS (星枢灵能束 / 蜂群僚机出坞 / 时空冻结涟漪 / 奇点坍缩) =====
        case 'psi_ray': {
          this.triggerPlayerLunge(1.0);
          targets.forEach(ea => {
            this.spawnBeam(p.x + 44, p.y, ea.x, ea.y, '#34d399', 9, 0.32, true);
            this.spawnChronoRipple(ea.x, ea.y, 92, '#34d399', 0.44);
            this.spawnParticles(ea.x, ea.y, '#a7f3d0', 26, { speedMax: 270, shape: 'shard' });
          });
          this.shake(8, 0.22);
          break;
        }

        case 'drone':
        case 'drone_deploy': {
          this.spawnSigil(p.x, p.y, '#34d399', 'power', 0.64);
          this.spawnChronoRipple(p.x, p.y, 138, '#34d399', 0.56);
          const drones = this.getDronePositions();
          drones.forEach(d => {
            this.spawnBeam(p.x, p.y, d.x, d.y, '#6ee7b7', 3.5, 0.26);
            this.spawnRing(d.x, d.y, '#34d399', 30, 0.28, 2.2);
          });
          this.spawnParticles(p.x + 12, p.y - 20, '#6ee7b7', 28, { speedMax: 210, shape: 'shard' });
          break;
        }

        case 'chrono_stasis': {
          this.dimScreen(0.32);
          this.spawnSigil(p.x, p.y, '#34d399', 'warp', 0.72);
          this.spawnChronoRipple(p.x, p.y, 290, '#34d399', 0.78);
          this.spawnChronoRipple(p.x, p.y, 210, '#a855f7', 0.64);
          this.spawnParticles(p.x, p.y, '#a7f3d0', 36, { speedMax: 240, shape: 'shard' });
          this.screenFlash('#34d399', 0.16);
          break;
        }

        case 'psi_singularity': {
          this.dimScreen(0.36);
          this.screenFlash('#a855f7', 0.22);
          this.shake(15, 0.38);
          if (targets.length) {
            const avgX = targets.reduce((s, a) => s + a.x, 0) / targets.length;
            const avgY = targets.reduce((s, a) => s + a.y, 0) / targets.length;
            this.spawnVortex(avgX, avgY, '#a855f7', 0.85);
            this.spawnChronoRipple(avgX, avgY, 240, '#34d399', 0.74);
            this.spawnRing(avgX, avgY, '#e879f9', 195, 0.58, 4.5);
            targets.forEach(ea => {
              this.spawnBeam(p.x + 44, p.y, ea.x, ea.y, '#34d399', 14, 0.38, true);
              this.spawnParticles(ea.x, ea.y, '#c084fc', 32, { speedMax: 300, shape: 'shard' });
            });
          }
          break;
        }

        // ===== GENERIC / NEUTRAL FALLBACKS =====
        case 'orbital':
          this.screenFlash('#fb923c', 0.18);
          this.shake(12, 0.32);
          targets.forEach(ea => {
            this.spawnOrbital(ea.x, ea.y, '#fb923c', 0.52);
            this.spawnRing(ea.x, ea.y, '#f43f5e', 115, 0.46, 4.2);
            this.spawnParticles(ea.x, ea.y, '#fde047', 30, { speedMax: 310, life: 0.75 });
          });
          break;

        case 'lightning':
          this.triggerPlayerLunge(1);
          this.screenFlash(pal.primary, 0.16);
          this.shake(8, 0.24);
          let prev = { x: p.x + 44, y: p.y };
          targets.forEach(ea => {
            this.spawnLightning(prev.x, prev.y, ea.x, ea.y, pal.primary, 0.36);
            this.spawnLightning(p.x + 44, p.y, ea.x, ea.y, '#e0f2fe', 0.24);
            this.spawnRing(ea.x, ea.y, pal.soft, 85, 0.36, 3);
            this.spawnParticles(ea.x, ea.y, pal.soft, 24, { speedMax: 280 });
            prev = ea;
          });
          break;

        case 'singularity':
          this.screenFlash('#a855f7', 0.22);
          this.shake(13, 0.36);
          if (targets.length) {
            const avgX = targets.reduce((s, a) => s + a.x, 0) / targets.length;
            const avgY = targets.reduce((s, a) => s + a.y, 0) / targets.length;
            this.spawnVortex(avgX, avgY, '#a855f7', 0.75);
            this.spawnRing(avgX, avgY, '#e879f9', 180, 0.55, 4);
            targets.forEach(ea => {
              this.spawnParticles(ea.x, ea.y, '#c084fc', 26, { speedMax: 260, shape: 'shard' });
            });
          }
          break;

        case 'emp':
          this.spawnRing(p.x, p.y, pal.primary, 230, 0.48, 3.8);
          this.shake(9, 0.25);
          targets.forEach(ea => {
            this.spawnLightning(p.x + 36, p.y, ea.x, ea.y, pal.primary, 0.34);
            this.spawnRing(ea.x, ea.y, pal.accent, 96, 0.4, 3.5);
            this.spawnParticles(ea.x, ea.y, pal.soft, 22, { speedMax: 240 });
          });
          break;

        case 'beam':
        case 'heavy':
          if (toPos) {
            this.triggerPlayerLunge(1.3);
            const isSuper = vfx === 'beam';
            this.spawnBeam(p.x + 46, p.y, toPos.x, toPos.y, isSuper ? '#f43f5e' : pal.primary, isSuper ? 24 : 15, isSuper ? 0.44 : 0.34, true);
            this.spawnRing(toPos.x, toPos.y, '#fef08a', isSuper ? 150 : 115, 0.45, 5);
            this.spawnRing(toPos.x, toPos.y, '#f43f5e', isSuper ? 195 : 145, 0.55, 3);
            this.spawnParticles(toPos.x, toPos.y, '#fde047', isSuper ? 48 : 34, { speedMax: 380, sizeMax: 6.5, shape: 'shard' });
            this.shake(isSuper ? 16 : 11, isSuper ? 0.36 : 0.28);
            this.screenFlash(isSuper ? '#f43f5e' : pal.primary, isSuper ? 0.24 : 0.16);
          }
          break;

        case 'slash':
        case 'darkslash':
          if (toPos) {
            const isDark = vfx === 'darkslash';
            const col = isDark ? '#e879f9' : '#fb7185';
            this.triggerPlayerLunge(1.1);
            this.spawnBeam(p.x + 40, p.y, toPos.x, toPos.y, isDark ? '#a855f7' : '#38bdf8', 5, 0.18);
            this.spawnSlash(toPos.x, toPos.y, col, isDark ? 1.45 : 1.1, -0.55);
            if (isDark) this.spawnSlash(toPos.x, toPos.y, '#38bdf8', 1.25, 0.65);
            this.spawnRing(toPos.x, toPos.y, col, isDark ? 120 : 84, 0.34, 3.2);
            this.spawnParticles(toPos.x, toPos.y, col, isDark ? 34 : 24, { speedMax: 300, shape: 'shard' });
            this.shake(isDark ? 11 : 6, 0.2);
            if (isDark) this.screenFlash('#a855f7', 0.16);
          }
          break;

        case 'plasma':
          if (toPos) {
            this.triggerPlayerLunge(0.8);
            this.spawnProjectile(p.x + 42, p.y, toPos.x, toPos.y, '#fb923c', {
              radius: 11, duration: 0.22, arc: -95,
              onImpact: () => {
                this.spawnRing(toPos.x, toPos.y, '#f97316', 100, 0.38, 3.8);
                this.spawnParticles(toPos.x, toPos.y, '#fb923c', 30, { speedMax: 270, gravity: -60 });
                this.spawnParticles(toPos.x, toPos.y, '#fef08a', 14, { speedMax: 180 });
                this.shake(8, 0.2);
              }
            });
          }
          break;

        case 'detonate':
          if (toPos) {
            this.spawnSolarFlare(toPos.x, toPos.y, 165, 0.58);
            this.spawnRing(toPos.x, toPos.y, '#fef08a', 150, 0.45, 5);
            this.spawnRing(toPos.x, toPos.y, '#f43f5e', 190, 0.6, 3.5);
            this.spawnParticles(toPos.x, toPos.y, '#fb923c', 44, { speedMax: 360, sizeMax: 6, shape: 'shard' });
            this.shake(14, 0.34);
            this.screenFlash('#fb923c', 0.22);
          }
          break;

        case 'lance':
          if (toPos) {
            this.triggerPlayerLunge(1.1);
            this.spawnBeam(p.x + 44, p.y, toPos.x, toPos.y, cid === 'bastion' ? '#2dd4bf' : '#facc15', 11, 0.30, true);
            this.spawnRing(toPos.x, toPos.y, '#fde047', 108, 0.36, 4);
            this.spawnParticles(toPos.x, toPos.y, '#fef08a', 26, { speedMax: 300, shape: 'shard' });
            this.shake(8, 0.2);
          }
          break;

        case 'rapid':
          if (toPos) {
            this.triggerPlayerLunge(0.9);
            [-14, 0, 14].forEach((dy, i) => {
              this.spawnBeam(p.x + 42, p.y + dy * 0.5, toPos.x, toPos.y + dy, i === 1 ? pal.accent : pal.primary, 5, 0.22);
            });
            this.spawnParticles(toPos.x, toPos.y, pal.accent, 22, { speedMax: 260 });
            this.shake(6, 0.16);
          }
          break;

        default:
          if (toPos) {
            this.triggerPlayerLunge(0.9);
            this.spawnBeam(p.x + 44, p.y - 5, toPos.x, toPos.y, pal.primary, 7, 0.24);
            this.spawnBeam(p.x + 44, p.y + 5, toPos.x, toPos.y, pal.soft, 4, 0.2);
            this.spawnRing(toPos.x, toPos.y, pal.soft, 64, 0.28, 2.5);
            this.spawnParticles(toPos.x, toPos.y, pal.soft, 20, { speedMax: 250 });
            this.shake(5, 0.15);
          }
      }
    }

    playEnemyAttackVfx(vfx, fromPos, toPos, color) {
      if (vfx === 'beam') {
        this.spawnBeam(fromPos.x - 44, fromPos.y, toPos.x + 20, toPos.y, color || '#f43f5e', 20, 0.42, true);
        this.spawnRing(toPos.x, toPos.y, '#f43f5e', 135, 0.44, 4.5);
        this.spawnParticles(toPos.x, toPos.y, '#fb7185', 36, { speedMax: 340, shape: 'shard' });
      } else if (vfx === 'plasma') {
        this.spawnProjectile(fromPos.x - 36, fromPos.y, toPos.x + 18, toPos.y, '#fb923c', {
          radius: 10, duration: 0.2, arc: -70,
          onImpact: () => {
            this.spawnRing(toPos.x, toPos.y, '#fb923c', 88, 0.34, 3);
            this.spawnParticles(toPos.x, toPos.y, '#fb923c', 22, { speedMax: 240 });
          }
        });
      } else if (vfx === 'slash' || vfx === 'darkslash') {
        this.spawnSlash(toPos.x, toPos.y, color || '#e879f9', vfx === 'darkslash' ? 1.35 : 1.0);
        this.spawnParticles(toPos.x, toPos.y, color || '#e879f9', 22, { speedMax: 260 });
      } else if (vfx === 'emp') {
        this.spawnLightning(fromPos.x - 32, fromPos.y, toPos.x + 18, toPos.y, '#c084fc', 0.3);
        this.spawnParticles(toPos.x, toPos.y, '#c084fc', 20, { speedMax: 220 });
      } else {
        this.spawnBeam(fromPos.x - 36, fromPos.y, toPos.x + 20, toPos.y, color || '#fb7185', vfx === 'heavy' ? 12 : 6, 0.24, vfx === 'heavy');
        this.spawnParticles(toPos.x, toPos.y, color || '#fb7185', 18, { speedMax: 240 });
      }
    }

    playEnemyExplosion(x, y, color = '#f43f5e') {
      this.spawnRing(x, y, '#ffffff', 145, 0.46, 5.5);
      this.spawnRing(x, y, color, 190, 0.65, 3.2);
      this.spawnParticles(x, y, color, 48, { speedMax: 400, sizeMax: 7, life: 0.9, shape: 'shard' });
      this.spawnParticles(x, y, '#fef08a', 26, { speedMax: 280, sizeMax: 4.5, life: 0.65 });
      this.shake(15, 0.36);
      this.screenFlash(color, 0.2);
    }

    playResonanceBurst() {
      const p = this.getPlayerAnchor();
      const sc = this.getShipScale();
      const starPts = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6 - Math.PI / 6;
        const rad = (i % 2 === 0 ? 155 : 96) * sc;
        starPts.push({ x: p.x + Math.cos(ang) * rad, y: p.y + Math.sin(ang) * rad });
      }
      this.spawnConstellation(starPts, '#fde047', 0.85);
      this.spawnSigil(p.x, p.y, '#fde047', 'power', 0.8);
      this.spawnRing(p.x, p.y, '#fde047', 290, 0.66, 5.5);
      this.spawnRing(p.x, p.y, '#38bdf8', 210, 0.54, 3.5);
      this.spawnParticles(p.x, p.y, '#fde047', 46, { speedMax: 360, sizeMax: 6, life: 0.85 });
      this.spawnFloatingText(p.x, p.y - 72, '✦ 星辰谐振 +1⚡ ✦', '#fde047', 23);
      this.screenFlash('#facc15', 0.2);
      this.shake(8, 0.25);
    }

    _loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.time += dt;
      this._update(dt);
      this._draw();
      requestAnimationFrame(this._loop);
    }

    _update(dt) {
      const isBoss = !!(this.combatRef && this.combatRef.node && (this.combatRef.node.type === 'boss' || this.combatRef.node.type === 'elite'));
      const spdMult = isBoss ? 1.55 : 1.0;

      for (const s of this.stars) {
        s.x -= s.speed * spdMult * dt;
        if (s.x < -0.02) { s.x = 1.02; s.y = Math.random(); }
      }
      if (this.mode !== 'combat') {
        for (const sh of this.ambientShips) {
          sh.x += sh.speed * dt;
          if (sh.x > 1.12) { sh.x = -0.12; sh.y = 0.14 + Math.random() * 0.72; }
        }
      }

      // Update Act-specific ambient cosmic objects
      for (const a of this.asteroids) {
        a.x -= a.speed * spdMult * dt;
        a.rot += a.rotSpd * dt;
        if (a.x < -0.08) { a.x = 1.08; a.y = 0.10 + Math.random() * 0.68; }
      }
      for (const em of this.embers) {
        em.x += em.vx * spdMult * dt;
        em.y += em.vy * spdMult * dt;
        if (em.x < -0.05 || em.y < -0.05) {
          em.x = 0.2 + Math.random() * 0.9;
          em.y = 1.04;
        }
      }
      for (const sh of this.riftShards) {
        sh.x -= sh.speed * spdMult * dt;
        sh.rot += sh.rotSpd * dt;
        if (sh.x < -0.08) { sh.x = 1.08; sh.y = 0.10 + Math.random() * 0.72; }
      }

      // Periodic deep-space shooting stars (meteors)
      this._meteorTimer -= dt;
      if (this._meteorTimer <= 0) {
        this._meteorTimer = 2.6 + Math.random() * 3.4;
        const mCols = { 1: '#7dd3fc', 2: '#fdba74', 3: '#e879f9', 4: '#fde047' };
        this.meteors.push({
          x: 0.35 + Math.random() * 0.65,
          y: Math.random() * 0.35,
          vx: -0.55 - Math.random() * 0.35,
          vy: 0.22 + Math.random() * 0.22,
          life: 0.75,
          maxLife: 0.75,
          color: mCols[this.actTheme] || '#7dd3fc'
        });
      }
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life <= 0) this.meteors.splice(i, 1);
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMag = 0;
      }
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.15);
      if (this.dimAlpha > 0) this.dimAlpha = Math.max(0, this.dimAlpha - dt * 1.45);

      const pa = this.shipAnims.player;
      pa.recoilX *= Math.pow(0.001, dt);
      pa.flash = Math.max(0, pa.flash - dt * 4.5);
      pa.shieldPulse = Math.max(0, pa.shieldPulse - dt * 2.4);
      pa.charge = Math.max(0, pa.charge - dt * 3.2);
      for (const ea of this.shipAnims.enemies.values()) {
        ea.recoilX *= Math.pow(0.001, dt);
        ea.flash = Math.max(0, ea.flash - dt * 4.5);
        ea.shieldPulse = Math.max(0, ea.shieldPulse - dt * 2.4);
        ea.charge = Math.max(0, ea.charge - dt * 3.0);
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.t += dt / pr.duration;
        const t = Math.min(1, pr.t);
        const mt = 1 - t;
        const x = mt * mt * pr.x1 + 2 * mt * t * pr.cx + t * t * pr.x2;
        const y = mt * mt * pr.y1 + 2 * mt * t * pr.cy + t * t * pr.y2;
        pr.trail.push({ x, y });
        if (pr.trail.length > 10) pr.trail.shift();
        this.particles.push({
          x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
          size: 3.5, color: pr.color, life: 0.22, maxLife: 0.22, drag: 0.92, shape: 'dot', gravity: 0
        });
        if (pr.t >= 1) {
          if (pr.onImpact) pr.onImpact();
          this.projectiles.splice(i, 1);
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += (pt.gravity || 0) * dt;
        const d = Math.pow(pt.drag, dt * 60);
        pt.vx *= d;
        pt.vy *= d;
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].life -= dt;
        if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
      }
      for (let i = this.orbitals.length - 1; i >= 0; i--) {
        this.orbitals[i].life -= dt;
        if (this.orbitals[i].life <= 0) this.orbitals.splice(i, 1);
      }
      for (let i = this.vortices.length - 1; i >= 0; i--) {
        this.vortices[i].life -= dt;
        if (this.vortices[i].life <= 0) this.vortices.splice(i, 1);
      }
      for (let i = this.sigils.length - 1; i >= 0; i--) {
        this.sigils[i].life -= dt;
        if (this.sigils[i].life <= 0) this.sigils.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        const p = 1 - r.life / r.maxLife;
        r.r = 10 + (r.maxR - 10) * (1 - Math.pow(1 - p, 3));
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.shieldWaves.length - 1; i >= 0; i--) {
        const sw = this.shieldWaves[i];
        sw.t += dt / sw.duration;
        if (sw.t >= 1) this.shieldWaves.splice(i, 1);
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      for (let i = this.constellations.length - 1; i >= 0; i--) {
        this.constellations[i].life -= dt;
        if (this.constellations[i].life <= 0) this.constellations.splice(i, 1);
      }
      for (let i = this.solarFlares.length - 1; i >= 0; i--) {
        this.solarFlares[i].life -= dt;
        if (this.solarFlares[i].life <= 0) this.solarFlares.splice(i, 1);
      }
      for (let i = this.chronoRipples.length - 1; i >= 0; i--) {
        this.chronoRipples[i].life -= dt;
        if (this.chronoRipples[i].life <= 0) this.chronoRipples.splice(i, 1);
      }
      for (let i = this.execCuts.length - 1; i >= 0; i--) {
        this.execCuts[i].life -= dt;
        if (this.execCuts[i].life <= 0) this.execCuts.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) { this.floatTexts.splice(i, 1); continue; }
        ft.y += ft.vy * dt;
        ft.vy *= Math.pow(0.18, dt);
      }
    }

    _draw() {
      // Auto-sync canvas pixel size if mobile WebView viewport shifted silently
      const cw = Math.round(this.canvas.clientWidth || window.innerWidth || this.w);
      const ch = Math.round(this.canvas.clientHeight || window.innerHeight || this.h);
      if (Math.abs(cw - this.w) > 2 || Math.abs(ch - this.h) > 2) {
        this.resize();
      }

      const ctx = this.ctx;
      const w = this.w, h = this.h;

      // CRITICAL ANDROID WECHAT / SKIA FIX:
      // Hard-reset Canvas transform & clear the FULL physical backing buffer every frame!
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#03050d';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Act-themed deep cosmic sky gradient
      const bg = ctx.createRadialGradient(w * 0.55, h * 0.28, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.92);
      if (this.actTheme === 2) {
        bg.addColorStop(0, '#36131c'); bg.addColorStop(0.45, '#1a0810'); bg.addColorStop(1, '#070208');
      } else if (this.actTheme === 3) {
        bg.addColorStop(0, '#281147'); bg.addColorStop(0.48, '#110726'); bg.addColorStop(1, '#04020e');
      } else if (this.actTheme === 4) {
        bg.addColorStop(0, '#3b0b1c'); bg.addColorStop(0.44, '#180515'); bg.addColorStop(1, '#040108');
      } else {
        bg.addColorStop(0, '#12244a'); bg.addColorStop(0.48, '#081026'); bg.addColorStop(1, '#03050e');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      if (this.shakeTime > 0) {
        const m = this.shakeMag * (this.shakeTime / 0.25);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }

      // Soft drifting cosmic nebulae clouds
      for (const n of this.nebulae) {
        const cx = (n.x + Math.sin(this.time * 0.14 + n.phase) * 0.035) * w;
        const cy = (n.y + Math.cos(this.time * 0.12 + n.phase) * 0.028) * h;
        const r = n.rx * Math.max(w, h);
        const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grd.addColorStop(0, n.color);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
      }

      // Starfield
      for (const s of this.stars) {
        const tw = 0.5 + 0.5 * Math.sin(this.time * 2.2 + s.twinkle);
        ctx.globalAlpha = tw;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Shooting stars (meteors)
      for (const m of this.meteors) {
        const p = m.life / m.maxLife;
        const x = m.x * w, y = m.y * h;
        const tx = x - m.vx * w * 0.11, ty = y - m.vy * h * 0.11;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p * 1.4) * 0.72;
        const mg = ctx.createLinearGradient(x, y, tx, ty);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.3, m.color);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.restore();
      }

      // === 4 DISTINCT ANIMATED ACT COSMIC VISTAS ===
      this._drawActVista(ctx, w, h);

      if (this.mode !== 'combat') {
        this._drawAmbientShips(ctx, w, h);
      } else {
        this._drawTacticalGrid(ctx, w, h);
        this._drawBossVignette(ctx, w, h);
        if (this.dimAlpha > 0.005) {
          ctx.save();
          ctx.globalAlpha = this.dimAlpha;
          ctx.fillStyle = '#02030a';
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        this._drawChronoRipples(ctx);
        this._drawConstellations(ctx);
        this._drawSigils(ctx);
        this._drawAfterimages(ctx);
        this._drawCombatEntities(ctx);
      }

      this._drawOrbitals(ctx);
      this._drawVortices(ctx);
      this._drawSolarFlares(ctx);
      this._drawShieldWaves(ctx);
      this._drawBeams(ctx);
      this._drawLightnings(ctx);
      this._drawProjectiles(ctx);
      this._drawRings(ctx);
      this._drawSlashes(ctx);
      this._drawExecCuts(ctx);
      this._drawParticles(ctx);
      this._drawAimArc(ctx);
      this._drawFloatTexts(ctx);

      ctx.restore();

      if (this.flashAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    // === 4 DISTINCT ANIMATED DEEP-SPACE ENVIRONMENTS ===
    _drawActVista(ctx, w, h) {
      const minDim = Math.min(w, h);
      const isMob = this.isMobilePortrait();

      if (this.actTheme === 2) {
        // ACT 2: BLAZING RED GIANT SUN + SOLAR CORONA FLARES + RISING MOLTEN EMBERS
        const sx = isMob ? w * 0.78 : w * 0.76;
        const sy = isMob ? h * 0.24 : h * 0.28;
        const sr = minDim * (isMob ? 0.22 : 0.19);
        ctx.save();
        // Outer solar corona halo
        const corona = ctx.createRadialGradient(sx, sy, sr * 0.75, sx, sy, sr * 2.5);
        corona.addColorStop(0, 'rgba(253, 224, 71, 0.38)');
        corona.addColorStop(0.35, 'rgba(251, 146, 60, 0.22)');
        corona.addColorStop(0.7, 'rgba(225, 29, 72, 0.09)');
        corona.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = corona;
        ctx.beginPath(); ctx.arc(sx, sy, sr * 2.5, 0, Math.PI * 2); ctx.fill();

        // Animated solar prominence arcs looping from sun surface
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.34)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const ang = this.time * 0.16 + i * 1.57;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(sr * 0.92, 0, sr * 0.34, sr * 0.18 + Math.sin(this.time * 2 + i) * 5, 0, -1.2, 1.2);
          ctx.stroke();
          ctx.restore();
        }

        // Blazing star sphere
        const sunG = ctx.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.1, sx, sy, sr);
        sunG.addColorStop(0, '#fef08a');
        sunG.addColorStop(0.42, '#fb923c');
        sunG.addColorStop(0.82, '#dc2626');
        sunG.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = sunG;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

        // Rising glowing molten embers across the battlefield
        for (const em of this.embers) {
          const pulse = 0.45 + 0.55 * Math.sin(this.time * 4 + em.phase);
          ctx.globalAlpha = pulse * 0.72;
          ctx.fillStyle = em.gold ? '#fde047' : '#fb923c';
          ctx.beginPath();
          ctx.arc(em.x * w, em.y * h, em.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (this.actTheme === 3) {
        // ACT 3: SUPERMASSIVE PURPLE BLACK HOLE + WARPED ACCRETION DISK + RIFT SHARDS
        const bx = isMob ? w * 0.52 : w * 0.54;
        const by = isMob ? h * 0.28 : h * 0.30;
        const br = minDim * (isMob ? 0.13 : 0.12);
        ctx.save();
        // Relativistic polar jets
        const jetG = ctx.createLinearGradient(bx, by - br * 3.8, bx, by + br * 3.8);
        jetG.addColorStop(0, 'rgba(168,85,247,0)');
        jetG.addColorStop(0.5, 'rgba(232,121,249,0.22)');
        jetG.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-0.24);
        ctx.fillStyle = jetG;
        ctx.fillRect(-br * 0.22, -br * 3.8, br * 0.44, br * 7.6);

        // Gravitational lensing outer aura
        const lens = ctx.createRadialGradient(0, 0, br * 0.9, 0, 0, br * 3.2);
        lens.addColorStop(0, 'rgba(232, 121, 249, 0.45)');
        lens.addColorStop(0.38, 'rgba(139, 92, 246, 0.22)');
        lens.addColorStop(0.75, 'rgba(56, 189, 248, 0.08)');
        lens.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lens;
        ctx.beginPath(); ctx.arc(0, 0, br * 3.2, 0, Math.PI * 2); ctx.fill();

        // Back half of swirling accretion disk
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
        ctx.lineWidth = br * 0.24;
        ctx.beginPath(); ctx.ellipse(0, 0, br * 2.35, br * 0.52, 0, Math.PI, Math.PI * 2); ctx.stroke();

        // Pitch-black Event Horizon + thin photon ring
        ctx.fillStyle = '#030109';
        ctx.beginPath(); ctx.arc(0, 0, br, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, br * 1.04, 0, Math.PI * 2); ctx.stroke();

        // Front bright accretion disk sweep
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
        ctx.lineWidth = br * 0.22;
        ctx.beginPath(); ctx.ellipse(0, 0, br * 2.35, br * 0.52, 0, 0, Math.PI); ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, br * 1.85, br * 0.40, 0, 0.15, Math.PI - 0.15); ctx.stroke();
        ctx.restore();

        // Floating fractured violet rift crystal shards
        for (const sh of this.riftShards) {
          ctx.save();
          ctx.translate(sh.x * w, sh.y * h + Math.sin(this.time * 1.5 + sh.phase) * 6);
          ctx.rotate(sh.rot);
          ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sh.len, 0); ctx.lineTo(0, -sh.wid); ctx.lineTo(-sh.len, 0); ctx.lineTo(0, sh.wid);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        return;
      }

      if (this.actTheme === 4) {
        // ACT 4 FINAL SHOWDOWN: OMEGA GOLDEN-CRIMSON ASTRAL STAR-GATE & SUPERNOVA STORM
        const gx = w * 0.52;
        const gy = isMob ? h * 0.34 : h * 0.38;
        const gr = minDim * (isMob ? 0.36 : 0.34);
        ctx.save();
        // Radiating golden-crimson divine light shafts
        const glow = ctx.createRadialGradient(gx, gy, gr * 0.1, gx, gy, gr * 1.9);
        glow.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
        glow.addColorStop(0.45, 'rgba(244, 63, 94, 0.18)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(gx, gy, gr * 1.9, 0, Math.PI * 2); ctx.fill();

        // Counter-rotating concentric Omega Star-Gate megastructure rings
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(this.time * 0.14);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.lineWidth = 4;
        ctx.setLineDash([28, 14]);
        ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        ctx.rotate(-this.time * 0.32);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.50)';
        ctx.lineWidth = 3;
        ctx.setLineDash([16, 10]);
        ctx.beginPath(); ctx.arc(0, 0, gr * 0.76, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        // Inner sacred omega octagon gate
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const px = Math.cos(a) * gr * 0.52, py = Math.sin(a) * gr * 0.52;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
        ctx.restore();

        // Golden-crimson cosmic storm sparks
        for (const em of this.embers) {
          const pulse = 0.4 + 0.6 * Math.sin(this.time * 5 + em.phase);
          ctx.globalAlpha = pulse * 0.78;
          ctx.fillStyle = em.gold ? '#fde047' : '#fb7185';
          ctx.beginPath();
          ctx.arc(em.x * w, em.y * h, em.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      // ACT 1 (DEFAULT): GIANT RINGED AZURE GAS PLANET + PARALLAX ASTEROID BELT!
      const px = isMob ? w * 0.76 : w * 0.74;
      const py = isMob ? h * 0.25 : h * 0.27;
      const pr = minDim * (isMob ? 0.19 : 0.17);
      ctx.save();

      // Atmospheric halo behind planet
      const atm = ctx.createRadialGradient(px, py, pr * 0.85, px, py, pr * 1.9);
      atm.addColorStop(0, 'rgba(56, 189, 248, 0.30)');
      atm.addColorStop(0.5, 'rgba(99, 102, 241, 0.12)');
      atm.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = atm;
      ctx.beginPath(); ctx.arc(px, py, pr * 1.9, 0, Math.PI * 2); ctx.fill();

      // Back half of tilted planetary ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.28);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
      ctx.lineWidth = pr * 0.16;
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 2.05, pr * 0.42, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Shaded Gas Planet Sphere (lit from upper-left)
      const plG = ctx.createRadialGradient(px - pr * 0.38, py - pr * 0.36, pr * 0.08, px, py, pr);
      plG.addColorStop(0, '#7dd3fc');
      plG.addColorStop(0.32, '#1d4ed8');
      plG.addColorStop(0.72, '#0f172a');
      plG.addColorStop(1, '#020617');
      ctx.fillStyle = plG;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();

      // Subtle atmospheric crescent rim light
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, pr, Math.PI * 0.85, Math.PI * 1.72); ctx.stroke();

      // Front half of tilted planetary ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.28);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = pr * 0.15;
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 2.05, pr * 0.42, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.72, pr * 0.34, 0, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.restore();

      // Drifting parallax asteroid belt silhouettes
      for (const a of this.asteroids) {
        ctx.save();
        ctx.translate(a.x * w, a.y * h);
        ctx.rotate(a.rot);
        ctx.globalAlpha = a.depth * 0.55;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          const vx = Math.cos(v.a) * a.size * v.r;
          const vy = Math.sin(v.a) * a.size * v.r;
          if (idx === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        });
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawBossVignette(ctx, w, h) {
      const node = this.combatRef && this.combatRef.node;
      if (!node || (node.type !== 'boss' && node.type !== 'elite')) return;
      const isBoss = node.type === 'boss';
      const pulse = 0.14 + 0.08 * Math.sin(this.time * 3.0);
      const col = isBoss ? `rgba(244, 63, 94, ${pulse.toFixed(3)})` : `rgba(250, 204, 21, ${(pulse * 0.7).toFixed(3)})`;
      ctx.save();
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.25, w * 0.5, h * 0.45, Math.max(w, h) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, col);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    _drawAmbientShips(ctx, w, h) {
      for (const sh of this.ambientShips) {
        const x = sh.x * w, y = sh.y * h + Math.sin(this.time * 1.4 + sh.x * 6) * 4;
        ctx.save();
        ctx.globalAlpha = 0.20;
        const g = ctx.createLinearGradient(x + 28, y, x - 95, y);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.25, sh.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 22, y); ctx.lineTo(x - 95, y); ctx.stroke();
        ctx.restore();
      }
    }

    _drawTacticalGrid(ctx, w, h) {
      const horizonY = h * 0.55;
      const gridCols = {
        1: 'rgba(56, 189, 248, 0.09)',
        2: 'rgba(251, 146, 60, 0.10)',
        3: 'rgba(192, 132, 252, 0.10)',
        4: 'rgba(250, 204, 21, 0.10)'
      };
      ctx.save();
      ctx.strokeStyle = gridCols[this.actTheme] || gridCols[1];
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const y = horizonY + Math.pow(t, 1.8) * (h * 0.45);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * (w * 0.06), horizonY);
        ctx.lineTo(w * 0.5 + i * (w * 0.19), h);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawCombatEntities(ctx) {
      const combat = this.combatRef;
      if (!combat) return;

      const pa = this.getPlayerAnchor();
      const pAnim = this.shipAnims.player;
      const hoverY = Math.sin(this.time * 2.4) * 6;
      this._drawPlayerShip(ctx, pa.x + pAnim.recoilX, pa.y + hoverY, combat.player, combat.ship, pAnim, combat);

      // NEXUS & DRONE ARMY: Up to 8 sleek orbital glowing wingman drones in dual ellipses!
      const drones = this.getDronePositions();
      const msc = this.getShipScale();
      for (const d of drones) {
        ctx.save();
        ctx.translate(d.x, d.y);
        // Subtle thruster trail
        const tg = ctx.createLinearGradient(-16 * msc, 0, 4 * msc, 0);
        tg.addColorStop(0, 'rgba(52, 211, 153, 0)');
        tg.addColorStop(1, 'rgba(110, 231, 183, 0.75)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = 3 * msc;
        ctx.beginPath(); ctx.moveTo(-16 * msc, 0); ctx.lineTo(-4 * msc, 0); ctx.stroke();

        // Sleek geometric floating cannon pod
        ctx.fillStyle = d.outer ? '#6ee7b7' : '#34d399';
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 12;
        const ds = Math.max(0.65, msc);
        ctx.beginPath();
        ctx.moveTo(12 * ds, 0);
        ctx.lineTo(-4 * ds, -6.5 * ds);
        ctx.lineTo(-8 * ds, -3 * ds);
        ctx.lineTo(-5 * ds, 0);
        ctx.lineTo(-8 * ds, 3 * ds);
        ctx.lineTo(-4 * ds, 6.5 * ds);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(2 * ds, 0, 2.2 * ds, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      combat.enemies.forEach((enemy, idx) => {
        if (enemy.hp <= 0) return;
        const ea = this.getEnemyAnchor(idx, combat.enemies.length);
        const eAnim = this._enemyAnim(enemy.uid);
        const ey = Math.sin(this.time * 2.1 + idx * 1.9) * 7;
        const isLocked = this.aimState && this.aimState.lockedEnemyIdx === idx;
        this._drawEnemyShip(ctx, ea.x + eAnim.recoilX, ea.y + ey, enemy, eAnim, isLocked);
      });
    }

    _drawPlayerShip(ctx, x, y, player, ship, anim, combat = null) {
      const msc = this.getShipScale();
      ctx.save();
      ctx.translate(x, y);

      const haloR = 115 * msc;
      const halo = ctx.createRadialGradient(0, 6 * msc, 8 * msc, 0, 6 * msc, haloR);
      halo.addColorStop(0, ship.color + '44');
      halo.addColorStop(0.55, ship.accent + '18');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 6 * msc, haloR, 0, Math.PI * 2); ctx.fill();

      // === PERSISTENT CLASS SIGNATURE AURAS ===
      if (ship.id === 'aegis' && combat) {
        // AEGIS: Orbiting Star-Combo Constellation Ring that lights up per card played!
        const combo = Math.min(4, combat.cardsPlayedThisTurn || 0);
        const resonated = !!combat.resonanceTriggeredThisTurn;
        if (combo > 0 || resonated) {
          ctx.save();
          const orbitR = 96 * msc;
          ctx.strokeStyle = resonated ? 'rgba(253,224,71,0.58)' : 'rgba(56,189,248,0.34)';
          ctx.lineWidth = resonated ? 2.4 : 1.5;
          ctx.setLineDash([7, 6]);
          ctx.beginPath(); ctx.arc(0, 0, orbitR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          const nodes = [];
          for (let i = 0; i < Math.max(combo, resonated ? 4 : 0); i++) {
            const a = this.time * (resonated ? 2.2 : 1.25) + (i * Math.PI * 2) / 4;
            const nx = Math.cos(a) * orbitR;
            const ny = Math.sin(a) * orbitR * 0.56;
            nodes.push({ x: nx, y: ny });
            ctx.fillStyle = resonated ? '#fde047' : '#7dd3fc';
            ctx.shadowColor = resonated ? '#facc15' : '#38bdf8';
            ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(nx, ny, (resonated ? 5 : 4) * msc, 0, Math.PI * 2); ctx.fill();
          }
          if (nodes.length >= 2) {
            ctx.strokeStyle = resonated ? 'rgba(253,224,71,0.55)' : 'rgba(125,211,252,0.42)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            nodes.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
            if (nodes.length >= 3) ctx.closePath();
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (ship.id === 'helios') {
        // HELIOS: Blazing Solar Corona Engine Heat Ring
        ctx.save();
        const str = player.status.strength || 0;
        const heatR = (84 + Math.min(20, str * 4)) * msc;
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.28 + Math.sin(this.time * 5) * 0.14})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 10]);
        ctx.rotate(-this.time * 0.9);
        ctx.beginPath(); ctx.arc(0, 0, heatR, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (ship.id === 'spectre' && ((player.status.nextAtkBonus || 0) > 0 || (player.status.markAmp || 0) > 0)) {
        // SPECTRE: Optical Stealth Neon Phase Shimmer
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.rotate(this.time * 1.8);
        const rr = 88 * msc;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, rr, i * 2.1, i * 2.1 + 0.95);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ship.id === 'nexus') {
        // NEXUS: Twin Psionic Star-Gate Gyro Rings
        ctx.save();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 0, 96 * msc, 38 * msc, 0.22, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
        ctx.beginPath(); ctx.ellipse(0, 0, 88 * msc, 34 * msc, -0.24, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      if ((player.status.strength || 0) > 0 || (player.status.doubleAtk || 0) > 0) {
        ctx.save();
        ctx.strokeStyle = (player.status.doubleAtk || 0) > 0 ? 'rgba(232,121,249,0.7)' : 'rgba(251,146,60,0.58)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 6]);
        ctx.rotate(this.time * 1.1);
        ctx.beginPath(); ctx.arc(0, 0, 82 * msc, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      this._loadSprite(ship.id);
      const sprite = this.shipSprites[ship.id];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const drawW = 236 * msc;
        const drawH = drawW * (sprite.naturalHeight / sprite.naturalWidth);
        ctx.save();
        ctx.rotate(Math.sin(this.time * 1.7) * 0.028 + anim.recoilX * 0.0035);
        ctx.shadowColor = anim.flash > 0.15 ? '#ffffff' : ship.color;
        ctx.shadowBlur = anim.flash > 0.15 ? 24 : 14;
        // ZERO ctx.filter! Safe across ALL Android WeChat / iOS / Desktop GPUs!
        ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = ship.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(58 * msc, 0); ctx.lineTo(-34 * msc, -32 * msc); ctx.lineTo(-20 * msc, 0); ctx.lineTo(-34 * msc, 32 * msc);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      // GPU-safe radial hit flash (replaces buggy ctx.filter!)
      if (anim.flash > 0.08) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, anim.flash * 0.8);
        const fg = ctx.createRadialGradient(0, 0, 6 * msc, 0, 0, 92 * msc);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.5, 'rgba(244, 63, 94, 0.55)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(0, 0, 92 * msc, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (anim.charge > 0.05) {
        ctx.save();
        const cx = 84 * msc, cy = 4 * msc;
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38 * msc * anim.charge);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.45, anim.chargeColor);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(cx, cy, 38 * msc * anim.charge, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (player.block > 0 || anim.shieldPulse > 0.05) {
        const pulse = 1 + anim.shieldPulse * 0.12;
        const isBastion = ship.id === 'bastion';
        const shieldCol = isBastion ? '#2dd4bf' : (ship.id === 'helios' ? '#fb923c' : (ship.id === 'spectre' ? '#e879f9' : (ship.id === 'nexus' ? '#34d399' : '#38bdf8')));
        ctx.save();
        ctx.scale(pulse, pulse);
        ctx.strokeStyle = shieldCol;
        ctx.shadowColor = shieldCol;
        ctx.shadowBlur = isBastion ? 20 : 14;
        ctx.lineWidth = (isBastion ? 2.8 : 2.2) + anim.shieldPulse * 1.8;
        ctx.fillStyle = shieldCol + (isBastion ? '22' : '18');
        this._traceHex(ctx, 4 * msc, 0, (isBastion ? 94 : 88) * msc, this.time * 0.22);
        ctx.fill();
        ctx.stroke();

        // Bastion Double Hex Fortress Lattice
        if (isBastion) {
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.65;
          this._traceHex(ctx, 4 * msc, 0, 76 * msc, -this.time * 0.32);
          ctx.stroke();
        }

        // Electric Thorns Spikes orbiting shield when player has thorns!
        const thorns = player.status.thorns || 0;
        if (thorns > 0) {
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 10;
          const spR = 98 * msc;
          for (let i = 0; i < 6; i++) {
            const a = this.time * 1.3 + (i * Math.PI) / 3;
            ctx.save();
            ctx.translate(4 * msc + Math.cos(a) * spR, Math.sin(a) * spR);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(11 * msc, 0);
            ctx.lineTo(-4 * msc, -4.5 * msc);
            ctx.lineTo(-4 * msc, 4.5 * msc);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawEnemyShip(ctx, x, y, enemy, anim, isLocked) {
      const def = enemy.def;
      const sc = def.scale || 1;
      const msc = this.getShipScale();
      ctx.save();
      ctx.translate(x, y);

      if (isLocked) {
        ctx.save();
        ctx.rotate(this.time * 2.4);
        ctx.strokeStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.6;
        const rr = 82 * sc * msc;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, rr, i * Math.PI / 2 + 0.18, i * Math.PI / 2 + 0.96);
          ctx.stroke();
        }
        ctx.restore();
      }

      const haloR = (def.boss ? 160 : 96) * sc * msc;
      const halo = ctx.createRadialGradient(0, 4 * msc, 10 * msc, 0, 4 * msc, haloR);
      halo.addColorStop(0, ((enemy.status.burn || 0) > 0 ? '#fb923c' : def.color) + '40');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 4 * msc, haloR, 0, Math.PI * 2); ctx.fill();

      if (anim.charge > 0.05) {
        ctx.save();
        const cg = ctx.createRadialGradient(-24 * sc * msc, 0, 6, -24 * sc * msc, 0, 88 * sc * msc * anim.charge);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.4, anim.chargeColor);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.72 * anim.charge;
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(-24 * sc * msc, 0, 88 * sc * msc * anim.charge, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      const spriteKey = def.sprite || enemy.id;
      this._loadSprite(spriteKey);
      const sprite = this.shipSprites[spriteKey];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const baseW = (def.ultimateBoss ? 350 : (def.boss ? 320 : (def.elite ? 248 : 196))) * msc;
        const drawW = baseW * (def.boss ? 1 : Math.min(1.15, Math.max(0.82, sc)));
        const drawH = drawW * (sprite.naturalHeight / sprite.naturalWidth);
        ctx.save();
        ctx.rotate(Math.sin(this.time * 1.5 + enemy.uid) * 0.025 + anim.recoilX * 0.0035);
        ctx.shadowColor = anim.flash > 0.15 ? '#ffffff' : def.color;
        ctx.shadowBlur = def.boss ? 20 : 12;
        // ZERO ctx.filter! Safe across ALL Android WeChat / iOS / Desktop GPUs!
        ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, 34 * sc * msc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // GPU-safe radial hit flash (replaces buggy ctx.filter!)
      if (anim.flash > 0.08) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.88, anim.flash * 0.85);
        const fr = (def.boss ? 128 : 82) * sc * msc;
        const fg = ctx.createRadialGradient(0, 0, 6 * msc, 0, 0, fr);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.48, 'rgba(254, 240, 138, 0.55)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(0, 0, fr, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (enemy.block > 0 || anim.shieldPulse > 0.05) {
        const sr = (def.boss ? 118 : 74) * (def.boss ? 1 : sc) * msc * (1 + anim.shieldPulse * 0.12);
        ctx.strokeStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.2;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
        this._traceHex(ctx, 0, 0, sr, -this.time * 0.28);
        ctx.fill();
        ctx.stroke();
      }

      // HELIOS PERSISTENT BURN FLAMES on burning enemies
      const burnLv = enemy.status.burn || 0;
      if (burnLv > 0) {
        ctx.save();
        const flameCnt = Math.min(7, 2 + Math.ceil(burnLv / 3));
        const rad = (def.boss ? 84 : 46) * sc * msc;
        for (let i = 0; i < flameCnt; i++) {
          const ph = (this.time * 2.2 + i * 1.37) % 1;
          const fx = Math.sin(i * 2.4 + this.time * 3) * rad * 0.65;
          const fy = rad * 0.35 - ph * rad * 1.25;
          const fr = (1 - ph) * (6 + Math.min(5, burnLv * 0.4)) * msc;
          ctx.globalAlpha = (1 - ph) * 0.85;
          ctx.fillStyle = ph < 0.35 ? '#fef08a' : (ph < 0.7 ? '#fb923c' : '#ef4444');
          ctx.beginPath(); ctx.arc(fx, fy, Math.max(1.5, fr), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // SPECTRE PERSISTENT SNIPER MARK RETICLE on marked enemies
      const markLv = enemy.status.mark || 0;
      if (markLv > 0) {
        ctx.save();
        const mr = (def.boss ? 72 : 46) * sc * msc * (0.94 + Math.sin(this.time * 5.2) * 0.06);
        const mkCol = markLv >= 6 ? '#f43f5e' : '#e879f9';
        ctx.strokeStyle = mkCol;
        ctx.shadowColor = mkCol;
        ctx.shadowBlur = 12;
        ctx.lineWidth = markLv >= 6 ? 2.6 : 1.9;
        ctx.rotate(-this.time * 1.15);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(0, 0, mr, a - 0.36, a + 0.36);
          ctx.stroke();
          // Crosshair tick inward
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (mr + 8 * msc), Math.sin(a) * (mr + 8 * msc));
          ctx.lineTo(Math.cos(a) * (mr - 9 * msc), Math.sin(a) * (mr - 9 * msc));
          ctx.stroke();
        }
        ctx.fillStyle = mkCol;
        ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.arc(0, 0, 3.2 * msc, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _traceHex(ctx, cx, cy, r, rot = 0) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = rot + (i * Math.PI) / 3;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    _drawSigils(ctx) {
      for (const sg of this.sigils) {
        const p = 1 - sg.life / sg.maxLife;
        const alpha = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
        ctx.save();
        ctx.translate(sg.x, sg.y);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = sg.color;
        ctx.shadowColor = sg.color;
        ctx.shadowBlur = 14;
        if (sg.kind === 'shield') {
          ctx.lineWidth = 2.6;
          this._traceHex(ctx, 0, 0, 56 + p * 34, p * 0.8);
          ctx.stroke();
          this._traceHex(ctx, 0, 0, 44 + p * 22, -p * 1.1);
          ctx.stroke();
        } else if (sg.kind === 'power' || sg.kind === 'warp') {
          const grad = ctx.createLinearGradient(0, 70, 0, -140);
          grad.addColorStop(0, sg.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.globalAlpha = alpha * 0.24;
          ctx.fillRect(-42, -130, 84, 195);
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.ellipse(0, 44 - p * 80, 62, 18, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 20 - p * 110, 44, 12, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (sg.kind === 'heal') {
          ctx.lineWidth = 2.5;
          for (let i = 0; i < 2; i++) {
            const ang = p * Math.PI * 3 + i * Math.PI;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 44, 30 - p * 90, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#6ee7b7';
            ctx.fill();
          }
          ctx.beginPath(); ctx.ellipse(0, 35 - p * 75, 52, 15, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawOrbitals(ctx) {
      for (const ob of this.orbitals) {
        const p = 1 - ob.life / ob.maxLife;
        const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
        const wBeam = (1 - p * 0.5) * 38;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.shadowColor = ob.color;
        ctx.shadowBlur = 20;
        ctx.fillStyle = ob.color;
        ctx.fillRect(ob.x - wBeam * 0.5, 0, wBeam, ob.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ob.x - wBeam * 0.22, 0, wBeam * 0.44, ob.y);
        ctx.beginPath();
        ctx.ellipse(ob.x, ob.y, wBeam * 1.4, wBeam * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.restore();
      }
    }

    _drawVortices(ctx) {
      for (const v of this.vortices) {
        const p = 1 - v.life / v.maxLife;
        const alpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
        const rad = p < 0.6 ? 12 + (p / 0.6) * 68 : 80 * (1 - (p - 0.6) / 0.4);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.rotate(this.time * 6);
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = k === 0 ? '#e879f9' : (k === 1 ? '#38bdf8' : '#a855f7');
          ctx.lineWidth = 3;
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(4, rad * (1.3 - k * 0.22)), Math.max(2, rad * 0.42), k * 1.05, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#03050d';
        ctx.beginPath(); ctx.arc(0, 0, Math.max(3, rad * 0.36), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    _drawBeams(ctx) {
      for (const b of this.beams) {
        const alpha = b.life / b.maxLife;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width * (0.55 + alpha * 0.65);
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, b.width * 0.36 * alpha);
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();

        if (b.helix) {
          const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const t = i / 24;
            const wave = Math.sin(t * 18 - this.time * 32) * (b.width * 0.85) * Math.sin(t * Math.PI);
            const px = b.x1 + dx * t + nx * wave;
            const py = b.y1 + dy * t + ny * wave;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawLightnings(ctx) {
      for (const l of this.lightnings) {
        const alpha = l.life / l.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = l.color;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath();
        l.pts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8 * alpha;
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawProjectiles(ctx) {
      for (const pr of this.projectiles) {
        if (!pr.trail.length) continue;
        ctx.save();
        ctx.strokeStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        ctx.lineCap = 'round';
        for (let i = 1; i < pr.trail.length; i++) {
          ctx.globalAlpha = i / pr.trail.length;
          ctx.lineWidth = (i / pr.trail.length) * pr.radius * 1.4;
          ctx.beginPath();
          ctx.moveTo(pr.trail[i - 1].x, pr.trail[i - 1].y);
          ctx.lineTo(pr.trail[i].x, pr.trail[i].y);
          ctx.stroke();
        }
        const head = pr.trail[pr.trail.length - 1];
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(head.x, head.y, pr.radius, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    _drawRings(ctx) {
      for (const r of this.rings) {
        const alpha = r.life / r.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = r.lineWidth * alpha;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    _drawSlashes(ctx) {
      for (const s of this.slashes) {
        const p = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.scale(s.scale, s.scale);
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 10 * (1 - p);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-66, -30);
        ctx.quadraticCurveTo(0, -8, 68, 32);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * (1 - p);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawParticles(ctx) {
      for (const pt of this.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        if (pt.shape === 'shard') {
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.life * 10);
          ctx.fillRect(-pt.size, -pt.size * 0.45, pt.size * 2, pt.size * 0.9);
        } else {
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    // === 5-CLASS EXCLUSIVE VFX RENDERERS (v12) ===
    _drawShieldWaves(ctx) {
      for (const sw of this.shieldWaves) {
        const t = Math.min(1, sw.t);
        const ease = 1 - Math.pow(1 - t, 2.2);
        const x = sw.x1 + (sw.x2 - sw.x1) * ease;
        const y = sw.y1 + (sw.y2 - sw.y1) * ease;
        const ang = Math.atan2(sw.y2 - sw.y1, sw.x2 - sw.x1);
        const alpha = t < 0.75 ? 1 : (1 - t) / 0.25;
        const r = sw.radius * (0.85 + ease * 0.4);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 22;

        // Curved holographic energy shield wall crescent
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 8 * alpha;
        ctx.beginPath();
        ctx.arc(-r * 0.45, 0, r, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(-r * 0.45, 0, r * 0.96, -Math.PI * 0.33, Math.PI * 0.33);
        ctx.stroke();

        // Trailing hex lattice echoes
        ctx.lineWidth = 2 * alpha;
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha * 0.45;
        ctx.beginPath();
        ctx.arc(-r * 0.75, 0, r * 0.88, -Math.PI * 0.32, Math.PI * 0.32);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawAfterimages(ctx) {
      const msc = this.getShipScale();
      for (const ai of this.afterimages) {
        const a = Math.max(0, ai.life / ai.maxLife);
        ctx.save();
        ctx.translate(ai.x, ai.y);
        ctx.globalAlpha = a * 0.55;
        const sprite = this.shipSprites[ai.shipId];
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          const drawW = 210 * msc * ai.scale;
          const drawH = drawW * (sprite.naturalHeight / sprite.naturalWidth);
          ctx.shadowColor = ai.color;
          ctx.shadowBlur = 18;
          ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        }
        // Stylized speed-streak chevron echo
        ctx.strokeStyle = ai.color;
        ctx.shadowColor = ai.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.6 * a;
        const s = 44 * msc * ai.scale;
        ctx.beginPath();
        ctx.moveTo(s, 0); ctx.lineTo(-s * 0.6, -s * 0.55); ctx.lineTo(-s * 0.2, 0); ctx.lineTo(-s * 0.6, s * 0.55);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawConstellations(ctx) {
      for (const cs of this.constellations) {
        const p = 1 - cs.life / cs.maxLife;
        const alpha = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
        const pts = cs.points;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = cs.color;
        ctx.shadowColor = cs.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.closePath();
        ctx.stroke();
        // Cross diagonals
        ctx.lineWidth = 1.4 * alpha;
        ctx.globalAlpha = Math.max(0, alpha * 0.55);
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 2) % pts.length;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
        // Star vertices
        ctx.globalAlpha = Math.max(0, alpha);
        for (const pt of pts) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 4.5 * alpha + 1.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawSolarFlares(ctx) {
      for (const sf of this.solarFlares) {
        const p = 1 - sf.life / sf.maxLife;
        ctx.save();
        ctx.translate(sf.x, sf.y);
        if (p < 0.25) {
          // Phase 1: Intense fiery implosion ring collapsing inward!
          const ip = p / 0.25;
          const r = sf.maxR * (1.15 - ip * 0.95);
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#fde047';
          ctx.shadowColor = '#fb923c';
          ctx.shadowBlur = 20;
          ctx.lineWidth = 5 * (1 - ip * 0.4);
          ctx.beginPath(); ctx.arc(0, 0, Math.max(4, r), 0, Math.PI * 2); ctx.stroke();
        } else {
          // Phase 2: Supernova Corona Detonation + Solar Prominence Rays
          const ep = (p - 0.25) / 0.75;
          const r = 12 + sf.maxR * (1 - Math.pow(1 - ep, 2.5));
          const alpha = 1 - ep;
          const grd = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
          grd.addColorStop(0, `rgba(255, 255, 240, ${alpha * 0.9})`);
          grd.addColorStop(0.38, `rgba(251, 146, 60, ${alpha * 0.72})`);
          grd.addColorStop(0.75, `rgba(225, 29, 72, ${alpha * 0.35})`);
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

          ctx.strokeStyle = '#fef08a';
          ctx.globalAlpha = alpha * 0.85;
          ctx.lineWidth = 3 * alpha;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + ep * 0.4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
            ctx.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    _drawChronoRipples(ctx) {
      for (const cr of this.chronoRipples) {
        const p = 1 - cr.life / cr.maxLife;
        const alpha = 1 - p;
        const r = 16 + cr.maxR * (1 - Math.pow(1 - p, 2.4));
        ctx.save();
        ctx.translate(cr.x, cr.y);
        ctx.globalAlpha = Math.max(0, alpha * 0.88);
        ctx.strokeStyle = cr.color;
        ctx.shadowColor = cr.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3.2 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

        // Inner hexagonal time-lattice pulse
        ctx.lineWidth = 1.6 * alpha;
        ctx.setLineDash([10, 8]);
        this._traceHex(ctx, 0, 0, r * 0.74, p * 1.2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    _drawExecCuts(ctx) {
      for (const ec of this.execCuts) {
        const p = 1 - ec.life / ec.maxLife;
        const alpha = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
        const halfLen = ec.length * 0.5 * Math.min(1, p * 4.5);
        ctx.save();
        ctx.translate(ec.x, ec.y);
        ctx.rotate(ec.angle);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.shadowColor = ec.color;
        ctx.shadowBlur = 24;

        // Sharp diamond-tapered anime/cinema "Issen" flash blade!
        const thick = (1 - p * 0.65) * 14;
        ctx.fillStyle = ec.color;
        ctx.beginPath();
        ctx.moveTo(-halfLen, 0);
        ctx.quadraticCurveTo(0, -thick, halfLen, 0);
        ctx.quadraticCurveTo(0, thick, -halfLen, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-halfLen * 0.92, 0);
        ctx.quadraticCurveTo(0, -thick * 0.36, halfLen * 0.92, 0);
        ctx.quadraticCurveTo(0, thick * 0.36, -halfLen * 0.92, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    _drawAimArc(ctx) {
      if (!this.aimState) return;
      const { fromX, fromY, toX, toY, color, lockedEnemyIdx } = this.aimState;
      const col = lockedEnemyIdx != null ? '#f43f5e' : (color || '#38bdf8');
      const cx = (fromX + toX) * 0.5;
      const cy = Math.min(fromY, toY) - 115;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3.4;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.time * 85;
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.quadraticCurveTo(cx, cy, toX, toY);
      ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(toY - cy, toX - cx);
      ctx.translate(toX, toY);
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawFloatTexts(ctx) {
      for (const ft of this.floatTexts) {
        const p = 1 - ft.life / ft.maxLife;
        const alpha = p < 0.68 ? 1 : 1 - (p - 0.68) / 0.32;
        const scale = p < 0.14 ? 0.65 + (p / 0.14) * 0.52 : 1.0;
        ctx.save();
        ctx.translate(ft.x, ft.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = `900 ${ft.size}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(3, 7, 18, 0.94)';
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
      }
    }
  }

  AD.CanvasStage = CanvasStage;
})(window.AD = window.AD || {});
