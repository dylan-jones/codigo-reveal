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

## Music

`npm run render -- --audio path/to/track.mp3` adds a soundtrack: it is looped if shorter than the film, cut to the exact length (animation + hold), faded in over 1.5s and faded out over the last 3s, and encoded as AAC in the MP4. Use a track you have the rights to. Without `--audio` the video has no sound, so check the projector or media player can play audio if you want it (or use the venue's own sound system and keep the MP4 silent).

## Opening styles

Two options for the opening; everything after it is identical.
- `scatter`: words appear at scattered spots, phrases build word by word.
- `bricks` (default): words and phrases stack up like building blocks into one justified block (every row the same width, so type size changes row by row). Rows are built from the bottom up, each entering its own way (`drop`, `slide` or `flip`, set via `enter` on a row's first item). Once built, the words in each two-word row stretch and condense against each other while the block stays justified, then the slide slides out (top row up, bottom row down, middle rows split left/right). The middle opening slide uses a `roll` style instead: its lines repeat on a vertical drum that spins up, slows and lands on the real lines, then the top line slides out right and the bottom line left (`roll` in `data/opening.json`, after the "Rolling" reference). The final opening slide uses an `echo` style: every letter flies in from a random place (a few fainter copies trail it) and, at the end of the slide, the letters explode off screen (`echo` in `data/opening.json`). Slides (each a block of up to 3 rows), widths and spacing are in `bricks` in `data/opening.json`; add or swap rows freely (`light: true` for thin words).

The opening is set in Big Shoulders Display (condensed grotesque, like the Bolshy Bold reference); everything else (title, intro, rules, sign-off) uses Asar. Playfair Display has been removed. Choose with `"mode"` in `data/opening.json`, `?opening=bricks` in the preview, or `npm run render -- --opening bricks --name codigo-reveal-bricks`.

## Structure of the film

0. **Logo (~4s):** the Código logo (`src/images/codigo-logo.svg`) alone in the middle, held for 2s, then fades out (`logo` in `data/opening.json`). The logo also sits top-right on the final frame.
1. **Opening (~20s):** three short slides (max 3 phrases each) built as justified type blocks.
2. **Reading (~55s):** the title card, three intro screens, then the rules three per screen, large type, soft fades.
3. **Close:** fade to the full manifesto (all 21 rules), which stays on screen (45s hold in the MP4, plus the separate still).

## Editing content

- `data/manifesto.json` – the final copy: `title` (two lines), `intro` (a list of reading screens, each a list of lines), the 21 `rules` and the `signoff`. `**double stars**` mark bold wording.
- `data/opening.json` – the opening words (position/size/weight on the 1920×1080 frame) and phrases. Currently placeholder picks from the copy.

## Tuning

- Timing constants are at the top of `src/main.js`. A reading screen stays up for `max(SCREEN_MIN, words × SCREEN_PER_WORD)` seconds, so dense screens get longer. `RULES_PER_SCREEN` sets how many rules share a screen (3).
- Reading text is auto-sized (max 76px) so the densest screen fits; the full-manifesto screen is auto-sized to fit the safe area (~31px at 1080p).
- Colours / fonts / margins: `src/styles.css` (`--bg`, `--fg`, fonts in `src/fonts`).

## Projection notes

- The reading screens use large type (about 64px) and are comfortable to read. The final all-in-one frame is smaller (~23px on 1080p, about 2% of picture height), so check it on the real wall; if too small, shorten the copy for that frame or render at 4K.
- Pure white on near-black is high contrast; if the room is not dark, swap `--bg` / `--fg`.
- Use the magenta safe-area guide (`g`) when the projector overscan is known.
- Most USB/projector players handle H.264 High @ 4.1, yuv420p, no audio. Re-encode at 25fps with `--fps 25` if the projector prefers PAL rates.
