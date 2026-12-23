// track.js — the Neon Drift Circuit: centreline, road test, lap progress, shortcut.
// The track is a closed loop of centreline points in a 1600x1000 world. A kart is
// "on road" when it is close to any loop segment or to the shortcut chord.

export const WORLD_W = 1600;
export const WORLD_H = 1000;
export const ROAD_HALF = 72;
export const SHORTCUT_HALF = 44;
export const TOTAL_LAPS = 3;

// Centreline loop, clockwise from the start/finish line (index 0, bottom straight).
export const CENTRE = [
  [300, 820], [560, 832], [830, 816], [1080, 782], [1290, 722],
  [1430, 600], [1470, 430], [1420, 280], [1300, 170], [1100, 130],
  [880, 122], [660, 142], [520, 172], [360, 222], [330, 380],
  [300, 560], [292, 700],
];

// Hidden shortcut: a chord cutting the top-left hairpin, from point 11 to point 14.
// It is narrower than the main road and only counts as road along its own segment.
export const SHORTCUT = { from: 11, to: 14 };

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Cumulative length along the loop at each centreline point.
export const SEG_LEN = [];
export const CUM_LEN = [0];
export let TRACK_LEN = 0;
for (let i = 0; i < CENTRE.length; i++) {
  const a = CENTRE[i];
  const b = CENTRE[(i + 1) % CENTRE.length];
  const len = dist(a[0], a[1], b[0], b[1]);
  SEG_LEN.push(len);
  TRACK_LEN += len;
  CUM_LEN.push(TRACK_LEN);
}

/** Closest point on segment AB to P; returns {x, y, t, d} with t in [0,1]. */
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { x, y, t, d: Math.hypot(px - x, py - y) };
}

/** Point on the centreline at loop distance s (wraps). */
export function pointAt(s) {
  s = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  for (let i = 0; i < CENTRE.length; i++) {
    if (s <= CUM_LEN[i + 1]) {
      const a = CENTRE[i];
      const b = CENTRE[(i + 1) % CENTRE.length];
      const t = SEG_LEN[i] === 0 ? 0 : (s - CUM_LEN[i]) / SEG_LEN[i];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, seg: i, t };
    }
  }
  return { x: CENTRE[0][0], y: CENTRE[0][1], seg: 0, t: 0 };
}

/**
 * Where a kart is on the track: progress along the loop (0..TRACK_LEN), whether it
 * is on the road, and whether it is on the shortcut (which jumps progress ahead).
 */
export function locate(px, py) {
  let best = { d: Infinity, progress: 0, seg: 0 };
  for (let i = 0; i < CENTRE.length; i++) {
    const a = CENTRE[i];
    const b = CENTRE[(i + 1) % CENTRE.length];
    const c = closestOnSegment(px, py, a[0], a[1], b[0], b[1]);
    if (c.d < best.d) {
      best = { d: c.d, progress: CUM_LEN[i] + c.t * SEG_LEN[i], seg: i };
    }
  }
  const a = CENTRE[SHORTCUT.from];
  const b = CENTRE[SHORTCUT.to];
  const sc = closestOnSegment(px, py, a[0], a[1], b[0], b[1]);
  const onShortcut = sc.d <= SHORTCUT_HALF + 14 && sc.d < best.d;
  let progress = best.progress;
  if (onShortcut) {
    const pFrom = CUM_LEN[SHORTCUT.from];
    const pTo = CUM_LEN[SHORTCUT.to];
    progress = pFrom + sc.t * (pTo - pFrom);
  }
  const roadDist = onShortcut ? sc.d : best.d;
  const half = onShortcut ? SHORTCUT_HALF : ROAD_HALF;
  return { progress, onRoad: roadDist <= half, offBy: Math.max(0, roadDist - half), onShortcut, seg: best.seg };
}

/** Heading (radians) of the centreline at loop distance s. */
export function headingAt(s) {
  const p1 = pointAt(s);
  const p2 = pointAt(s + 12);
  return Math.atan2(p2.y - p1.y, p2.x - p1.x);
}
