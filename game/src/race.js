// race.js — race state machine: menu, countdown, racing, finished.
// Owns laps, positions, the race clock and the results table.

import { TOTAL_LAPS, TRACK_LEN } from './track.js';
import { Kart } from './kart.js';
import { ItemWorld } from './items.js';

export const STATES = ['menu', 'countdown', 'racing', 'finished'];

export class Race {
  constructor() {
    this.state = 'menu';
    this.karts = [0, 1, 2, 3].map((i) => new Kart(i, i === 0));
    this.items = new ItemWorld();
    this.time = 0;
    this.countdown = 0;
    this.lastCount = 4;
    this.message = '';
    this.messageUntil = 0;
    this.results = [];
    this.resetGrid();
  }

  resetGrid() {
    // Player starts 3rd on the grid (slot 2) so there is something to fight for.
    const order = [1, 2, 0, 3];
    order.forEach((kartIdx, slot) => this.karts[kartIdx].resetToGrid(slot, 4));
    this.items = new ItemWorld();
    this.time = 0;
    this.results = [];
    this.state = 'menu';
  }

  startCountdown() {
    this.state = 'countdown';
    this.countdown = 3.6;
    this.lastCount = 4;
    this.time = 0;
  }

  /** Position (1..4) of a kart by race distance; finished karts sort by time. */
  positionOf(kart) {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.distance - a.distance;
    });
    return sorted.indexOf(kart) + 1;
  }

  positions() {
    return [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.distance - a.distance;
    });
  }

  update(dt, input, sound) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n >= 1 && n <= 3) {
        this.lastCount = n;
        sound.countdown(false);
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        sound.countdown(true);
        this.flash('GO!');
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.time += dt;

    const player = this.karts[0];
    const prevItem = player.item;
    for (const k of this.karts) {
      if (k.finished) continue;
      k.update(dt, this.time, k.isPlayer ? input : null);
      if (!k.finished && k.distance >= TOTAL_LAPS * TRACK_LEN) {
        k.finished = true;
        k.finishTime = this.time;
        if (k.isPlayer) {
          this.flash('FINISH!');
          sound.fanfare();
        }
      }
    }
    if (player.item && !prevItem) sound.pickup();
    this.items.update(dt, this.karts, this.time);

    // The player crossed the line: build the results and stop the race.
    if (player.finished) {
      this.results = this.positions().map((k) => ({
        name: k.name,
        color: k.color,
        time: k.finished ? k.finishTime : this.time + Math.max(0, (TOTAL_LAPS * TRACK_LEN - k.distance) / 380),
        finished: k.finished,
        isPlayer: k.isPlayer,
      }));
      this.state = 'finished';
      return;
    }
    // Safety: if every AI somehow finished first, still end on the player's lap.
    if (this.karts.every((k) => k.finished)) this.state = 'finished';
  }

  flash(text) {
    this.message = text;
    this.messageUntil = this.time + 1.4;
  }

  usePlayerItem(sound) {
    if (this.state !== 'racing') return;
    const cue = this.items.useItem(this.karts[0], this.karts);
    if (cue === 'boost') sound.boost();
    else if (cue === 'missile') sound.blip(660, 0.2, 'sawtooth', 0.08);
    else if (cue === 'oil') sound.blip(300, 0.15, 'triangle', 0.08);
  }

  static formatTime(t) {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  }

  static ordinal(n) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
  }
}
