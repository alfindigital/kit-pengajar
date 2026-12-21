// Keadaan bersama antar halaman.
import { createStore } from './store.js';
import { idbImages } from './images.js';
import { toast } from './ui.js';

export const hooks = { render: () => {}, banners: () => {} };

export const images = idbImages(() => hooks.banners());

const local = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
  keys: () => Object.keys(localStorage),
};
export const store = createStore({ local, images });

export function commit(tool) {
  const was = store.unsaved;
  const ok = store.save(tool);
  if (was || !ok) hooks.banners();
  return ok;
}

// jangan bilang berhasil kalau penyimpanan gagal
export const say = (message) => toast(store.unsaved ? 'Belum tersimpan. Lihat peringatan di atas.' : message);

// berkas rekaman/video hanya hidup selama halaman terbuka
export function mediaSlot() {
  const slots = new Map();
  return {
    get: (mode) => slots.get(mode) || null,
    set(mode, file) {
      const old = slots.get(mode);
      if (old) { old.el.removeAttribute('src'); old.el.load(); URL.revokeObjectURL(old.url); }
      const el = document.createElement(file.type.startsWith('audio/') ? 'audio' : 'video');
      const url = URL.createObjectURL(file);
      el.controls = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.className = 'player';
      el.src = url;
      const slot = { el, url, name: file.name };
      slots.set(mode, slot);
      return slot;
    },
    drop(mode) { const s = slots.get(mode); if (s) { s.el.removeAttribute('src'); s.el.load(); URL.revokeObjectURL(s.url); slots.delete(mode); } },
    clear() { for (const s of slots.values()) { s.el.removeAttribute('src'); s.el.load(); URL.revokeObjectURL(s.url); } slots.clear(); },
  };
}

export const theme = {
  get() { try { return localStorage.getItem('kitpengajar:tema') || ''; } catch { return ''; } },
  set(value) {
    try { if (value) localStorage.setItem('kitpengajar:tema', value); else localStorage.removeItem('kitpengajar:tema'); } catch { /* abaikan */ }
    this.apply(value);
  },
  apply(v = this.get()) {
    if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  },
};
