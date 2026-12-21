// Membuat ikon PNG tanpa dependensi: halaman buku dengan garis margin merah di atas papan hijau.
// Jalankan: npm run icons
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(outDir, { recursive: true });

const BOARD = [31, 74, 59];
const PAPER = [244, 243, 236];
const RED = [192, 54, 44];
const LINE = [111, 125, 116];

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const px = Buffer.alloc(size * size * 3);
  const set = (x, y, c) => { const i = (y * size + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const S = size;
  const box = (x0, y0, x1, y1, c) => {
    for (let y = Math.round(y0 * S); y < Math.round(y1 * S); y++)
      for (let x = Math.round(x0 * S); x < Math.round(x1 * S); x++) set(x, y, c);
  };
  box(0, 0, 1, 1, BOARD);
  box(0.22, 0.18, 0.78, 0.82, PAPER);            // halaman
  box(0.33, 0.18, 0.355, 0.82, RED);             // garis margin ganda
  box(0.375, 0.18, 0.39, 0.82, RED);
  for (const y of [0.32, 0.46, 0.60]) box(0.44, y, 0.70, y + 0.045, LINE);
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
  writeFileSync(join(outDir, name), png(size));
  console.log('tulis', name);
}
