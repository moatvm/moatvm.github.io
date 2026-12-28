// The scene above the terminal, in few large pixels: the agent sits in the box in the star fort. What it sends out lands
// on the roof of the gate and is looked at. What the policy allows gets the drawbridge and flies away into the night. For
// everything else the bridge stays up and a trapdoor opens. Then the fort turns once, and the next request comes.
// Further down the same fort shows the layers around the agent.
// The size of a pixel follows the screen: on a small one the pixels are finer, so that everything stays recognizable.
import { COLOR, ramp, solid, world } from './pixels.js';
import { BANK, BOARD, BOX, BOXTOP, DECK, EDGE, HINGE, LAMP, PAD, ROOF, castle } from './castle.js';

const PARCEL = { w: solid('dssww'), l: solid('tggll'), o: solid('prroo'), y: solid('rooyy'), out: solid('tgllw') };
const TURN = 3.6;    // seconds for one turn of the fort
const FLIGHT = 2;    // seconds until a parcel is out of sight

const art = document.querySelector('.art');
const canvas = document.createElement('canvas');
const c = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let [width, rows, px, big] = [0, 0, 4, 1];
let land;
let hills;           // they never move and are drawn once
let place = {};
let coarse = 1;      // larger pixels for a device that is too slow for fine ones

const rect = (on, color, x, y, w, h) => { on.fillStyle = COLOR[color]; on.fillRect(Math.round(x), Math.round(y), w, h); };
const random = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
// How large a pixel is, in CSS pixels, when a stone of the fort is `unit` wide: whole pixels of the screen
const grain = (unit) => Math.max(1, Math.round(unit / Math.max(1.4, Math.min(1.75, 2 - unit * 0.15)) * devicePixelRatio)) / devicePixelRatio;

function build() {
  const [w, h] = [art.clientWidth, art.clientHeight];
  // Beside the text, or on a small screen below it. The same width is in style.css.
  const wide = w > 900;
  const inset = wide ? Math.max(20, (w - 1240) / 2) : 8;
  const unit = Math.min(3.7, wide ? (w * 0.47 - inset - 8) / 132 : (w - 2 * inset) / 134);
  const x = wide ? inset + 8 + 66 * unit : w / 2;
  const y = h - 66 * unit - (wide ? 52 : 6);
  // Where the gate looks, and where a parcel goes that leaves: to the horizon, or up into the sky
  const rest = wide ? 0.79 : 0.95;
  const from = [EDGE * Math.cos(rest), EDGE * Math.sin(rest)];
  const aim = wide ? [(Math.min(w * 0.9, inset + 1130) - x) / unit, (h - 150 - y) / unit] : [59, -40];
  px = grain(unit * coarse);
  big = Math.ceil(13 / (8 * px));
  width = Math.ceil(w / px);
  rows = Math.ceil(h / px);
  [canvas.width, canvas.height] = [width, rows];
  [canvas.style.width, canvas.style.height] = [`${width * px}px`, `${rows * px}px`];
  land = world(width, rows);
  place = { rest, from, aim, bend: wide ? [0, -3] : [15, -12], x: x / px, y: y / px, zoom: unit / px, text: wide ? w * 0.46 / px : width };

  hills = document.createElement('canvas');
  [hills.width, hills.height] = [width, rows];
  const back = hills.getContext('2d');
  const size = 4 / px;
  for (let i = 0; i < width; i++) {
    const at = i / size;
    const [high, low] = [36 + Math.sin(at / 19) * 5 + Math.sin(at / 7.3 + 2) * 2, 22 + Math.sin(at / 13 + 4) * 5 + Math.sin(at / 31) * 4].map((v) => Math.round(v * size * (wide ? 1 : 0.8)));
    rect(back, 'n', i, rows - high, 1, high);
    rect(back, 'h', i, rows - low, 1, low);
  }
}

// --- What moves
const plan = ['pass', 'stop', 'pass', 'ask', 'pass', 'stop'];
const asked = [];
let count = 0;
let one = null;       // the request that waits for its decision
let gone = [];        // what has left the fort
let turned = TURN;    // seconds since the fort began to turn
let lift = 1;         // how far the bridge is up, 0 to 1
let trap = 0;         // how far the trapdoor is open
let clock = 0;

