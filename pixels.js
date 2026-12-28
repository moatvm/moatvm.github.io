// Draws solid things in few large pixels, seen from above and lit from one side, without WebGL: every pixel remembers
// how near it is, so things can pass before and behind each other. x and y lie on the ground, h goes up.

// The palette Sweetie 16, and a darker blue
export const COLOR = { k: '#1a1c2c', p: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75', l: '#a7f070', g: '#38b764', t: '#257179',
  n: '#29366f', b: '#3b5dc9', c: '#41a6f6', e: '#73eff7', w: '#f4f4f4', s: '#94b0c2', d: '#566c86', m: '#333c57', h: '#222747' };
const rgba = (key) => { const v = parseInt(COLOR[key].slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; };

// The colors of a thing from its dark to its bright side. Between two of them the pixels alternate, but not with `solid`.
export const ramp = (keys) => Uint32Array.from([...keys].map(rgba));
export const solid = (keys) => Object.assign(ramp(keys), { solid: true });
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Changes of the tone that make a pattern
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const spots = Float32Array.from({ length: 4096 }, (_, i) => hash(i >> 6, i & 63));
export const bricks = (u, v) => (Math.floor(v) % 4 === 3 || Math.floor(u + (Math.floor(v / 4) % 2) * 4) % 8 === 7 ? -0.24 : 0);
export const meadow = (x, y) => (spots[(Math.floor(x / 3.5) & 63) * 64 + (Math.floor(y / 3.5) & 63)] > 0.86 ? 0.4 : spots[(Math.floor(x / 5.5) & 63) * 64 + (Math.floor(y / 5.5) + 40 & 63)] > 0.8 ? -0.35 : 0);
const here = (point) => point;

// The land below the grass: half a ball around the middle of the grass, with soil at the top and rock below. The marks
// in the rock turn with the land.
function bowl(cx, cy, r, turned, put, soil, rock) {
  for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const u = (x + 0.5 - cx) / r;
    const wide = 1 - u * u;
    if (wide <= 0) continue;
    for (let y = Math.round(cy + 0.6 * Math.sqrt(wide) * r) - 1; y <= cy + r; y++) {
      const s = (y + 0.5 - cy) / r;
      if (s * s >= wide) break;
      // The place on the ball that is seen here: v toward the viewer, h up
      const near = Math.sqrt(wide - s * s);
      const v = 0.6 * s + 0.8 * near;
      const h = 0.6 * near - 0.8 * s;
      const way = Math.atan2(v, u) - turned;
      const top = h > -0.05 || (h > -0.15 && h > -0.1 - 0.03 * Math.sin(way * 9) - 0.02 * Math.sin(way * 23));
      const mark = !top && hash(Math.floor(way * 4.5), Math.floor(h * 8)) > 0.8 ? -0.16 : 0;
      put(x, y, top ? soil : rock, 0.44 - u * 0.36 + v * 0.18 + h * 0.3 + mark, near * r);
    }
  }
}

