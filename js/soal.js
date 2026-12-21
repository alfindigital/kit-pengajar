// Bank soal sendiri, paket A dan B, lembar siswa, dan kunci. Murni, tanpa DOM.
import { generate, rng, shuffle } from './pecahan.js';

export const LETTERS = 'ABCDEF';
export const MAX_BANK = 200000;
export const MAX_QUESTIONS = 600;

// Opsi yang merujuk posisi opsi lain rusak kalau diacak, jadi urutannya dikunci otomatis.
const POSITIONAL = [
  /\bsemua(nya)?\b.*\b(benar|salah|tepat|di atas)\b/i,
  /\b(benar|salah|tepat) semua/i,
  /\btidak ada\b.*\b(benar|salah|tepat|di atas|jawaban|pilihan|opsi)\b/i,
  /\b(di atas|di bawah)\b.*\b(benar|salah|tepat|saja)\b/i,
  /\b(jawaban|pilihan|opsi|pernyataan)\b.*\b(di atas|di bawah)\b/i,
  /\bkedua(-duanya|nya)?\b.*\b(benar|salah|tepat)\b/i,
  /\b(bukan|tidak)\b.*\b(salah satu(nya)?|satu ?pun|semua(nya)?)\b/i,
  /^\(?[A-F]\)?(\s*(,|dan|&|atau)\s*\(?[A-F]\)?)+(\s+(benar|salah|saja|tepat))*\.?$/,
  /(^|[\s(])[A-F]\)?(\s*(,(\s*(dan|atau))?|dan|&|atau)\s*\(?[A-F]\)?)+\s+([Bb]enar|[Ss]alah|[Ss]aja|[Tt]epat)\b/,
];
// penjelasan atau soal yang menyebut huruf opsi juga menjadi salah kalau opsinya diacak
const NAMES_LETTER = /\b([Jj]awaban(nya)?|[Pp]ilihan|[Oo]psi|[Hh]uruf)\s+\(?[A-F]\)?(?![\w'])/;

export const isPositional = (options, question = '', explanation = '') =>
  options.some((o) => POSITIONAL.some((re) => re.test(o.trim())) || NAMES_LETTER.test(o)) || NAMES_LETTER.test(question) || NAMES_LETTER.test(explanation);

const sameOption = (text) => {
  const t = text.replace(/\s+/g, ' ').trim().replace(/[.;,]$/, '');
  return t.length > 3 ? t.toLowerCase() : t; // "mm" dan "Mm" tetap dianggap beda
};

/*
 Format bank soal:
   Topik: nama topik          (berlaku untuk soal-soal sesudahnya)
   Soal: pertanyaan
   A. pilihan
   B. pilihan
   Kunci: B
   Pembahasan: ...
   Sumber: ...
   Urutan: tetap
*/
export function parseBank(text) {
  const questions = [];
  const errors = [];
  let q = null;
  let last = ''; // bagian yang masih bisa disambung baris berikutnya
  let topic = '';

  const close = () => {
    if (!q) return;
    const problems = q.problems;
    const fail = (message, line = q.line) => problems.push({ line, message });
    if (!q.text.trim()) fail('Pertanyaannya kosong.');
    if (q.options.length < 2) fail('Pilihan jawabannya kurang dari dua.');
    const long = [[q.text, 5000, 'Pertanyaan'], [q.explain, 5000, 'Pembahasan'], [q.topic, 200, 'Topik'], [q.source, 500, 'Sumber'], ...q.options.map((o) => [o.text, 2000, `Pilihan ${o.letter}`])];
    for (const [value, max, name] of long) if (value.length > max) fail(`${name} terlalu panjang (paling banyak ${max} huruf).`);
    const seen = new Map();
    q.options.forEach((o, i) => {
      if (!o.text) fail(`Pilihan ${o.letter} kosong.`, o.line);
      if (o.letter !== LETTERS[i]) fail(`Huruf pilihan harus berurutan: seharusnya ${LETTERS[i] || 'paling banyak F'}, tertulis ${o.letter}.`, o.line);
      const key = sameOption(o.text);
      if (o.text && seen.has(key)) fail(`Pilihan ${o.letter} sama dengan pilihan ${seen.get(key)}.`, o.line);
      else seen.set(key, o.letter);
    });
    if (q.key === null) fail('Belum ada kunci. Tulis misalnya "Kunci: B".');
    else if (!q.options.some((o) => o.letter === q.key)) fail(`Kunci "${q.keyRaw}" tidak ada di pilihan.`, q.keyLine);
    if (problems.length) errors.push(...problems);
    else {
      const options = q.options.map((o) => o.text);
      const answer = q.options.findIndex((o) => o.letter === q.key);
      const body = q.text.trim();
      const why = q.explain.trim();
      questions.push({
        kind: 'bank', op: '', text: body, options, answer, answerText: options[answer], explain: why,
        topic: q.topic, source: q.source, locked: q.locked || isPositional(options, body, why), line: q.line,
      });
    }
    q = null;
  };

  String(text ?? '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((rawLine, i) => {
    const n = i + 1;
    const line = rawLine.trim();
    let m;
    if (!line) return;
    if ((m = line.match(/^soal\s*\d*\s*[:.]\s*(.*)$/i))) {
      close();
      q = { line: n, text: m[1], options: [], key: null, keyRaw: '', keyLine: n, explain: '', topic, source: '', locked: false, problems: [] };
      last = 'text';
    } else if ((m = line.match(/^#?\s*topik\s*:\s*(.*)$/i))) {
      // "Topik:" sebelum soal pertama atau diawali # berlaku untuk seterusnya
      if (!q || line.startsWith('#')) { close(); topic = m[1]; } else q.topic = m[1];
      last = '';
    } else if (!q) {
      errors.push({ line: n, message: `Baris ini di luar soal mana pun: "${line.slice(0, 60)}". Soal diawali "Soal:".` });
    } else if ((m = line.match(/^([A-Za-z])\s*[.)](?:\s+(.*))?$/))) {
      // "E. coli ..." di pembahasan jangan diam-diam menjadi pilihan E
      if (q.explain) q.problems.push({ line: n, message: `Baris ini terbaca sebagai pilihan jawaban, padahal ditulis sesudah pembahasan: "${line.slice(0, 60)}". Pindahkan pilihan ke atas kunci, atau gabungkan kalimatnya ke baris pembahasan.` });
      q.options.push({ letter: m[1].toUpperCase(), text: (m[2] || '').trim(), line: n });
      last = '';
    } else if ((m = line.match(/^(kunci|jawaban)\s*:\s*(.*)$/i))) {
      if (q.key !== null) q.problems.push({ line: n, message: 'Kunci ditulis dua kali.' });
      q.keyRaw = m[2].trim();
      const letter = q.keyRaw.match(/^\(?([A-Za-z])\)?\.?$/);
      q.key = letter ? letter[1].toUpperCase() : '?';
      q.keyLine = n;
      last = '';
    } else if ((m = line.match(/^pembahasan\s*:\s*(.*)$/i))) {
      q.explain = m[1];
      last = 'explain';
    } else if ((m = line.match(/^sumber\s*:\s*(.*)$/i))) {
      q.source = m[1];
      last = '';
    } else if ((m = line.match(/^urutan\s*:\s*(tetap|acak)$/i))) {
      q.locked = m[1].toLowerCase() === 'tetap';
      last = '';
    } else if (last === 'explain' || (last === 'text' && !q.options.length)) {
      q[last] += '\n' + line;
    } else {
      q.problems.push({ line: n, message: `Baris tidak dikenali: "${line.slice(0, 60)}".` });
    }
  });
  close();
  errors.sort((a, b) => a.line - b.line);
  return { questions, errors };
}

const identity = (n) => Array.from({ length: n }, (_, i) => i);
const different = (r, list, other) => {
  if (list.length < 2) return list.slice();
  for (let i = 0; i < 40; i += 1) {
    const next = shuffle(r, list);
    if (next.join() !== other.join()) return next;
  }
  return [...other.slice(1), other[0]];
};

export function makePackets(questions, seed) {
  const r = rng(`paket|${seed}`);
  const A = { order: shuffle(r, identity(questions.length)), perms: questions.map((q) => (q.locked ? identity(q.options.length) : shuffle(r, identity(q.options.length)))) };
  const B = {
    order: different(r, identity(questions.length), A.order),
    perms: questions.map((q, i) => (q.locked ? identity(q.options.length) : different(r, identity(q.options.length), A.perms[i]))),
  };
  return { A, B };
}

export const settingsKey = (s) => JSON.stringify([s.title, [...s.ops].sort(), s.level, s.count, s.mode, s.seed, s.bank]);

// -> { paket } atau { error, errors }
export function buildTest(settings) {
  const bank = parseBank(settings.bank);
  if (bank.errors.length) return { error: 'Perbaiki dulu bank soalnya. Tidak ada soal yang dibuang diam-diam.', errors: bank.errors };
  const auto = generate(settings);
  if (auto.error) return { error: auto.error };
  const questions = [...auto.questions, ...bank.questions.map(({ line, ...q }) => q)];
  if (!questions.length) return { error: 'Belum ada soal. Pilih jenis pecahan atau tulis soal di bank soal.' };
  if (questions.length > MAX_QUESTIONS) return { error: `Paling banyak ${MAX_QUESTIONS} soal dalam satu paket.` };
  return { paket: { title: settings.title.trim() || 'Latihan soal', key: settingsKey(settings), questions, ...makePackets(questions, settings.seed) } };
}

// Lembar siswa sengaja hanya berisi soal dan pilihan: tidak ada kunci, pembahasan, topik, atau sumber.
export const studentSheet = (paket, name) => paket[name].order.map((qi, i) => {
  const q = paket.questions[qi];
  return { no: i + 1, kind: q.kind, op: q.op, text: q.text, options: paket[name].perms[qi].map((o) => q.options[o]) };
});

export const keySheet = (paket, name) => paket[name].order.map((qi, i) => {
  const q = paket.questions[qi];
  const at = q.options.length ? paket[name].perms[qi].indexOf(q.answer) : -1;
  return { no: i + 1, kind: q.kind, letter: at < 0 ? '' : LETTERS[at], answerText: q.answerText, explain: q.explain, topic: q.topic, source: q.source };
});
