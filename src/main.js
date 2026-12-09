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
const SCREEN_PER_WORD = 0.18;  // extra time for denser screens so they can actually be read
const FADE_OUT = 0.9;
const SCREEN_GAP = 0.2;
const FULL_FADE = 2.5;
const RULES_PER_SCREEN = 2;
const GAP_EM = 0.3;            // space between words in a brick row, in em
const SCREEN_MAX_H = 800;      // reading text is sized so the densest screen fits within this height

const stage = document.getElementById('stage');
const film = document.getElementById('film');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function parse(text, kind) {
  let em = false;
  return text.split(/\s+/).map((raw) => {
    let w = raw, endEm = false;
    if (w.startsWith('_')) { em = true; w = w.slice(1); }
    if (w.endsWith('_')) { endEm = true; w = w.slice(0, -1); }
    const t = { text: w, em, kind };
    if (endEm) em = false;
    return t;
  });
}

const span = (tok) => {
  const s = document.createElement('span');
  s.className = `w${tok.kind ? ' k-' + tok.kind : ''}${tok.em ? ' em' : ''}`;
  s.textContent = tok.text;
  return s;
};

// fills parent with word spans; the last two words are joined so no word is left alone on a line
function fill(parent, toks) {
  return toks.map((t, i) => {
    if (i) parent.appendChild(document.createTextNode(i === toks.length - 1 ? '\u00a0' : ' '));
    const s = span(t);
    parent.appendChild(s);
    return s;
  });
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
    document.fonts.load('italic 400 20px "Playfair Display"'),
    document.fonts.load('700 20px "Playfair Display"'),
  ]);
  await document.fonts.ready;

  const tl = gsap.timeline({ paused: true });
  const reveal = (els, at, { y = 16, dur = 0.9, stagger = 0.05, ease = 'power2.out' } = {}) =>
    els.forEach((el, i) => tl.fromTo(el, { opacity: 0, y }, { opacity: 1, y: 0, duration: dur, ease, immediateRender: false }, at + i * stagger));
  const fadeOut = (el, at, dur = FADE_OUT) =>
    tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: dur, ease: 'power1.inOut', immediateRender: false }, at);

  // words start hidden; the first tween for each runs from that state
  const hide = (els) => els.forEach((e) => gsap.set(e, { opacity: 0 }));

  // ---------- 1. opening ----------
  // 'scatter': words appear at scattered spots, phrases build word by word.
  // 'bricks': words and phrases stack up as a justified block, row by row, letter by letter.
  const OPENING = params.get('opening') || open.mode || 'scatter';

  function openingScatter() {
    const openWords = open.words.map((w) => {
      const el = div('opening' + (w.serif ? ' serif' : ''));
      el.textContent = w.text;
      el.style.cssText += `left:${w.x}px;top:${w.y}px;font-size:${w.size}px`;
      return el;
    });
    openWords.forEach((el, i) => {
      const at = WORD_FIRST + i * WORD_GAP;
      tl.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out', immediateRender: false }, at);
      tl.fromTo(el, { x: -12 }, { x: 14, duration: WORD_LIFE + (openWords.length - i) * WORD_GAP + 1.2, ease: 'none', immediateRender: false }, at);
    });
    let t = WORD_FIRST + (openWords.length - 1) * WORD_GAP + WORD_LIFE;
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
  function openingBricks() {
    const cfg = open.bricks;
    const wrap = div('bricks');
    const rows = cfg.rows.map((items, ri) => {
      const row = div('brick-row', wrap);
      const chars = [], words = [];
      items.forEach((item) => {
        const o = typeof item === 'string' ? { text: item } : item;
        const word = document.createElement('span');
        word.className = 'brick-word' + (o.serif ? ' serif' : '');
        [...(o.serif ? o.text : o.text.toUpperCase())].forEach((c) => {
          const ch = document.createElement('span');
          ch.className = 'ch'; ch.textContent = c;
          word.appendChild(ch); chars.push(ch);
        });
        row.appendChild(word);
        words.push(word);
      });
      const enter = (typeof items[0] === 'object' && items[0].enter) || ENTER[ri % ENTER.length];
      return { row, words, chars, enter, lh: items.every((i) => i.serif) ? 1.1 : 0.8 };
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
      for (const k of ri % 2 ? [0.74, 1.3] : [1.3, 0.74]) {
        const first = (r.natPx[0] * k) / r.avail;
        const rest = 1 - first;
        const restNat = r.share0.slice(1).reduce((a, b) => a + b, 0);
        const m = rest / restNat;
        if (m > 0.6 && m < 1.5) { r.share1 = [first, ...r.share0.slice(1).map((v) => v * m)]; break; }
      }
    });

    // entrance, bottom row first
    let t = WORD_FIRST;
    [...rows].reverse().forEach((r, i) => {
      const n = r.chars.length;
      const stagger = Math.min(0.045, 0.9 / n);
      const dir = i % 2 ? 1 : -1;
      const from = { drop: { y: -170 }, slide: { x: dir * 420 }, flip: { rotationX: -95, y: 30, transformPerspective: 700, transformOrigin: '50% 100%' } }[r.enter];
      const to = { y: 0, x: 0, rotationX: 0 };
      gsap.set(r.chars, { opacity: 0, ...from });
      tl.fromTo(r.chars, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none', stagger, immediateRender: false }, t);
      tl.fromTo(r.chars, from, {
        ...to, duration: r.enter === 'slide' ? 1.0 : 0.8, ease: r.enter === 'drop' ? 'back.out(1.8)' : r.enter === 'slide' ? 'power4.out' : 'back.out(1.4)',
        stagger: r.enter === 'slide' ? stagger * 0.6 : stagger, immediateRender: false,
      }, t);
      t += 0.55 + n * stagger + (i === rows.length - 2 ? 0.8 : 0.1);   // a beat before the final (top) phrase
    });
    t += 0.8;

    // words trade width within their rows (and back), the block staying justified throughout
    const swap = (at, key, rowDelay) => rows.forEach((r, ri) => {
      if (!r.share1) return;
      const from = key === 'out' ? r.share0 : r.share1, goal = key === 'out' ? r.share1 : r.share0;
      const state = { p: 0 };
      tl.fromTo(state, { p: 0 }, {
        p: 1, duration: 1.5, ease: 'power3.inOut', immediateRender: false,
        onUpdate: () => layoutRow(r, from.map((v, i) => v + (goal[i] - v) * state.p)),
      }, at + ri * rowDelay);
    });
    swap(t, 'out', 0.14);
    swap(t + 3.2, 'back', 0.14);
    t += 3.2 + 1.5 + rows.length * 0.14 + (cfg.hold ?? 2);
    fadeOut(wrap, t, 1.2);
    return t + 1.2 + 0.6;
  }

  let t = OPENING === 'bricks' ? openingBricks() : openingScatter();

  // ---------- 2. reading screens ----------
  const screens = [];
  const sentences = man.intro.match(/[^.!?]+[.!?]+/g).map((s) => s.trim());
  sentences.forEach((s) => {
    const el = div('screen intro-screen');
    const p = document.createElement('p'); p.style.margin = '0'; el.appendChild(p);
    screens.push({ el, els: fill(p, parse(s)), n: s.split(/\s+/).length, intro: true });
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
  let rfs = 64;
  for (; rfs > 30; rfs -= 1) {
    stage.style.setProperty('--rfs', rfs + 'px');
    if (Math.max(...ruleScreens.map((s) => contentHeight(s.el))) <= SCREEN_MAX_H) break;
  }

  let fadeAt = t;
  screens.forEach((s) => {
    const hold = Math.max(SCREEN_MIN, s.n * SCREEN_PER_WORD);
    reveal(s.els, t, { y: 14, dur: 0.9, stagger: Math.min(0.06, 1.8 / s.els.length) });
    fadeAt = t + hold;
    fadeOut(s.el, fadeAt);
    t = fadeAt + FADE_OUT + SCREEN_GAP;
  });

  // ---------- 3. full manifesto ----------
  const full = div('full');
  gsap.set(full, { opacity: 0 });
  const inner = div('inner', full);
  const intro = document.createElement('p'); intro.className = 'intro'; inner.appendChild(intro);
  fill(intro, parse(man.intro, 'intro'));
  const cols = div('cols', inner);
  const colEls = [0, 1, 2].map(() => { const c = document.createElement('ol'); c.className = 'col'; cols.appendChild(c); return c; });
  man.rules.forEach((text, i) => {
    const li = document.createElement('li'); li.className = 'rule';
    li.appendChild(span({ text: String(i + 1).padStart(2, '0'), kind: 'num' }));
    const p = document.createElement('p'); li.appendChild(p);
    fill(p, parse(text));
    colEls[Math.floor(i / 7)].appendChild(li);
  });
  const sign = div('sign', inner);
  man.signoff.forEach((text, i) => {
    const p = document.createElement('p'); sign.appendChild(p);
    fill(p, parse(text, 'sign' + (i + 1)));
  });
  // largest body size at which the whole manifesto fits the safe area
  let fs = 36;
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
  window.__meta = { rfs, fs, DURATION, screens: screens.length, fullAt };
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
