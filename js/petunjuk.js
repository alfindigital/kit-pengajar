// Langkah petunjuk dan penutup gambar. Murni, tanpa DOM.

export const COVER = [17, 17, 17];
export const HIGHLIGHT = [208, 32, 32];
export const MAX_SIDE = 1280;
export const MAX_STEPS = 100;

export const newId = (prefix) => `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const addStep = (steps, text = '') => [...steps, { id: newId('s'), text, imageId: '' }];
export const removeStep = (steps, id) => steps.filter((s) => s.id !== id);
export function moveStep(steps, id, delta) {
  const from = steps.findIndex((s) => s.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= steps.length) return steps;
  const out = steps.slice();
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

// gambar dan instruksi selalu diambil dari langkah yang sama
export const printModel = (steps, images) => steps.map((s, i) => ({ no: i + 1, id: s.id, text: s.text, src: images.get(s.imageId) || '' }));

export function fitSize(width, height, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Kotak dalam persen gambar. Dibulatkan ke luar supaya tidak ada piksel tepi yang lolos.
export function boxPixels(box, width, height) {
  const clamp = (v, max) => Math.min(max, Math.max(0, v));
  const eps = 1e-7;
  return {
    x0: clamp(Math.floor((box.x * width) / 100 + eps), width),
    y0: clamp(Math.floor((box.y * height) / 100 + eps), height),
    x1: clamp(Math.ceil(((box.x + box.w) * width) / 100 - eps), width),
    y1: clamp(Math.ceil(((box.y + box.h) * height) / 100 - eps), height),
  };
}

export const validBox = (b) => [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 0 && b.h > 0 && b.x >= 0 && b.y >= 0 && b.x < 100 && b.y < 100;

function fill(image, x0, y0, x1, y1, [r, g, b]) {
  const { data, width } = image;
  for (let y = Math.max(0, y0); y < Math.min(image.height, y1); y += 1) {
    for (let i = (y * width + Math.max(0, x0)) * 4, end = (y * width + Math.min(width, x1)) * 4; i < end; i += 4) {
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
}

// Menulis langsung ke piksel. Sorotan dulu, penutup terakhir, jadi penutup selalu utuh.
export function burn(image, boxes) {
  const line = Math.max(3, Math.round(image.width / 220));
  for (const box of boxes.filter((b) => b.kind === 'sorot')) {
    const { x0, y0, x1, y1 } = boxPixels(box, image.width, image.height);
    fill(image, x0, y0, x1, y0 + line, HIGHLIGHT);
    fill(image, x0, y1 - line, x1, y1, HIGHLIGHT);
    fill(image, x0, y0, x0 + line, y1, HIGHLIGHT);
    fill(image, x1 - line, y0, x1, y1, HIGHLIGHT);
  }
  for (const box of boxes.filter((b) => b.kind === 'tutup')) {
    const { x0, y0, x1, y1 } = boxPixels(box, image.width, image.height);
    fill(image, x0, y0, x1, y1, COVER);
  }
  return image;
}
