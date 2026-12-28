// The star fort as a solid model: the box with the agent, the yard with a trapdoor, the wall in the shape of the logo,
// and in the wall the only way out, a gate with a drawbridge. The board on the gate shows the decision.
import { bricks, meadow, ramp, solid } from './pixels.js';

// The outlines of the logo
const WALL = [379, 352, 410, 357, 434, 425, 361, 423, 348, 395, 249, 427, 254, 458, 196, 502, 176, 433, 198, 411, 137, 327, 109, 341, 50, 300, 109, 259, 137, 273, 198, 189, 176, 167, 196, 98, 254, 142, 249, 173, 348, 205, 361, 177, 434, 175, 410, 243, 379, 248];
const YARD = [356, 342, 380, 345, 399, 400, 342, 398, 331, 376, 251, 402, 255, 426, 210, 461, 193, 406, 211, 389, 162, 321, 140, 333, 92, 300, 140, 267, 162, 279, 211, 211, 193, 194, 210, 139, 255, 174, 251, 198, 331, 224, 342, 202, 399, 200, 380, 255, 356, 258];
const outline = (list) => Array.from({ length: list.length / 2 }, (_, i) => [(list[2 * i] - 250) / 4, (list[2 * i + 1] - 300) / 4]);
const circle = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r]);
const [OUTER, INNER] = [outline(WALL), outline(YARD)];
const DITCH = OUTER.map(([x, y]) => [x * 1.13, y * 1.13]);
const RIM = circle(66, 96);
const HIGH = 10;

const STONE = ramp('kmdsw');
const GRASS = ramp('tggl');
const SOIL = ramp('krro');
const ROCK = ramp('kmdds');
export const LAMP = { w: solid('dsw'), e: solid('bee'), l: solid('gll'), o: solid('roo'), y: solid('oyy') };
const WOOD = solid('kprrooy');
const CHAIN = ramp('ks');
const LEAVES = solid('kttggl');
const DARK = solid('kk');
const FLOOR = ramp('mdd');
const PIT = solid('kkm');
const CRATE = solid('prroyy');
const SHINE = ramp('oyyw');
const EMBER = ramp('prooy');
const DIM = { box: solid('prro'), ring: solid('nnbb') };
const STEEL = solid('kmds');
const METAL = solid('mdsw');

// What the board shows
const SIGNS = {
  w: ['.......', '.......', '.......', 'x..x..x', '.......', '.......', '.......'],
  e: ['.xxxx..', 'x....x.', 'x....x.', 'x....x.', '.xxxx..', '.....x.', '......x'],
  l: ['.......', '......x', '.....xx', 'x...xx.', 'xx.xx..', '.xxx...', '..x....'],
  o: ['xx...xx', '.xx.xx.', '..xxx..', '...x...', '..xxx..', '.xx.xx.', 'xx...xx'],
  y: ['..xxx..', '.x...x.', '.....x.', '...xx..', '...x...', '.......', '...x...'],
};

// Places on the way out, along x
export const PAD = 31;       // the middle of the trapdoor, on the roof of the gate
export const ROOF = 14;
export const HINGE = 38.5;   // where the drawbridge turns
export const BANK = 53.5;    // where it lands
export const EDGE = 65;      // where the land ends
export const DECK = 1;
export const BOX = -6;       // the middle of the box
export const BOXTOP = 22;
export const BOARD = 21;     // how high the board begins

function tree(land, x, y, big) {
  land.block([x - 0.9, y - 0.9, 0], [1.8, 1.8, 4], SOIL, { tone: 0.6 });
  land.block([x - 3.2 * big, y - 3.2 * big, 3], [6.4 * big, 6.4 * big, 4.6 * big], LEAVES);
  land.block([x - 1.9 * big, y - 1.9 * big, 3 + 4.6 * big], [3.8 * big, 3.8 * big, 2.8 * big], LEAVES);
}

