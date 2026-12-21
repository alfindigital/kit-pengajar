import { deflateSync, inflateSync, crc32 } from 'node:zlib';
import { createStore } from '../js/store.js';

export function memoryLocal() {
  const map = new Map();
  const local = {
    full: false,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) { if (local.full) throw new Error('QuotaExceededError'); map.set(k, String(v)); },
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()],
  };
  return local;
}

export function memoryImages() {
  const map = new Map();
  const images = {
    map,
    failAfter: Infinity,
    get: async (id) => map.get(id),
    async put(id, v) { if (images.failAfter-- <= 0) throw new Error('QuotaExceededError'); map.set(id, v); },
    delete: async (id) => { map.delete(id); },
    keys: async () => [...map.keys()],
  };
  return images;
}

export function freshStore(local = memoryLocal(), images = memoryImages()) {
  const store = createStore({ local, images });
  store.load();
  return { store, local, images };
}

// PNG RGBA minimal tanpa filter, untuk memeriksa piksel yang benar-benar tersimpan
export function encodePng({ width, height, data }) {
  const chunk = (type, body) => {
    const head = Buffer.alloc(4); head.writeUInt32BE(body.length);
    const all = Buffer.concat([Buffer.from(type), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(all) >>> 0);
    return Buffer.concat([head, all, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return 'data:image/png;base64,' + png.toString('base64');
}

export function decodePng(url) {
  const buf = Buffer.from(url.split(',')[1], 'base64');
  let at = 8; let width; let height; const parts = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at);
    const type = buf.toString('latin1', at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); }
    if (type === 'IDAT') parts.push(body);
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  return { width, height, pixel: (x, y) => [...raw.subarray(y * (width * 4 + 1) + 1 + x * 4, y * (width * 4 + 1) + 5 + x * 4)] };
}
