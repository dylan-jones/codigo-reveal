# Código – Share the Code: kinetic typography film

HTML/CSS + [GSAP](https://gsap.com) timeline, captured frame by frame to MP4. No After Effects needed; this repo is the editable project file.

## Commands

| | |
|---|---|
| `npm run preview` | Live preview at http://localhost:5173 (space = play, ←/→ = ±1s, `g` = safe-area guide, `?t=45` jumps to a time,) |
| `npm run render` | `out/codigo-reveal.mp4` (1920×1080, 30fps, H.264, yuv420p) + `out/codigo-reveal-final.png` |
| `npm run render:4k` | Same at 3840×2160 |
| `npm run still` | Only the final still |
| `node scripts/render.mjs --hold 60 --fps 25` | Options: `--fps`, `--scale`, `--hold` (seconds the last frame stays after the animation) |
| `npm run shots -- 10 30 50` | PNGs at given times in `out/shots/` for quick review |

The MP4 ends by holding the final frame (default 45s), so it goes from animation into the static manifesto with no manual step. Loop the file off, or use the separate still afterwards.

## Opening styles

Two options for the opening; everything after it is identical.
- `scatter` (default): words appear at scattered spots, phrases build word by word.
- `bricks`: words and phrases stack up like building blocks into one justified block (every row the same width, so type size changes row by row). Rows are built from the bottom up, each entering its own way (`drop`, `slide` or `flip`, set via `enter` on a row's first item). Once built, the words in each two-word row stretch and condense against each other while the block stays justified, then settle back. Rows, widths and spacing are in `bricks` in `data/opening.json`; add or swap rows freely (`serif: true` for italic words).

Choose with `"mode"` in `data/opening.json`, `?opening=bricks` in the preview, or `npm run render -- --opening bricks --name codigo-reveal-bricks`.

## Structure of the film

1. **Opening (~30s):** six single words appear one at a time, then two phrases build word by word.
2. **Reading (~85s):** the intro (two screens), then the rules two per screen, large type, soft fades.
3. **Close:** fade to the full manifesto (all 21 rules), which stays on screen (45s hold in the MP4, plus the separate still).

## Editing content

- `data/manifesto.json` – intro, the 21 rules, sign-off. `_underscores_` mark italic emphasis phrases.
- `data/opening.json` – the opening words (position/size/font on the 1920×1080 frame) and phrases. Currently placeholder picks from the copy.

## Tuning

- Timing constants are at the top of `src/main.js`. A reading screen stays up for `max(SCREEN_MIN, words × SCREEN_PER_WORD)` seconds, so dense screens get longer. `RULES_PER_SCREEN` sets how many rules share a screen.
- Reading text is auto-sized (max 64px) so the densest screen fits; the full-manifesto screen is auto-sized to fit the safe area (~23px at 1080p).
- Colours / fonts / margins: `src/styles.css` (`--bg`, `--fg`, fonts in `src/fonts`).

## Projection notes

- The reading screens use large type (about 64px) and are comfortable to read. The final all-in-one frame is smaller (~23px on 1080p, about 2% of picture height), so check it on the real wall; if too small, shorten the copy for that frame or render at 4K.
- Pure white on near-black is high contrast; if the room is not dark, swap `--bg` / `--fg`.
- Use the magenta safe-area guide (`g`) when the projector overscan is known.
- Most USB/projector players handle H.264 High @ 4.1, yuv420p, no audio. Re-encode at 25fps with `--fps 25` if the projector prefers PAL rates.
