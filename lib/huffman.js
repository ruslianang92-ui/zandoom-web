'use strict';
// Port dari HuffmanCodec Skulltag/Zandronum (huffcodec.cpp), mode kompatibel.
const TREE = require('./huffman-tree');

const reverse = Uint8Array.from({ length: 256 }, (_, b) => {
  let r = 0;
  for (let i = 0; i < 8; i++) r |= ((b >> i) & 1) << (7 - i);
  return r;
});

const root = {};
const codes = new Array(256);
(function build(node, index, path) {
  const desc = TREE[index++];
  node.kids = [{}, {}];
  for (let i = 0; i < 2; i++) {
    if (desc & (1 << i)) {
      const value = TREE[index++];
      node.kids[i].value = value;
      codes[value] = path + i;
    } else {
      index = build(node.kids[i], index, path + i);
    }
  }
  return index;
})(root, 0, '');

function encode(input) {
  let bits = '';
  for (const b of input) bits += codes[b];
  const size = Math.ceil(bits.length / 8);
  // Tidak mengecil: kirim mentah dengan penanda 0xff.
  if (size + 1 > input.length + 1) return Buffer.concat([Buffer.from([0xff]), input]);
  const out = Buffer.alloc(size + 1);
  out[0] = size * 8 - bits.length;
  for (let i = 0; i < size; i++) {
    out[i + 1] = reverse[parseInt(bits.slice(i * 8, i * 8 + 8).padEnd(8, '0'), 2)];
  }
  return out;
}

function decode(input) {
  if (input.length === 0) return Buffer.alloc(0);
  if (input[0] === 0xff) return Buffer.from(input.subarray(1));
  let available = (input.length - 1) * 8 - input[0];
  const out = [];
  let node = root;
  for (let i = 1; i < input.length && available > 0; i++) {
    const byte = reverse[input[i]];
    for (let bit = 7; bit >= 0 && available > 0; bit--, available--) {
      node = node.kids[(byte >> bit) & 1];
      if (!node.kids) {
        out.push(node.value);
        node = root;
      }
    }
  }
  return Buffer.from(out);
}

module.exports = { encode, decode };
