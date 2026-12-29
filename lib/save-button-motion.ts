/**
 * The shapes a save button moves through. BlendIQ's button is the original, so keep this the same
 * as its lib/src/shared/save_button_motion.dart.
 *
 * Each is worked out from the milliseconds since its stage began, so any frame can be drawn on its
 * own. Points are from the button's center and suit 14 px text; the button scales them with its label.
 */

/** How long the drops take to clear the label and meet. */
export const ENTER = 240;

/** How long the color takes to spread, drain and come back. */
export const SPREAD: Part = [160, 490];
export const DRAIN: Part = [230, 640];
export const REFILL: Part = [0, 320];

/** When the drops have joined, and when they've split. */
export const JOINED = 150;
export const SPLIT = 215;

type Part = readonly [number, number];
type Point = { x: number; y: number };

const { PI, sin, cos, acos, atan2, min, max, abs, hypot } = Math;
const DROP = 4.7;
const HALF_TURN = 560;

const CHECK_LEFT = { x: -6, y: 0.5 };
const CHECK_TURN = { x: -2.1, y: 4.4 };
const CHECK_RIGHT = { x: 6.4, y: -4.4 };
const CHECK_WIDTH = 1.3;

const BAR_CENTER = -2.5;
const BAR_HALF = 3.7;
const BAR_WIDTH = 1.45;
const DOT_CENTER = 6.2;
const DOT_RADIUS = 1.7;

/** How far `time` is through a part of a stage, from 0 to 1. */
export const part = (time: number, [start, end]: Part) => min(1, max(0, (time - start) / (end - start)));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const easeIn = (t: number) => t ** 3;

/** Goes past the end by `overshoot`, then settles on it. */
const spring = (t: number, overshoot: number) => 1 + (t - 1) ** 2 * ((overshoot + 1) * (t - 1) + overshoot);

const toward = (angle: number, distance = 1): Point => ({ x: cos(angle) * distance, y: sin(angle) * distance });
const plus = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const times = (a: Point, by: number): Point => ({ x: a.x * by, y: a.y * by });
const between = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });

/** Two drops, or what they've become: one outline, and where each drop is. */
export type Mark = {
  path: Path2D;
  first: Point;
  second: Point;
  /** How far the drops' two tints have run together, from 0 to 1. */
  blend: number;
  /** The way from `first` to `second`, and how far. */
  angle: number;
  distance: number;
};

/**
 * Two drops sweep in from either side of a label `labelWidth` wide, then stir until there's an
 * answer. With `again`, they swell out of the failed mark.
 */
export function stirringMark(time: number, { labelWidth = 0, again = false } = {}): Mark {
  const turning = max(0, time - 150);
  const turn = (turning % HALF_TURN) / HALF_TURN;
  const angle = (again ? PI / 2 : 0) + PI * (Math.floor(turning / HALF_TURN) + turn - (sin(2 * PI * turn) / (2 * PI)) * 0.75);
  const distance = mix(14, 8.4, sin(PI * turn) ** 2);
  if (!again) {
    return pair(angle, mix(labelWidth + 12, distance, easeOut(part(time, [0, ENTER]))), DROP * easeOut(part(time, [0, 130])));
  }
  const swell = easeOut(part(time, [0, 220]));
  if (swell === 1) return pair(angle, distance, DROP);
  const way = toward(angle);
  const bar = times(way, -mix(-BAR_CENTER, distance / 2, swell));
  const dot = times(way, mix(DOT_CENTER, distance / 2, swell));
  const half = times(way, BAR_HALF * (1 - swell));
  const width = mix(BAR_WIDTH, DROP, swell);
  const path = new Path2D();
  stroke(path, minus(bar, half), width, plus(bar, half), width);
  drop(path, dot, mix(DOT_RADIUS, DROP, swell));
  return { path, first: bar, second: dot, blend: 0, angle, distance };
}

