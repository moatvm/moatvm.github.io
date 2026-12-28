// Shows how the sandbox works: seven short scenes, one after the other, between boxes that are ordinary HTML. The
// positions are measured, so the same scenes run side by side on a wide screen and from top to bottom on a phone.
const root = document.querySelector('.sandbox');
const stage = root.querySelector('.stage');
const wires = root.querySelector('.wires');
const log = root.querySelector('.box-log ol');
const checks = root.querySelector('.checks');
const buttons = [...root.querySelectorAll('.scenes button')];
const toggle = root.querySelector('.toggle');
const box = Object.fromEntries([...stage.querySelectorAll('[data-box]')].map((node) => [node.dataset.box, node]));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let run = 0;          // counts the scenes that were started; one that is not the latest any more stops
let playing = !still;
let seen = false;

class Stopped extends Error {}

function scene(id) {
  const check = () => { if (id !== run) throw new Stopped(); };
  const wait = async (ms) => {
    for (let left = still ? 0 : ms; left > 0;) {
      const start = performance.now();
      await new Promise((done) => setTimeout(done, Math.min(left, 50)));
      check();
      if (playing) left -= performance.now() - start;
    }
    check();
  };
  // Packets stop at the free place in a box, so that they do not cover what is written there.
  const middle = (node, dock = node.querySelector('.dock')) => {
    const a = stage.getBoundingClientRect();
    const b = (dock ?? node).getBoundingClientRect();
    return [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2];
  };
  return {
    wait,
    packet(text, from, kind = '') {
      const node = document.createElement('div');
      node.className = `packet ${kind}`;
      node.textContent = text;
      stage.append(node);
      node.at = middle(from);
      place(node);
      return node;
    },
    // Moves a packet to a box, or only a part of the way there.
    async move(node, to, part = 1) {
      const [x, y] = middle(to);
      const from = node.at;
      node.at = [from[0] + (x - from[0]) * part, from[1] + (y - from[1]) * part];
      const before = node.style.transform;
      place(node);
      if (!still) {
        const length = Math.hypot(node.at[0] - from[0], node.at[1] - from[1]);
        node.animate([{ transform: before }, { transform: node.style.transform }],
          { duration: 500 + length * 1.5, easing: 'cubic-bezier(.6,0,.25,1)' });
        await wait(520 + length * 1.5);
      }
      check();
    },
    // Moves a packet to the border of the box it is in, in the direction of another one.
    async knock(node, inside, towards) {
      const [a, b, c] = [node.at, middle(towards), middle(inside, null)];
      const x = (inside.offsetWidth / 2 - Math.abs(c[0] - a[0])) / (Math.abs(b[0] - a[0]) || 1);
      const y = (inside.offsetHeight / 2 - Math.abs(c[1] - a[1])) / (Math.abs(b[1] - a[1]) || 1);
      await this.move(node, towards, Math.min(x, y));
    },
    async refuse(node) {
      node.classList.add('stop');
      if (!still) node.animate([{ translate: '0' }, { translate: '-7px' }, { translate: '6px' }, { translate: '-4px' }, { translate: '0' }], 320);
      await wait(900);
    },
    async check(text, good = true) {
      const line = document.createElement('li');
      line.className = good ? 'pass' : 'stop';
      line.textContent = text;
      checks.append(line);
      await wait(620);
    },
    say(name, text, kind = '') {
      const out = box[name].querySelector('.says');
      out.textContent = text;
      out.className = `says ${kind}`;
    },
    write(kind, what, why) {
      const line = document.createElement('li');
      for (const [text, style] of [[kind, kind === 'deny' || why === 'denied' ? 'stop' : 'pass'], [what, ''], [why, 'why']]) {
        const part = document.createElement('span');
        part.textContent = text;
        part.className = style;
        line.append(part);
      }
      log.append(line);
      while (log.children.length > 3) log.firstChild.remove();
    },
  };
}

function place(node) {
  // A packet never leaves the stage, however narrow that is.
  const half = node.offsetWidth / 2 + 6;
  const x = Math.min(Math.max(node.at[0], half), stage.clientWidth - half);
  node.style.transform = `translate(${x}px, ${node.at[1]}px) translate(-50%, -50%)`;
}

const lit = (...names) => {
  for (const [name, node] of Object.entries(box)) node.classList.toggle('lit', names.includes(name));
};

