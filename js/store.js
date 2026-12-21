// Teks di localStorage, gambar di IndexedDB. Data asli dan data contoh disimpan terpisah.
// Penyimpanan disuntikkan dari luar supaya kegagalannya bisa diuji.
import { TOOLS, emptyState, emptyTool, readState, makeBackup, parseBackup } from './backup.js';
import { newId } from './petunjuk.js';
import { todayISO } from './format.js';

export const KEY = 'kitpengajar:v1';
export const SAMPLE_KEY = 'kitpengajar:contoh';
export const MODE_KEY = 'kitpengajar:mode';
export const DAMAGED_PREFIX = 'kitpengajar:rusak:';
const SAMPLE_IMAGE = 'c';
const REAL_IMAGE = 'g';

// local: seperti localStorage. images: { get, put, delete, keys } yang asinkron.
export function createStore({ local, images }) {
  const get = (k) => { try { return local.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { local.setItem(k, v); return true; } catch { return false; } };
  const remove = (k) => { try { local.removeItem(k); } catch { /* abaikan */ } };

  let real = emptyState();
  let sample = emptyState();
  let samples = []; // alat yang sedang menampilkan contoh
  const unsavedTools = new Set();

  const store = {
    warning: '',
    locked: false, // data lama rusak dan tidak bisa disisihkan: jangan menimpanya
    damagedKey: '',
    get unsaved() { return unsavedTools.size > 0; },
    isSample: (tool) => samples.includes(tool),
    data: (tool) => (samples.includes(tool) ? sample : real)[tool],

    load() {
      unsavedTools.clear();
      store.warning = '';
      store.locked = false;
      let raw = null;
      try { raw = local.getItem(KEY); } catch { store.warning = 'Browser memblokir penyimpanan. Pekerjaanmu tidak akan tersimpan.'; }
      real = emptyState();
      if (raw !== null) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch { /* ditangani di bawah */ }
        const read = readState(parsed);
        real = read.state;
        if (read.problems.length) {
          let copy = DAMAGED_PREFIX + todayISO();
          if (get(copy) !== null && get(copy) !== raw) copy += `:${Date.now()}`;
          const kept = get(copy) === raw || set(copy, raw);
          store.locked = !kept;
          store.damagedKey = kept ? copy : KEY;
          store.warning = kept
            ? 'Sebagian data tersimpan tidak terbaca. Salinan aslinya disisihkan, bisa diunduh di menu Data.'
            : 'Data tersimpan rusak dan penyimpanan penuh, jadi tidak ditimpa. Unduh data aslinya di menu Data.';
        }
      }
      let mode = [];
      let saved = null;
      try { mode = JSON.parse(get(MODE_KEY) || '[]'); saved = JSON.parse(get(SAMPLE_KEY) || 'null'); } catch { /* contoh boleh hilang */ }
      sample = saved ? readState(saved).state : emptyState();
      samples = saved && Array.isArray(mode) ? TOOLS.filter((t) => mode.includes(t)) : [];
    },

    // Menyimpan satu alat saja, supaya tab lain yang mengerjakan alat lain tidak tertimpa.
    save(tool) {
      const isSample = samples.includes(tool);
      const k = isSample ? SAMPLE_KEY : KEY;
      let all = null;
      try { all = JSON.parse(get(k)); } catch { /* ditimpa dengan yang di layar */ }
      const state = isSample ? sample : real;
      const next = all ? readState(all).state : structuredClone(state);
      // alat yang tadi gagal disimpan ikut dicoba lagi
      for (const t of new Set([tool, ...unsavedTools])) if (samples.includes(t) === isSample) next[t] = state[t];
      const ok = !(store.locked && !isSample) && set(k, JSON.stringify(next));
      if (ok) for (const t of [...unsavedTools]) { if (samples.includes(t) === isSample) unsavedTools.delete(t); }
      if (ok) unsavedTools.delete(tool); else unsavedTools.add(tool);
      return ok;
    },

    async startSample(tool, data, pictures = []) {
      const prefix = SAMPLE_IMAGE + tool;
      for (const [id, value] of pictures) await images.put(id, value);
      if (tool === 'petunjuk') for (const id of await images.keys()) if (id.startsWith(prefix) && !pictures.some(([p]) => p === id)) await images.delete(id);
      sample[tool] = data;
      samples = [...new Set([...samples, tool])];
      return store.save(tool) && set(MODE_KEY, JSON.stringify(samples));
    },

    async endSample(tool) {
      if (tool === 'petunjuk') for (const s of sample.petunjuk.steps) if (s.imageId) await images.delete(s.imageId).catch(() => {});
      sample[tool] = emptyTool[tool]();
      unsavedTools.delete(tool);
      samples = samples.filter((t) => t !== tool);
      set(MODE_KEY, JSON.stringify(samples));
      set(SAMPLE_KEY, JSON.stringify(sample));
    },

    imageId: (tool) => newId(samples.includes(tool) ? SAMPLE_IMAGE + tool : REAL_IMAGE),

    // Cadangan selalu berisi data asli, bukan contoh.
    async backup() {
      const state = structuredClone(real);
      const pictures = {};
      let missing = 0;
      for (const step of state.petunjuk.steps) {
        if (!step.imageId) continue;
        const value = await images.get(step.imageId).catch(() => undefined);
        if (value) pictures[step.imageId] = value;
        else { step.imageId = ''; missing += 1; }
      }
      return { text: makeBackup(state, pictures), missing };
    },

    // Data lama baru dibuang setelah semua yang baru berhasil ditulis.
    async restore(text, verify = async () => {}) {
      const next = parseBackup(text);
      const written = [];
      try {
        for (const step of next.state.petunjuk.steps) {
          if (!step.imageId) continue;
          const value = next.images.get(step.imageId);
          await verify(value);
          step.imageId = newId(REAL_IMAGE);
          written.push(step.imageId);
          await images.put(step.imageId, value);
        }
        if (store.locked && !set(DAMAGED_PREFIX + 'sebelum-pulihkan', get(KEY) || '')) throw new Error('penuh');
        if (!set(KEY, JSON.stringify(next.state))) throw new Error('penuh');
      } catch (err) {
        for (const id of written) await images.delete(id).catch(() => {});
        throw new Error(err.message === 'gambar rusak'
          ? 'Cadangan tidak dipulihkan: ada gambar yang rusak. Data sekarang tetap utuh.'
          : 'Cadangan tidak dipulihkan karena penyimpanan penuh atau diblokir. Data sekarang tetap utuh.');
      }
      real = next.state;
      store.locked = false;
      store.warning = '';
      unsavedTools.clear();
      for (const id of await images.keys().catch(() => [])) {
        if (id.startsWith(REAL_IMAGE) && !written.includes(id)) await images.delete(id).catch(() => {});
      }
      for (const t of [...samples]) await store.endSample(t);
    },

    async wipe() {
      for (const id of await images.keys().catch(() => [])) await images.delete(id).catch(() => {});
      for (const k of [KEY, SAMPLE_KEY, MODE_KEY, ...store.damagedKeys()]) remove(k);
      real = emptyState();
      sample = emptyState();
      samples = [];
      unsavedTools.clear();
      store.locked = false;
      store.warning = '';
    },

    damagedKeys() {
      try { return (local.keys ? local.keys() : Object.keys(local)).filter((k) => k.startsWith(DAMAGED_PREFIX)); } catch { return []; }
    },
    raw: get,
  };
  return store;
}
