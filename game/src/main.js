// main.js — bootstrap: input, game loop, and deterministic screenshot staging.
// Open with ?shot=start | play | end to stage the three screenshots.

import { Race } from './race.js';
import { Renderer } from './render.js';
import { Sound } from './sound.js';
import { TOTAL_LAPS, TRACK_LEN, headingAt, pointAt } from './track.js';

const canvas = document.getElementById('game');
const race = new Race();
const renderer = new Renderer(canvas);
const sound = new Sound();

function fitCanvas() {
  canvas.width = 1280;
  canvas.height = 800;
}
fitCanvas();

// ---------------------------------------------------------------- input

const keys = new Set();
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};
let useItemQueued = false;

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  sound.unlock();
  keys.add(e.code);
  if (e.code === 'KeyE') useItemQueued = true;
  if (e.code === 'Enter' && race.state === 'menu') race.startCountdown();
  if (e.code === 'KeyR' && race.state === 'finished') {
    race.resetGrid();
    race.startCountdown();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function readInput() {
  const inp = { up: false, down: false, left: false, right: false, drift: false };
  for (const code of keys) {
    const action = KEYMAP[code];
    if (action) inp[action] = true;
  }
  return inp;
}

// ---------------------------------------------------------------- screenshot staging

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

function stageShot(kind) {
  if (kind === 'start') {
    // Menu with the karts on the grid, track behind.
    race.resetGrid();
    return;
  }
  if (kind === 'play') {
    // Mid-race, lap 2: player 2nd, mid-drift with a charged meter, a missile
    // flying, item boxes and an oil slick on the road.
    race.resetGrid();
    race.state = 'racing';
    race.time = 47.35;
    const spots = [
      { p: 2350, lane: -20 }, // player, 2nd
      { p: 2420, lane: 24 }, // Nova just ahead
      { p: 2210, lane: -30 }, // Bolt
      { p: 1980, lane: 18 }, // Pip
    ];
    race.karts.forEach((k, i) => {
      k.placeAtProgress(spots[i].p, spots[i].lane, 2);
    });
    const player = race.karts[0];
    player.drifting = true;
    player.drift = 0.72;
    player.speed = 380;
    player.item = 'missile';
    player.steerVis = 1;
    race.karts[1].item = 'boost';
    race.karts[2].speed = 330;
    race.items.missiles.push({
      x: player.x + 90, y: player.y - 60, angle: headingAt(2350) + 0.2,
      speed: 560, life: 3, dead: false, target: race.karts[1], owner: player,
      update(dt) {
        this.life -= dt;
        if (this.target) {
          const want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
          let diff = want - this.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
        }
        this.x += Math.cos(this.angle) * this.speed * dt;
        this.y += Math.sin(this.angle) * this.speed * dt;
      },
    });
    // Put an item box right in front of the player for the shot.
    const box = race.items.boxes[0];
    const bp = pointAt(2430);
    box.x = bp.x;
    box.y = bp.y;
    box.active = true;
    renderer.follow(player, 'racing');
    return;
  }
  if (kind === 'end') {
    // Finished: results screen, player 1st.
    race.resetGrid();
    race.state = 'finished';
    race.time = 154.56;
    race.results = [
      { name: 'You', color: '#22d3ee', time: 154.56, finished: true, isPlayer: true },
      { name: 'Nova', color: '#f472b6', time: 156.02, finished: true, isPlayer: false },
      { name: 'Bolt', color: '#facc15', time: 158.44, finished: true, isPlayer: false },
      { name: 'Pip', color: '#4ade80', time: 161.87, finished: true, isPlayer: false },
    ];
    return;
  }
}

if (shot) stageShot(shot);

// ---------------------------------------------------------------- loop

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = readInput();
  if (useItemQueued) {
    race.usePlayerItem(sound);
    useItemQueued = false;
  }
  // Fixed-step update for stable physics.
  acc += dt;
  while (acc >= 1 / 60) {
    acc -= 1 / 60;
    race.update(1 / 60, input, sound);
    renderer.updateParticles(1 / 60);
    // Drift smoke + boost flames from the player.
    const p = race.karts[0];
    if (race.state === 'racing') {
      if (p.drifting && Math.abs(p.speed) > 100) {
        renderer.spawnSmoke(p.x - Math.cos(p.angle) * 18, p.y - Math.sin(p.angle) * 18, '#cbd5e1');
      }
      if (p.boost > 0) renderer.spawnBoostFlame(p.x, p.y, p.angle);
      for (const k of race.karts) {
        if (!k.isPlayer && k.boost > 0) renderer.spawnBoostFlame(k.x, k.y, k.angle);
      }
    }
  }
  const player = race.karts[0];
  sound.engine(race.state === 'racing' ? Math.abs(player.speed) / 640 : 0, player.drifting);
  renderer.render(race, race.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Expose a little for debugging in the console.
window.__race = race;
void TOTAL_LAPS;
void TRACK_LEN;
