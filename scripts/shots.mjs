// Dev helper: node scripts/shots.mjs 5 12 20 ...  -> out/shots/t-<time>.png
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';

const times = process.argv.slice(2).map(Number);
const server = await startServer(5199);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => console.log('[page]', m.text()));
await page.goto('http://localhost:5199/src/index.html?render' + (process.env.OPENING ? '&opening=' + process.env.OPENING : ''));
await page.waitForFunction('window.__ready || window.__error', null, { timeout: 30000 });
const err = await page.evaluate('window.__error');
if (err) throw new Error(err);
console.log(JSON.stringify(await page.evaluate('window.__meta')));
fs.mkdirSync('out/shots', { recursive: true });
for (const t of times) {
  await page.evaluate((x) => window.seek(x), t);
  await page.screenshot({ path: `out/shots/t-${String(t).padStart(5, '0')}.png` });
}
await browser.close();
server.close();
