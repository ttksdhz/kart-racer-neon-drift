// items.js — item boxes, pickups, homing missiles and oil slicks.
// Items create comebacks: a missile spins the kart ahead, oil punishes the
// follower, and a boost rewards a clean drift exit.

import { pointAt } from './track.js';

export const ITEM_TYPES = ['boost', 'missile', 'oil'];
export const ITEM_LABEL = { boost: 'BOOST', missile: 'MISSILE', oil: 'OIL' };
export const ITEM_COLOR = { boost: '#fb923c', missile: '#f87171', oil: '#a78bfa' };

// Item boxes sit on the racing line at these loop distances.
const BOX_SPOTS = [420, 900, 1450, 2100, 2650, 3300, 3850, 4400];

export class ItemBox {
  constructor(progress) {
    const p = pointAt(progress);
    this.x = p.x;
    this.y = p.y;
    this.progress = progress;
    this.active = true;
    this.respawn = 0;
    this.phase = Math.random() * 6.28;
  }
  update(dt) {
    this.phase += dt * 3;
    if (!this.active) {
      this.respawn -= dt;
      if (this.respawn <= 0) this.active = true;
    }
  }
  take() {
    this.active = false;
    this.respawn = 6;
    return ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
  }
}

export class Missile {
  constructor(owner, karts) {
    this.owner = owner;
    this.x = owner.x + Math.cos(owner.angle) * 40;
    this.y = owner.y + Math.sin(owner.angle) * 40;
    this.angle = owner.angle;
    this.speed = 560;
    this.life = 4;
    this.dead = false;
    // Home on the kart furthest ahead of the owner (not the owner).
    let best = null;
    let bestDist = Infinity;
    for (const k of karts) {
      if (k === owner || k.finished) continue;
      const ahead = k.distance - owner.distance;
      if (ahead > -40 && ahead < 900) {
        const d = Math.hypot(k.x - this.x, k.y - this.y);
        if (d < bestDist) {
          bestDist = d;
          best = k;
        }
      }
    }
    this.target = best;
  }
  update(dt) {
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    if (this.target && !this.target.finished) {
      const want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
      let diff = want - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
    }
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
  }
}

export class OilSlick {
  constructor(x, y, owner) {
    this.x = x;
    this.y = y;
    this.owner = owner;
    this.life = 14;
    this.grace = 1.2; // the dropper cannot slip on their own fresh oil
  }
  update(dt) {
    this.life -= dt;
    if (this.grace > 0) this.grace -= dt;
  }
}

export class ItemWorld {
  constructor() {
    this.boxes = BOX_SPOTS.map((p) => new ItemBox(p));
    this.missiles = [];
    this.oils = [];
  }

  update(dt, karts, raceTime) {
    for (const b of this.boxes) b.update(dt);
    // Pickups: a kart with no item that touches a live box gets a random item.
    for (const k of karts) {
      if (k.finished || k.item) continue;
      for (const b of this.boxes) {
        if (!b.active) continue;
        if (Math.hypot(k.x - b.x, k.y - b.y) < 42) {
          k.item = b.take();
          break;
        }
      }
    }
    for (const m of this.missiles) m.update(dt);
    for (const m of this.missiles) {
      if (m.dead) continue;
      for (const k of karts) {
        if (k === m.owner || k.finished) continue;
        if (Math.hypot(k.x - m.x, k.y - m.y) < 34) {
          k.spinOut(1.2);
          m.dead = true;
          break;
        }
      }
    }
    this.missiles = this.missiles.filter((m) => !m.dead);
    for (const o of this.oils) o.update(dt);
    this.oils = this.oils.filter((o) => o.life > 0);
    for (const o of this.oils) {
      if (o.grace > 0) continue;
      for (const k of karts) {
        if (k.finished || k.spin > 0) continue;
        if (Math.hypot(k.x - o.x, k.y - o.y) < 30) {
          k.spinOut(1.0);
          o.life = 0;
          break;
        }
      }
    }
    void raceTime;
  }

  /** Fire the kart's held item. Returns a sound cue name or null. */
  useItem(kart, karts) {
    if (!kart.item) return null;
    const kind = kart.item;
    kart.item = null;
    if (kind === 'boost') {
      kart.boost = Math.max(kart.boost, 1.3);
      return 'boost';
    }
    if (kind === 'missile') {
      this.missiles.push(new Missile(kart, karts));
      return 'missile';
    }
    // oil: drop behind the kart
    this.oils.push(new OilSlick(
      kart.x - Math.cos(kart.angle) * 36,
      kart.y - Math.sin(kart.angle) * 36,
      kart,
    ));
    return 'oil';
  }
}
