// Soal pecahan otomatis. Murni, tanpa DOM, hanya bilangan bulat.

export function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
const lcm = (a, b) => (a / gcd(a, b)) * b;

export function reduce(n, d) {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
}
export const fracText = (f) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);
export const compare = (a, b) => Math.sign(a.n * b.d - b.n * a.d);

export function calc(op, a, b) {
  if (op === 'tambah') return reduce(a.n * b.d + b.n * a.d, a.d * b.d);
  if (op === 'kurang') return reduce(a.n * b.d - b.n * a.d, a.d * b.d);
  if (op === 'kali') return reduce(a.n * b.n, a.d * b.d);
  if (op === 'bagi') return reduce(a.n * b.d, a.d * b.n);
  if (op === 'sederhana') return reduce(a.n, a.d);
  throw new Error('Operasi tidak dikenal.');
}

export const OPS = {
  tambah: 'Penjumlahan', kurang: 'Pengurangan', kali: 'Perkalian', bagi: 'Pembagian',
  sederhana: 'Menyederhanakan', banding: 'Membandingkan',
};
export const LEVELS = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit' };
const SIGN = { tambah: '+', kurang: '-', kali: '\u00d7', bagi: ':' };

// ---------- acak berbenih ----------

export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const below = (r, n) => Math.floor(r() * n);
const pick = (r, list) => list[below(r, list.length)];
export function shuffle(r, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = below(r, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------- kumpulan soal yang mungkin ----------

// pecahan paling sederhana dengan penyebut lo..hi; improper: boleh sampai kurang dari 2 kali penyebut
function fractions(lo, hi, improper = false) {
  const out = [];
  for (let d = lo; d <= hi; d += 1) {
    for (let n = 1; n < (improper ? 2 * d : d); n += 1) if (gcd(n, d) === 1) out.push({ n, d });
  }
  return out;
}

function pool(op, level) {
  const out = [];
  if (op === 'sederhana') {
    const [lo, hi, k0, k1] = [[2, 6, 2, 3], [2, 10, 2, 6], [3, 15, 6, 15]][level - 1];
    for (const f of fractions(lo, hi)) for (let k = k0; k <= k1; k += 1) out.push({ a: { n: f.n * k, d: f.d * k } });
    return out;
  }
  let list;
  if (op === 'tambah' || op === 'kurang') list = fractions(...[[2, 10], [2, 12], [4, 20]][level - 1]);
  else if (op === 'banding') list = fractions(...[[2, 10], [2, 12], [5, 20]][level - 1]);
  else list = fractions(...[[2, 5], [2, 8], [3, 15, true]][level - 1]);
  list.forEach((a, i) => list.forEach((b, j) => {
    const bigger = Math.max(a.d, b.d);
    const smaller = Math.min(a.d, b.d);
    if (op === 'tambah' || op === 'kurang') {
      if (level === 1 && a.d !== b.d) return;
      if (level === 2 && (a.d === b.d || bigger % smaller)) return;
      if (level === 3 && !(bigger % smaller)) return;
    }
    if (op === 'banding' && level === 1 && a.d !== b.d && a.n !== b.n) return;
    if ((op === 'tambah' || op === 'kali' || op === 'banding') && j < i) return; // a+b dan b+a soal yang sama
    if (op === 'kurang' && compare(a, b) <= 0) return;
    if ((op === 'bagi' || op === 'banding') && i === j) return;
    out.push({ a, b });
  }));
  return out;
}

// ---------- pengecoh ----------

// Kesalahan yang biasa dibuat murid. Pasangan [pembilang, penyebut], boleh tidak sah: disaring sesudahnya.
function mistakes(op, a, b) {
  if (op === 'tambah') return [[a.n + b.n, a.d + b.d], [a.n + b.n, a.d * b.d], [a.n + b.n, Math.max(a.d, b.d)], [a.n * b.n, a.d * b.d]];
  if (op === 'kurang') return [[a.n - b.n, a.d - b.d], [a.n - b.n, a.d * b.d], [a.n - b.n, Math.max(a.d, b.d)], [a.n + b.n, a.d + b.d]];
  if (op === 'kali') return [[a.n * b.d, a.d * b.n], [a.n + b.n, a.d + b.d], [a.n * b.n, a.d + b.d], [a.n * b.n, Math.max(a.d, b.d)]];
  if (op === 'bagi') return [[a.n * b.n, a.d * b.d], [a.d * b.n, a.n * b.d], [a.n + b.n, a.d + b.d], [a.d * b.d, a.n * b.n]];
  const g = gcd(a.n, a.d);
  return [[a.n / g, a.d], [a.n, a.d / g], [a.n - g, a.d - g], [a.d, a.n]];
}

// Tiga pengecoh yang nilainya beda dari jawaban dan beda satu sama lain.
function distractors(answer, candidates) {
  const taken = new Set([fracText(answer)]);
  const out = [];
  const add = (n, d) => {
    if (out.length >= 3 || !(n > 0) || !(d > 0)) return;
    const text = fracText(reduce(n, d));
    if (!taken.has(text)) { taken.add(text); out.push(text); }
  };
  for (const [n, d] of candidates) add(n, d);
  const { n, d } = answer;
  for (let k = 1; out.length < 3; k += 1) { add(n + k, d); add(n, d + k); add(n - k, d); add(n, d - k); }
  return out;
}

// ---------- susun soal ----------

function commonSteps(list) {
  const den = list.reduce((acc, f) => lcm(acc, f.d), 1);
  return { den, parts: list.map((f) => ({ n: f.n * (den / f.d), d: den })) };
}
const raw = (f) => `${f.n}/${f.d}`;
const simplified = (n, d) => {
  const r = reduce(n, d);
  return r.n === n && r.d === d ? `${n}/${d}` : `${n}/${d} = ${fracText(r)}`;
};

function explain(op, a, b, answer) {
  if (op === 'sederhana') return `Bagi pembilang dan penyebut dengan ${gcd(a.n, a.d)}: ${raw(a)} = ${fracText(answer)}.`;
  if (op === 'kali') return `Kalikan pembilang dengan pembilang, penyebut dengan penyebut: ${simplified(a.n * b.n, a.d * b.d)}.`;
  if (op === 'bagi') return `Balik pecahan kedua lalu kalikan: ${raw(a)} \u00d7 ${raw({ n: b.d, d: b.n })} = ${simplified(a.n * b.d, a.d * b.n)}.`;
  const { den, parts } = commonSteps([a, b]);
  const total = op === 'tambah' ? parts[0].n + parts[1].n : parts[0].n - parts[1].n;
  const same = a.d === b.d ? 'Penyebutnya sudah sama.' : `Samakan penyebut jadi ${den}.`;
  return `${same} ${raw(parts[0])} ${SIGN[op]} ${raw(parts[1])} = ${simplified(total, den)}.`;
}

function arithmetic(op, item, mode, r) {
  let { a, b } = item;
  if ((op === 'tambah' || op === 'kali') && r() < 0.5) [a, b] = [b, a];
  const answer = calc(op, a, b);
  const text = op === 'sederhana'
    ? `Tulis ${raw(a)} dalam bentuk paling sederhana.`
    : `Hitunglah ${raw(a)} ${SIGN[op]} ${raw(b)}. Tulis hasilnya dalam bentuk paling sederhana.`;
  const q = { kind: 'pecahan', op, text, options: [], answer: -1, answerText: fracText(answer), explain: explain(op, a, b, answer), topic: OPS[op], source: '', locked: false };
  if (mode === 'pg') {
    q.options = shuffle(r, [q.answerText, ...distractors(answer, mistakes(op, a, b))]);
    q.answer = q.options.indexOf(q.answerText);
  }
  return q;
}

function compareShort(a, b) {
  const sign = ['<', '=', '>'][compare(a, b) + 1];
  const { den, parts } = commonSteps([a, b]);
  return {
    kind: 'pecahan', op: 'banding', text: `Isi titik-titik dengan <, >, atau =: ${raw(a)} ... ${raw(b)}`,
    options: [], answer: -1, answerText: sign,
    explain: `Dengan penyebut ${den}: ${raw(a)} = ${raw(parts[0])} dan ${raw(b)} = ${raw(parts[1])}, jadi ${raw(a)} ${sign} ${raw(b)}.`,
    topic: OPS.banding, source: '', locked: false,
  };
}

function compareChoice(values, largest, r) {
  const best = values.reduce((m, f) => (compare(f, m) === (largest ? 1 : -1) ? f : m));
  const options = shuffle(r, values).map(fracText);
  const { den, parts } = commonSteps(values);
  const word = largest ? 'besar' : 'kecil';
  // penyebut bersama yang terlalu besar tidak membantu murid: pakai kali silang
  const why = den <= 120
    ? `Dengan penyebut ${den}: ${values.map((f, i) => `${raw(f)} = ${raw(parts[i])}`).join(', ')}.`
    : `Kali silang ${raw(best)} dengan yang lain. ${values.filter((f) => f !== best).map((f) => `${raw(best)} lebih ${word} dari ${raw(f)} karena ${best.n} \u00d7 ${f.d} = ${best.n * f.d} ${largest ? '>' : '<'} ${f.n} \u00d7 ${best.d} = ${f.n * best.d}`).join('. ')}.`;
  return {
    kind: 'pecahan', op: 'banding', text: `Pecahan manakah yang nilainya paling ${largest ? 'besar' : 'kecil'}?`,
    options, answer: options.indexOf(fracText(best)), answerText: fracText(best),
    explain: `${why} Yang paling ${word} ${fracText(best)}.`,
    topic: OPS.banding, source: '', locked: false,
  };
}

// Mengembalikan fungsi "ambil soal berikutnya", null kalau soal yang berbeda sudah habis.
function supplier(op, level, mode, r) {
  if (op === 'banding' && mode === 'pg') {
    const all = fractions(...[[2, 10], [2, 12], [5, 20]][level - 1]);
    // mudah: empat pecahan dengan penyebut sama atau pembilang sama
    const groups = level === 1
      ? ['n', 'd'].flatMap((key) => [...new Set(all.map((f) => f[key]))].map((v) => all.filter((f) => f[key] === v))).filter((g) => g.length >= 4)
      : [all];
    const seen = new Set();
    return () => {
      for (let tries = 0; tries < 3000; tries += 1) {
        const values = shuffle(r, pick(r, groups)).slice(0, 4);
        const largest = r() < 0.5;
        const key = largest + values.map(raw).sort().join();
        if (!seen.has(key)) { seen.add(key); return compareChoice(values, largest, r); }
      }
      return null;
    };
  }
  const items = shuffle(r, pool(op, level));
  if (op !== 'banding') {
    let i = 0;
    return () => (i < items.length ? arithmetic(op, items[i++], mode, r) : null);
  }
  // isian membandingkan: kira-kira satu dari lima jawabannya "="
  const equal = shuffle(r, fractions(...[[2, 5], [2, 8], [3, 10]][level - 1]).flatMap((a) => [2, 3, 4].map((k) => ({ a, b: { n: a.n * k, d: a.d * k } }))));
  let i = 0;
  let e = 0;
  let count = 0;
  return () => {
    count += 1;
    if ((count % 5 === 3 && e < equal.length) || i >= items.length) {
      if (e >= equal.length) return null;
      const { a, b } = equal[e++];
      return r() < 0.5 ? compareShort(a, b) : compareShort(b, a);
    }
    const { a, b } = items[i++];
    return r() < 0.5 ? compareShort(a, b) : compareShort(b, a);
  };
}

export const MAX_GENERATED = 100;

// { ops, level, count, mode: 'pg' | 'isian', seed } -> { questions } atau { error, available }
export function generate({ ops, level, count, mode, seed }) {
  const chosen = Object.keys(OPS).filter((o) => ops.includes(o));
  if (!chosen.length || !count) return { questions: [] };
  if (!Number.isInteger(count) || count < 0 || count > MAX_GENERATED) return { error: `Jumlah soal pecahan harus 0 sampai ${MAX_GENERATED}.` };
  if (!(level in LEVELS)) return { error: 'Tingkat kesulitan tidak dikenal.' };
  const r = rng([seed, level, mode, count, chosen.join()].join('|'));
  let sources = chosen.map((op) => supplier(op, Number(level), mode, r));
  const questions = [];
  while (questions.length < count && sources.length) {
    sources = sources.filter((next) => {
      if (questions.length >= count) return true;
      const q = next();
      if (q) questions.push(q);
      return Boolean(q);
    });
  }
  if (questions.length < count) {
    return { error: `Dengan pengaturan ini hanya ada ${questions.length} soal berbeda. Kurangi jumlahnya, tambah jenis operasi, atau ganti tingkat.`, available: questions.length };
  }
  return { questions };
}
