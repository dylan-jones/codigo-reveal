// Código – "Share the Code" film.
// 0. the logo on its own
// 1. a static introduction (title card, then the intro screens) cross-fading from one to the next
// 2. a slower kinetic section (several typographic pieces, each leaving the screen in its own way)
// 3. the rules, three per screen, cross-fading into each other
// 4. a cross-fade to the full manifesto, which stays on screen
// Everything is built into one paused GSAP timeline so it can be scrubbed and rendered frame by frame (scripts/render.mjs).

const W = 1920, H = 1080;
const params = new URLSearchParams(location.search);
const RENDER = params.has('render');
if (RENDER) document.body.classList.add('render');

// ---- timing (seconds) ----
const WORD_FIRST = 0.6;        // first opening word appears
const WORD_GAP = 1.2;          // between opening words
const WORD_LIFE = 2.2;         // how long the opening words stay after the last one appears
const PHRASE_HOLD = [3.5, 4.5];
const WORD_STAGGER = 0.42;     // phrase words build in this far apart
const INTRO_MIN = 3.8;         // minimum time for the title and intro screens (including the cross-fade in)
const XFADE = 1.0;             // cross-fade length between static screens
const KINETIC_SLOW = 1.2;      // the kinetic section is built at normal speed, then played this much slower
const SCREEN_PER_WORD = 0.18;  // extra time for denser screens so they can actually be read
const FADE_OUT = 0.9;
const SCREEN_GAP = 0.2;
const FULL_FADE = 2.5;
const EXIT = 0.8;              // duration of the opening slides' slide-out
const EXIT_EASE = 'power3.inOut';
const SQUISH_START_GAP = 0.07;  // pause between the last row landing and the squish starting
const SQUISH = 0.32;           // duration of each squash / release (before KINETIC_SLOW)
const SQUISH_ROW_DELAY = 0.036; // offset between rows
const GAP_EM = 0.3;            // space between words in a brick row, in em

const stage = document.getElementById('stage');
const film = document.getElementById('film');
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// **double stars** toggle bold; every word becomes one token
function parse(text, kind) {
  const out = [];
  text.split('**').forEach((seg, i) => {
    seg.split(/\s+/).filter(Boolean).forEach((w) => out.push({ text: w, bold: i % 2 === 1, kind }));
  });
  return out;
}

const span = (tok) => {
  const s = document.createElement('span');
  s.className = `w${tok.kind ? ' k-' + tok.kind : ''}${tok.bold ? ' bold' : ''}`;
  s.textContent = tok.text;
  return s;
};

// fills parent with word spans; the last two words sit in a no-wrap group so no word is left alone on a line
function fill(parent, toks) {
  const spans = toks.map(span);
  let target = parent;
  spans.forEach((sp, i) => {
    if (i) target.appendChild(document.createTextNode(' '));
    if (i === spans.length - 2 && spans.length > 2) {
      target = document.createElement('span');
      target.style.whiteSpace = 'nowrap';
      parent.appendChild(target);
    }
    target.appendChild(sp);
  });
  return spans;
}

const div = (cls, parent = film) => {
  const d = document.createElement('div');
  d.className = cls;
  parent.appendChild(d);
  return d;
};

const contentHeight = (el) => {
  const kids = [...el.children];
  return kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top;
};

