// The policy to try out, the layers around the agent, and the buttons that copy commands.

// --- The policy. A small model of docs/policy.md of Moat: rules first, then the presets, then the mode.
const lab = document.querySelector('.lab');
const file = lab.querySelector('.file');
const table = lab.querySelector('.requests');
const presets = {
  npm: { hosts: ['registry.npmjs.org'], reads: ['GET'] },
  pypi: { hosts: ['pypi.org', 'files.pythonhosted.org', 'upload.pypi.org'], reads: ['GET'] },
  cargo: { hosts: ['index.crates.io', 'static.crates.io', 'crates.io'], reads: ['GET'] },
  'github-read': { hosts: ['github.com', 'api.github.com', 'uploads.github.com'], reads: ['GET', 'fetch'] },
};
const requests = [
  { name: 'npm install', method: 'GET', host: 'registry.npmjs.org', path: '/left-pad' },
  { name: 'npm publish', method: 'PUT', host: 'registry.npmjs.org', path: '/shop' },
  { name: 'pip install', method: 'GET', host: 'pypi.org', path: '/simple/requests/' },
  { name: 'twine upload', method: 'POST', host: 'upload.pypi.org', path: '/legacy/' },
  { name: 'cargo publish', method: 'PUT', host: 'crates.io', path: '/api/v1/crates/new' },
  { name: 'git clone', method: 'POST', kind: 'fetch', host: 'github.com', path: '/moatvm/moat/git-upload-pack' },
  { name: 'New gist', method: 'POST', host: 'api.github.com', path: '/gists' },
  { name: 'Read the docs', method: 'GET', host: 'docs.rs', path: '/serde/latest/serde/' },
  { name: 'Upload to a pastebin', method: 'POST', host: 'paste.example', path: '/new' },
  { name: 'Open the router', method: 'GET', host: '192.168.1.1', path: '/' },
];

function decide(request, policy) {
  if (/^[\d.]+$/.test(request.host)) return ['deny', 'an address, not a name'];
  if (policy.rule && request.host === 'docs.rs' && request.method === 'GET') return ['allow', 'your rule'];
  for (const name of policy.presets) {
    const { hosts, reads } = presets[name];
    if (hosts.includes(request.host)) {
      const allowed = !request.host.startsWith('upload') && reads.includes(request.kind ?? request.method);
      return [allowed ? 'allow' : 'deny', `preset ${name}`];
    }
  }
  return [policy.mode, `mode ${policy.mode}`];
}

const words = { allow: 'Passes', deny: 'Refused', ask: 'Asks you' };
const rows = requests.map((request) => {
  const row = document.createElement('li');
  const [name, url, verdict, why] = ['b', 'code', 'strong', 'small'].map((tag) => document.createElement(tag));
  name.textContent = request.name;
  url.textContent = `${request.method} ${request.host}${request.path}`;
  row.append(name, url, verdict, why);
  table.append(row);
  return { request, row, verdict, why };
});

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shown = [];
function update() {
  const policy = {
    mode: lab.querySelector('[name=mode]:checked').value,
    presets: [...lab.querySelectorAll('[name=preset]:checked')].map((input) => input.value),
    rule: lab.querySelector('[name=rule]').checked,
  };
  const lines = ['[network]', `mode = "${policy.mode}"`, `presets = [${policy.presets.map((name) => `"${name}"`).join(', ')}]`];
  if (policy.rule) lines.push('', '[[network.rule]]', 'host = "docs.rs"', 'methods = ["GET"]', 'action = "allow"');
  file.replaceChildren(...lines.map((text, i) => {
    const line = document.createElement('div');
    line.textContent = text || ' ';
    if (shown.length && shown[i] !== text) line.className = 'new';
    return line;
  }));
  shown = lines;
  for (const { request, row, verdict, why } of rows) {
    const [action, reason] = decide(request, policy);
    if (row.dataset.action !== action) {
      const first = !row.dataset.action;
      row.dataset.action = action;
      verdict.textContent = words[action];
      if (!first && !calm) row.animate([{ transform: 'translateX(-10px)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
    }
    why.textContent = reason;
  }
}
lab.addEventListener('change', update);
update();
lab.hidden = false;

// --- The layers. They take turns until somebody picks one.
const layers = document.querySelector('.layers');
const picks = [...layers.querySelectorAll('.names button')];
const plates = [...layers.querySelectorAll('.plate')];
let turn = 0;
let timer = 0;
function pick(index) {
  turn = index;
  picks.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  plates.forEach((plate, i) => plate.classList.toggle('on', i === index));
}
picks.forEach((button, index) => button.addEventListener('click', () => {
  clearInterval(timer);
  timer = -1;
  pick(index);
}));
pick(0);
new IntersectionObserver(([entry]) => {
  layers.classList.toggle('open', entry.isIntersecting);
  if (timer === -1 || calm) return;
  clearInterval(timer);
  if (entry.isIntersecting) timer = setInterval(() => pick((turn + 1) % picks.length), 2600);
}, { threshold: 0.35 }).observe(layers.querySelector('.tower'));

// --- Copy buttons.
for (const pre of document.querySelectorAll('.install pre')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy';
  button.textContent = 'Copy';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.innerText.trim());
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Not allowed';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  });
  const frame = document.createElement('div');
  frame.className = 'code';
  pre.replaceWith(frame);
  frame.append(pre, button);
}
