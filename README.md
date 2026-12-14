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

`npm run render -- --audio path/to/track.mp3` adds a soundtrack: it is looped if shorter than the film, cut to the exact length (animation + hold), optionally started late with `--audio-delay 16` (16s of silence first, e.g. over the intro), faded in over 1.5s and faded out over the last 3s, and encoded as AAC in the MP4. Use a track you have the rights to. Without `--audio` the video has no sound, so check the projector or media player can play audio if you want it (or use the venue's own sound system and keep the MP4 silent).

## Opening styles

Two options for the opening; everything after it is identical.
- `scatter`: words appear at scattered spots, phrases build word by word.
- `bricks` (default): words and phrases stack up like building blocks into one justified block (every row the same width, so type size changes row by row). Rows are built from the bottom up, each entering its own way (`drop`, `slide` or `flip`, set via `enter` on a row's first item). Once built, the words in each two-word row stretch and condense against each other while the block stays justified, then the slide slides out (top row up, bottom row down, middle rows split left/right). The middle opening slide uses a `roll` style instead: its lines repeat on a vertical drum that spins up, slows and lands on the real lines, then the top line slides out right and the bottom line left (`roll` in `data/opening.json`, after the "Rolling" reference). The final opening slide uses an `echo` style: every letter flies in from a random place (a few fainter copies trail it) and, at the end of the slide, the letters explode off screen (`echo` in `data/opening.json`). The fifth slide uses a `disperse` style (after the VASA reference): the words fly in from off screen (top line from the left, next from the right), then break into letters, each stage pushing the pieces further apart across the frame, then everything pulls back together into the clean lines (`disperse` in `data/opening.json`). The ten remaining rules each get their own `phrase` slide (`phrase` in `data/opening.json`: `fx`, `lines`, optional `sub`), each with its own movement: `wave` (letters drop in as a wave), `mask` (rows rise from behind a clip edge), `grow` (letters grow up like bars), `sides` (lines lock in from opposite edges), `zoom` (setup words slam in, last word grows), `settle` (scattered, wobbling letters are lifted into line), `humble` ("you" shrinks as the next line rises), `sliced` (rows cut in half, halves slide together), `type` (typed out) and `flip` (split-flap letters). Slides (each a block of up to 3 rows), widths and spacing are in `bricks` in `data/opening.json`; add or swap rows freely (`light: true` for thin words).

The opening is set in Big Shoulders Display (condensed grotesque, like the Bolshy Bold reference); everything else (title, intro, rules, sign-off) uses Asar. Playfair Display has been removed. Choose with `"mode"` in `data/opening.json`, `?opening=bricks` in the preview, or `npm run render -- --opening bricks --name codigo-reveal-bricks`.

## Structure of the film

0. **Logo (~4s):** the Código logo (`src/images/codigo-logo.svg`) alone in the middle, held for 2s, then cross-fades into the introduction (`logo` in `data/opening.json`). The logo also sits top-right on the final frame.
1. **Static introduction (~18s):** the title card, then the three intro screens, cross-fading one into the next.
2. **Kinetic section (~2 min):** sixteen typographic pieces, one per rule (the first six are squish, roll, echo, squish, disperse, echo; then ten `phrase` slides; all in `bricks.slides` in `data/opening.json`). The section is built at normal speed and played `KINETIC_SLOW` (1.2×) slower.
3. **The scroll (~20s):** all 21 rules and the sign-off roll up the wall in one column (`scroll.speed` in `data/opening.json`, px per second), fading in as the last kinetic piece leaves and scrolling completely off the top before the final frame fades in.
4. **Close:** cross-fade to the full manifesto (all 21 rules), which stays on screen (45s hold in the MP4, plus the separate still).

## Editing content

- `data/manifesto.json` – the final copy: `title` (two lines), `intro` (a list of reading screens, each a list of lines), the 21 `rules` and the `signoff`. `**double stars**` mark bold wording.
- `data/opening.json` – the opening words (position/size/weight on the 1920×1080 frame) and phrases. Currently placeholder picks from the copy.

## Tuning

- Timing constants are at the top of `src/main.js`. An intro screen stays up for `max(INTRO_MIN, words × SCREEN_PER_WORD)` seconds, so dense screens get longer (`XFADE` is the cross-fade length). Each phrase slide's reading time is its `hold` (seconds, before the 1.2× slowdown).
- The full-manifesto screen is auto-sized to fit the safe area (~31px at 1080p).
- Colours / fonts / margins: `src/styles.css` (`--bg`, `--fg`, fonts in `src/fonts`).

## Projection notes

- The reading screens use large type (about 64px) and are comfortable to read. The final all-in-one frame is smaller (~23px on 1080p, about 2% of picture height), so check it on the real wall; if too small, shorten the copy for that frame or render at 4K.
- Pure white on near-black is high contrast; if the room is not dark, swap `--bg` / `--fg`.
- Use the magenta safe-area guide (`g`) when the projector overscan is known.
- Most USB/projector players handle H.264 High @ 4.1, yuv420p, no audio. Re-encode at 25fps with `--fps 25` if the projector prefers PAL rates.
