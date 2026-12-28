// Turns the recording of a terminal (asciicast v2) into what demo.js plays: for each moment, the lines that changed.
//   node cast.js ../demo/session.cast > ../demo/session.json
// Nothing is added or edited. Only waiting is shortened, to MAX_PAUSE seconds.
import { readFileSync } from 'node:fs';
import xterm from '@xterm/headless';

const MAX_PAUSE = 1.6;
const [head, ...events] = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const { width: cols, height: rows } = head;
const term = new xterm.Terminal({ cols, rows, allowProposedApi: true });
let hidden = false;

// A line as [text, class] pairs. Classes: c0 to c15 for the color, b bold, d dim, r reversed, k the cursor.
function line(y) {
  const buffer = term.buffer.active;
  const row = buffer.getLine(buffer.baseY + y);
  const parts = [];
  for (let x = 0; x < cols; x++) {
    const cell = row.getCell(x);
    if (cell.getWidth() === 0) continue;
    const cursor = !hidden && x === buffer.cursorX && y === buffer.cursorY;
    const style = [
      cell.isFgPalette() && cell.getFgColor() < 16 && `c${cell.getFgColor()}`,
      cell.isBold() && 'b', cell.isDim() && 'd', cell.isInverse() && 'r', cursor && 'k',
    ].filter(Boolean).join(' ');
    const text = cell.getChars() || ' ';
    if (parts.length && parts.at(-1)[1] === style) parts.at(-1)[0] += text;
    else parts.push([text, style]);
  }
  while (parts.length && !parts.at(-1)[1] && !parts.at(-1)[0].trim()) parts.pop();
  if (parts.length && !parts.at(-1)[1]) parts.at(-1)[0] = parts.at(-1)[0].trimEnd();
  return parts;
}

const shown = Array(rows).fill('[]');
const frames = [];
let time = 0;
let last = 0;
for (const [at, kind, data] of events) {
  if (kind !== 'o') continue;
  time += Math.min(at - last, MAX_PAUSE);
  last = at;
  if (data.includes('\x1b[?25l')) hidden = true;
  if (data.includes('\x1b[?25h')) hidden = false;
  await new Promise((done) => term.write(data, done));
  const changed = {};
  for (let y = 0; y < rows; y++) {
    const now = line(y);
    const key = JSON.stringify(now);
    if (key !== shown[y]) changed[y] = now;
    shown[y] = key;
  }
  if (!Object.keys(changed).length) continue;
  // What comes within 30 ms is one moment.
  const before = frames.at(-1);
  if (before && time - before[0] < 0.03) Object.assign(before[1], changed);
  else frames.push([Math.round(time * 1000) / 1000, changed]);
}
console.log(`{"cols":${cols},"rows":${rows},"frames":[\n${frames.map((frame) => JSON.stringify(frame)).join(',\n')}\n]}`);