function next() {
  const told = asked.shift();
  const kind = told ?? plan[count++ % plan.length];
  // Somebody answers the question with yes, but in the recording with no
  one = { kind, goes: kind === 'pass' || (kind === 'ask' && !told), at: null, state: 'turn', since: clock, name: kind === 'stop' ? 'PUT' : 'GET' };
}
const toward = (value, aim, by) => value + Math.sign(aim - value) * Math.min(Math.abs(aim - value), by);
const spin = () => { const t = Math.min(turned / TURN, 1); return t * t * (3 - 2 * t) * 2 * Math.PI; };

function step(dt) {
  clock += dt;
  turned += dt;
  if (!one) next();
  const age = clock - one.since;
  const to = (state) => { one.state = state; one.since = clock; };
  lift = toward(lift, one.state === 'through' ? 0 : 1, dt * 1.5);
  trap = toward(trap, (one.state === 'fall' && age > 0.45) || (one.state === 'gone' && age < 0.4) ? 1 : 0, dt * 6);
  if (one.state === 'turn') {
    if (turned > TURN * 0.76) to('jump');
  } else if (one.state === 'jump') {
    // Out of the box and onto the trapdoor, once head over heels
    const t = Math.min(age / 0.95, 1);
    one.at = [BOX + (PAD - BOX) * t, 0, BOXTOP - 4 + (ROOF + 5 - BOXTOP) * t * t + Math.sin(t * Math.PI) * 15];
    one.roll = (1 - (1 - t) * (1 - t)) * 2 * Math.PI;
    one.size = Math.min(1, t * 4);
    if (t === 1) { Object.assign(one, { at: [PAD, 0, ROOF + 1], roll: 0 }); to('wait'); }
  } else if (one.state === 'wait') {
    if (age > (one.kind === 'ask' ? 2.4 : 1.2)) to(one.goes ? 'through' : 'fall');
  } else if (one.state === 'through') {
    // Once the bridge is down: one hop from the roof, and over it
    const t = Math.max(0, Math.min((age - 0.75) / 0.5, 1));
    if (t < 1) one.at = [PAD + (HINGE + 6 - PAD) * t, 0, ROOF + 1 + (DECK - ROOF - 1) * t * t + Math.sin(t * Math.PI) * 6];
    else one.at = [one.at[0] + 34 * dt, 0, DECK];
    if (one.at[0] > EDGE) { gone.push(Object.assign(one, { way: 0 })); one = null; turned = 0; }
  } else if (one.state === 'fall') {
    // Refused: it trembles, then the ground is gone
    one.at[0] = PAD + (age < 0.55 ? Math.sin(age * 60) * 0.6 : 0);
    if (age > 0.55) { one.at[2] -= (8 + (age - 0.55) * 110) * dt; one.roll += dt * 3; }
    if (one.at[2] < -9) to('gone');
  } else if (age > 0.9) { one = null; turned = 0; }
  for (const it of gone) it.way += dt / FLIGHT;
  gone = gone.filter((it) => it.way < 1.25);
}

// Where a parcel is in the air, from 0 at the edge of the land to 1 out of sight
function flight(t) {
  const { from: [x, y], aim: [u, v], bend } = place;
  const down = y * 0.6 - DECK * 0.8;
  const go = t * (0.55 + 0.45 * t);
  const over = 4 * go * (1 - go);
  // Up on the screen is up in the air, so nothing of the land covers it
  return [x + (u - x) * go + over * bend[0], y, (y * 0.6 - (down + (v - down) * go - over * bend[1])) / 0.8];
}

// --- Drawing
// Letters in whole pixels: what the browser smooths at the edges is made solid or removed.
const written = new Map();
function words(text, x, y, color) {
  const key = `${color} ${text}`;
  if (!written.has(key)) {
    const card = document.createElement('canvas');
    [card.width, card.height] = [text.length * 8 + 2, 10];
    const w = card.getContext('2d');
    w.font = '8px "Press Start 2P"';
    w.textBaseline = 'top';
    w.fillStyle = COLOR[color];
    [...text].forEach((letter, i) => w.fillText(letter, 1 + i * 8, 1));
    const image = w.getImageData(0, 0, card.width, 10);
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 110 ? 255 : 0;
    w.putImageData(image, 0, 0);
    written.set(key, card);
  }
  const card = written.get(key);
  c.imageSmoothingEnabled = false;
  c.drawImage(card, Math.round(x - card.width * big / 2), Math.round(y - 9 * big), card.width * big, card.height * big);
}

