'use strict';
const test = require('node:test');
const assert = require('node:assert');
const dgram = require('node:dgram');
const http = require('node:http');
const crypto = require('node:crypto');
const huffman = require('../lib/huffman');
const { queryServer, SQF, RESPONSE, SEGMENTED } = require('../lib/query');
const { createServer, safeName } = require('../helper');

const long = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
const short = v => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
const str = s => Buffer.from(s + '\0', 'latin1');
const byte = v => Buffer.from([v]);
const md5 = d => crypto.createHash('md5').update(d).digest('hex');

const mod = Buffer.from('isi mod palsu');
// Urutan field mengikuti SERVER_MASTER_SendServerInfo.
const body = Buffer.concat([long(1), str('3.2.1'),
  long(Object.values(SQF).reduce((a, b) => a | b, 0)),
  str('Server Tes'), str('http://contoh'), str('MAP01'),
  byte(2), str('Mod.pk3'), str('skins.pk3'), str('doom2.wad'),
  byte(1), byte(1), byte(0), long(1), byte(2), str(md5(mod)), str(md5('x'))]);

const listen = s => new Promise(ok => s.listen(0, '127.0.0.1', () => ok(s.address().port)));

async function fakeServer(t, segmented) {
  const udp = dgram.createSocket('udp4');
  udp.on('message', (msg, from) => {
    const send = b => udp.send(huffman.encode(b), from.port, from.address);
    const plain = huffman.decode(msg);
    if (plain.length < 4 || plain.readUInt32LE(0) !== 199) return udp.send(msg, from.port, from.address); // gema
    if (!segmented) return send(Buffer.concat([long(RESPONSE), body]));
    const cut = 40;
    const parts = [[0, body.subarray(0, cut)], [cut, body.subarray(cut)]];
    for (const i of [1, 0]) { // sengaja terbalik
      const [offset, data] = parts[i];
      send(Buffer.concat([long(SEGMENTED), byte(i), byte(2), short(offset), short(data.length), short(body.length), data]));
    }
  });
  await new Promise(ok => udp.bind(0, '127.0.0.1', ok));
  t.after(() => udp.close());
  return udp.address().port;
}

for (const segmented of [false, true]) {
  test(`query ${segmented ? 'bersegmen' : 'biasa'}`, async t => {
    const info = await queryServer('127.0.0.1', await fakeServer(t, segmented));
    assert.strictEqual(info.name, 'Server Tes');
    assert.strictEqual(info.iwad, 'doom2.wad');
    assert.deepStrictEqual(info.pwads.map(f => [f.name, f.optional]), [['Mod.pk3', false], ['skins.pk3', true]]);
    assert.strictEqual(info.pwads[0].md5, md5(mod));
  });
}

test('hanya file wajib diunduh, MD5 dicek, keluar menghapus', async t => {
  const mirror = http.createServer((req, res) => req.url === '/mod.pk3' ? res.end(mod) : res.writeHead(404).end());
  const helper = createServer({ mirrors: [`http://127.0.0.1:${await listen(mirror)}/`] });
  const port = await listen(helper);
  t.after(() => { mirror.close(); helper.close(); });
  const base = `http://127.0.0.1:${port}`;
  const info = await (await fetch(`${base}/query?host=127.0.0.1&port=${await fakeServer(t)}`)).json();

  const { createSession } = await import('../public/session.js');
  const disk = new Map();
  const fs = { writeFile: (n, d) => disk.set(n, d), unlink: n => disk.delete(n) };
  const asked = [];
  const session = createSession(fs, (u, o) => { asked.push(u); return fetch(base + u, o); });
  assert.deepStrictEqual(await session.join(info), ['mod.pk3']);
  assert.strictEqual(asked.length, 1);
  assert.deepStrictEqual([...disk.keys()], ['/mod.pk3']);
  session.leave();
  assert.strictEqual(disk.size + session.files.size, 0);

  info.pwads[0].md5 = md5('salah');
  await assert.rejects(session.join(info), /MD5 beda/);
  assert.strictEqual(disk.size, 0);
});

test('relay WebSocket meneruskan paket dua arah', async t => {
  const helper = createServer();
  const port = await listen(helper);
  const target = await fakeServer(t);
  const ws = new WebSocket(`ws://127.0.0.1:${port}/udp?host=127.0.0.1&port=${target}`);
  ws.binaryType = 'arraybuffer';
  t.after(() => { ws.close(); helper.close(); });
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  for (const size of [10, 1400]) {
    const sent = crypto.randomBytes(size);
    sent[0] = 0xff;
    const got = new Promise(ok => { ws.onmessage = e => ok(Buffer.from(e.data)); });
    ws.send(sent);
    assert.deepStrictEqual(await got, sent);
  }
});

test('website lain dan nama file berbahaya ditolak', async t => {
  const helper = createServer();
  const port = await listen(helper);
  t.after(() => helper.close());
  const status = (headers, path = '/') => new Promise(ok =>
    http.get({ port, host: '127.0.0.1', path, headers }, res => { res.resume(); ok(res.statusCode); }));
  assert.strictEqual(await status({}), 200);
  assert.strictEqual(await status({ origin: 'https://jahat.example' }), 403);
  assert.strictEqual(await status({ host: 'jahat.example' }), 403);
  assert.strictEqual(await status({ 'sec-fetch-site': 'cross-site' }), 403);
  assert.strictEqual(await status({}, '/file?name=..%2Fx.wad&md5=' + md5('x')), 502);
  assert.ok(safeName('brutal v2.pk3'));
  assert.ok(!safeName('a/b.wad') && !safeName('x.exe'));
});
