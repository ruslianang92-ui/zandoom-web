'use strict';
// Helper lokal: jalan di PC pemain, jadi server publik melihat IP pemain sendiri.
//   node helper.js [--mirror https://alamat/folder/] [--port 8080]
const http = require('node:http');
const dgram = require('node:dgram');
const dns = require('node:dns').promises;
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { queryServer } = require('./lib/query');
const websocket = require('./lib/websocket');

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/session.js': ['session.js', 'text/javascript'],
};
// Hasil build engine (isi branch build-output) diletakkan di folder engine/.
const ENGINE = {
  '/play.html': ['play.html', 'text/html; charset=utf-8'],
  '/zandronum.js': ['zandronum.js', 'text/javascript'],
  '/zandronum.wasm': ['zandronum.wasm', 'application/wasm'],
  '/zandronum.pk3': ['zandronum.pk3', 'application/octet-stream'],
  '/LICENSE.txt': ['LICENSE.txt', 'text/plain'],
  '/SOURCE.txt': ['SOURCE.txt', 'text/plain'],
};

const safeName = n => /^[^\\/:*?"<>|\x00-\x1f]{1,120}\.(wad|pk3|pk7|deh|bex)$/i.test(n);

async function resolveTarget(params) {
  const port = Number(params.get('port') || 10666);
  const host = params.get('host');
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Alamat server salah');
  const { address } = await dns.lookup(host, 4);
  return { address, port };
}

// Unduh ke memori saja (tidak ditulis ke disk), lalu cocokkan MD5 dengan milik server.
async function fetchFile(name, md5, mirrors, limit = 512 * 1024 * 1024) {
  const errors = [];
  for (const mirror of mirrors) {
    const url = new URL(encodeURIComponent(name.toLowerCase()), mirror.replace(/\/?$/, '/'));
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const chunks = [];
      let size = 0;
      for await (const chunk of res.body) {
        if ((size += chunk.length) > limit) throw new Error('file terlalu besar');
        chunks.push(chunk);
      }
      const data = Buffer.concat(chunks);
      if (crypto.createHash('md5').update(data).digest('hex') !== md5) throw new Error('MD5 beda dengan server');
      return data;
    } catch (e) { errors.push(`${url.host}: ${e.message}`); }
  }
  throw new Error(errors.join('; ') || 'Belum ada mirror. Jalankan dengan --mirror <url>');
}

function createServer({ mirrors = [], engine = path.join(__dirname, 'engine') } = {}) {
  // Tolak website lain (dan DNS rebinding) yang mencoba memakai helper ini.
  const trusted = req => {
    const host = req.headers.host || '';
    const origin = req.headers.origin;
    return /^(localhost|127\.0\.0\.1):\d+$/.test(host) && (!origin || origin === `http://${host}`) &&
      !['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
  };
  const reply = (res, status, type, body) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(body);
  };

  const server = http.createServer(async (req, res) => {
    if (!trusted(req)) return reply(res, 403, 'text/plain', 'Ditolak');
    const url = new URL(req.url, 'http://localhost');
    try {
      if (STATIC[url.pathname]) {
        const [file, type] = STATIC[url.pathname];
        return reply(res, 200, type, fs.readFileSync(path.join(__dirname, 'public', file)));
      }
      if (ENGINE[url.pathname]) {
        const [file, type] = ENGINE[url.pathname];
        const full = path.join(engine, file);
        if (!fs.existsSync(full)) return reply(res, 404, 'text/plain', `Tidak ada ${file} di ${engine}`);
        return reply(res, 200, type, fs.readFileSync(full));
      }
      if (url.pathname === '/query') {
        const { address, port } = await resolveTarget(url.searchParams);
        return reply(res, 200, 'application/json', JSON.stringify({ ...await queryServer(address, port), address, port }));
      }
      if (url.pathname === '/file') {
        const name = url.searchParams.get('name') || '';
        const md5 = (url.searchParams.get('md5') || '').toLowerCase();
        if (!safeName(name) || !/^[0-9a-f]{32}$/.test(md5)) throw new Error('Nama file atau MD5 tidak valid');
        return reply(res, 200, 'application/octet-stream', await fetchFile(name, md5, mirrors));
      }
      reply(res, 404, 'text/plain', 'Tidak ada');
    } catch (e) {
      reply(res, 502, 'text/plain; charset=utf-8', e.message);
    }
  });

  // Relay WebSocket <-> UDP. Satu koneksi = satu socket UDP ke satu server.
  server.on('upgrade', async (req, socket) => {
    const url = new URL(req.url, 'http://localhost');
    if (!trusted(req) || url.pathname !== '/udp') return socket.destroy();
    socket.on('error', () => socket.destroy());
    try {
      const { address, port } = await resolveTarget(url.searchParams);
      const udp = dgram.createSocket('udp4');
      await new Promise((ok, fail) => { udp.once('error', fail); udp.connect(port, address, ok); });
      udp.on('error', () => socket.destroy());
      if (socket.destroyed) return udp.close();
      const ws = websocket.accept(req, socket, data => udp.send(data));
      if (!ws) return udp.close();
      udp.on('message', msg => ws.send(msg));
      socket.on('close', () => udp.close());
    } catch { socket.destroy(); }
  });
  return server;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const mirrors = [];
  let port = 8080, engine;
  for (let i = 0; i < args.length; i += 2) {
    if (args[i] === '--mirror' && args[i + 1]) mirrors.push(args[i + 1]);
    else if (args[i] === '--port' && args[i + 1]) port = Number(args[i + 1]);
    else if (args[i] === '--engine' && args[i + 1]) engine = path.resolve(args[i + 1]);
    else { console.error('Pakai: node helper.js [--mirror URL] [--port N] [--engine FOLDER]'); process.exit(1); }
  }
  createServer({ mirrors, engine }).listen(port, '127.0.0.1', () => console.log(`Buka http://localhost:${port}`));
}

module.exports = { createServer, safeName };
