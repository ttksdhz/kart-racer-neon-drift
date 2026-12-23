// render.js — all drawing: neon track, karts, items, particles, HUD, minimap,
// menu, countdown and the results screen. Canvas 2D only, no assets.

import { CENTRE, ROAD_HALF, SHORTCUT, SHORTCUT_HALF, TOTAL_LAPS, WORLD_H, WORLD_W, headingAt, pointAt } from './track.js';
import { ITEM_COLOR, ITEM_LABEL } from './items.js';
import { Race } from './race.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.camera = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
  }

  spawnSmoke(x, y, color) {
    if (this.particles.length > 260) return;
    this.particles.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.6, max: 0.6, r: 7 + Math.random() * 6, color });
  }

  spawnBoostFlame(x, y, angle) {
    if (this.particles.length > 260) return;
    this.particles.push({
      x: x - Math.cos(angle) * 22, y: y - Math.sin(angle) * 22,
      vx: -Math.cos(angle) * 160, vy: -Math.sin(angle) * 160,
      life: 0.35, max: 0.35, r: 6 + Math.random() * 5, color: '#fb923c',
    });
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** Camera follows the player, clamped to the world. */
  follow(player, state) {
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    let tx = player.x;
    let ty = player.y;
    if (state === 'menu') {
      tx = 420;
      ty = 760;
    }
    const zoom = 1;
    this.camera.zoom = zoom;
    this.camera.x = Math.max(vw / 2 / zoom, Math.min(WORLD_W - vw / 2 / zoom, tx));
    this.camera.y = Math.max(vh / 2 / zoom, Math.min(WORLD_H - vh / 2 / zoom, ty));
  }

  tracePath(ctx, pts, close) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    if (close) ctx.closePath();
  }

  drawTrack(ctx, time) {
    // Grass base with a subtle checker mow pattern.
    ctx.fillStyle = '#0d1f14';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#0f2418';
    for (let gy = 0; gy < WORLD_H; gy += 80) {
      for (let gx = 0; gx < WORLD_W; gx += 80) {
        if (((gx + gy) / 80) % 2 === 0) ctx.fillRect(gx, gy, 80, 80);
      }
    }
    // Decorative infield shapes (trees / ponds) — original art, no sprites.
    ctx.fillStyle = '#123524';
    for (const [x, y, r] of [[760, 480, 70], [1050, 430, 46], [620, 330, 40], [1150, 620, 52]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#0e2a3d';
    ctx.beginPath();
    ctx.ellipse(880, 560, 90, 48, 0.4, 0, TAU);
    ctx.fill();

    // Shortcut road (narrow, dashed amber edge) with chevrons.
    const sa = CENTRE[SHORTCUT.from];
    const sb = CENTRE[SHORTCUT.to];
    ctx.strokeStyle = '#3a2b12';
    ctx.lineWidth = SHORTCUT_HALF * 2 + 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sa[0], sa[1]);
    ctx.lineTo(sb[0], sb[1]);
    ctx.stroke();
    ctx.strokeStyle = '#8a6d1f';
    ctx.lineWidth = SHORTCUT_HALF * 2;
    ctx.beginPath();
    ctx.moveTo(sa[0], sa[1]);
    ctx.lineTo(sb[0], sb[1]);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.moveTo(sa[0], sa[1]);
    ctx.lineTo(sb[0], sb[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    const midx = (sa[0] + sb[0]) / 2;
    const midy = (sa[1] + sb[1]) / 2;
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(midx, midy - 8);
    let labelAngle = Math.atan2(sb[1] - sa[1], sb[0] - sa[0]);
    if (labelAngle > Math.PI / 2 || labelAngle < -Math.PI / 2) labelAngle += Math.PI;
    ctx.rotate(labelAngle);
    ctx.fillText('SHORTCUT', 0, 0);
    ctx.restore();

    // Main road: dark asphalt, neon edge glow, dashed centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    ctx.lineWidth = ROAD_HALF * 2 + 8;
    this.tracePath(ctx, CENTRE, true);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#1c2433';
    ctx.lineWidth = ROAD_HALF * 2;
    this.tracePath(ctx, CENTRE, true);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    this.tracePath(ctx, CENTRE, true);
    ctx.stroke();
    ctx.setLineDash([]);

    // Start/finish line: checkered strip across the road at point 0.
    const s0 = CENTRE[0];
    const s1 = CENTRE[1];
    const h = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
    const perp = h + Math.PI / 2;
    ctx.save();
    ctx.translate(s0[0], s0[1]);
    ctx.rotate(h);
    const cell = ROAD_HALF * 2 / 6;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-14 + r * 14, -ROAD_HALF + c * cell, 14, cell);
      }
    }
    ctx.restore();

    // Animated start-line glow while racing.
    if (time > 0) {
      ctx.strokeStyle = `rgba(34,211,238,${0.25 + 0.15 * Math.sin(time * 3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s0[0] + Math.cos(perp) * -ROAD_HALF, s0[1] + Math.sin(perp) * -ROAD_HALF);
      ctx.lineTo(s0[0] + Math.cos(perp) * ROAD_HALF, s0[1] + Math.sin(perp) * ROAD_HALF);
      ctx.stroke();
    }
  }

  drawItemBox(ctx, box) {
    if (!box.active) return;
    const bob = Math.sin(box.phase) * 4;
    const x = box.x;
    const y = box.y + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(box.phase * 0.7) * 0.12);
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(56,189,248,0.9)';
    ctx.fillRect(-15, -15, 30, 30);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }

  drawOil(ctx, oil) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, oil.life / 3);
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 26, 18, 0.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.ellipse(oil.x - 5, oil.y - 3, 12, 7, 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawMissile(ctx, m) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.shadowColor = '#f87171';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(6, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawKart(ctx, kart, time) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle + (kart.spin > 0 ? (1.2 - kart.spin) * 9 : 0));
    ctx.shadowColor = kart.color;
    ctx.shadowBlur = kart.boost > 0 ? 22 : 10;
    // Wheels
    ctx.fillStyle = '#0f172a';
    for (const [wx, wy] of [[-12, -14], [12, -14], [-12, 14], [12, 14]]) {
      ctx.fillRect(wx - 6, wy - 4, 12, 8);
    }
    // Body
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.roundRect(-20, -13, 40, 26, 8);
    ctx.fill();
    // Nose + cockpit
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(10, -8);
    ctx.lineTo(10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2, 0, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#f8fafc' : '#1e293b';
    ctx.beginPath();
    ctx.arc(-2, 0, 4.5, 0, TAU);
    ctx.fill();
    // Drift charge ring
    if (kart.drift > 0.05) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = kart.drift > 0.8 ? '#fb923c' : '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + kart.drift * TAU);
      ctx.stroke();
    }
    ctx.restore();
    // Name tag (world space, unrotated)
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    const label = kart.isPlayer ? 'YOU' : kart.name.toUpperCase();
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(kart.x - w / 2, kart.y - 40, w, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, kart.x, kart.y - 27);
    // Spin stars
    if (kart.spin > 0) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('★ ★ ★', kart.x, kart.y - 48);
    }
    void time;
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (p.life / p.max), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawMinimap(ctx, race) {
    const mw = 210;
    const mh = 132;
    const mx = this.canvas.width - mw - 16;
    const my = 16;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    CENTRE.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(mx + x * sx, my + y * sy) : ctx.lineTo(mx + x * sx, my + y * sy)));
    ctx.closePath();
    ctx.stroke();
    // shortcut on the map
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mx + CENTRE[SHORTCUT.from][0] * sx, my + CENTRE[SHORTCUT.from][1] * sy);
    ctx.lineTo(mx + CENTRE[SHORTCUT.to][0] * sx, my + CENTRE[SHORTCUT.to][1] * sy);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const k of race.karts) {
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(mx + k.x * sx, my + k.y * sy, k.isPlayer ? 5 : 4, 0, TAU);
      ctx.fill();
      if (k.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx + k.x * sx, my + k.y * sy, 7, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawHUD(ctx, race, player) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap + position
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.beginPath();
    ctx.roundRect(16, 16, 220, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.max(1, Math.min(player.lap, TOTAL_LAPS))}/${TOTAL_LAPS}`, 30, 44);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(Race.ordinal(race.positionOf(player)), 30, 70);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText(`TIME ${Race.formatTime(race.time)}`, 130, 68);

    // Bottom-left: speed
    const kmh = Math.round(Math.abs(player.speed) * 0.55);
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.beginPath();
    ctx.roundRect(16, H - 76, 170, 60, 10);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${kmh}`, 30, H - 34);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('km/h', 96, H - 34);
    if (player.offRoad) {
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('OFF ROAD!', 30, H - 56);
    }

    // Bottom-right: item slot + drift meter
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.beginPath();
    ctx.roundRect(W - 216, H - 76, 200, 60, 10);
    ctx.fill();
    if (player.item) {
      ctx.fillStyle = ITEM_COLOR[player.item];
      ctx.beginPath();
      ctx.roundRect(W - 202, H - 64, 52, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ITEM_LABEL[player.item], W - 176, H - 41);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('[E] use item', W - 142, H - 41);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('No item — grab a ? box', W - 202, H - 41);
    }
    // Drift meter
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(W - 202, H - 24, 172, 8);
    ctx.fillStyle = player.drift > 0.8 ? '#fb923c' : '#facc15';
    ctx.fillRect(W - 202, H - 24, 172 * player.drift, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.fillText('DRIFT (hold SPACE)', W - 202, H - 30);
    ctx.textAlign = 'left';

    // Centre flash message
    if (race.message && race.time < race.messageUntil) {
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 24;
      ctx.fillText(race.message, W / 2, H / 2 - 40);
      ctx.shadowBlur = 0;
    }
  }

  drawCountdown(ctx, race) {
    const n = Math.ceil(race.countdown);
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.font = 'bold 120px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = n <= 1 ? '#4ade80' : '#facc15';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 30;
    ctx.fillText(String(Math.max(1, n)), W / 2, H / 2);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('Get ready…', W / 2, H / 2 + 50);
  }

  drawMenu(ctx, race) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 28;
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('NEON DRIFT', W / 2, 150);
    ctx.fillStyle = '#f472b6';
    ctx.shadowColor = '#f472b6';
    ctx.fillText('KARTS', W / 2, 225);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '21px sans-serif';
    ctx.fillText('A top-down kart racer: 3 laps, 4 karts, items, drift boosts — and a hidden shortcut.', W / 2, 268);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('↑ ↓ ← → / WASD — drive      SPACE — drift (release for boost)      E — use item', W / 2, 320);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText('Grab ? boxes for boost, homing missile or oil. First across the line after 3 laps wins.', W / 2, 348);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('▶  PRESS ENTER TO RACE', W / 2, 420);
    // Starting grid list
    ctx.font = 'bold 18px sans-serif';
    race.karts.forEach((k, i) => {
      const y = 480 + i * 30;
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 90, y - 6, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${k.name}${k.isPlayer ? ' (YOU)' : ''}`, W / 2 - 70, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = '14px sans-serif';
    ctx.fillText('Tip: the amber dashed road through the top-left hairpin cuts the lap — if you dare.', W / 2, 640);
  }

  drawResults(ctx, race) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(0, 0, W, H);
    const playerPos = race.results.findIndex((r) => r.isPlayer) + 1;
    const win = playerPos === 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#facc15' : '#22d3ee';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 26;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(win ? '🏆 YOU WIN!' : `FINISH — ${Race.ordinal(playerPos)}`, W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px sans-serif';
    ctx.fillText(win ? 'First across the line after 3 laps. Neon Drift champion!' : 'Race over — see the full standings below.', W / 2, 190);
    // Results table
    const tableW = 560;
    const x0 = W / 2 - tableW / 2;
    const y0 = 240;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, tableW, 64 + race.results.length * 44 + 16, 12);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('POS', x0 + 24, y0 + 32);
    ctx.fillText('DRIVER', x0 + 104, y0 + 32);
    ctx.fillText('TIME', x0 + 380, y0 + 32);
    race.results.forEach((r, i) => {
      const y = y0 + 64 + i * 44;
      ctx.fillStyle = r.isPlayer ? 'rgba(34,211,238,0.18)' : 'transparent';
      ctx.fillRect(x0 + 8, y - 24, tableW - 16, 38);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(Race.ordinal(i + 1), x0 + 24, y);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(x0 + 88, y - 6, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`${r.name}${r.isPlayer ? ' (YOU)' : ''}`, x0 + 104, y);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '19px sans-serif';
      const gap = i === 0 ? Race.formatTime(r.time) : `+${(r.time - race.results[0].time).toFixed(2)}s`;
      ctx.fillText(gap, x0 + 380, y);
    });
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press R to race again', W / 2, y0 + 64 + race.results.length * 44 + 34);
  }

  render(race, time) {
    const ctx = this.ctx;
    const player = race.karts[0];
    this.follow(player, race.state);
    const { x: cx, y: cy, zoom } = this.camera;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, vw, vh);
    ctx.setTransform(zoom, 0, 0, zoom, vw / 2 - cx * zoom, vh / 2 - cy * zoom);
    this.drawTrack(ctx, time);
    for (const o of race.items.oils) this.drawOil(ctx, o);
    for (const b of race.items.boxes) this.drawItemBox(ctx, b);
    for (const m of race.items.missiles) this.drawMissile(ctx, m);
    // Karts sorted so the player draws on top.
    const sorted = [...race.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const k of sorted) this.drawKart(ctx, k, time);
    this.drawParticles(ctx);
    // Screen-space overlays.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (race.state === 'menu') this.drawMenu(ctx, race);
    if (race.state === 'countdown') this.drawCountdown(ctx, race);
    if (race.state === 'racing' || race.state === 'countdown') {
      this.drawHUD(ctx, race, player);
      this.drawMinimap(ctx, race);
    }
    if (race.state === 'finished') this.drawResults(ctx, race);
  }
}
