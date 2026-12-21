// Membaca data dari penyimpanan atau berkas cadangan. Bentuk apa pun tidak dipercaya:
// hanya field yang dikenal yang disalin, dan yang tidak sah dilaporkan.
import { OPS } from './pecahan.js';
import { MAX_BANK, MAX_QUESTIONS } from './soal.js';
import { MAX_OUTLINE } from './slide.js';
import { MAX_TRANSCRIPT, MAX_SECONDS } from './rekaman.js';
import { MAX_STEPS } from './petunjuk.js';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_BACKUP_CHARS = 200 * 1024 * 1024;
export const TOOLS = ['soal', 'slide', 'rekaman', 'petunjuk'];

export const emptyTool = {
  soal: () => ({ title: '', ops: [], level: 1, count: 10, mode: 'pg', seed: '1', bank: '', paket: null }),
  slide: () => ({ text: '', minutes: 45 }),
  rekaman: () => ({ transcript: '', youtube: '', mediaName: '', topics: [] }),
  petunjuk: () => ({ title: '', steps: [], checklist: '', tryIt: '' }),
};
export const emptyState = () => Object.fromEntries(TOOLS.map((t) => [t, emptyTool[t]()]));

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bad = () => { throw new Error('tidak sah'); };
const str = (max) => (v) => (typeof v === 'string' && v.length <= max ? v : bad());
const int = (lo, hi) => (v) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : bad());
const num = (lo, hi) => (v) => (typeof v === 'number' && v >= lo && v <= hi ? v : bad());
const oneOf = (...list) => (v) => (list.includes(v) ? v : bad());
const bool = (v) => (typeof v === 'boolean' ? v : bad());
const nullable = (check) => (v) => (v === null ? null : check(v));
const list = (check, max) => (v) => (Array.isArray(v) && v.length <= max ? v.map(check) : bad());
const shape = (spec) => (v) => {
  if (!isObj(v)) bad();
  const out = {};
  for (const [key, check] of Object.entries(spec)) out[key] = check(v[key]);
  return out;
};
const key = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : bad());

const question = shape({
  kind: oneOf('pecahan', 'bank'), op: oneOf('', ...Object.keys(OPS)), text: str(5000), options: list(str(2000), 6),
  answer: int(-1, 5), answerText: str(2000), explain: str(5000), topic: str(200), source: str(500), locked: bool,
});
const permutation = (n) => (v) => (Array.isArray(v) && v.length === n && [...v].sort((a, b) => a - b).every((x, i) => x === i) ? v.slice() : bad());
function paket(v) {
  const out = shape({ title: str(200), key: str(MAX_BANK * 7), questions: list(question, MAX_QUESTIONS) })(v);
  for (const q of out.questions) {
    // kunci harus menunjuk pilihan yang teksnya sama dengan jawabannya
    if (q.options.length ? q.options[q.answer] !== q.answerText : q.answer !== -1) bad();
  }
  for (const name of ['A', 'B']) {
    const p = v[name];
    if (!isObj(p) || !Array.isArray(p.perms) || p.perms.length !== out.questions.length) bad();
    out[name] = { order: permutation(out.questions.length)(p.order), perms: out.questions.map((q, i) => permutation(q.options.length)(p.perms[i])) };
  }
  return out;
}

const uniqueIds = (items) => (new Set(items.map((x) => x.id)).size === items.length ? items : bad());

const FIELDS = {
  soal: {
    title: str(200), ops: list(oneOf(...Object.keys(OPS)), 6), level: int(1, 3), count: int(0, 100),
    mode: oneOf('pg', 'isian'), seed: str(40), bank: str(MAX_BANK), paket: nullable(paket),
  },
  slide: { text: str(MAX_OUTLINE), minutes: num(0, 1000) },
  rekaman: {
    transcript: str(MAX_TRANSCRIPT), youtube: str(300), mediaName: str(300),
    topics: (v) => uniqueIds(list(shape({ id: key, title: str(200), start: int(0, MAX_SECONDS), end: nullable(int(0, MAX_SECONDS)) }), 500)(v)),
  },
  petunjuk: {
    title: str(200), checklist: str(5000), tryIt: str(5000),
    steps: (v) => uniqueIds(list(shape({ id: key, text: str(2000), imageId: (x) => (x === '' ? '' : key(x)) }), MAX_STEPS)(v)),
  },
};

const LABELS = { soal: 'Pembuat Soal', slide: 'Slide Pengajar', rekaman: 'Indeks Rekaman', petunjuk: 'Petunjuk Layar' };

// Mengembalikan { state, problems }. problems kosong berarti semua data terbaca utuh.
export function readState(raw) {
  const state = emptyState();
  const problems = [];
  if (!isObj(raw)) return { state, problems: ['Isi data tidak dikenali.'] };
  for (const tool of TOOLS) {
    if (!isObj(raw[tool])) { problems.push(`Bagian ${LABELS[tool]} tidak ada.`); continue; }
    for (const [field, check] of Object.entries(FIELDS[tool])) {
      try { state[tool][field] = check(raw[tool][field]); } catch { problems.push(`${LABELS[tool]}: isian "${field}" tidak sah.`); }
    }
  }
  return { state, problems };
}

const MAGIC = {
  png: (b) => [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b.charCodeAt(i) === x),
  jpeg: (b) => [255, 216, 255].every((x, i) => b.charCodeAt(i) === x),
  webp: (b) => b.slice(0, 4) === 'RIFF' && b.slice(8, 12) === 'WEBP',
};

// Hanya data URL PNG, JPEG, atau WebP yang isinya memang sesuai jenisnya.
export function checkImage(value) {
  const m = typeof value === 'string' && value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!m || m[2].length % 4 || (m[2].length / 4) * 3 > MAX_IMAGE_BYTES + 3) return false;
  return MAGIC[m[1]](atob(m[2].slice(0, 16)));
}

export function makeBackup(state, images, now = new Date()) {
  return JSON.stringify({ app: 'kit-pengajar', version: 1, exportedAt: now.toISOString(), data: state, images });
}

// Pemulihan bersifat semua atau tidak sama sekali: berkas yang sebagian rusak ditolak.
export function parseBackup(text) {
  if (text.length > MAX_BACKUP_CHARS) throw new Error('Berkas terlalu besar untuk cadangan Kit Pengajar.');
  let obj;
  try { obj = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('Berkas ini bukan JSON yang valid.'); }
  if (!isObj(obj) || obj.app !== 'kit-pengajar' || !isObj(obj.data) || !isObj(obj.images)) throw new Error('Berkas ini bukan cadangan Kit Pengajar.');
  if (obj.version !== 1) throw new Error('Versi cadangan ini belum dikenali.');
  const { state, problems } = readState(obj.data);
  if (problems.length) throw new Error(`Cadangan tidak dipulihkan karena ada ${problems.length} data rusak. ${problems[0]}`);
  const images = new Map();
  for (const step of state.petunjuk.steps) {
    if (!step.imageId) continue;
    const value = Object.hasOwn(obj.images, step.imageId) ? obj.images[step.imageId] : undefined;
    if (!checkImage(value)) throw new Error('Cadangan tidak dipulihkan: ada gambar yang hilang, terlalu besar, atau bukan PNG, JPEG, atau WebP.');
    images.set(step.imageId, value);
  }
  return { state, images };
}