const scenes = [
  async ({ packet, move, say, write, wait }) => {
    box.vm.classList.add('off');
    lit('repo');
    say('repo', 'main');
    await wait(500);
    lit('repo', 'vm');
    box.vm.classList.remove('off');
    say('vm', 'boots its own kernel');
    await wait(900);
    const clone = packet('clone', box.repo);
    await move(clone, box.vm);
    clone.remove();
    say('vm', '/work on branch moat/36b858', 'pass');
    write('start', 'session 36b858', 'mode deny');
  },
  async ({ packet, move, refuse, say, write, wait }) => {
    lit('vm', 'dns');
    const good = packet('registry.npmjs.org', box.vm);
    await move(good, box.dns);
    say('dns', 'in the policy', 'pass');
    write('dns', 'A registry.npmjs.org', 'proxy');
    good.textContent = 'ask the proxy';
    good.classList.add('pass');
    await wait(700);
    await move(good, box.vm);
    good.remove();
    const bad = packet('leak.evil.example', box.vm);
    await move(bad, box.dns);
    say('dns', 'no such name', 'stop');
    write('dns', 'A leak.evil.example', 'denied');
    await refuse(bad);
  },
  async ({ packet, move, check, say, write }) => {
    lit('vm', 'proxy', 'npm');
    say('vm', '$ npm install left-pad');
    const request = packet('GET /left-pad', box.vm);
    await move(request, box.proxy);
    await check('host: registry.npmjs.org');
    await check('GET only reads');
    await check('no body, no credentials');
    write('allow', 'GET registry.npmjs.org/left-pad', 'npm');
    request.classList.add('pass');
    await move(request, box.npm);
    say('npm', 'sends the package', 'pass');
  },
  async ({ packet, move, refuse, check, say, write }) => {
    lit('vm', 'proxy');
    say('vm', '$ npm publish');
    const request = packet('PUT /shop', box.vm);
    await move(request, box.proxy);
    await check('host: registry.npmjs.org');
    await check('PUT writes', false);
    write('deny', 'PUT registry.npmjs.org/shop', 'npm');
    await refuse(request);
    say('npm', 'never hears of it');
  },
  async ({ packet, move, check, say, write, wait }) => {
    lit('vm', 'proxy', 'key', 'model');
    say('vm', 'has only a placeholder');
    const request = packet('x-api-key: moat-placeholder', box.vm);
    await move(request, box.proxy);
    await check('host: api.anthropic.com');
    await check('POST /v1/messages');
    const key = packet('sk-ant-•••', box.key, 'ask');
    await move(key, box.proxy, 0.6);
    key.remove();
    request.textContent = 'x-api-key: sk-ant-•••';
    request.classList.add('ask');
    await check('real key put in');
    write('allow', 'POST api.anthropic.com/v1/messages', 'anthropic');
    await wait(300);
    await move(request, box.model);
    say('model', 'answers', 'pass');
  },
  async (tools) => {
    const { packet, refuse, say, write } = tools;
    lit('vm');
    say('vm', '$ ssh 192.168.1.10');
    const knock = packet('tcp 192.168.1.10:22', box.vm);
    await tools.knock(knock, box.vm, box.lan);
    box.vm.classList.add('hit');
    write('packet', 'tcp 192.168.1.10:22', 'denied');
    await refuse(knock);
    say('vm', 'no link to it', 'stop');
    say('lan', 'hears nothing of it');
  },
  async ({ packet, move, say, write, wait }) => {
    lit('vm', 'repo');
    say('vm', 'the agent is done');
    const commits = packet('1 commit', box.vm);
    await move(commits, box.repo);
    commits.textContent = 'quarantine';
    say('repo', 'Git checks the commits');
    commits.classList.add('ask');
    place(commits);
    await wait(1300);
    commits.remove();
    say('repo', 'moat/36b858, for you to review', 'pass');
    write('ended', 'exit code 0', 'moat/36b858');
    await wait(500);
    say('vm', 'gone, with everything in it');
    box.vm.classList.add('off');
  },
];

async function play(index) {
  const id = ++run;
  stage.querySelectorAll('.packet').forEach((node) => node.remove());
  stage.querySelectorAll('.says').forEach((node) => { node.textContent = ''; node.className = 'says'; });
  checks.replaceChildren();
  box.vm.classList.remove('off', 'hit');
  if (index === 0) log.replaceChildren();
  buttons.forEach((button, i) => {
    if (i === index) {
      button.setAttribute('aria-current', 'step');
      const strip = button.closest('ol');
      strip.scrollTo({ left: button.offsetLeft - strip.offsetLeft - 18, behavior: still ? 'auto' : 'smooth' });
    } else button.removeAttribute('aria-current');
  });
  const tools = scene(id);
  try {
    await scenes[index](tools);
    if (still) return;
    await tools.wait(2200);
    while (!seen) await tools.wait(300);
  } catch (error) {
    if (error instanceof Stopped) return;
    throw error;
  }
  play((index + 1) % scenes.length);
}

// The lines between the boxes. There is none from the VM to the outside: that is the point.
function wire() {
  const a = stage.getBoundingClientRect();
  wires.setAttribute('viewBox', `0 0 ${a.width} ${a.height}`);
  const lines = [['repo', 'vm'], ['vm', 'proxy'], ['vm', 'dns'], ['proxy', 'npm'], ['proxy', 'model']].map(([from, to]) => {
    const [p, q] = [box[from], box[to]].map((node) => node.getBoundingClientRect());
    // Straight across the gap, where the two boxes face each other.
    const [top, bottom] = [Math.max(p.top, q.top), Math.min(p.bottom, q.bottom)];
    const [left, right] = [Math.max(p.left, q.left), Math.min(p.right, q.right)];
    const [x, y] = [(left + right) / 2 - a.left, (top + bottom) / 2 - a.top];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', bottom > top
      ? (p.left < q.left ? `M${p.right - a.left},${y}H${q.left - a.left}` : `M${p.left - a.left},${y}H${q.right - a.left}`)
      : (p.top < q.top ? `M${x},${p.bottom - a.top}V${q.top - a.top}` : `M${x},${p.top - a.top}V${q.bottom - a.top}`));
    return line;
  });
  wires.replaceChildren(...lines);
}

new ResizeObserver(wire).observe(stage);
document.fonts?.ready.then(wire);
function hold(on) {
  playing = !on;
  toggle.textContent = on ? 'Play' : 'Pause';
  for (const moving of stage.getAnimations({ subtree: true })) {
    if (on && moving.playState === 'running') moving.pause();
    else if (!on && moving.playState === 'paused') moving.play();
  }
}
buttons.forEach((button, index) => button.addEventListener('click', () => {
  if (!still) hold(false);
  play(index);
}));
toggle.addEventListener('click', () => hold(playing));
root.classList.add('ready');
toggle.hidden = still;
new IntersectionObserver(([entry]) => {
  seen = entry.isIntersecting;
  if (seen && run === 0) play(still ? 2 : 0);
}, { threshold: 0.25 }).observe(stage);