export function world(width, height) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  const image = c.createImageData(width, height);
  const pixels = new Uint32Array(image.data.buffer);
  const near = new Float32Array(width * height);
  const own = new Uint8Array(width * height);
  let ink = 0;
  let box = [0, 0, 0, 0];  // what the ink touched
  let [cos, sin, x0, y0, zoom, turned, base] = [1, 0, 0, 0, 1, 0, 0];

  const turn = ([x, y, h]) => [(x * cos - y * sin) * zoom, (x * sin + y * cos) * zoom, h * zoom];
  // The place on the picture, and how near it is
  const project = (point) => {
    const [x, y, h] = turn(point);
    return [x0 + x, y0 + y * 0.6 - h * 0.8, y * 0.8 + h * 0.6];
  };
  function put(x, y, z, colors, tone) {
    const at = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || z <= near[at]) return;
    near[at] = z;
    own[at] = ink;
    if (ink) box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
    const last = colors.length - 1;
    const i = Math.round(tone * last + (colors.solid ? 0 : (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 0.55);
    pixels[at] = colors[Math.max(0, Math.min(last, i))];
  }

  function light(points) {
    const [o, a, b] = [points[0], points[1], points.at(-1)].map(turn);
    const [p, q] = [a.map((v, i) => v - o[i]), b.map((v, i) => v - o[i])];
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const long = Math.hypot(...n) * (n[1] * 0.8 + n[2] * 0.6 < 0 ? -1 : 1);
    return 0.3 + 0.5 * Math.max(0, Math.min(1, (n[1] * 0.5 - n[0] * 0.7 + n[2] * 0.85) / long + 0.2));
  }

  // A flat face. `look` changes the tone, or leaves a hole with null; it gets the way along the first and
  // along the last edge.
  function face(points, colors, look, tone = light(points)) {
    const at = points.map(project);
    const [o, a, b] = [at[0], at[1], at.at(-1)];
    const [ax, ay, bx, by] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]];
    const size = ax * by - ay * bx;
    if (Math.abs(size) < 0.05) return;
    const [ox, oy, oz, az, bz] = [...o, a[2] - o[2], b[2] - o[2]];
    const [lu, lv] = [points[1], points.at(-1)].map((p) => Math.hypot(...p.map((v, i) => v - points[0][i])));
    const ys = at.map(([, y]) => y);
    for (let y = Math.max(0, Math.round(Math.min(...ys))); y < Math.min(height, Math.round(Math.max(...ys))); y++) {
      const cuts = [];
      at.forEach(([px, py], i) => {
        const [qx, qy] = at[(i + 1) % at.length];
        if ((py <= y + 0.5) !== (qy <= y + 0.5)) cuts.push(px + (y + 0.5 - py) / (qy - py) * (qx - px));
      });
      cuts.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) {
          const dx = x + 0.5 - ox;
          const dy = y + 0.5 - oy;
          const s = (dx * by - dy * bx) / size;
          const t = (ax * dy - ay * dx) / size;
          const z = oz + s * az + t * bz;
          if (x < 0 || x >= width || z <= near[y * width + x]) continue;
          const more = look ? look(s * lu, t * lv) : 0;
          if (more !== null) put(x, y, z, colors, tone + more);
        }
      }
    }
  }

  // A level face; `look` gets the place on the ground.
  function flat(shape, h, colors, look, tone = 0.5) {
    const at = shape.map(([x, y]) => project([x, y, h]));
    const ys = at.map(([, y]) => y);
    for (let y = Math.max(0, Math.round(Math.min(...ys))); y < Math.min(height, Math.round(Math.max(...ys))); y++) {
      const cuts = [];
      at.forEach(([px, py], i) => {
        const [qx, qy] = at[(i + 1) % at.length];
        if ((py <= y + 0.5) !== (qy <= y + 0.5)) cuts.push(px + (y + 0.5 - py) / (qy - py) * (qx - px));
      });
      cuts.sort((p, q) => p - q);
      const v = ((y + 0.5 - y0) / zoom + h * 0.8) / 0.6;
      const z = (v * 0.8 + h * 0.6) * zoom;
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        for (let x = Math.max(0, Math.round(cuts[i])); x < Math.min(width, Math.round(cuts[i + 1])); x++) {
          const u = (x + 0.5 - x0) / zoom;
          if (z <= near[y * width + x]) continue;
          const more = look ? look(u * cos + v * sin, v * cos - u * sin) : 0;
          if (more !== null) put(x, y, z, colors, tone + more);
        }
      }
    }
  }

  // A block from one corner. `place` can move and turn it. Only the three faces toward the viewer are drawn.
  function block([x, y, h], [w, d, t], colors, { look, place = here, tone } = {}) {
    const p = (i, j, k) => place([x + i * w, y + j * d, h + k * t]);
    const o = project(p(0, 0, 0))[2];
    const [i, j, k] = [p(1, 0, 0), p(0, 1, 0), p(0, 0, 1)].map((q) => (project(q)[2] > o ? 1 : 0));
    face([p(0, j, 0), p(1, j, 0), p(1, j, 1), p(0, j, 1)], colors, look, tone);
    face([p(i, 0, 0), p(i, 1, 0), p(i, 1, 1), p(i, 0, 1)], colors, look, tone);
    face([p(0, 0, k), p(1, 0, k), p(1, 1, k), p(0, 1, k)], colors, look, tone);
  }

  function line(from, to, colors, tone) {
    const [p, q] = [project(from), project(to)];
    const steps = Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])));
    for (let i = 0; i <= steps; i++) {
      const [x, y, z] = p.map((v, k) => v + (q[k] - v) * i / steps);
      put(Math.floor(x), Math.floor(y), z + 0.5, colors, tone);
    }
  }

  // Draws something with a dark line around it, so that it stands out from what is behind.
  function outlined(paint) {
    ink = 1;
    box = [width, height, 0, 0];
    paint();
    ink = 0;
    for (let y = Math.max(0, box[1] - 1); y <= Math.min(height - 1, box[3] + 1); y++) {
      for (let x = Math.max(1, box[0] - 1); x <= Math.min(width - 2, box[2] + 1); x++) {
        const at = y * width + x;
        if (own[at]) continue;
        for (const next of [at - 1, at + 1, at - width, at + width]) {
          if (own[next] && near[at] < near[next] + 2) { pixels[at] = 0xff2c1c1a; break; }
        }
      }
    }
    for (let y = box[1]; y <= box[3]; y++) own.fill(0, y * width + box[0], y * width + box[2] + 1);
  }

  // Half a ball of soil and rock, below a round piece of land.
  function ball(cx, cy, r, soil, rock) {
    const [mx, my, mz] = project([cx, cy, 0]);
    bowl(mx, my, r * zoom, turned, (x, y, colors, tone, close) => put(x, y, mz + close - 0.5, colors, tone), soil, rock);
  }

  return {
    project, face, flat, block, line, ball, outlined,
    look(angle, x, y, size) { [x0, y0, zoom, base] = [x, y, size, angle]; this.spin(0); pixels.fill(0); near.fill(-1e9); own.fill(0); },
    // Turns what is drawn from now on around the middle
    spin(more) { turned = base + more; [cos, sin] = [Math.cos(turned), Math.sin(turned)]; return turned; },
    show() { c.putImageData(image, 0, 0); return canvas; },
  };
}
