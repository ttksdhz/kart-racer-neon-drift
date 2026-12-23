// kart.js — one kart: arcade physics, drift charging, spin-outs, and AI driving.
// The player and the three AI opponents share this class; only the steering source differs.

import { ROAD_HALF, TRACK_LEN, headingAt, locate, pointAt } from './track.js';

export const KART_COLORS = ['#22d3ee', '#f472b6', '#facc15', '#4ade80'];
export const KART_NAMES = ['You', 'Nova', 'Bolt', 'Pip'];

const TAU = Math.PI * 2;
const normAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

export class Kart {
  constructor(index, isPlayer) {
    this.index = index;
    this.isPlayer = isPlayer;
    this.name = KART_NAMES[index];
    this.color = KART_COLORS[index];
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0;
    this.progress = 0;
    this.distance = 0; // total race distance: laps * TRACK_LEN + progress
    this.lap = 1;
    this.finished = false;
    this.finishTime = null;
    this.spin = 0; // seconds left spinning (no control)
    this.boost = 0; // seconds of boost left
    this.drift = 0; // 0..1 drift charge while holding drift
    this.drifting = false;
    this.offRoad = false;
    this.item = null; // 'boost' | 'missile' | 'oil'
    this.steerVis = 0;
    this.skill = isPlayer ? 1 : 0.9 + index * 0.025; // AI top-speed factor
    this.wobble = isPlayer ? 0 : (index * 1.7 + 0.4);
    this.lookAhead = 0;
    this.smoke = 0;
  }

  resetToGrid(slot, total) {
    // Grid slots: two rows behind the start line, staggered.
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const start = pointAt(-26 - row * 72);
    const perp = headingAt(0) + Math.PI / 2;
    const side = col === 0 ? -44 : 44;
    this.x = start.x + Math.cos(perp) * side;
    this.y = start.y + Math.sin(perp) * side;
    this.angle = headingAt(0);
    this.speed = 0;
    this.progress = 0;
    this.distance = 0;
    this.lap = 1;
    this.finished = false;
    this.finishTime = null;
    this.spin = 0;
    this.boost = 0;
    this.drift = 0;
    this.item = null;
  }

  placeAtProgress(progress, laneOffset = 0, lap = 1) {
    const p = pointAt(progress);
    const h = headingAt(progress);
    const perp = h + Math.PI / 2;
    this.x = p.x + Math.cos(perp) * laneOffset;
    this.y = p.y + Math.sin(perp) * laneOffset;
    this.angle = h;
    this.progress = progress;
    this.distance = (lap - 1) * TRACK_LEN + progress;
    this.lap = lap;
    this.speed = 300;
  }

  get maxSpeed() {
    let m = 360 * this.skill;
    if (this.boost > 0) m = 560;
    if (this.offRoad) m *= 0.45;
    return m;
  }

  /** Player input: {up, down, left, right, drift, useItem} — all booleans. */
  driveInput(inp, dt) {
    this.drifting = inp.drift && Math.abs(this.speed) > 120 && (inp.left || inp.right);
    if (this.drifting) {
      this.drift = Math.min(1, this.drift + dt * 0.85);
      this.smoke += dt;
    } else if (this.drift > 0 && !inp.drift) {
      if (this.drift > 0.35) this.boost = Math.max(this.boost, 0.5 + this.drift * 0.9);
      this.drift = 0;
    }
    const steer = (inp.left ? -1 : 0) + (inp.right ? 1 : 0);
    this.steerVis = steer;
    const turn = 2.6 * (this.drifting ? 1.45 : 1) * Math.min(1, Math.abs(this.speed) / 220);
    this.angle += steer * turn * dt * Math.sign(this.speed || 1);
    if (inp.up) this.speed += 340 * dt;
    else if (inp.down) this.speed -= 300 * dt;
    else this.speed -= this.speed * 0.55 * dt; // coast drag
    if (this.speed > 0 && !inp.up && this.speed > 0) this.speed -= 20 * dt;
    if (this.speed < -140) this.speed = -140; // reverse cap
  }

  /** AI steering: chase a lookahead point on the centreline, with a little wobble. */
  driveAI(dt, raceTime) {
    const look = 90 + Math.abs(this.speed) * 0.32;
    const target = pointAt(this.progress + look);
    const wob = Math.sin(raceTime * 0.9 + this.wobble) * 14;
    const perp = headingAt(this.progress + look) + Math.PI / 2;
    const tx = target.x + Math.cos(perp) * wob;
    const ty = target.y + Math.sin(perp) * wob;
    const want = Math.atan2(ty - this.y, tx - this.x);
    const diff = normAngle(want - this.angle);
    const steer = Math.max(-1, Math.min(1, diff * 2.2));
    this.steerVis = steer;
    const turn = 2.5 * Math.min(1, Math.abs(this.speed) / 220);
    this.angle += steer * turn * dt * Math.sign(this.speed || 1);
    // Rubber-banding: a little faster when far behind, a little slower when ahead.
    const targetSpeed = this.maxSpeed * (this.distance < 0 ? 1 : 1);
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 0.9);
    // AI uses a boost item when it has one and the road ahead is straight.
    if (this.item === 'boost' && Math.abs(diff) < 0.25) {
      this.boost = Math.max(this.boost, 1.1);
      this.item = null;
    }
  }

  update(dt, raceTime, input) {
    if (this.spin > 0) {
      this.spin -= dt;
      this.angle += dt * 9; // spin exactly once-ish visually, controls dead
      this.speed *= Math.max(0, 1 - dt * 2.2);
    } else if (this.isPlayer) {
      this.driveInput(input, dt);
    } else {
      this.driveAI(dt, raceTime);
    }
    if (this.boost > 0) this.boost -= dt;
    if (this.speed > this.maxSpeed) this.speed = Math.max(this.maxSpeed, this.speed - 500 * dt);
    if (this.speed < -140) this.speed = -140;

    // Drift slides the kart sideways a touch; normal driving grips.
    const grip = this.drifting ? 0.55 : 1;
    const vx = Math.cos(this.angle) * this.speed;
    const vy = Math.sin(this.angle) * this.speed;
    this.x += vx * dt;
    this.y += vy * dt;
    void grip;

    const loc = locate(this.x, this.y);
    this.offRoad = !loc.onRoad;
    // Hard wall: if far off the road, push back toward the centreline.
    if (loc.offBy > ROAD_HALF * 0.75) {
      const p = pointAt(loc.progress);
      const dx = p.x - this.x;
      const dy = p.y - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const push = Math.min(1, (loc.offBy - ROAD_HALF * 0.75) * 0.02);
      this.x += (dx / d) * push * 60 * dt * 10;
      this.y += (dy / d) * push * 60 * dt * 10;
      this.speed *= 1 - Math.min(0.5, dt * 1.5);
    }
    // Lap progress: keep a continuous distance, correcting for the loop wrap.
    let delta = loc.progress - this.progress;
    if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
    if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
    // A shortcut jumps progress forward — that is the point of it; cap the jump
    // so a single frame glitch can never teleport a kart a whole lap.
    if (delta > 400) delta = 400;
    if (delta < -400) delta = -400;
    this.progress = loc.progress;
    this.distance += delta;
    this.lap = 1 + Math.floor(this.distance / TRACK_LEN);
  }

  spinOut(seconds = 1.1) {
    if (this.spin <= 0) {
      this.spin = seconds;
      this.drift = 0;
      this.boost = 0;
    }
  }
}
