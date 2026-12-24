// Local stand-in for the published layout: /<prototype>/ holds its own files plus engine and pack.
//   node web/tools/serve.mjs [port]     then open http://127.0.0.1:<port>/lab/
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const PACK = process.env.PRELEXY_PACK ?? join(ROOT, 'data/local/pack/out');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

export function locate(path) {
  const [, name, ...rest] = normalize(decodeURIComponent(path)).split('/');
  const file = rest.join('/') || 'index.html';
  if (!name || name === 'lab') return join(ROOT, 'web/lab', file); // the page that links all games
  if (file.startsWith('engine/')) return join(ROOT, 'web', file);
  if (['pack.json', 'words.mp3', 'simple.mp3', 'clips.mp3'].includes(file)) return join(PACK, file);
  return join(ROOT, 'web/prototypes', name, file);
}

export function serve(port = 0) {
  const server = createServer((req, res) => {
    const file = locate(new URL(req.url, 'http://x').pathname);
    if (!existsSync(file) || statSync(file).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await serve(Number(process.argv[2] ?? 8900))).url);
