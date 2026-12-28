# The website of Moat

The page at <https://moatvm.dev>, about [Moat](https://github.com/moatvm/moat): coding agents in a microVM with
egress you control.

It is HTML, CSS and a few small scripts written by hand. There is no build step: GitHub Pages serves `main` as it is,
and `CNAME` names the domain. The page loads nothing from other hosts, the fonts included, and
its Content-Security-Policy says so.

```bash
python3 -m http.server --bind 127.0.0.1 8000      # then open http://127.0.0.1:8000
```

| File | What |
|---|---|
| `index.html`, `style.css` | the page and its looks |
| `imprint.html`, `privacy.html` | who is responsible, and what happens to the data of visitors; menu and footer are the same as in `index.html`, so change all three together |
| `demo.js` | plays the recorded session in the terminal; above it stands what Moat decided last, and a light runs around the frame |
| `sandbox.js` | the seven scenes that show how the sandbox works |
| `page.js` | the policy to try out, the layers, the copy buttons |
| `scene.js` | the fort above the terminal and among the layers, and what happens to a request there; it follows the decisions in the recording |
| `castle.js` | the fort as a solid model: walls in the shape of the logo, the gate, the trapdoor, the drawbridge, the agent in its box |
| `pixels.js` | draws such models in large pixels on a canvas, without WebGL |

Without JavaScript the text and the transcript stay. With reduced motion nothing moves by itself, and a button above the
terminal stops the fort. Text in the graphics has at least 13 pixels and a contrast of 4.5 to 1: keep it so.

The size of a pixel in the fort depends on the screen: finer on a small one, and larger again if the device is too slow
to draw them. `og.jpg`, the picture that other sites show with a link, is a screenshot of the first screen at 1200 by 630,
without the menu and the buttons.

## The session in the terminal

It is a recording of a real session, not a mock-up. `demo/session.cast` is the recording (asciicast v2), and
`demo/session.json` is made from it. To change it, record a new one, then:

```bash
cd tools && npm ci
node cast.js ../demo/session.cast > ../demo/session.json
```

`data-at` of the buttons next to the terminal in `index.html` is the second at which each step starts.

## What the page says

Every claim comes from the [documentation of Moat](https://github.com/moatvm/moat/tree/main/docs). The page describes the
latest release, not `main`. Whoever changes a preset, a limit or the installation there checks this page as well.

`privacy.html` says that the site sets no cookies, counts no visitors and loads nothing from other hosts. Whoever changes
that, the hosting or the mailbox changes the text and its date first.

## License

[Apache-2.0](LICENSE), as Moat itself. The fonts in `fonts/` are under the SIL Open Font License, each with its text.
