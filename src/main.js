// Código – "Share the Code" film.
// 1. a short kinetic opening (single words, then two phrases)
// 2. a calm screen-by-screen reading of the manifesto (two rules per screen)
// 3. a fade to the full manifesto, which stays on screen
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
const SCREEN_MIN = 5;          // minimum time a reading screen stays up before fading out
const INTRO_MIN = 3.5;         // minimum time for the title and intro screens
const SCREEN_PER_WORD = 0.18;  // extra time for denser screens so they can actually be read
const FADE_OUT = 0.9;
const SCREEN_GAP = 0.2;
const FULL_FADE = 2.5;
const RULES_PER_SCREEN = 3;
const EXIT = 0.8;              // duration of the opening slides' slide-out
const EXIT_EASE = 'power3.inOut';
const SQUISH_START_GAP = 0.1;  // pause between the last row landing and the squish starting
const SQUISH = 0.45;           // duration of each squash / release
const SQUISH_ROW_DELAY = 0.05; // offset between rows
const GAP_EM = 0.3;            // space between words in a brick row, in em
const SCREEN_MAX_H = 800;      // reading text is sized so the densest screen fits within this height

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

  const tl = gsap.timeline({ paused: true });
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
  const START = LOGO_IN + 2 * LOGO_FADE + logoCfg.hold + 0.2;

  // ---------- 1. opening ----------
  // 'scatter': words appear at scattered spots, phrases build word by word.
  // 'bricks': words and phrases stack up as a justified block, row by row, letter by letter.
  const OPENING = params.get('opening') || open.mode || 'scatter';

  function openingScatter() {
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
  function openingBricks() {
    const cfg = open.bricks;
    let t0 = START;
    cfg.slides.forEach((slide) => { slideTimes.push(+t0.toFixed(2)); t0 = slide.echo ? echoSlide(slide.echo, t0) : slide.roll ? rollSlide(slide.roll, t0) : brickSlide(cfg, slide.rows || slide, t0, slide.order); });
    return t0;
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

  let t = OPENING === 'bricks' ? openingBricks() : openingScatter();

  // ---------- 2. reading screens ----------
  const screens = [];
  // title card, then the intro screens (each a few lines)
  [man.title, ...man.intro].forEach((lines, si) => {
    const el = div('screen intro-screen' + (si === 0 ? ' title-screen' : ''));
    const els = []; let n = 0;
    // lines inside a sentence (split by |) sit at the normal line height; a new sentence gets a blank line
    lines.forEach((sentence, li) => {
      sentence.split('|').forEach((line, pi) => {
        const p = document.createElement('p');
        p.style.margin = si === 0 ? '0.25em 0' : (li > 0 && pi === 0 ? '1em 0 0' : '0');
        el.appendChild(p);
        const toks = parse(line);
        els.push(...fill(p, toks)); n += toks.length;
      });
    });
    screens.push({ el, els, n, intro: true });
  });
  for (let i = 0; i < man.rules.length; i += RULES_PER_SCREEN) {
    const el = div('screen');
    const els = []; let n = 0;
    man.rules.slice(i, i + RULES_PER_SCREEN).forEach((text, k) => {
      const li = div('rule', el);
      const num = span({ text: String(i + k + 1).padStart(2, '0'), kind: 'num' });
      li.appendChild(num);
      const p = document.createElement('p'); li.appendChild(p);
      const toks = parse(text);
      els.push(num, ...fill(p, toks));
      n += toks.length;
    });
    screens.push({ el, els, n });
  }
  screens.forEach((s) => hide(s.els));

  // largest reading size at which every rule screen fits
  const ruleScreens = screens.filter((s) => !s.intro);
  let rfs = 76;
  for (; rfs > 30; rfs -= 1) {
    stage.style.setProperty('--rfs', rfs + 'px');
    if (Math.max(...ruleScreens.map((s) => contentHeight(s.el))) <= SCREEN_MAX_H) break;
  }

  let fadeAt = t;
  screens.forEach((s) => {
    const hold = Math.max(s.intro ? INTRO_MIN : SCREEN_MIN, s.n * SCREEN_PER_WORD);
    const stagger = Math.min(0.06, 1.8 / s.els.length);
    reveal(s.els, t, { y: 14, dur: 0.9, stagger });
    fadeAt = t + hold;
    fadeOut(s.el, fadeAt);
    t = fadeAt + FADE_OUT + SCREEN_GAP;
  });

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
  const fullAt = fadeAt + 0.3;
  tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: FULL_FADE, ease: 'power1.inOut', immediateRender: false }, fullAt);
  const DURATION = Math.ceil((fullAt + FULL_FADE + 0.4) * 10) / 10;
  tl.set({}, {}, DURATION);

  // ---------- controls ----------
  window.__duration = DURATION;
  window.__meta = { slideTimes, rfs, fs, DURATION, screens: screens.length, fullAt };
  window.seek = (tt) => { tl.pause(); tl.time(clamp(tt, 0, DURATION), false); };
  window.__ready = true;
  if (params.has('t')) window.seek(Number(params.get('t')));
  if (params.has('guides')) document.body.classList.add('guides');

  if (!RENDER) {
    const fitStage = () => { stage.style.transform = `scale(${Math.min(innerWidth / W, (innerHeight - 34) / H)})`; };
    fitStage(); addEventListener('resize', fitStage);
    const scrub = document.getElementById('scrub'), label = document.getElementById('time'), btn = document.getElementById('play');
    gsap.ticker.add(() => { scrub.value = (tl.time() / DURATION) * 1000; label.textContent = `${tl.time().toFixed(1)}s / ${DURATION}s`; });
    scrub.oninput = () => { tl.pause(); tl.time((scrub.value / 1000) * DURATION); btn.textContent = 'Play'; };
    const toggle = () => { if (tl.paused()) { if (tl.progress() === 1) tl.restart(); else tl.play(); btn.textContent = 'Pause'; } else { tl.pause(); btn.textContent = 'Play'; } };
    btn.onclick = toggle;
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.key === 'ArrowRight') tl.time(tl.time() + 1);
      if (e.key === 'ArrowLeft') tl.time(Math.max(0, tl.time() - 1));
      if (e.key === 'g') document.body.classList.toggle('guides');
    });
  }
}

main().catch((e) => { console.error(e); window.__error = String(e); });
