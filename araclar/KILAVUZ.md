# Writing a Jeton game

Every game is one folder: `oyunlar/<slug>/` with exactly three files.

- `index.html` — the page; loads `../../ortak/jeton.css`, `../../ortak/jeton.js`, then one inline script that calls `Jeton.game({...})`
- `meta.json` — `{ "slug", "title", "description", "tags": ["3D" or "2D", "<inputs>"] , "fis": <points per ticket> }`
- `kapak.svg` — the cover shown on the home page

Read these before writing: `ortak/jeton.js` (the kit, short), `oyunlar/yagmur/` (2D example), `oyunlar/meteor-yagmuru/` (3D example). Copy the HTML head and structure of the matching example exactly; change only title, description and the game script.

## What the kit does for you

Start/pause/game-over panel, score and best score (saved per game), mute button, sound effects, background music, keyboard and pointer state, canvas sizing, the frame loop. Never build your own panel, HUD, score storage, audio context or requestAnimationFrame loop. Never add DOM elements; draw everything on the canvas.

## Jeton.game(config)

| field | meaning |
|---|---|
| `id` | the slug; used for the saved best score |
| `mode` | `'3d'` for three.js games; omit for 2D canvas |
| `title`, `description` | shown on the start panel (Turkish) |
| `controls` | array of short HTML strings, e.g. `'<b>Boşluk</b> zıplatır'` (pause/mute line is added by the kit) |
| `stats` | optional extra HUD numbers: `[{ id, label }]`, updated with `api.setStat(id, value)`; at most two |
| `music` | `{ preset: 0..4, bpm: 96..128 }`; preset 4 is calm (use it for puzzles); `false` for none |
| `init(api)` | once, at load: build scene/objects |
| `reset(api)` | at load (for the resting scene behind the start panel) and at every new game: set all state |
| `update(dt, api)` | every frame while playing; `dt` in seconds, already clamped to 1/30 |
| `idle(dt, api)` | optional, every frame on the start screen (gentle attract motion) |
| `draw(api)` | every frame in every state (ready, play, pause, over) — must never throw |
| `onKey(key, api)` | once per key press while playing |
| `onPointerDown(api, e)`, `onPointerMove(api, e)`, `onPointerUp(api, e)` | pointer events while playing |

## api

- `api.width`, `api.height` — canvas size in CSS pixels; changes on resize, so compute layout from them every frame (or in a `resize(api)` hook)
- `api.ctx` — 2D context (2D mode only); already scaled, draw in CSS pixels
- `api.canvas` — the canvas (3D mode: use `Jeton.three`)
- `api.state` — `'ready' | 'play' | 'pause' | 'over'`
- `api.time` — seconds played this round
- `api.intensity` — set it to 0..1 as the game gets harder; the music speeds up with it
- `api.keys` — held keys: `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `space`, `Enter`, letters in lower case. `p`, `m`, `Escape` are reserved
- `api.axisX()`, `api.axisY()` — -1/0/1 from arrows or WASD (up is +1)
- `api.pointer` — `{ x, y, down, type, active }` in CSS pixels relative to the canvas (the most recent pointer)
- `api.pointers` — every finger or mouse button currently held, `id -> { x, y }`; use it when two fingers must work at once
- `api.setScore(n)`, `api.addScore(n)`, `api.score` — integers; higher is always better
- `api.setStat(id, value)`
- `api.gameOver({ title, text, win })` — ends the round. `title` like `'Çarptın!'`; `text` is one short sentence appended after the score; `win: true` for a happy ending (no red flash, fanfare)
- `api.sfx` — `pick() pass() jump() shoot() hit() bounce() tick() wrong() win()`, plus `tone(type, f0, f1, dur, vol, delay)` and `noise(kind, f0, f1, dur, vol)`. Start, pause and crash sounds are played by the kit
- `api.rnd(a, b)`, `api.clamp(v, a, b)`, `api.flash()`, `api.reduceMotion`
- `Jeton.colors` — `void wall line neon coin orange danger gold ink dim violet green` (hex strings). Use only these colors

## 3D games

Load three.js r128 before the kit, exactly as the example does. `Jeton.three(api, { fov, fogNear, fogFar, fog: false })` returns `{ renderer, scene, camera, sun, render() }` with background, fog, lights and resizing done. Call `view.render()` at the end of `draw`. r128 has no `CapsuleGeometry`; `BufferGeometry` only (no `Geometry`). Share geometries and materials, pool or remove meshes that leave the view, never create meshes every frame.

## Rules

1. **Original.** Build the mechanic described in your brief with its given Turkish name. Do not copy any existing game's name, characters, level layouts, art or music.
2. **Works with mouse, touch and keyboard** wherever the mechanic allows. One-button games take click/tap, Space and ArrowUp.
3. **Any screen shape.** Must be playable at 375×700 (phone, portrait) and 1400×800. Derive the playfield from `api.width`/`api.height`; centre it; keep the top 90px clear for the HUD. Touch targets at least 44px.
4. **Fair start, rising difficulty.** The first ten seconds are easy; difficulty rises with time or score; a round always ends eventually (a loss, or for puzzles a timer or a finished board). Set `api.intensity`.
5. **Frame-rate independent.** Move everything by `dt`.
6. **Bounded.** Remove objects that leave the screen; no array may grow without limit.
7. **Robust.** `draw` works right after `reset` and after game over. Guard against zero sizes. No `alert`, no `fetch`, no `localStorage`, no extra libraries, no images, no web fonts (canvas text: `'600 16px Barlow, sans-serif'`, big numbers `'italic 700 40px "Barlow Condensed", sans-serif'`).
8. **Turkish text**, sentence case, correct letters (ç ğ ı İ ö ş ü). Short and concrete.
9. **Look.** Dark `void` background, `neon` lines, the player in `coin`/`orange`, dangers in `danger`, pickups in `gold`. Clean shapes, a little glow (`shadowBlur`) is fine. It should feel like the same arcade as the examples.
10. **Size.** Roughly 120–350 lines of game script. Clear names, a few comments on the non-obvious parts.

## meta.json

`description`: one or two short Turkish sentences, at most 110 characters, saying what you do. `tags`: first `"3D"` or `"2D"`, second the inputs, e.g. `"Fare · klavye · dokunmatik"`, `"Tek tuş"`, `"Klavye · dokunmatik"`.

`fis`: the score that earns one ticket. Pick it so a decent 60–90 second round pays about 15 tickets (decent score / 15). The kit hands out the tickets itself when the round ends.

## kapak.svg

`viewBox="0 0 400 250"`, `xmlns`, `role="img"`, a Turkish `aria-label`. First element `<rect width="400" height="250" fill="#0b0a1f"/>`. A simple flat drawing of the game in the palette above, under 2.5 KB, no text, no scripts, no external references.

## Check before you finish

```bash
python3 araclar/kontrol.py <slug> [<slug> ...]
```

It checks the three files, the JSON, the SVG and the script syntax. Fix everything it reports.