function parcel(it, state) {
  const [a, half] = [it.roll ?? 0, 4.6 * (it.size ?? 1)];
  if (half <= 0) return;
  const [x, y, h] = it.at;
  const [cos, sin] = [Math.cos(it.face ?? 0), Math.sin(it.face ?? 0)];
  const turn = ([i, j, t]) => { const along = i * Math.cos(a) + t * Math.sin(a); return [x + along * cos - j * sin, y + along * sin + j * cos, h + half - i * Math.sin(a) + t * Math.cos(a)]; };
  land.outlined(() => land.block([-half, -half, -half], [2 * half, 2 * half, 2 * half], PARCEL[state], { place: turn, look: (u, v) => (Math.abs(u - half) < 0.8 || Math.abs(v - half) < 0.8 ? -0.4 : 0) }));
  // The gate looks inside: a frame of light goes up and down
  if (it.state === 'wait') {
    const r = 6.2;
    const at = h + 0.6 + (0.5 - 0.5 * Math.cos((clock - it.since) * 7)) * 9.5;
    const corners = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([i, j]) => [x + i, y + j, at]);
    corners.forEach((p, i) => land.line(p, corners[(i + 1) % 4], state === 'y' ? LAMP.y : LAMP.e, 0.7));
  }
}

// A parcel that leaves gets smaller and draws a trail, and at the end a star lights up
function leave(it) {
  const { way } = it;
  if (way >= 1) return;
  const size = (t) => 1.1 - 0.85 * t * t;
  Object.assign(it, { at: flight(way), size: size(way), roll: way * 4 * Math.PI, face: place.rest * (1 - way) });
  parcel(it, 'out');
  for (let i = 1; i < 9; i++) {
    const t = way - i * 0.035;
    if (t < 0) break;
    const [[x, y, h], half] = [flight(t), (2.4 - i * 0.2) * size(t)];
    land.block([x - half, y - half - 6, h + 4 * size(t) - half], [2 * half, 2 * half, 2 * half], i < 4 ? LAMP.l : i < 7 ? LAMP.y : LAMP.o, { tone: 0.8 });
  }
}
function star(it) {
  if (it.way < 0.97) return;
  const [x, y] = land.project(flight(1));
  const dot = Math.max(1, Math.round(3 / px));
  const long = Math.round(Math.sin(Math.min(1, (it.way - 0.97) / 0.28) * Math.PI) * 5) * dot;
  rect(c, 'l', x - long, y, 2 * long + dot, dot);
  rect(c, 'l', x, y - long, dot, 2 * long + dot);
  if (long > dot) rect(c, 'w', x - dot, y - dot, 3 * dot, 3 * dot);
}

function draw() {
  c.clearRect(0, 0, width, rows);
  const dot = Math.max(1, Math.round(3 / px));
  for (let i = 0; i < width * px / 36; i++) {
    if (Math.sin(clock * 1.7 + i * 2.4) > -0.75) {
      const [x, y] = [random(i) * width, random(i + 90) * rows * 0.8];
      if (x < place.text || y > rows - 230 / px) rect(c, i % 4 ? 'd' : 'w', x, y, dot, dot);
    }
  }
  c.drawImage(hills, 0, 0);
  // The color of the decision: w for none yet, e while it is looked at
  let state = 'w';
  if (one?.state === 'wait') state = one.kind === 'ask' ? 'y' : 'e';
  else if (one?.state === 'through') state = 'l';
  else if (one?.state === 'fall' || one?.state === 'gone') state = 'o';
  land.look(still ? 0 : Math.sin(clock * 0.45) * 0.035, place.x, place.y + (still ? 0 : Math.sin(clock * 1.1) * 3 / px), place.zoom);
  castle(land, { rest: place.rest, spin: place.rest + spin(), lift, trap, state, clock, glance: state === 'w' ? Math.sin(clock * 0.7) * 0.35 : -0.6 });
  if (one?.at && one.state !== 'gone') parcel(one, state === 'e' ? 'w' : state);
  const board = land.project([PAD, 0, BOARD + 9]);
  land.spin(0);
  gone.forEach(leave);
  c.drawImage(land.show(), 0, 0);
  gone.forEach(star);
  if (state === 'w' || one.state === 'gone') return;
  // The word next to the board
  const text = state === 'o' ? 'NO' : state === 'l' ? (one.kind === 'ask' ? 'YES' : 'OK') : one.name;
  const color = state === 'e' ? 'w' : state;
  const [x, y] = [board[0] + 14 * place.zoom + text.length * 4 * big, board[1] - 5.4 * place.zoom + 4 * big];
  const [w, h] = [(text.length * 8 + 3) * big, 12 * big];
  const [left, top] = [Math.round(x - w / 2), Math.round(y - 10.5 * big)];
  rect(c, color, left - big, top - big, w + 2 * big, h + 2 * big);
  rect(c, 'k', left, top, w, h);
  words(text, x, y, color);
}

