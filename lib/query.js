'use strict';
// Launcher protocol Zandronum (sv_master.cpp): tanya server file apa yang dipakai.
const dgram = require('node:dgram');
const huffman = require('./huffman');

const QUERY = 199;
const RESPONSE = 5660023, IGNORING = 5660024, BANNED = 5660025, SEGMENTED = 5660032;
const SQF = { NAME: 0x1, URL: 0x2, MAPNAME: 0x8, PWADS: 0x40, IWAD: 0x200,
  OPTIONAL: 0x20000000, DEH: 0x40000000, EXTENDED: 0x80000000 };
const SQF2_HASHES = 0x1;
const WANT = Object.values(SQF).reduce((a, b) => (a | b) >>> 0, 0);

function buildQuery(time) {
  const b = Buffer.alloc(17);
  b.writeUInt32LE(QUERY, 0);
  b.writeUInt32LE(WANT, 4);
  b.writeUInt32LE(time >>> 0, 8);
  b.writeUInt32LE(SQF2_HASHES, 12);
  b[16] = 2; // boleh dibalas bersegmen
  return b;
}

function reader(buf, pos = 0) {
  const need = n => { if (pos + n > buf.length) throw new Error('Balasan server terpotong'); };
  return {
    byte() { need(1); return buf[pos++]; },
    short() { need(2); const v = buf.readUInt16LE(pos); pos += 2; return v; },
    long() { need(4); const v = buf.readUInt32LE(pos); pos += 4; return v; },
    string() {
      const end = buf.indexOf(0, pos);
      if (end < 0) throw new Error('Balasan server terpotong');
      const s = buf.toString('latin1', pos, end);
      pos = end + 1;
      return s;
    },
    rest() { return buf.subarray(pos); },
  };
}

// body: dimulai dari field "time" (setelah kode balasan).
function parseBody(body) {
  const r = reader(body);
  r.long();
  const info = { version: r.string(), pwads: [] };
  const flags = r.long();
  const has = f => (flags & f) !== 0;
  if (has(SQF.NAME)) info.name = r.string();
  if (has(SQF.URL)) info.website = r.string();
  if (has(SQF.MAPNAME)) info.map = r.string();
  if (has(SQF.PWADS)) {
    for (let n = r.byte(); n > 0; n--) info.pwads.push({ name: r.string(), optional: false, md5: null });
  }
  if (has(SQF.IWAD)) info.iwad = r.string();
  if (has(SQF.OPTIONAL)) {
    for (let n = r.byte(); n > 0; n--) {
      const i = r.byte();
      if (info.pwads[i]) info.pwads[i].optional = true;
    }
  }
  info.deh = [];
  if (has(SQF.DEH)) for (let n = r.byte(); n > 0; n--) info.deh.push(r.string());
  if (has(SQF.EXTENDED)) {
    if (r.long() & SQF2_HASHES) {
      const n = r.byte();
      for (let i = 0; i < n; i++) {
        const md5 = r.string().toLowerCase();
        if (info.pwads[i]) info.pwads[i].md5 = md5;
      }
    }
  }
  return info;
}

// Mengumpulkan paket (sudah didekode) sampai balasan lengkap; null = belum lengkap.
function collector() {
  const parts = new Map();
  return packet => {
    const r = reader(packet);
    const code = r.long();
    if (code === IGNORING) throw new Error('Server menolak: query terlalu sering, tunggu sekitar 10 detik');
    if (code === BANNED) throw new Error('IP kamu di-ban dari server ini');
    if (code === RESPONSE) return parseBody(r.rest());
    if (code !== SEGMENTED) return null;
    const number = r.byte(), count = r.byte(), offset = r.short(), size = r.short(), total = r.short();
    parts.set(number, { offset, data: r.rest().subarray(0, size) });
    if (parts.size < count) return null;
    const whole = Buffer.alloc(total);
    for (const p of parts.values()) p.data.copy(whole, p.offset);
    return parseBody(whole); // buffer bersegmen tidak memuat kode balasan
  };
}

function queryServer(host, port, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    const feed = collector();
    const done = (err, info) => {
      clearTimeout(timer);
      socket.close();
      err ? reject(err) : resolve(info);
    };
    const timer = setTimeout(() => done(new Error('Server tidak menjawab')), timeout);
    socket.on('error', done);
    socket.on('message', msg => {
      try {
        const info = feed(huffman.decode(msg));
        if (info) done(null, info);
      } catch (e) { done(e); }
    });
    // connect(): hanya terima paket dari server yang ditanya.
    socket.connect(port, host, () => socket.send(huffman.encode(buildQuery(Date.now()))));
  });
}

module.exports = { queryServer, parseBody, collector, buildQuery, SQF, RESPONSE, SEGMENTED };