async function main() {
  const [man, open] = await Promise.all([
    fetch('../data/manifesto.json').then((r) => r.json()),
    fetch('../data/opening.json').then((r) => r.json()),
  ]);
  await Promise.all([
    document.fonts.load('400 20px Asar'),
    document.fonts.load('900 20px "Big Shoulders Display"'),
  ]);
  await document.fonts.ready;

  const master = gsap.timeline({ paused: true });
  let tl = master;   // temporarily points at a nested timeline while the kinetic section is built
  const reveal = (els, at, { y = 16, dur = 0.9, stagger = 0.05, ease = 'power2.out' } = {}) =>
    els.forEach((el, i) => tl.fromTo(el, { opacity: 0, y }, { opacity: 1, y: 0, duration: dur, ease, immediateRender: false }, at + i * stagger));
  const fadeOut = (el, at, dur = FADE_OUT) =>
    tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: dur, ease: 'power1.inOut', immediateRender: false }, at);

  // words start hidden; the first tween for each runs from that state
  const hide = (els) => els.forEach((e) => gsap.set(e, { opacity: 0 }));

  // ---------- logo slide: the logo on its own, then it fades out ----------
  const logoSrc = 'images/codigo-logo.svg';
  const logoCfg = open.logo || { width: 1000, hold: 2 };
  const logoSlide = div('logo-slide');
  const logoImg = document.createElement('img');
  logoImg.src = logoSrc; logoImg.style.width = logoCfg.width + 'px';
  logoSlide.appendChild(logoImg);
  await logoImg.decode();
  gsap.set(logoSlide, { opacity: 0 });
  const LOGO_IN = 0.3, LOGO_FADE = 0.7;
  tl.fromTo(logoSlide, { opacity: 0 }, { opacity: 1, duration: LOGO_FADE, ease: 'power1.inOut', immediateRender: false }, LOGO_IN);
  fadeOut(logoSlide, LOGO_IN + LOGO_FADE + logoCfg.hold, LOGO_FADE);
  const START = LOGO_IN + LOGO_FADE + logoCfg.hold + 0.3;   // the introduction fades in as the logo fades out

  // ---------- 1. opening ----------
  // 'scatter': words appear at scattered spots, phrases build word by word.
  // 'bricks': words and phrases stack up as a justified block, row by row, letter by letter.
  const OPENING = params.get('opening') || open.mode || 'scatter';

  function openingScatter(START) {
    const openWords = open.words.map((w) => {
      const el = div('opening' + (w.light ? ' light' : ''));
      el.textContent = w.text;
      el.style.cssText += `left:${w.x}px;top:${w.y}px;font-size:${w.size}px`;
      return el;
    });
    openWords.forEach((el, i) => {
      const at = START + WORD_FIRST + i * WORD_GAP;
      tl.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out', immediateRender: false }, at);
      tl.fromTo(el, { x: -12 }, { x: 14, duration: WORD_LIFE + (openWords.length - i) * WORD_GAP + 1.2, ease: 'none', immediateRender: false }, at);
    });
    let t = START + WORD_FIRST + (openWords.length - 1) * WORD_GAP + WORD_LIFE;
    openWords.forEach((el) => tl.to(el, { opacity: 0, duration: 1.2, ease: 'power1.inOut' }, t));
    t += 1.8;

    open.phrases.forEach((p, i) => {
      const el = div('phrase');
      el.style.fontSize = p.size + 'px';
      const line = document.createElement('p');
      line.style.margin = '0';
      el.appendChild(line);
      const els = fill(line, parse(p.text));
      hide(els);
      reveal(els, t, { y: 26, dur: 1.0, stagger: WORD_STAGGER });
      t += (els.length - 1) * WORD_STAGGER + 1.0 + PHRASE_HOLD[i % PHRASE_HOLD.length];
      fadeOut(el, t, 1.2);
      t += 1.2 + 0.6;
    });
    return t;
  }

  // Bricks: words and phrases typeset as a justified block (every row exactly the same width, so the font size
  // changes row by row). Rows are built from the bottom up like stacked blocks, each row entering in its own way
  // (drop / slide / flip). Once built, the words in each row trade width by stretching and condensing while the
  // block stays justified, then settle back before the block fades.
  const ENTER = ['drop', 'slide', 'flip'];
  const slideTimes = [];
  function openingBricks(tStart) {
    const cfg = open.bricks;
    const kt = gsap.timeline();
    tl = kt;
    let t0 = 0;
    cfg.slides.forEach((slide) => {
      slideTimes.push(+(tStart + t0 * KINETIC_SLOW).toFixed(2));
      t0 = slide.phrase ? phraseSlide(slide.phrase, t0) : slide.echo ? echoSlide(slide.echo, t0) : slide.disperse ? disperseSlide(slide.disperse, t0) : slide.roll ? rollSlide(slide.roll, t0) : brickSlide(cfg, slide.rows || slide, t0, slide.order);
    });
    tl = master;
    kt.timeScale(1 / KINETIC_SLOW);
    master.add(kt, tStart);
    return tStart + t0 * KINETIC_SLOW;
  }

  // Echo: every letter of both lines flies in from a random place and lands in position, with a few fainter copies
  // trailing behind (like the "Optical" reference). At the end of the slide the letters explode off screen.
  function echoSlide(e, tStart) {
    const wrap = div('bricks echo');
    const mk = (text) => {
      const d = document.createElement('div');
      d.className = 'echo-line';
      [...text.toUpperCase()].forEach((c) => {
        const ch = document.createElement('span'); ch.className = 'ch'; ch.textContent = c; d.appendChild(ch);
      });
      wrap.appendChild(d);
      return d;
    };
    const n = e.copies ?? 3, lag = e.lag ?? 0.09, dur = e.flyTime ?? 1.0;
    const lines = [
      { el: mk(e.lead), width: e.leadWidth ?? 1300, delay: 0, y: 0 },
      { el: mk(e.text), width: e.width ?? 1300, delay: e.textDelay ?? 0.5, y: 0 },
    ];
    lines.forEach((L) => { L.el.style.fontSize = '100px'; L.fs = (100 * L.width) / L.el.getBoundingClientRect().width; L.el.style.fontSize = L.fs + 'px'; });
    const gap = e.gap ?? 40;
    const totalH = lines[0].fs * 0.8 + gap + lines[1].fs * 0.8;
    lines[0].y = -totalH / 2 + (lines[0].fs * 0.8) / 2;
    lines[1].y = totalH / 2 - (lines[1].fs * 0.8) / 2;

    const rnd = mulberry(e.seed ?? 7);
    let landed = tStart;
    lines.forEach((L) => {
      const base = [...L.el.children];
      // each letter gets one random start and one random exit; the trailing copies reuse them
      const info = base.map((ch) => {
        const cx = ch.offsetLeft + ch.offsetWidth / 2 - L.el.offsetWidth / 2;
        const ang = Math.atan2(L.y * 0.6 + (rnd() - 0.5) * 500, cx || 1);
        const far = 1900 + rnd() * 600;
        return {
          sx: (rnd() - 0.5) * 3000, sy: (rnd() - 0.5) * 1800, sr: (rnd() - 0.5) * 360, ss: 0.2 + rnd() * 1.6,
          ex: Math.cos(ang) * far * (cx < 0 ? 1 : 1), ey: Math.sin(ang) * far, er: (rnd() - 0.5) * 540,
          delay: rnd() * 0.5,
        };
      });
      const copies = [L.el];
      for (let i = 1; i < n; i++) { const c = L.el.cloneNode(true); wrap.appendChild(c); copies.push(c); }
      copies.forEach((c, i) => {
        gsap.set(c, { xPercent: -50, yPercent: -50, y: L.y, zIndex: 20 - i, opacity: i ? 0.5 / i : 1 });
        const chars = [...c.children];
        chars.forEach((ch, j) => {
          const f = info[j];
          const at = tStart + L.delay + f.delay + i * lag;
          gsap.set(ch, { opacity: 0 });
          tl.fromTo(ch, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none', immediateRender: false }, at);
          tl.fromTo(ch, { x: f.sx, y: f.sy, rotation: f.sr, scale: f.ss }, { x: 0, y: 0, rotation: 0, scale: 1, duration: dur, ease: 'power3.out', immediateRender: false }, at);
          landed = Math.max(landed, at + dur);
        });
        if (i) tl.fromTo(c, { opacity: 0.5 / i }, { opacity: 0, duration: 0.4, ease: 'power1.in', immediateRender: false }, tStart + L.delay + 0.5 + i * lag + dur - 0.3);
      });
      L.info = info; L.base = base;
    });

    // exit: every letter explodes outwards off screen
    const t = landed + (e.hold ?? 1.4);
    lines.forEach((L) => {
      L.base.forEach((ch, j) => {
        const f = L.info[j];
        tl.fromTo(ch, { x: 0, y: 0, rotation: 0, scale: 1 }, { x: f.ex, y: f.ey, rotation: f.er, scale: 1.4, duration: 0.9, ease: 'power3.in', immediateRender: false }, t + f.delay * 0.6);
      });
    });
    return t + 1.2;
  }

  // Disperse: the lines break into words, then into letters, each stage pushing the pieces further apart until
  // the letters are scattered loosely across the whole frame (like the "chaos" reference), then everything pulls
  // back together into the clean lines. Letters keep their reading order across a loose lattice.
  function disperseSlide(d, tStart) {
    const wrap = div('bricks');
    const width = d.width ?? 1500, gap = d.gap ?? 18;
    const rows = d.lines.map((text) => {
      const row = document.createElement('div');
      row.className = 'disp-row';
      const words = [];
      text.toUpperCase().split(' ').forEach((w, wi) => {
        if (wi) row.appendChild(document.createTextNode(' '));
        const ws = document.createElement('span');
        ws.className = 'disp-word';
        const letters = [...w].map((c) => { const ch = document.createElement('span'); ch.className = 'ch'; ch.textContent = c; ws.appendChild(ch); return ch; });
        row.appendChild(ws);
        words.push(letters);
      });
      wrap.appendChild(row);
      return { row, words };
    });
    rows.forEach((r) => { r.row.style.fontSize = '100px'; r.fs = (100 * width) / r.row.getBoundingClientRect().width; });
    wrap.style.gap = gap + 'px';
    rows.forEach((r) => { r.row.style.fontSize = r.fs + 'px'; });

    // home position of every letter (stage coordinates, relative to the centre of the frame)
    const rnd = mulberry(d.seed ?? 3);
    const letters = [];
    rows.forEach((r, ri) => r.words.forEach((wl, wi) => wl.forEach((el) => {
      const b = el.getBoundingClientRect();
      letters.push({ el, ri, word: `${ri}-${wi}`, cx: b.left + b.width / 2 - W / 2, cy: b.top + b.height / 2 - H / 2 });
    })));
    // fully dispersed layout: reading order across a loose lattice that fills the frame
    const cols = d.cols ?? 7, nRows = Math.ceil(letters.length / cols);
    const spanX = d.spreadX ?? 1640, spanY = d.spreadY ?? 840;
    letters.forEach((L, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      L.tx = -spanX / 2 + ((col + 0.5) * spanX) / cols + (rnd() - 0.5) * 70;
      L.ty = -spanY / 2 + ((row + 0.5) * spanY) / nRows + (rnd() - 0.5) * 60;
      L.dx = L.tx - L.cx; L.dy = L.ty - L.cy;
      L.rot = (rnd() - 0.5) * 30;
    });
    // words move together first: each word's displacement is the average of its letters'
    const byWord = {};
    letters.forEach((L) => { (byWord[L.word] ||= []).push(L); });
    Object.values(byWord).forEach((ls) => {
      const ax = ls.reduce((a, L) => a + L.dx, 0) / ls.length, ay = ls.reduce((a, L) => a + L.dy, 0) / ls.length;
      ls.forEach((L) => { L.wx = ax; L.wy = ay; });
    });

    const stages = [
      { at: 0, pos: () => [0, 0], s: 1, rot: 0 },
      { pos: (L) => [L.wx * 0.4, L.wy * 0.5], s: 0.85, rot: 0 },
      { pos: (L) => [L.dx * 0.7, L.dy * 0.7], s: 0.55, rot: 0.5 },
      { pos: (L) => [L.dx, L.dy], s: 0.3, rot: 1 },
    ];
    // words fly in from off screen to their home positions (no fade): the top line from the left, the next from the right,
    // the word nearest each edge leading so they never cross
    let t = tStart;
    const inDur = d.enterTime ?? 1.0, inGap = d.enterGap ?? 0.18;
    let n = 0;
    rows.forEach((r, ri) => {
      const ws = r.words.map((wl) => wl[0].parentElement);
      const seq = ri % 2 ? ws : [...ws].reverse();
      seq.forEach((w, i) => {
        tl.fromTo(w, { x: (ri % 2 ? 1 : -1) * 2400 }, { x: 0, duration: inDur, ease: 'power3.out' }, t + i * inGap + ri * inGap * 0.5);
      });
      n = Math.max(n, seq.length);
    });
    t += inDur + (n - 1) * inGap + inGap * 0.5 * (rows.length - 1) + (d.firstHold ?? 0.9);

    // each stage pushes the pieces further out; pieces nearest the centre go first so they seem to shove the rest
    const order = [...letters].sort((a, b) => Math.hypot(a.cx, a.cy) - Math.hypot(b.cx, b.cy));
    const times = d.stageTimes ?? [0.7, 0.7, 0.9], holds = d.stageHolds ?? [0.3, 0.3, 1.0];
    for (let k = 1; k < stages.length; k++) {
      order.forEach((L, i) => {
        const [fx, fy] = stages[k - 1].pos(L), [tx, ty] = stages[k].pos(L);
        tl.fromTo(L.el,
          { x: fx, y: fy, scale: stages[k - 1].s, rotation: stages[k - 1].rot * L.rot },
          { x: tx, y: ty, scale: stages[k].s, rotation: stages[k].rot * L.rot, duration: times[k - 1], ease: 'power3.inOut', immediateRender: false },
          t + (i / order.length) * 0.25);
      });
      t += times[k - 1] + 0.25 + holds[k - 1];
    }
    // and back together: the outermost letters start first, all landing on the clean lines
    const last = stages[stages.length - 1];
    [...order].reverse().forEach((L, i) => {
      tl.fromTo(L.el,
        { x: last.pos(L)[0], y: last.pos(L)[1], scale: last.s, rotation: last.rot * L.rot },
        { x: 0, y: 0, scale: 1, rotation: 0, duration: d.returnTime ?? 1.2, ease: 'power4.inOut', immediateRender: false },
        t + (i / order.length) * 0.3);
    });
    t += (d.returnTime ?? 1.2) + 0.3 + (d.hold ?? 1.4);

    // exit: the top line slides out to the right, the next to the left
    rows.forEach((r, ri) => {
      tl.fromTo(r.row, { x: 0 }, { x: (ri % 2 ? -1 : 1) * 2400, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, t + ri * 0.08);
    });
    return t + EXIT + rows.length * 0.08 - 0.2;
  }

  // Phrase slides: one rule per slide, set as justified Big Shoulders rows (`lines`, heavy) with an optional
  // supporting sentence (`sub`, lighter). Each `fx` is its own way of arriving and leaving.
  function phraseBuild(p) {
    const wrap = div('bricks');
    const cfg = p.lines.map((text) => ({ text, width: p.width ?? 1500, sub: false }));
    if (p.sub) cfg.push({ text: p.sub, width: p.subWidth ?? 1100, sub: true });
    const rows = cfg.map((c) => {
      const row = document.createElement('div');
      row.className = 'ph-line' + (c.sub ? ' ph-sub' : '');
      wrap.appendChild(row);
      const words = c.text.toUpperCase().split(' ').map((w, wi) => {
        if (wi) row.appendChild(document.createTextNode(' '));
        const el = document.createElement('span');
        el.className = 'ph-word';
        const chars = [...w].map((ch) => { const e = document.createElement('span'); e.className = 'ch'; e.textContent = ch; el.appendChild(e); return e; });
        row.appendChild(el);
        return { el, chars };
      });
      row.style.fontSize = '100px';
      const fs = (100 * c.width) / row.getBoundingClientRect().width;
      return { row, words, chars: words.flatMap((w) => w.chars), sub: c.sub, fs };
    });
    const gap = p.gap ?? 26;
    const total = rows.reduce((a, r) => a + r.fs * 0.8, 0) + gap * (rows.length - 1);
    const k = Math.min(1, 860 / total);
    rows.forEach((r) => { r.fs *= k; r.row.style.fontSize = r.fs + 'px'; });
    wrap.style.gap = gap * k + 'px';
    return { wrap, rows, lead: rows.filter((r) => !r.sub), sub: rows.find((r) => r.sub) };
  }

  function phraseSlide(p, tStart) {
    const b = phraseBuild(p);
    const rnd = mulberry(p.seed ?? 5);
    const T = (el, from, to, at) => tl.fromTo(el, from, { ...to, immediateRender: false }, at);
    // staggered tweens over a list of elements; `from` may be a function of the index; returns when the last one ends
    const seq = (els, from, to, at, step) => {
      els.forEach((e, i) => T(e, typeof from === 'function' ? from(i) : from, to, at + i * step));
      return at + Math.max(0, els.length - 1) * step + (to.duration ?? 0.5);
    };
    const all = b.rows.flatMap((r) => r.chars);
    const out = (r, ri, x, y, at) => T(r.row, { x: 0, y: 0 }, { x, y, duration: EXIT, ease: EXIT_EASE }, at + ri * 0.06);
    const fx = {
      // letters drop in as a wave and fall away again
      wave: {
        in(t0) {
          gsap.set(all, { opacity: 0 });
          let end = t0;
          b.lead.forEach((r, i) => { end = Math.max(end, seq(r.chars, { y: -260, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'back.out(1.6)' }, t0 + i * 0.25, 0.035)); });
          if (b.sub) end = seq(b.sub.chars, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, end - 0.2, 0.018);
          return end;
        },
        out(t) { return seq(all, { y: 0 }, { y: 1300, duration: 0.7, ease: 'power2.in' }, t, 0.012) - 0.2; },
      },
      // each row rises from behind its own edge, then lifts away through the top
      mask: {
        in(t0) {
          b.rows.forEach((r) => { r.row.style.clipPath = 'inset(-12% -3% -12% -3%)'; gsap.set(r.chars, { yPercent: 130 }); });
          let end = t0;
          b.rows.forEach((r, i) => { end = Math.max(end, seq(r.chars, { yPercent: 130 }, { yPercent: 0, duration: 0.8, ease: 'power4.out' }, t0 + i * 0.3, 0.02)); });
          return end;
        },
        out(t) { let end = t; b.rows.forEach((r, i) => { end = Math.max(end, seq(r.chars, { yPercent: 0 }, { yPercent: -130, duration: 0.6, ease: 'power3.in' }, t + i * 0.08, 0.01)); }); return end - 0.2; },
      },
      // letters grow up from the baseline like bars
      grow: {
        in(t0) {
          gsap.set(all, { scaleY: 0, transformOrigin: '50% 100%' });
          let end = t0;
          b.rows.forEach((r, i) => { end = Math.max(end, seq(r.chars, { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: 'back.out(1.5)' }, t0 + i * 0.35, 0.03)); });
          return end;
        },
        out(t) { let end = t; b.rows.forEach((r, i) => { end = Math.max(end, seq(r.chars, { scaleY: 1 }, { scaleY: 0, duration: 0.5, ease: 'power3.in' }, t + i * 0.1, 0.02)); }); return end - 0.2; },
      },
      // two lines slide in from opposite edges and lock together
      sides: {
        in(t0) {
          b.rows.forEach((r, i) => gsap.set(r.row, { x: (i % 2 ? 1 : -1) * 2400 }));
          b.rows.forEach((r, i) => T(r.row, { x: (i % 2 ? 1 : -1) * 2400 }, { x: 0, duration: 1.0, ease: 'power4.out' }, t0 + i * 0.25));
          return t0 + 1.0 + (b.rows.length - 1) * 0.25;
        },
        out(t) { b.rows.forEach((r, i) => out(r, i, (i % 2 ? -1 : 1) * 2400, 0, t)); return t + EXIT + b.rows.length * 0.06 - 0.2; },
      },
      // the setup words slam in one by one, then the last line grows letter by letter
      zoom: {
        in(t0) {
          gsap.set(all, { opacity: 0, scale: 0 });
          let end = t0;
          b.rows.forEach((r, ri) => {
            const last = ri === b.rows.length - 1;
            if (!last) {
              const els = r.words.map((w) => w.el);
              gsap.set(r.chars, { opacity: 1, scale: 1 });
              gsap.set(els, { opacity: 0, scale: 3 });
              end = seq(els, { opacity: 0, scale: 3 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power4.out' }, end, 0.15) + 0.1;
            } else {
              gsap.set(r.chars, { opacity: 0, scale: 0 });
              end = seq(r.chars, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)' }, end, 0.07);
            }
          });
          return end;
        },
        out(t) { b.rows.forEach((r, i) => out(r, i, 0, i === 0 ? -1100 : 1100, t)); return t + EXIT + 0.1; },
      },
      // letters start scattered and wobbling, then are lifted back into line one by one
      settle: {
        in(t0) {
          const st = all.map(() => ({ x: (rnd() - 0.5) * 70, y: (rnd() - 0.5) * 200, r: (rnd() - 0.5) * 55, j: (rnd() - 0.5) * 30 }));
          all.forEach((c, i) => gsap.set(c, { opacity: 0, x: st[i].x, y: st[i].y, rotation: st[i].r }));
          all.forEach((c, i) => {
            const a = st[i], at = t0 + i * 0.02;
            T(c, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none' }, at);
            T(c, { y: a.y }, { y: a.y + a.j, duration: 0.1, repeat: 5, yoyo: true, ease: 'sine.inOut' }, at + 0.3);
            T(c, { x: a.x, y: a.y, rotation: a.r }, { x: 0, y: 0, rotation: 0, duration: 1.0, ease: 'elastic.out(1,0.55)' }, t0 + 1.2 + i * 0.035);
          });
          return t0 + 1.2 + all.length * 0.035 + 1.0;
        },
        out(t) { return seq(all, { y: 0 }, { y: -1300, duration: 0.7, ease: 'power3.in' }, t, 0.012) - 0.2; },
      },
      // the line about "you" shrinks as the next sentence rises under it
      humble: {
        in(t0) {
          const top = b.lead[0], you = top.words[top.words.length - 1];
          const els = top.words.map((w) => w.el);
          gsap.set(els, { opacity: 0, x: -420 });
          els.forEach((e, i) => T(e, { x: -420, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'power3.out' }, t0 + i * 0.16));
          const land = t0 + 0.7 + (els.length - 1) * 0.16 + 0.5;
          const shrink = 0.32, w = you.el.offsetWidth;
          gsap.set(you.el, { transformOrigin: '0% 100%' });
          T(you.el, { scale: 1 }, { scale: shrink, duration: 0.9, ease: 'power3.inOut' }, land);
          T(top.row, { x: 0 }, { x: (w * (1 - shrink)) / 2, duration: 0.9, ease: 'power3.inOut' }, land);
          let end = land + 0.9;
          if (b.sub) { gsap.set(b.sub.chars, { opacity: 0 }); end = seq(b.sub.chars, { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, land + 0.3, 0.02); }
          return Math.max(end, land + 0.9);
        },
        out(t) { b.rows.forEach((r, i) => T(r.row, { y: 0 }, { y: i === 0 ? -1100 : 1100, duration: EXIT, ease: EXIT_EASE }, t + i * 0.06)); return t + EXIT + 0.1; },
      },
      // every row is cut in half; the halves arrive from opposite sides and line up
      sliced: {
        in(t0) {
          const halves = b.rows.map((r) => {
            const cont = document.createElement('div');
            cont.style.position = 'relative';
            r.row.replaceWith(cont);
            const a = r.row, c = r.row.cloneNode(true);
            c.style.position = 'absolute'; c.style.left = '0'; c.style.top = '0';
            a.style.clipPath = 'inset(0 0 50% 0)'; c.style.clipPath = 'inset(50% 0 0 0)';
            cont.appendChild(a); cont.appendChild(c);
            gsap.set(a, { x: -2400 }); gsap.set(c, { x: 2400 });
            return [a, c];
          });
          b.halves = halves;
          halves.forEach(([a, c], i) => {
            T(a, { x: -2400 }, { x: 0, duration: 1.0, ease: 'power4.out' }, t0 + i * 0.15);
            T(c, { x: 2400 }, { x: 0, duration: 1.0, ease: 'power4.out' }, t0 + i * 0.15);
          });
          return t0 + 1.0 + (halves.length - 1) * 0.15;
        },
        out(t) {
          b.halves.forEach(([a, c], i) => {
            T(a, { x: 0 }, { x: 2400, duration: EXIT, ease: EXIT_EASE }, t + i * 0.06);
            T(c, { x: 0 }, { x: -2400, duration: EXIT, ease: EXIT_EASE }, t + i * 0.06);
          });
          return t + EXIT + b.halves.length * 0.06 - 0.2;
        },
      },
      // the lines are typed out one after another
      type: {
        in(t0) {
          gsap.set(all, { opacity: 0 });
          let t = t0;
          b.rows.forEach((r) => {
            const step = r.sub ? 0.025 : 0.05;
            r.chars.forEach((c, i) => T(c, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none' }, t + i * step));
            t += r.chars.length * step + (r.sub ? 0 : 0.35);
          });
          return t;
        },
        out(t) { b.rows.forEach((r, i) => out(r, i, r.sub ? 0 : (i % 2 ? -1 : 1) * 2400, r.sub ? 1100 : 0, t)); return t + EXIT + b.rows.length * 0.06 - 0.2; },
      },
      // letters flip up like split-flap tiles
      flip: {
        in(t0) {
          gsap.set(all, { opacity: 0, rotationX: -90, transformPerspective: 700 });
          let end = t0;
          b.rows.forEach((r, i) => { end = Math.max(end, seq(r.chars, { opacity: 0, rotationX: -90 }, { opacity: 1, rotationX: 0, duration: 0.7, ease: 'back.out(1.5)' }, t0 + i * 0.3, 0.035)); });
          return end;
        },
        out(t) { return seq(all, { opacity: 1, rotationX: 0 }, { opacity: 0, rotationX: 90, duration: 0.5, ease: 'power2.in' }, t, 0.015) - 0.2; },
      },
    }[p.fx];
    const landed = fx.in(tStart);
    return fx.out(landed + (p.hold ?? 1.8));
  }

  // Roll: the slide's lines repeat on a vertical drum that spins up, slows and lands with the real lines in the
  // middle (like the "Rolling" reference). Rows near the top and bottom are foreshortened and fade, as on a barrel.
  function rollSlide(r, tStart) {
    const wrap = div('bricks roll');
    const width = r.width ?? 1500, gap = r.gap ?? 18, radius = r.radius ?? 520;
    const mkRow = (items) => {
      const d = document.createElement('div');
      d.className = 'roll-row';
      items.forEach((item, i) => {
        if (i) d.appendChild(document.createTextNode(' '));
        const o = typeof item === 'string' ? { text: item } : item;
        const sp = document.createElement('span');
        if (o.light) sp.className = 'light';
        sp.textContent = o.text.toUpperCase();
        d.appendChild(sp);
      });
      return d;
    };
    const n = r.lines.length;
    const probes = r.lines.map((items) => { const d = mkRow(items); wrap.appendChild(d); d.style.fontSize = '100px'; return d; });
    const fs = probes.map((d) => (100 * width) / d.getBoundingClientRect().width);
    probes.forEach((d) => d.remove());
    const pitch = (fs.reduce((a, b) => a + b, 0) / n) * 0.8 + gap;
    const turns = r.turns ?? 4;
    const kMin = -(turns * n) - 4, kMax = n + 3;
    const rows = [];
    // the spinning copies are a lighter weight, stretched sideways so every row is as wide as the line that stays
    const COPY_WEIGHT = r.copyWeight ?? 700;
    const stretch = r.lines.map((items, li) => {
      const el = mkRow(items);
      el.style.fontSize = fs[li] + 'px';
      wrap.appendChild(el);
      el.style.fontWeight = 900; const full = el.offsetWidth;
      el.style.fontWeight = COPY_WEIGHT; const light = el.offsetWidth;
      el.remove();
      return full / light;
    });
    for (let k = kMin; k <= kMax; k++) {
      const li = ((k % n) + n) % n;
      const el = mkRow(r.lines[li]);
      el.style.fontSize = fs[li] + 'px';
      wrap.appendChild(el);
      gsap.set(el, { xPercent: -50, yPercent: -50, opacity: 0, fontWeight: COPY_WEIGHT, scaleX: stretch[li] });
      rows.push({ el, k, li });
    }
    // p is the drum position in rows; at rest the real lines (k = 0..n-1) are centred on the frame
    const rest = (n - 1) / 2;
    const state = { p: rest - turns * n, flat: 0 };
    const place = () => {
      const R = radius + state.flat * 1e5;
      rows.forEach(({ el, k }) => {
        const u = k - state.p;
        const th = (u * pitch) / R;
        if (Math.abs(th) >= Math.PI / 2 || (state.flat >= 1 && (k < 0 || k >= n))) { gsap.set(el, { opacity: 0 }); return; }
        const c = Math.cos(th);
        const real = k >= 0 && k < n;
        gsap.set(el, { y: R * Math.sin(th), scaleY: c, opacity: Math.min(1, c * 1.6) * (real ? 1 : 1 - state.flat) });
      });
    };
    place();
    gsap.set(wrap, { opacity: 0 });
    const spin = r.spin ?? 3.2;
    tl.fromTo(wrap, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none', immediateRender: false }, tStart);
    tl.fromTo(state, { p: rest - turns * n }, { p: rest, duration: spin, ease: 'power3.out', immediateRender: false, onUpdate: place }, tStart);
    // the lines that stay turn from thin to bold as the drum comes to rest
    rows.filter((row) => row.k >= 0 && row.k < n).forEach((row) => {
      tl.fromTo(row.el, { fontWeight: COPY_WEIGHT, scaleX: stretch[row.li] }, { fontWeight: 900, scaleX: 1, duration: 1.0, ease: 'power2.inOut', immediateRender: false }, tStart + spin - 1.1);
    });
    tl.fromTo(state, { flat: 0 }, { flat: 1, duration: 0.7, ease: 'power2.inOut', immediateRender: false, onUpdate: place }, tStart + spin - 0.4);
    const t = tStart + spin + 0.3 + (r.hold ?? 1.4);
    // exit: the top line slides out to the right, the next to the left, and so on
    rows.filter((row) => row.k >= 0 && row.k < n).forEach((row) => {
      const dir = row.k % 2 ? -1 : 1;
      tl.fromTo(row.el, { x: 0 }, { x: dir * 2400, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, t + row.k * 0.08);
    });
    return t + EXIT + n * 0.08 - 0.2;
  }

  function brickSlide(cfg, slideRows, tStart, order) {
    const wrap = div('bricks');
    const rows = slideRows.map((items, ri) => {
      const row = div('brick-row', wrap);
      const chars = [], words = [];
      items.forEach((item) => {
        const o = typeof item === 'string' ? { text: item } : item;
        const word = document.createElement('span');
        word.className = 'brick-word' + (o.light ? ' light' : '');
        [...o.text.toUpperCase()].forEach((c) => {
          const ch = document.createElement('span');
          ch.className = 'ch'; ch.textContent = c;
          word.appendChild(ch); chars.push(ch);
        });
        row.appendChild(word);
        words.push(word);
      });
      const enter = (typeof items[0] === 'object' && items[0].enter) || ENTER[ri % ENTER.length];
      return { row, words, chars, enter, lh: 0.8 };
    });

    // natural (unscaled) width of every word at 100px, then each row's font size from the common block width
    rows.forEach((r) => {
      r.row.style.fontSize = '100px';
      r.nat = r.words.map((w) => w.getBoundingClientRect().width);
      r.natTotal = r.nat.reduce((a, b) => a + b, 0) + GAP_EM * 100 * (r.words.length - 1);
    });
    const gap = cfg.rowGap ?? 14;
    const perPx = rows.reduce((a, r) => a + (100 * r.lh) / r.natTotal, 0);
    const width = Math.min(cfg.width, (cfg.maxHeight - gap * (rows.length - 1)) / perPx);
    wrap.style.gap = gap + 'px';
    rows.forEach((r) => {
      r.fs = (100 * width) / r.natTotal;
      r.row.style.cssText += `font-size:${r.fs}px;width:${width}px;height:${r.fs * r.lh}px;line-height:${r.lh}`;
      r.gapPx = GAP_EM * r.fs;
      r.avail = width - r.gapPx * (r.words.length - 1);
      r.natPx = r.nat.map((n) => (n * r.fs) / 100);
      r.share0 = r.natPx.map((n) => n / r.avail);
    });

    // positions words in a row from their width shares (the scale of each word follows from its share)
    const layoutRow = (r, shares) => {
      let x = 0;
      r.words.forEach((w, i) => {
        const wpx = shares[i] * r.avail;
        gsap.set(w, { x, scaleX: wpx / r.natPx[i], transformOrigin: '0 50%' });
        x += wpx + r.gapPx;
      });
    };
    rows.forEach((r) => layoutRow(r, r.share0));

    // an alternative width split for each multi-word row, kept within a tasteful stretch range
    rows.forEach((r, ri) => {
      if (r.words.length < 2) return;
      for (const k of ri % 2 ? [0.74, 1.3, 0.85, 1.15] : [1.3, 0.74, 1.15, 0.85]) {
        const first = (r.natPx[0] * k) / r.avail;
        const rest = 1 - first;
        const restNat = r.share0.slice(1).reduce((a, b) => a + b, 0);
        const m = rest / restNat;
        if (m > 0.55 && m < 1.7) { r.share1 = [first, ...r.share0.slice(1).map((v) => v * m)]; break; }
      }
    });

    // entrance: rows build in the given order (row indexes, top = 0); default is bottom row first
    let t = tStart;
    (order ? order.map((ri) => rows[ri]) : [...rows].reverse()).forEach((r, i) => {
      const n = r.chars.length;
      const stagger = Math.min(0.03, 0.6 / n);
      const dir = i % 2 ? 1 : -1;
      const from = { drop: { y: -170 }, slide: { x: dir * 420 }, flip: { rotationX: -95, y: 30, transformPerspective: 700, transformOrigin: '50% 100%' } }[r.enter];
      const to = { y: 0, x: 0, rotationX: 0 };
      gsap.set(r.chars, { opacity: 0, ...from });
      tl.fromTo(r.chars, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none', stagger, immediateRender: false }, t);
      tl.fromTo(r.chars, from, {
        ...to, duration: r.enter === 'slide' ? 0.8 : 0.6, ease: r.enter === 'drop' ? 'back.out(1.8)' : r.enter === 'slide' ? 'power4.out' : 'back.out(1.4)',
        stagger: r.enter === 'slide' ? stagger * 0.6 : stagger, immediateRender: false,
      }, t);
      t += 0.3 + n * stagger + 0.08;
    });
    t += SQUISH_START_GAP;

    // words trade width within their rows (and back), the block staying justified throughout
    const swap = (at, key, rowDelay) => rows.forEach((r, ri) => {
      if (!r.share1) return;
      const from = key === 'out' ? r.share0 : r.share1, goal = key === 'out' ? r.share1 : r.share0;
      const state = { p: 0 };
      tl.fromTo(state, { p: 0 }, {
        p: 1, duration: SQUISH, ease: 'power3.inOut', immediateRender: false,
        onUpdate: () => layoutRow(r, from.map((v, i) => v + (goal[i] - v) * state.p)),
      }, at + ri * rowDelay);
    });
    // squash fast, then reverse back to the natural widths
    const sq = rows.length * SQUISH_ROW_DELAY;
    swap(t, 'out', SQUISH_ROW_DELAY);
    swap(t + SQUISH + sq + 0.1, 'back', SQUISH_ROW_DELAY);
    t += 2 * SQUISH + 2 * sq + 0.1 + (cfg.hold ?? 1.2);
    // exit: top row slides up, bottom row slides down, the rows between split in half and slide out to opposite sides
    const n = rows.length;
    rows.forEach((r, ri) => {
      const at = t + ri * 0.06;
      if (n > 1 && ri === 0) tl.fromTo(r.row, { y: 0 }, { y: -1100, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, at);
      else if (n > 1 && ri === n - 1) tl.fromTo(r.row, { y: 0 }, { y: 1100, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, at);
      else {
        let left, right;
        if (r.words.length > 1) {
          const half = Math.ceil(r.words.length / 2);
          left = r.words.slice(0, half).flatMap((w) => [...w.children]);
          right = r.words.slice(half).flatMap((w) => [...w.children]);
        } else {
          const half = Math.ceil(r.chars.length / 2);
          left = r.chars.slice(0, half); right = r.chars.slice(half);
        }
        tl.fromTo(left, { x: 0 }, { x: -2400, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, at);
        tl.fromTo(right, { x: 0 }, { x: 2400, duration: EXIT, ease: EXIT_EASE, immediateRender: false }, at);
      }
    });
    return t + EXIT + n * 0.06 - 0.2;
  }

  // ---------- screens ----------
  const makeScreen = (cls) => { const el = div(cls); gsap.set(el, { opacity: 0 }); return el; };

  // title card + intro screens
  const introScreens = [];
  [man.title, ...man.intro].forEach((lines, si) => {
    const el = makeScreen('screen intro-screen' + (si === 0 ? ' title-screen' : ''));
    let n = 0;
    // lines inside a sentence (split by |) sit at the normal line height; a new sentence gets a blank line
    lines.forEach((sentence, li) => {
      sentence.split('|').forEach((line, pi) => {
        const p = document.createElement('p');
        p.style.margin = si === 0 ? '0.25em 0' : (li > 0 && pi === 0 ? '1em 0 0' : '0');
        el.appendChild(p);
        n += fill(p, parse(line)).length;
      });
    });
    introScreens.push({ el, n, min: INTRO_MIN });
  });

  // each screen fades in as the previous one fades out; returns when the last screen starts to fade out
  function crossfadeScreens(list, tStart) {
    let t = tStart;
    list.forEach((s) => {
      tl.fromTo(s.el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: XFADE, ease: 'power1.inOut', immediateRender: false }, t);
      t += Math.max(s.min, s.n * SCREEN_PER_WORD);
      tl.fromTo(s.el, { opacity: 1 }, { opacity: 0, duration: XFADE, ease: 'power1.inOut', immediateRender: false }, t);
    });
    return t;
  }

  // 1. static introduction, 2. kinetic section (one slide per rule), 3. the scroll, 4. the full manifesto
  const introOut = crossfadeScreens(introScreens, START);
  const kineticAt = introOut + 0.4;
  const kineticEnd = OPENING === 'bricks' ? openingBricks(kineticAt) : openingScatter(kineticAt);

  // ---------- scroll: every rule rolls up the wall in one column ----------
  const scrollAt = kineticEnd - 0.4;
  const scroll = div('scroll');
  gsap.set(scroll, { opacity: 0 });
  const track = div('scroll-track', scroll);
  man.rules.forEach((text, i) => {
    const li = div('rule', track);
    li.appendChild(span({ text: String(i + 1).padStart(2, '0'), kind: 'num' }));
    const p = document.createElement('p'); li.appendChild(p);
    fill(p, parse(text));
  });
  const signEl = document.createElement('p'); signEl.className = 'sign'; track.appendChild(signEl);
  fill(signEl, parse(man.signoff, 'sign'));
  const speed = open.scroll?.speed ?? 170;
  const y0 = H * 0.92, y1 = -track.offsetHeight - 20;   // enters at the bottom and scrolls fully off the top
  const scrollTime = (y0 - y1) / speed;
  gsap.set(track, { y: y0 });
  tl.fromTo(scroll, { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power1.inOut', immediateRender: false }, scrollAt);
  tl.fromTo(track, { y: y0 }, { y: y1, duration: scrollTime, ease: 'none', immediateRender: false }, scrollAt);
  const rulesOut = scrollAt + scrollTime + 0.3;   // the final frame only fades in once the scroll is empty

  // ---------- 3. full manifesto ----------
  const full = div('full');
  gsap.set(full, { opacity: 0 });
  const corner = document.createElement('img'); corner.className = 'logo-corner'; corner.src = logoSrc; full.appendChild(corner);
  await corner.decode();
  const inner = div('inner', full);
  const head = div('title', inner);
  man.title.forEach((line) => { const p = document.createElement('p'); head.appendChild(p); fill(p, parse(line)); });
  const cols = div('cols', inner);
  const list = document.createElement('ol'); list.className = 'col'; cols.appendChild(list);   // CSS columns balance the three columns
  man.rules.forEach((text, i) => {
    const li = document.createElement('li'); li.className = 'rule';
    li.appendChild(span({ text: String(i + 1).padStart(2, '0'), kind: 'num' }));
    const p = document.createElement('p'); li.appendChild(p);
    fill(p, parse(text));
    list.appendChild(li);
  });
  const sign = document.createElement('p'); sign.className = 'sign'; inner.appendChild(sign);
  fill(sign, parse(man.signoff, 'sign'));
  // largest body size at which the whole manifesto fits the safe area
  let fs = 44;
  for (; fs > 16; fs -= 0.5) {
    stage.style.setProperty('--fs', fs + 'px');
    if (inner.offsetHeight <= H - 140) break;
  }
  const fullAt = rulesOut;
  master.fromTo(full, { opacity: 0 }, { opacity: 1, duration: FULL_FADE, ease: 'power1.inOut', immediateRender: false }, fullAt);
  const DURATION = Math.ceil((fullAt + FULL_FADE + 0.4) * 10) / 10;
  master.set({}, {}, DURATION);

  // ---------- controls ----------
  window.__duration = DURATION;
  window.__meta = { introAt: START, kineticAt, scrollAt, slideTimes, fs, DURATION, screens: introScreens.length, fullAt };
  window.seek = (tt) => { master.pause(); master.time(clamp(tt, 0, DURATION), false); };
  window.__ready = true;
  if (params.has('t')) window.seek(Number(params.get('t')));
  if (params.has('guides')) document.body.classList.add('guides');

  if (!RENDER) {
    const fitStage = () => { stage.style.transform = `scale(${Math.min(innerWidth / W, (innerHeight - 34) / H)})`; };
    fitStage(); addEventListener('resize', fitStage);
    const scrub = document.getElementById('scrub'), label = document.getElementById('time'), btn = document.getElementById('play');
    gsap.ticker.add(() => { scrub.value = (master.time() / DURATION) * 1000; label.textContent = `${master.time().toFixed(1)}s / ${DURATION}s`; });
    scrub.oninput = () => { master.pause(); master.time((scrub.value / 1000) * DURATION); btn.textContent = 'Play'; };
    const toggle = () => { if (master.paused()) { if (master.progress() === 1) master.restart(); else master.play(); btn.textContent = 'Pause'; } else { master.pause(); btn.textContent = 'Play'; } };
    btn.onclick = toggle;
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.key === 'ArrowRight') master.time(master.time() + 1);
      if (e.key === 'ArrowLeft') master.time(Math.max(0, master.time() - 1));
      if (e.key === 'g') document.body.classList.toggle('guides');
    });
  }
}

main().catch((e) => { console.error(e); window.__error = String(e); });
