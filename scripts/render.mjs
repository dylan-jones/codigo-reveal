// Renders the film to MP4 (deterministic frame-by-frame capture) and the final still.
//   node scripts/render.mjs [--fps 30] [--scale 1] [--hold 45] [--out out] [--name codigo-reveal] [--opening scatter|stack] [--audio file] [--audio-delay seconds] [--still-only]
// --scale 2 renders 3840x2160. --hold is seconds the final frame stays on screen after the animation.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { startServer } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const fps = Number(opt('fps', 30));
const scale = Number(opt('scale', 1));
const hold = Number(opt('hold', 45));
const outDir = opt('out', 'out');
const name = opt('name', 'codigo-reveal');
const opening = opt('opening', '');
const audio = opt('audio', '');
const audioDelay = Number(opt('audio-delay', 0));   // seconds of silence before the soundtrack starts
const stillOnly = args.includes('--still-only');

fs.mkdirSync(outDir, { recursive: true });
const server = await startServer(5197);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
await page.goto(`http://localhost:5197/src/index.html?render${opening ? '&opening=' + opening : ''}`);
await page.waitForFunction('window.__ready || window.__error', null, { timeout: 60000 });
const err = await page.evaluate('window.__error');
if (err) throw new Error(err);
const duration = await page.evaluate('window.__duration');
console.log(`animation ${duration}s + ${hold}s hold, ${1920 * scale}x${1080 * scale} @ ${fps}fps`);

await page.evaluate((t) => window.seek(t), duration);
await page.screenshot({ path: path.join(outDir, `${name}-final.png`) });
console.log('still written');

if (!stillOnly) {
  const mp4 = path.join(outDir, `${name}.mp4`);
  const frames = Math.ceil(duration * fps) + 1;
  const total = frames / fps + hold;
  // optional soundtrack: optionally delayed, looped if too short, cut to the film's length, faded in and out
  const audioArgs = audio
    ? ['-stream_loop', '-1', '-i', audio, '-map', '0:v', '-map', '1:a', '-af', `${audioDelay ? `adelay=${Math.round(audioDelay * 1000)}:all=1,` : ''}afade=t=in:st=${audioDelay}:d=1.5,afade=t=out:st=${Math.max(0, total - 3)}:d=3`, '-c:a', 'aac', '-b:a', '192k', '-t', String(total)]
    : [];
  const ff = spawn(ffmpegPath, [
    '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    ...audioArgs.slice(0, 4),
    '-vf', `tpad=stop_mode=clone:stop_duration=${hold},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-profile:v', 'high', '-level', scale > 1 ? '5.1' : '4.1',
    '-r', String(fps), ...audioArgs.slice(4), '-movflags', '+faststart', mp4,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))); });

  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.seek(t), Math.min(f / fps, duration));
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 150 === 0) console.log(`frame ${f}/${frames}`);
  }
  ff.stdin.end();
  await done;
  console.log('wrote', mp4);
}
await browser.close();
server.close();