/** It's saved: the drops become one, which is brushed out into a check. */
export function savedMark(time: number, from: Mark): Mark {
  if (time < JOINED) {
    const pull = easeIn(time / JOINED);
    return pair(from.angle + 1.5 * easeOut(part(time, [0, 300])), mix(from.distance, 0, pull), mix(DROP, 6.5, pull));
  }
  const thin = easeInOut(part(time, [175, 345]));
  const turn = times(CHECK_TURN, easeOut(part(time, [175, 320])));
  // One drop lands with a small swell.
  const body = mix(6.5, CHECK_WIDTH, thin) + sin(PI * part(time, [145, 205])) * 0.8 * (1 - thin);
  const tip = min(body, mix(5.2, CHECK_WIDTH, easeOut(part(time, [175, 345]))));
  const path = new Path2D();
  stroke(path, turn, body, between(turn, CHECK_RIGHT, spring(part(time, [175, 390]), 1.15)), tip);
  if (time > 270) {
    stroke(path, turn, min(body, CHECK_WIDTH + 0.5 * (1 - thin)), between(turn, CHECK_LEFT, spring(part(time, [270, 420]), 1.9)), CHECK_WIDTH);
  }
  const center = { x: 0, y: 0 };
  return { path, first: center, second: center, blend: 1, angle: 0, distance: 0 };
}

/**
 * It couldn't be saved: the drops press together without mixing, then spring apart as the two pieces
 * of an exclamation mark.
 */
export function failedMark(time: number, from: Mark): Mark {
  // Turn upright, whichever way is shorter. The drop on top becomes the bar.
  let upright = PI / 2;
  while (upright < from.angle + 0.22 * PI) upright += PI;
  const firstOnTop = Math.round((upright - PI / 2) / PI) % 2 === 0;
  const angle = mix(from.angle, upright, easeInOut(part(time, [40, 250]))) + (firstOnTop ? 0 : PI);

  const meet = easeIn(part(time, [0, 120]));
  const split = easeOut(part(time, [SPLIT, 420]));
  const kick = part(time, [SPLIT, 470]);
  const recoil = sin(PI * kick) * 2.6 * (1 - 0.45 * kick);
  const tremble = sin(time / 9) * 0.35 * part(time, [110, 130]) * (1 - part(time, [190, SPLIT]));
  const near = mix(from.distance, 6.6, meet) / 2 + tremble;
  const radius = mix(DROP, 5.1, meet);

  const way = toward(angle);
  const bar = times(way, -(mix(near, -BAR_CENTER, split) + recoil));
  const dot = times(way, mix(near, DOT_CENTER, split) + recoil);
  const barWidth = mix(radius, BAR_WIDTH, split);
  const dotRadius = mix(radius, DOT_RADIUS, split);
  const half = times(way, BAR_HALF * split);

  // The sides that touched are flat, with a seam that never closes.
  const flat = near - 0.75;
  const round = part(split, [0, 0.3]);
  const path = new Path2D();
  if (round === 1) {
    stroke(path, minus(bar, half), barWidth, plus(bar, half), barWidth);
  } else {
    flatDrop(path, bar, barWidth, angle, mix(flat, barWidth, round));
    if (split > 0) stroke(path, bar, barWidth, minus(bar, half), barWidth);
  }
  flatDrop(path, dot, dotRadius, angle + PI, mix(flat, dotRadius, round));
  const gap = minus(dot, bar);
  return { path, first: firstOnTop ? bar : dot, second: firstOnTop ? dot : bar, blend: 0, angle, distance: hypot(gap.x, gap.y) };
}

/**
 * The part of a button below a surface `height` from its top, which rolls as `time` passes, or with
 * `above` the part over it.
 */
export function level(width: number, full: number, height: number, swell: number, time: number, above = false): Path2D {
  const wave = (2 * PI) / min(120, max(58, width / 1.4));
  const shift = time / 95;
  const edge = above ? -2 : full + 2;
  const path = new Path2D();
  path.moveTo(-2, edge);
  for (let x = -2; x < width + 5; x += 3) {
    path.lineTo(x, height + swell * (sin(x * wave + shift) + 0.28 * sin(x * wave * 1.9 - shift * 1.4)));
  }
  path.lineTo(width + 5, edge);
  path.closePath();
  return path;
}

