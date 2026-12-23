// Web sunucusu: public/ klasörünü yayınlar ve /ws üzerinden oyun bağlantılarını kabul eder.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { onClose, onMessage, sweepRooms } from './rooms.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
// 3B kütüphanesi pakette durur; büyük olduğu için sıkıştırılıp bellekte tutulur
const VENDOR = fileURLToPath(new URL('../node_modules/three/build', import.meta.url));
const vendorCache = new Map();
async function vendorFile(name) {
  if (!vendorCache.has(name)) vendorCache.set(name, gzipSync(await readFile(join(VENDOR, name))));
  return vendorCache.get(name);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg',
};

export const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const vendor = path.match(/^\/vendor\/(three\.(?:module|core)\.js)$/);
    if (vendor) {
      const body = await vendorFile(vendor[1]);
      res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Content-Encoding': 'gzip', 'Cache-Control': 'public, max-age=604800' });
      return res.end(body);
    }
    const file = join(PUBLIC, path === '/' ? 'index.html' : path);
    if (!file.startsWith(PUBLIC + sep)) throw new Error('forbidden');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bulunamadı');
  }
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => onMessage(ws, raw));
  ws.on('close', () => onClose(ws));
  ws.on('error', () => {});
});

// Sessizce kopan bağlantıları yakalar, boş odaları temizler
const timer = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
  sweepRooms();
}, 20_000);

server.on('close', () => clearInterval(timer));
process.on('SIGTERM', () => process.exit(0));

const port = process.env.PORT ?? 8080;
server.listen(port, () => console.log(`Oyun hazır: http://localhost:${server.address().port}`));
