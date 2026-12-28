// Plays the recorded session (demo/session.json, made by tools/cast.js) in the terminal on the first screen.
const box = document.querySelector('.demo');
const screen = box.querySelector('.screen');
const play = box.querySelector('.play');
const bar = box.querySelector('.bar');
const steps = [...box.querySelectorAll('.steps button')];

const { rows, frames } = await (await fetch('demo/session.json')).json();
const end = frames.at(-1)[0];
const lines = Array.from({ length: rows }, () => document.createElement('div'));
screen.replaceChildren(...lines);

// What Moat decides in the recording, and when. The water answers to it (water.js).
const decisions = [[9, 'pass'], [18.5, 'stop'], [23.8, 'ask'], [25.4, 'stop'], [29.8, 'stop'], [53.4, 'pass']];

let next = 0;      // the first frame that is not on the screen yet
let time = 0;
let last = 0;      // when the clock was read last, 0 while it stands

function draw(y, parts) {
  lines[y].replaceChildren(...parts.map(([text, style]) => {
    const span = document.createElement('span');
    span.textContent = text;
    span.className = style;
    return span;
  }));
}

function show(to) {
  if (to < time) {
    next = 0;
    lines.forEach((line) => line.replaceChildren());
  }
  time = Math.min(to, end);
  const changed = {};
  while (next < frames.length && frames[next][0] <= time) Object.assign(changed, frames[next++][1]);
  for (const y in changed) draw(y, changed[y]);
  bar.value = time / end;
  const now = steps.findLast((step) => step.dataset.at <= time);
  for (const step of steps) {
    if (step === now) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
}

function tick(clock) {
  if (!last) return;
  const before = time;
  show(time + Math.min(Math.max(clock - last, 0) / 1000, 0.25));
  for (const [at, detail] of decisions) {
    if (before < at && at <= time) document.dispatchEvent(new CustomEvent('moat:decision', { detail }));
  }
  last = clock;
  if (time >= end) stop();
  else requestAnimationFrame(tick);
}

function start() {
  if (time >= end) show(0);
  if (last) return;
  last = performance.now();
  play.textContent = 'Pause';
  requestAnimationFrame(tick);
}

function stop() {
  last = 0;
  play.textContent = time >= end ? 'Play again' : 'Play';
}

play.addEventListener('click', () => (last ? stop() : start()));
bar.addEventListener('input', () => show(bar.value * end));
for (const step of steps) {
  step.addEventListener('click', () => {
    show(Number(step.dataset.at));
    start();
  });
}

box.classList.add('ready');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  show(end);
  stop();
} else {
  show(0);
  new IntersectionObserver((seen, observer) => {
    if (!seen.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { threshold: 0.4 }).observe(screen);
}
