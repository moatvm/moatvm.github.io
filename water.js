// The water of the first screen: lines as maps draw them along a shore, around the terminal. They drift outwards, and
// each decision of the recorded session sends a wave (demo.js tells which). Without WebGL there is only the color.
const canvas = document.querySelector('.water');
const shore = document.querySelector('.demo');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2[](vec2(-1, -1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0, 1); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;        // of the canvas, in CSS pixels
uniform float scale;      // device pixels in one of them
uniform float time;
uniform vec4 box;         // the terminal: center and half of its size
uniform vec4 calm[5];     // where there is text, the same way: it stays dark there, and in the first 3 the lines step back
uniform vec2 events[4];   // when, and what: 1 passes, 2 refused, 3 asks
uniform vec3 touches[8];  // where the pointer went, and when
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float swell(vec2 p) { return noise(p) * .6 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .12; }

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  vec2 q = abs(p - box.xy) - box.zw + 14.;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 14.;
  float far = max(d, 0.);

  float lift = 0.;
  vec3 light = vec3(0);
  float lit = 0.;
  for (int i = 0; i < 4; i++) {
    float age = time - events[i].x;
    if (events[i].y < .5 || age < 0. || age > 5.) continue;
    float front = d - age * 210.;
    float wave = exp(-front * front / 2600.) * exp(-age * .55);
    vec3 hue = events[i].y < 1.5 ? vec3(.37, .89, .77) : events[i].y < 2.5 ? vec3(1., .3, .43) : vec3(.97, .85, .45);
    lift += wave * sin(front * .09) * 15.;
    light += hue * wave * .34;
    lit += wave;
  }
  for (int i = 0; i < 8; i++) {
    float age = time - touches[i].z;
    if (touches[i].z <= 0. || age > 3.) continue;
    float front = distance(p, touches[i].xy) - age * 120.;
    float wave = exp(-front * front / 500.) * exp(-age * 1.4);
    lift += wave * sin(front * .22) * 9.;
    lit += wave * .5;
  }

  float s = swell(p * .0042 + vec2(time * .025, -time * .018));
  float edge = far + (s - .5) * 150. * smoothstep(0., 340., far) + lift;
  float g = pow(max(edge, 0.) + 1., .7) * .36 - time * .16;
  float w = fwidth(g);
  float line = 1. - smoothstep(w * .7, w * 1.9, abs(fract(g) - .5));
  line *= 1. - smoothstep(.25, .6, w);
  float quiet = 0., text = 0.;
  for (int i = 0; i < 5; i++) {
    float here = 1. - smoothstep(0., 60., length(max(abs(p - calm[i].xy) - calm[i].zw, 0.)));
    text = max(text, here);
    if (i < 3) quiet = max(quiet, here);
  }
  line *= 1. - .88 * quiet;

  float glint = pow(1. - abs(noise(p * .011 + s * 2.2 + time * .06) * 2. - 1.), 9.);
  vec3 deep = mix(vec3(.012, .102, .114), vec3(.035, .255, .262), exp(-far / 330.) * .9 + s * .22);
  vec3 c = deep + vec3(.16, .5, .47) * glint * .13 * (1. - .7 * quiet);
  c += vec3(.36, .84, .76) * line * (.09 + .5 * exp(-far / 170.) + lit * .5);
  c += light * (.35 + line * 1.6);
  c *= mix(1., min(1., .4 / max(c.r, max(c.g, c.b))), text);  // so that the text keeps its contrast in a wave
  c *= 1. - .35 * smoothstep(size.y - 160., size.y, p.y);
  color = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

function program() {
  const made = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error('water: the shader does not compile');
  return made;
}

if (gl) {
  const made = program();
  gl.useProgram(made);
  const at = (name) => gl.getUniformLocation(made, name);
  const [size, scale, time, box, calm, events, touches] = ['size', 'scale', 'time', 'box', 'calm', 'events', 'touches'].map(at);
  const texts = ['.top', '.lead p', '.note', '.lead h1', '.go'].map((name) => canvas.parentElement.querySelector(name));
  const decided = new Float32Array(8);
  const touched = new Float32Array(24);
  let nextEvent = 0;
  let nextTouch = 0;
  let lastTouch = 0;
  let seen = true;
  let running = false;
  let stands = false;
  let sharpness = Math.min(devicePixelRatio, 1.5);
  let frames = 0;
  let since = 0;
  const seconds = () => performance.now() / 1000 + 1;

  function resize() {
    const area = canvas.getBoundingClientRect();
    const place = (node) => {
      const r = node.getBoundingClientRect();
      return [r.left - area.left + r.width / 2, r.top - area.top + r.height / 2, r.width / 2, r.height / 2];
    };
    canvas.width = Math.round(area.width * sharpness);
    canvas.height = Math.round(area.height * sharpness);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, area.width, area.height);
    gl.uniform1f(scale, sharpness);
    gl.uniform4f(box, ...place(shore));
    gl.uniform4fv(calm, texts.flatMap(place));
    if (!running) draw();
  }

  function draw() {
    gl.uniform1f(time, still ? 12 : seconds());
    gl.uniform2fv(events, decided);
    gl.uniform3fv(touches, touched);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // A computer without a real GPU gets fewer pixels, and if that is not enough, water that stands still.
  function tooSlow() {
    if (frames++ === 0) since = performance.now();
    if (frames <= 40) return false;
    const slow = performance.now() - since > 40 * 45;
    frames = 0;
    if (!slow) return false;
    if (sharpness <= 0.5) return true;
    sharpness = 0.5;
    resize();
    return false;
  }

  // While the tab is hidden there are no frames: that time says nothing about the computer.
  document.addEventListener('visibilitychange', () => { frames = 0; });

  function loop() {
    running = seen && !document.hidden && !still && !stands;
    if (!running) {
      frames = 0;
      return;
    }
    draw();
    stands = tooSlow();
    requestAnimationFrame(loop);
  }

  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(resize).observe(shore);
  if (!still) {
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen && !running) loop();
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => running || loop());
    document.addEventListener('moat:decision', ({ detail }) => {
      decided.set([seconds(), { pass: 1, stop: 2, ask: 3 }[detail]], nextEvent);
      nextEvent = (nextEvent + 2) % decided.length;
    });
    canvas.parentElement.addEventListener('pointermove', (event) => {
      if (seconds() - lastTouch < 0.12) return;
      lastTouch = seconds();
      const area = canvas.getBoundingClientRect();
      touched.set([event.clientX - area.left, event.clientY - area.top, lastTouch], nextTouch);
      nextTouch = (nextTouch + 3) % touched.length;
    });
  }
}