// --- The clock
let held = still;    // the button stops everything that moves here
let frame = 0;
let last = 0;
let seen = true;
let busy = 0;        // how long a picture takes, in milliseconds
function loop(now) {
  frame = 0;
  if (!seen || held) return;
  frame = requestAnimationFrame(loop);
  // Drawing takes at most a bit more than half of the time
  if (now - last < busy * 1.7 - 4) return;
  if (busy > 20 && coarse < 2) {
    coarse *= 1.4;
    busy = 10;
    build();
  }
  step(Math.max(0, Math.min((now - last) / 1000, 0.08)));
  last = now;
  const began = performance.now();
  draw();
  busy += (performance.now() - began - busy) * 0.1;
}
function go() {
  if (!land || !seen || held || frame) return;
  last = performance.now();
  frame = requestAnimationFrame(loop);
}

// --- The layers around the agent, further down
const tower = document.querySelector('.tower');
const view = document.createElement('canvas');
const v = view.getContext('2d');
let layered;
let shape = {};
let layer = [...document.querySelectorAll('.names button')].findIndex((node) => node.getAttribute('aria-pressed') === 'true');
let near = false;
let shown = 0;
let time = 0;
let before = 0;
function fit() {
  const w = Math.min(568, tower.clientWidth);
  const unit = w / 134;
  const size = grain(unit);
  [view.width, view.height] = [Math.floor(w / size), Math.ceil(unit * 114 / size)];
  [view.style.width, view.style.height] = [`${view.width * size}px`, `${view.height * size}px`];
  layered = world(view.width, view.height);
  shape = { x: view.width / 2, y: unit * 47 / size, zoom: unit / size };
}
function show() {
  layered.look(0, shape.x, shape.y, shape.zoom);
  castle(layered, { spin: 0.6 + time * 0.3, clock: time, full: true, on: layer });
  v.clearRect(0, 0, view.width, view.height);
  v.drawImage(layered.show(), 0, 0);
}
function turnLayers(now) {
  shown = 0;
  if (!near || held) return;
  shown = requestAnimationFrame(turnLayers);
  if (now - before < busy * 1.7 - 4) return;
  time += Math.max(0, Math.min((now - before) / 1000, 0.08));
  before = now;
  show();
}
function goLayers() {
  if (!layered || !near || held || shown) return;
  before = performance.now();
  shown = requestAnimationFrame(turnLayers);
}

// --- The button that stops what moves
if (!still) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hold';
  const name = () => { button.setAttribute('aria-label', held ? 'Play the animation' : 'Pause the animation'); button.classList.toggle('held', held); };
  button.addEventListener('click', () => {
    held = !held;
    name();
    go();
    goLayers();
  });
  name();
  art.after(button);
}

art.append(canvas);
tower.append(view);
document.addEventListener('moat:layer', ({ detail }) => { layer = detail; if (held && layered) show(); });
// What the recording shows comes next. The no to a question belongs to the question.
let heard = '';
document.addEventListener('moat:decision', ({ detail }) => {
  if (asked.length < 2 && !(heard === 'ask' && detail === 'stop')) asked.push(detail);
  heard = detail;
});
const resized = new ResizeObserver(() => {
  if (!art.clientWidth || !tower.clientWidth) return;
  fit();
  show();
  build();
  if (still) {
    // One picture that says it: the bridge is down, and what is allowed goes over it
    next();
    Object.assign(one, { kind: 'pass', state: 'through', at: [(BANK + HINGE) / 2 + 1, 0, DECK] });
    lift = 0;
  }
  draw();
  go();
  goLayers();
});
resized.observe(art);
resized.observe(tower);
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; go(); }).observe(art);
new IntersectionObserver(([entry]) => { near = entry.isIntersecting; goLayers(); }).observe(tower);
document.fonts.load('8px "Press Start 2P"').then(() => { written.clear(); if (land) draw(); });
