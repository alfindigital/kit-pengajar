// Gambar di IndexedDB (sebagai data URL), dan pembantu canvas.
import { fitSize } from './petunjuk.js';

export function idbImages(onTrouble = () => {}) {
  const memory = new Map(); // cadangan kalau IndexedDB diblokir
  let db = null;
  const open = () => {
    db ||= new Promise((resolve) => {
      const fallback = () => { api.volatile = true; onTrouble(); resolve(null); };
      try {
        const req = indexedDB.open('kit-pengajar', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('gambar');
        req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result); };
        req.onerror = fallback;
      } catch { fallback(); }
    });
    return db;
  };
  // selesai hanya setelah transaksi benar-benar tercatat, supaya "penuh" ikut ketahuan
  const run = async (mode, op, inMemory) => {
    const base = await open();
    if (!base) return inMemory();
    return new Promise((resolve, reject) => {
      const tx = base.transaction('gambar', mode);
      const req = op(tx.objectStore('gambar'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error || new Error('gagal'));
      tx.onerror = () => reject(tx.error || new Error('gagal'));
    });
  };
  const api = {
    volatile: false,
    get: (id) => run('readonly', (s) => s.get(id), () => memory.get(id)),
    put: (id, value) => run('readwrite', (s) => s.put(value, id), () => { memory.set(id, value); }),
    delete: (id) => run('readwrite', (s) => s.delete(id), () => { memory.delete(id); }),
    keys: () => run('readonly', (s) => s.getAllKeys(), () => [...memory.keys()]),
  };
  return api;
}

export function makeCanvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}
export const context = (canvas) => canvas.getContext('2d', { willReadFrequently: true });

// Digambar ulang di canvas: EXIF hilang, ukuran dibatasi, latar putih supaya tidak ada piksel tembus.
export function toCanvas(source, width, height) {
  const size = fitSize(width, height);
  const c = makeCanvas(size.width, size.height);
  const g = context(c);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

export async function canvasFromFile(file) {
  const bitmap = await createImageBitmap(file);
  const c = toCanvas(bitmap, bitmap.width, bitmap.height);
  bitmap.close();
  return c;
}

export async function decodeImage(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  try { await img.decode(); } catch { throw new Error('gambar rusak'); }
  return img;
}

// Kosongkan canvas supaya piksel aslinya tidak tertinggal di memori halaman.
export const discard = (canvas) => { if (canvas) { canvas.width = 0; canvas.height = 0; } };