function pair(angle: number, distance: number, radius: number): Mark {
  const second = toward(angle, distance / 2);
  const first = times(second, -1);
  const blend = min(1, max(0, (13.6 - distance) / 3.6));
  const path = new Path2D();
  drop(path, first, radius);
  drop(path, second, radius);
  neck(path, first, second, radius, 0.62 * blend);
  return { path, first, second, blend, angle, distance };
}

function drop(path: Path2D, { x, y }: Point, radius: number) {
  path.moveTo(x + radius, y);
  path.arc(x, y, radius, 0, 2 * PI);
  path.closePath();
}

/** A line with round ends: `startWidth` across half of it at `start`, and `endWidth` at `end`. */
function stroke(path: Path2D, start: Point, startWidth: number, end: Point, endWidth: number) {
  const along = minus(end, start);
  const length = hypot(along.x, along.y);
  if (length <= max(0.01, abs(startWidth - endWidth))) {
    return startWidth >= endWidth ? drop(path, start, startWidth) : drop(path, end, endWidth);
  }
  const lean = acos((startWidth - endWidth) / length);
  const way = atan2(along.y, along.x);
  path.moveTo(start.x + cos(way + lean) * startWidth, start.y + sin(way + lean) * startWidth);
  path.arc(start.x, start.y, startWidth, way + lean, way + lean + 2 * (PI - lean));
  path.arc(end.x, end.y, endWidth, way - lean, way + lean);
  path.closePath();
}

/** A drop pressed flat on the side that faces `facing`, `depth` from its center. */
function flatDrop(path: Path2D, center: Point, radius: number, facing: number, depth: number) {
  if (depth >= radius - 0.02) return drop(path, center, radius);
  const half = Math.sqrt(radius * radius - depth * depth);
  const corner = min(1.5, half * 0.45);
  const edge = atan2(half, depth) + corner / radius;
  const at = (along: number, across: number) => plus(center, plus(toward(facing, along), toward(facing + PI / 2, across)));
  const start = at(depth, half - corner);
  const turn = at(depth, half);
  const last = at(depth, -half);
  const end = at(depth, corner - half);
  const round = at(radius * cos(edge), radius * sin(edge));
  path.moveTo(start.x, start.y);
  path.quadraticCurveTo(turn.x, turn.y, round.x, round.y);
  path.arc(center.x, center.y, radius, facing + edge, facing + edge + 2 * (PI - edge));
  path.quadraticCurveTo(last.x, last.y, end.x, end.y);
  path.closePath();
}

/** The skin that forms between two drops as they near each other. `pull` says how much, from 0 to 1. */
function neck(path: Path2D, a: Point, b: Point, radius: number, pull: number) {
  const along = minus(b, a);
  const apart = hypot(along.x, along.y);
  if (pull <= 0.001 || apart < 0.01) return;
  const overlap = apart < 2 * radius ? acos(apart / (2 * radius)) : 0;
  const spread = overlap + (PI / 2 - overlap) * pull;
  const way = atan2(along.y, along.x);
  const on = (center: Point, angle: number) => plus(center, toward(angle, radius));
  const aRight = on(a, way + spread);
  const aLeft = on(a, way - spread);
  const bRight = on(b, way + PI - spread);
  const bLeft = on(b, way - PI + spread);
  const side = minus(aRight, bRight);
  const reach = min(pull * 2.4 * radius, hypot(side.x, side.y) / 2) * min(1, apart / radius);
  const c1 = plus(aLeft, toward(way - spread + PI / 2, reach));
  const c2 = plus(bLeft, toward(way - PI + spread - PI / 2, reach));
  const c3 = plus(bRight, toward(way + PI - spread + PI / 2, reach));
  const c4 = plus(aRight, toward(way + spread - PI / 2, reach));
  path.moveTo(aLeft.x, aLeft.y);
  path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, bLeft.x, bLeft.y);
  path.lineTo(bRight.x, bRight.y);
  path.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, aRight.x, aRight.y);
  path.closePath();
}
