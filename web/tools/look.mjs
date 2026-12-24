// Open a prototype in a real (headless) browser to play and photograph it from a script:
//   import { look } from '<repo>/web/tools/look.mjs';
//   const { page, shot, errors, close } = await look('zender', { phone: false });
//   await page.click('#start'); await shot('/tmp/x.png'); console.log(errors); await close();
// `page` is a Playwright page. In the page, `window.prelexy` is the running engine session.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

// The desktop size is the real one of a 1440p screen at 2x scale: far less high than it looks.
const [width, height] = (process.env.LOOK_SIZE ?? '1250x480').split('x').map(Number);

export async function look(name, { phone = false, reducedMotion = 'no-preference' } = {}) {
  const { server, url } = await serve();
  const browser = await chromium.launch({
    executablePath: fileURLToPath(new URL('./chromium-capped.sh', import.meta.url)),
    args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  const context = await browser.newContext(
    phone
      ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion }
      : { viewport: { width, height }, reducedMotion },
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !m.location().url.endsWith('favicon.ico') && errors.push(m.text()));
  await page.goto(`${url}/${name}/`);
  return {
    page, errors,
    shot: (path) => page.screenshot({ path }),
    close: async () => { await browser.close(); server.close(); },
  };
}
