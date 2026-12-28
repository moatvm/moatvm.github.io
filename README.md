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
| `demo.js` | plays the recorded session in the terminal |
| `water.js` | the water around the terminal, a WebGL shader; a wave goes out when Moat decides about a request in the recording |
| `sandbox.js` | the seven scenes that show how the sandbox works |
| `page.js` | the policy to try out, the layers, the copy buttons |

Without JavaScript the text and the transcript stay, and with reduced motion nothing moves by itself. Text in the
graphics has at least 13 pixels and a contrast of 4.5 to 1: keep it so.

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

## License

[Apache-2.0](LICENSE), as Moat itself. The fonts in `fonts/` are under the SIL Open Font License, each with its text.