// `spin` is where the gate looks, and `rest` where it looks when it stands still. `full` shows the layers around the
// agent instead of the trapdoor, and `on` is the one that shines.
export function castle(land, { spin = 0, rest = 0, lift = 1, trap = 0, state = 'w', clock = 0, glance = 0, full = false, on = -1 }) {
  const { block, face, flat, line } = land;
  const angle = land.spin(spin);
  const lamp = LAMP[state];
  const stone = on === 4 ? SHINE : STONE;

  // The land, the ditch and the yard
  land.ball(0, 0, 66, on === 5 ? EMBER : SOIL, on === 5 ? EMBER : ROCK);
  flat(RIM, 0, on === 5 ? SHINE : GRASS, meadow);
  flat(DITCH, 0.1, DARK);
  flat([[30, -14], [BANK, -14], [BANK, 14], [30, 14]], 0.1, DARK);
  flat(INNER, 0.2, FLOOR, (x, y) => ((Math.floor(x / 5) + Math.floor(y / 5)) % 2 ? 0.2 : 0), 0.35);
  for (const [x, y, big] of [[1, 47, 1], [-31, 40, 1], [-35, -39, 1.1], [6, -51, 1], [34, -49, 0.9], [40, 47, 1], [-55, 18, 1.1], [-57, -14, 0.9], [57, 14, 0.8], [58, -17, 0.9]]) tree(land, x, y, big);

  // The wall, with a gap for the gate
  OUTER.forEach((p, i) => {
    const n = (i + 1) % OUTER.length;
    if (n === 0) return;
    const [q, u, v] = [OUTER[n], INNER[i], INNER[n]];
    const up = ([x, y], h) => [x, y, h];
    face([up(p, 0), up(q, 0), up(q, HIGH), up(p, HIGH)], stone, bricks);
    face([up(u, 0), up(v, 0), up(v, HIGH), up(u, HIGH)], stone, bricks);
    flat([p, q, v, u], HIGH, stone, null, 0.78);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [dx, dy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const side = Math.sign((u[0] - p[0]) * -dy + (u[1] - p[1]) * dx);
    const count = Math.round(long / 5);
    for (let k = 0; k < count; k++) {
      const s = (k + 0.5) * long / count - 1.3;
      block([s, 0, HIGH], [2.6, 1.8, 2.2], stone, { place: ([a, b, h]) => [p[0] + dx * a - dy * b * side, p[1] + dy * a + dx * b * side, h] });
    }
  });

  // The gate: a tower in the wall. On its roof is the trapdoor where a request waits.
  const [near, out, side] = [24, 38, 9];
  const sides = [[near, -side], [out, -side], [out, side], [near, side]];
  sides.forEach(([x, y], i) => { const [u, v] = sides[(i + 1) % 4]; face([[x, y, 0], [u, v, 0], [u, v, ROOF], [x, y, ROOF]], stone, bricks); });
  const pit = full ? 0 : 5.6;
  flat(sides, ROOF, stone, (x, y) => (Math.abs(x - PAD) < pit && Math.abs(y) < pit ? null : 0), 0.78);
  for (const x of [near, out - 3]) for (const y of full ? [-9, -4.5, 1.5, 6] : [-9, 6]) block([x, y, ROOF], [3, 3, 2.6], stone);
  face([[out + 0.2, -5, DECK], [out + 0.2, 5, DECK], [out + 0.2, 5, 12], [out + 0.2, -5, 12]], STEEL, (u, v) => (Math.floor(u) % 3 === 1 || Math.floor(v) % 4 === 3 ? 0.4 : 0), 0);
  if (!full) {
    const [a, b] = [PAD - pit, PAD + pit];
    for (const [x, y, w, d] of [[-pit - 1.4, -pit - 1.4, 2 * pit + 2.8, 1.4], [-pit - 1.4, pit, 2 * pit + 2.8, 1.4], [-pit - 1.4, -pit, 1.4, 2 * pit], [pit, -pit, 1.4, 2 * pit]]) block([PAD + x, y, ROOF], [w, d, 0.9], lamp, { tone: 0.9 });
    if (trap > 0) {
      sides.forEach((_, i) => {
        const [p, q] = [[a, -pit], [b, -pit], [b, pit], [a, pit], [a, -pit]].slice(i, i + 2);
        face([[...p, 1], [...q, 1], [...q, ROOF], [...p, ROOF]], PIT, null, i % 2 ? 0.55 : 0.9);
      });
      flat([[a, -pit], [b, -pit], [b, pit], [a, pit]], 1, PIT, null, 0);
    }
    const swing = trap * 1.5;
    for (const j of [-1, 1]) {
      const leaf = ([i, r, t]) => [PAD + i, j * (pit - r * Math.cos(swing) - t * Math.sin(swing)), ROOF + 0.5 - r * Math.sin(swing) + t * Math.cos(swing)];
      block([-pit, 0, -1], [2 * pit, pit, 1], WOOD, { place: leaf, look: (u) => (Math.floor(u) % 4 === 3 ? -0.25 : 0) });
    }
    // The board behind it, turned to the viewer
    const [c, s] = [Math.cos(rest), Math.sin(rest)];
    const board = ([x, y, h]) => [PAD + x * c + y * s, y * c - x * s, h];
    for (const x of [-6, 4.5]) block([x, -11, HIGH], [1.5, 1.5, 11], STEEL, { place: board });
    block([-9.5, -11.4, BOARD], [19, 2.4, 18], lamp, { place: board, tone: 0.45 });
    const tile = (x, h, w, t, colors, more) => face([[x, more - 9, h], [x + w, more - 9, h], [x + w, more - 9, h + t], [x, more - 9, h + t]].map(board), colors, null, 1);
    tile(-9.5, BOARD, 19, 18, lamp, 0.1);
    tile(-8, BOARD + 1.5, 16, 15, DARK, 0.4);
    SIGNS[state].forEach((row, v) => [...row].forEach((key, u) => {
      if (key === 'x' && (state !== 'w' || Math.floor(clock * 3) % 3 === u / 3)) tile((u - 3.5) * 1.85, BOARD + 2.5 + (6 - v) * 1.85, 1.9, 1.9, lamp, 0.7);
    }));
  }

  // The drawbridge over the ditch, and the way on the bank
  block([BANK, -5, 0], [EDGE - BANK + 1, 10, DECK], STONE, { look: (u) => (Math.floor(u) % 5 === 4 ? -0.25 : 0), tone: 0.75 });
  const up = lift * 1.5;
  const plank = ([l, w, t]) => [HINGE + l * Math.cos(up) - t * Math.sin(up), w, DECK + l * Math.sin(up) + t * Math.cos(up)];
  const long = BANK - HINGE + 0.5;
  block([0, -5.5, -1.6], [long, 11, 1.6], WOOD, { place: plank, look: (u, v) => (Math.floor(u) % 4 === 3 ? -0.25 : 0) });
  for (const j of [-1, 1]) {
    line([out, j * 7, ROOF - 1], plank([long - 1.5, j * 5, 0]), CHAIN, 1);
    if (state === 'l' && lift < 0.5) for (let i = 2; i < long; i += 4) block([i, j > 0 ? 4.4 : -5.4, 0], [1.4, 1, 1.4], lamp, { place: plank, tone: 1 });
  }

  // The box
  const at = full ? 0 : BOX;
  const half = full ? 8.5 : 10.5;
  const tall = full ? 25 : BOXTOP;
  const colors = on === 1 ? SHINE : full ? DIM.box : CRATE;
  block([at - half, -half, 0], [2 * half, 2 * half, tall], colors);
  const hole = half - 2.4;
  flat([[at - hole, -hole], [at + hole, -hole], [at + hole, hole], [at - hole, hole]], tall + 0.3, DARK);
  if (full) {
    const ring = (r, i) => [Math.cos(i / 16 * Math.PI) * r, Math.sin(i / 16 * Math.PI) * r];
    const steel = on === 2 ? SHINE : DIM.ring;
    for (let i = 0; i < 32; i++) {
      const [p, q, u, v] = [ring(16, i), ring(16, i + 1), ring(13, i), ring(13, i + 1)];
      face([[...p, 0], [...q, 0], [...q, 10], [...p, 10]], steel);
      flat([p, q, v, u], 10, steel, null, 0.8);
    }
    for (const [x, y] of circle(20.5, 18)) {
      block([x - 0.6, y - 0.6, 0], [1.2, 1.2, 14], on === 3 ? SHINE : STEEL);
      block([x - 1.4, y - 0.6, 11], [2.8, 1.2, 1.2], on === 3 ? SHINE : STEEL);
    }
  }

  // The agent looks out of the box, at the viewer and at what it sent
  const [rc, rs] = [Math.cos(glance - angle), Math.sin(glance - angle)];
  const robot = ([x, y, h]) => [at + x * rc - y * rs, x * rs + y * rc, h];
  const h = tall - 1 + (Math.sin(clock * 3) > 0 ? 0.9 : 0);
  const skin = on === 0 ? SHINE : METAL;
  block([-3, -2.2, h - 4], [6, 4.4, 5], skin, { place: robot });
  block([-5, -3.2, h + 1], [10, 6.4, 7.5], skin, { place: robot });
  const front = (x, y, w, t, tint, out) => face([[x, 3.2 + out, y], [x + w, 3.2 + out, y], [x + w, 3.2 + out, y + t], [x, 3.2 + out, y + t]].map(robot), tint, null, 1);
  front(-4, h + 2.2, 8, 5, DARK, 0.2);
  const open = Math.sin(clock * 0.9) > -0.97 ? 2.2 : 0.7;
  for (const x of [-2.9, 1]) front(x, h + 3.7, 1.9, open, LAMP.e, 0.5);
  block([-0.6, -0.6, h + 8.5], [1.2, 1.2, 2], STEEL, { place: robot });
  block([-1.1, -1.1, h + 10.5], [2.2, 2.2, 1.8], on === 0 ? LAMP.y : LAMP.e, { place: robot, tone: 0.9 });

  // The flag on the bastion at the back
  const pole = [-43, 0];
  block([pole[0] - 0.5, pole[1] - 0.5, HIGH], [1, 1, 17], METAL, { tone: 0.7 });
  const cloth = (x, bend) => [pole[0] + (x * Math.cos(angle)), pole[1] - x * Math.sin(angle), bend];
  for (let i = 0; i < 9; i++) {
    const wave = (k) => Math.sin(clock * 6 - k * 0.8) * k / 8;
    face([cloth(0.5 + i * 1.2, 20 + wave(i)), cloth(1.8 + i * 1.2, 20 + wave(i + 1)), cloth(1.8 + i * 1.2, 26.5 + wave(i + 1)), cloth(0.5 + i * 1.2, 26.5 + wave(i))], i < 3 ? LAMP.o : SOIL, null, i < 3 ? 1 : 0.5);
  }
}
