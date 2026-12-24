// A game inside a frame from another site, the way claude.ai shows an artifact: does it hear the
// keyboard straight after loading, and after a click?   node web/tools/framed.mjs [game ...]
import http from 'node:http';
import { look } from './look.mjs';

const GAMES = ['zender', 'kelder', 'doe', 'slagwerk', 'stempelkantoor', 'woordpoker', 'veiling', 'smederij', 'stilstand', 'appje'];
const picked = process.argv.slice(2);
for (const name of picked.length ? picked : GAMES) {
  const { page, errors, close } = await look(name);
  const src = page.url();
  const outer = http.createServer((q, r) => r.setHeader('content-type', 'text/html').end(
    `<!doctype html><style>body{margin:0}iframe{border:0;width:100vw;height:430px;display:block;margin-top:44px}</style>
     <iframe sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups" allow="autoplay" src="${src}"></iframe>`));
  await new Promise((r) => outer.listen(0, '127.0.0.1', r));
  await page.goto(`http://localhost:${outer.address().port}/`); // localhost and 127.0.0.1 are different sites
  await page.waitForTimeout(4000);
  const frame = page.frames().find((f) => f.url() === src);
  await frame.evaluate(() => { window.heard = 0; addEventListener('keydown', () => window.heard++, true); });
  const heard = async () => { await page.keyboard.press('Shift'); await page.waitForTimeout(150); return frame.evaluate(() => window.heard); };
  const loaded = await heard();
  await page.mouse.click(620, 300);
  await page.waitForTimeout(300);
  const clicked = (await heard()) - loaded;
  console.log(name.padEnd(15), 'after loading:', loaded ? 'hears keys' : 'DEAF', '| after a click:', clicked ? 'hears keys' : 'DEAF', errors.length ? errors.slice(0, 2) : '');
  await close(); outer.close();
}
