// Web sunucusu: public/ klasörünü yayınlar ve /ws üzerinden oyun bağlantılarını kabul eder.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { onNoktaClose, onNoktaMessage, sweepNokta } from './nokta.js';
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
    const file = join(PUBLIC, path.endsWith('/') ? `${path}index.html` : path);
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

// Her oyunun kendi bağlantı yolu vardır: Hamamcan Tower /ws, Nokta Kuşatma /nokta-ws
function accept(maxPayload, onMsg, onEnd) {
  const wss = new WebSocketServer({ noServer: true, maxPayload });
  wss.on('connection', (ws) => {
    ws.alive = true;
    ws.lastSeen = Date.now();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('message', (raw) => { ws.lastSeen = Date.now(); onMsg(ws, raw); });
    ws.on('close', () => onEnd(ws));
    ws.on('error', () => {});
  });
  return wss;
}
const paths = {
  '/ws': accept(2048, onMessage, onClose),
  '/nokta-ws': accept(16384, onNoktaMessage, onNoktaClose),
};
server.on('upgrade', (req, socket, head) => {
  const path = req.url.split('?')[0];
  if (!Object.hasOwn(paths, path)) return socket.destroy();
  paths[path].handleUpgrade(req, socket, head, (ws) => paths[path].emit('connection', ws, req));
});

// Sessizce kopan ve açık unutulan bağlantıları kapatır, boş odaları temizler.
// Cloud Run açık bağlantı oldukça ücret yazar; oyuncu dokununca sayfa yeniden bağlanır.
const IDLE_MS = 20 * 60_000;
const timer = setInterval(() => {
  for (const ws of [...paths['/ws'].clients, ...paths['/nokta-ws'].clients]) {
    if (!ws.alive) { ws.terminate(); continue; }
    if (Date.now() - ws.lastSeen > IDLE_MS) { ws.close(4001, 'idle'); continue; }
    ws.alive = false;
    ws.ping();
  }
  sweepRooms();
  sweepNokta();
}, 20_000);

server.on('close', () => clearInterval(timer));
process.on('SIGTERM', () => process.exit(0));

const port = process.env.PORT ?? 8080;
server.listen(port, () => console.log(`Oyun hazır: http://localhost:${server.address().port}`));
