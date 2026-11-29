'use strict';
// WebSocket minimal (RFC 6455), hanya untuk paket biner kecil. Tanpa dependensi.
const crypto = require('node:crypto');

const MAX = 65535;

function frame(opcode, payload) {
  const head = payload.length < 126
    ? Buffer.from([0x80 | opcode, payload.length])
    : Buffer.from([0x80 | opcode, 126, payload.length >> 8, payload.length & 255]);
  return Buffer.concat([head, payload]);
}

function accept(req, socket, onMessage) {
  const key = req.headers['sec-websocket-key'];
  if (!key) return void socket.destroy();
  const hash = crypto.createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n' +
    `Connection: Upgrade\r\nSec-WebSocket-Accept: ${hash}\r\n\r\n`);

  let buf = Buffer.alloc(0);
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 15;
      let len = buf[1] & 127, pos = 2;
      // Fragmen, frame tanpa mask, atau panjang 64-bit tidak didukung.
      if (!(buf[0] & 0x80) || !(buf[1] & 0x80) || len === 127) return socket.destroy();
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        pos = 4;
      }
      if (buf.length < pos + 4 + len) return;
      const mask = buf.subarray(pos, pos + 4);
      const data = Buffer.from(buf.subarray(pos + 4, pos + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(pos + 4 + len);
      if (opcode === 2) onMessage(data);
      else if (opcode === 9) socket.write(frame(10, data));
      else if (opcode === 8) return socket.end(frame(8, data));
    }
  });
  socket.on('error', () => socket.destroy());
  return { send(data) { if (data.length <= MAX && socket.writable) socket.write(frame(2, data)); } };
}

module.exports = { accept };
