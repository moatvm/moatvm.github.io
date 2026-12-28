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

// What stands above the terminal, and from when: what Moat decided last, and at the start of a step nothing yet. The last
// part is the method of a new request, which scene.js shows as well.
const verdict = box.querySelector('.verdict');
const decisions = [
  [0, '', 'Moat', 'moat run shell', 'mode ask, presets npm and github-read'],
  [6.6, '', 'Moat', 'npm install', 'decides about each request'],
  [9, 'pass', 'Passes', 'npm install left-pad', 'preset npm, which reads packages', 'GET'],
  [10.5, '', 'Moat', 'npm publish', 'decides about each request'],
  [18.5, 'stop', 'Refused', 'PUT registry.npmjs.org/shop', 'preset npm allows only reading', 'PUT'],
  [20.1, '', 'Moat', 'curl https://example.com', 'decides about each request'],
  [23.8, 'ask', 'Asks you', 'GET example.com', 'no rule covers it', 'GET'],
  [25.4, 'stop', 'Refused', 'GET example.com', 'you said no'],
  [27, '', 'Moat', 'curl http://192.168.1.10', 'decides about each request'],
  [29.8, 'stop', 'Refused', 'GET 192.168.1.10', 'an address, not a name', 'GET'],
  [31.3, '', 'Moat', 'git commit', 'stays in the VM until the session ends'],
  [53.4, 'pass', 'Comes back', '1 commit', 'on the branch moat/36b858'],
  [59.4, '', 'Moat', 'moat log --denied', 'lists what was refused'],
];
let decided = -1;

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

function decide(playing) {
  // While it plays, a decision stays for some seconds longer, and only then a light runs around the frame.
  const found = decisions.findLastIndex(([at, kind]) => at + (playing && !kind ? 4 : 0) <= time);
  const index = playing ? Math.max(found, decided) : found;
  if (index === decided) return;
  decided = index;
  const [, kind, word, what, why, method] = decisions[index];
  box.dataset.verdict = kind;
  [...verdict.children].forEach((part, i) => { part.textContent = [word, what, why][i]; });
  box.classList.remove('news');
  void box.offsetWidth;  // the same animation again needs a new start
  if (kind && playing) {
    box.classList.add('news');
    if (method) document.dispatchEvent(new CustomEvent('moat:decision', { detail: [kind, method] }));
  }
}

function show(to, playing = false) {
  if (to < time) {
    next = 0;
    lines.forEach((line) => line.replaceChildren());
  }
  time = Math.min(to, end);
  const changed = {};
  while (next < frames.length && frames[next][0] <= time) Object.assign(changed, frames[next++][1]);
  for (const y in changed) draw(y, changed[y]);
  bar.value = time / end;
  decide(playing);
  const now = steps.findLast((step) => step.dataset.at <= time);
  for (const step of steps) {
    if (step === now) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
}

function tick(clock) {
  if (!last) return;
  show(time + Math.min(Math.max(clock - last, 0) / 1000, 0.25), true);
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
