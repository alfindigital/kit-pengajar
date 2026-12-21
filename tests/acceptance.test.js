// Delapan uji terima dari brief, ditulis apa adanya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDeck, timing } from '../js/slide.js';
import { parseTranscript, search, seekSeconds, clipSeconds, parseTime } from '../js/rekaman.js';
import { addStep, removeStep, printModel, burn, COVER } from '../js/petunjuk.js';
import { calc, generate, fracText, OPS } from '../js/pecahan.js';
import { buildTest, studentSheet, keySheet, LETTERS } from '../js/soal.js';
import { emptyTool } from '../js/backup.js';
import { freshStore, encodePng, decodePng } from './helpers.js';

test('1. sesi 45 menit, materi 40 dan latihan 10: lebih 5 menit', () => {
  const { slides } = parseDeck('# Materi A\nMenit: 25\n- a\n# Materi B\nMenit: 15\n- b\n# Coba\nLatihan: kerjakan\nMenit: 10');
  const t = timing(slides, 45);
  assert.deepEqual([t.material, t.exercise, t.total, t.diff], [40, 10, 50, 5]);
  assert.ok(t.warnings.includes('Waktunya lebih 5 menit dari sesi 45 menit.'), t.warnings.join());
});

test('2. memilih istilah di 12:15 melompat ke detik 735', () => {
  const { cues } = parseTranscript('12:00 pembukaan lagi\n12:15 sekarang kita bahas pemupukan\n13:05 selesai');
  const [hit] = search(cues, 'Pemupukan');
  assert.equal(seekSeconds(hit), 735);
});

test('3. hapus langkah kedua dari tiga: dua instruksi tetap dengan gambarnya, juga di cetakan', () => {
  let steps = [];
  for (const text of ['satu', 'dua', 'tiga']) steps = addStep(steps, text);
  steps.forEach((s, i) => { s.imageId = `g-${i + 1}`; });
  const images = new Map([['g-1', 'data:satu'], ['g-2', 'data:dua'], ['g-3', 'data:tiga']]);
  const left = removeStep(steps, steps[1].id);
  assert.deepEqual(printModel(left, images).map((s) => [s.no, s.text, s.src]), [[1, 'satu', 'data:satu'], [2, 'tiga', 'data:tiga']]);
});

test('4. hitungan pecahan', () => {
  const f = (n, d) => ({ n, d });
  assert.equal(fracText(calc('tambah', f(1, 2), f(1, 3))), '5/6');
  assert.equal(fracText(calc('kurang', f(3, 4), f(1, 6))), '7/12');
  assert.equal(fracText(calc('kali', f(2, 3), f(3, 8))), '1/4');
  assert.equal(fracText(calc('bagi', f(1, 2), f(3, 4))), '2/3');
});

test('5. paket A dan B berisi 20 soal campuran: sama, beda urutan, setiap huruf kunci benar', () => {
  const bank = Array.from({ length: 10 }, (_, i) => `Soal: Pertanyaan bank ${i + 1}\nA. benar ${i + 1}\nB. salah satu ${i + 1}\nC. salah dua ${i + 1}\nD. salah tiga ${i + 1}\nKunci: A`).join('\n\n');
  for (let seed = 1; seed <= 100; seed += 1) {
    const { paket, error } = buildTest({ ...emptyTool.soal(), ops: ['tambah', 'kurang', 'kali', 'banding'], level: 2, count: 10, seed: String(seed), bank });
    assert.equal(error, undefined);
    const A = studentSheet(paket, 'A');
    const B = studentSheet(paket, 'B');
    assert.equal(A.length, 20);
    assert.deepEqual(A.map((q) => q.text + [...q.options].sort()).sort(), B.map((q) => q.text + [...q.options].sort()).sort());
    assert.notDeepEqual(A.map((q) => q.text + q.options.length), B.map((q) => q.text + q.options.length));
    for (const [name, sheet] of [['A', A], ['B', B]]) {
      keySheet(paket, name).forEach((k, i) => {
        const chosen = sheet[i].options[LETTERS.indexOf(k.letter)];
        assert.equal(chosen, k.answerText, `seed ${seed} paket ${name} nomor ${k.no}`);
        const fromBank = sheet[i].text.match(/bank (\d+)/);
        if (fromBank) assert.equal(chosen, `benar ${fromBank[1]}`);
      });
    }
    // urutan pilihan B berbeda dari A untuk setiap soal yang boleh diacak
    paket.questions.forEach((q, i) => { if (!q.locked) assert.notEqual(paket.A.perms[i].join(), paket.B.perms[i].join()); });
  }
});

// ---------- 6: pemeriksa independen, tidak memakai fungsi pecahan aplikasi ----------

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const value = (text) => {
  const m = text.match(/^(\d+)(?:\/(\d+))?$/);
  assert.ok(m, `bukan pecahan: ${text}`);
  return [Number(m[1]), m[2] ? Number(m[2]) : 1];
};
const same = ([a, b], [c, d]) => a * d === c * b;
function checkOptions(q) {
  assert.equal(q.options.length, 4, q.text);
  const values = q.options.map(value);
  for (const [n, d] of values) {
    assert.ok(n > 0 && d > 0, `tidak positif: ${q.text} ${n}/${d}`);
    assert.equal(gcd(n, d), 1, `belum sederhana: ${q.text} ${n}/${d}`);
  }
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) assert.ok(!same(values[i], values[j]), `nilai sama: ${q.text} ${q.options.join(' ')}`);
  return values;
}
// mengembalikan kunci soal yang tidak bergantung urutan, sambil memeriksa jawabannya
function verify(q) {
  if (q.op === 'banding') {
    const largest = q.text.includes('paling besar');
    assert.ok(largest || q.text.includes('paling kecil'), q.text);
    const values = checkOptions(q);
    const winners = values.filter((v) => values.every(([c, d]) => (largest ? v[0] * d >= c * v[1] : v[0] * d <= c * v[1])));
    assert.equal(winners.length, 1);
    assert.ok(same(value(q.options[q.answer]), winners[0]), `kunci salah: ${q.text} ${q.options.join(' ')}`);
    return `banding ${largest} ${[...q.options].sort().join(' ')}`;
  }
  let expected; let id;
  const values = checkOptions(q);
  if (q.op === 'sederhana') {
    const m = q.text.match(/^Tulis (\d+)\/(\d+) dalam bentuk paling sederhana\.$/);
    assert.ok(m, q.text);
    expected = [Number(m[1]), Number(m[2])];
    assert.ok(gcd(...expected) > 1, `sudah sederhana: ${q.text}`);
    id = `s ${expected}`;
  } else {
    const m = q.text.match(/^Hitunglah (\d+)\/(\d+) (\+|-|\u00d7|:) (\d+)\/(\d+)\. /);
    assert.ok(m, q.text);
    const [a, b, sign, c, d] = [Number(m[1]), Number(m[2]), m[3], Number(m[4]), Number(m[5])];
    assert.ok(b > 0 && d > 0 && a > 0 && c > 0);
    expected = { '+': [a * d + c * b, b * d], '-': [a * d - c * b, b * d], '\u00d7': [a * c, b * d], ':': [a * d, b * c] }[sign];
    const pair = [`${a}/${b}`, `${c}/${d}`];
    if (sign === '+' || sign === '\u00d7') pair.sort();
    id = `${sign} ${pair.join(' ')}`;
  }
  assert.ok(expected[0] > 0, `hasil tidak positif: ${q.text}`);
  assert.equal(values.filter((v) => same(v, expected)).length, 1, `harus tepat satu yang benar: ${q.text} ${q.options.join(' ')}`);
  assert.ok(same(value(q.options[q.answer]), expected), `kunci salah: ${q.text} -> ${q.options[q.answer]}`);
  assert.equal(q.answerText, q.options[q.answer]);
  assert.ok(q.explain.includes(q.answerText), `pembahasan: ${q.explain}`);
  return id;
}

test('6. minimal 5.000 soal berbenih: tepat satu benar, semua beda nilai, positif, paling sederhana', () => {
  let total = 0;
  for (const op of Object.keys(OPS)) {
    for (const level of [1, 2, 3]) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const out = generate({ ops: [op], level, count: op === 'sederhana' && level === 1 ? 22 : 25, mode: 'pg', seed: `uji${seed}` });
        assert.equal(out.error, undefined, `${op} ${level}: ${out.error}`);
        const ids = out.questions.map(verify);
        assert.equal(new Set(ids).size, ids.length, `soal berulang: ${op} tingkat ${level} benih ${seed}`);
        total += ids.length;
      }
    }
  }
  assert.ok(total >= 5000, String(total));
});

test('7. klip 12:15 sampai 13:05 adalah 50 detik', () => {
  assert.equal(clipSeconds(parseTime('12:15') / 1000, parseTime('13:05') / 1000), 50);
});

test('8. sesudah penutup disimpan, piksel di bawahnya berwarna penutup di gambar tersimpan dan di cadangan', async () => {
  const width = 200; const height = 120;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([(i / 4) % 251, 200, 90, 255], i); // "rahasia"
  const { store, images } = freshStore();
  const steps = addStep([], 'isi sandi');
  steps[0].imageId = store.imageId('petunjuk');
  store.data('petunjuk').steps = steps;
  const box = { kind: 'tutup', x: 10.3, y: 20.7, w: 33.3, h: 25.1 };
  burn({ width, height, data }, [box, { kind: 'sorot', x: 0, y: 0, w: 100, h: 100 }]);
  await images.put(steps[0].imageId, encodePng({ width, height, data }));
  assert.ok(store.save('petunjuk'));

  const stored = decodePng(await images.get(steps[0].imageId));
  const backup = JSON.parse((await store.backup()).text);
  const inBackup = decodePng(backup.images[steps[0].imageId]);
  assert.equal(Object.keys(backup.images).length, 1);
  assert.equal(images.map.size, 1);
  // semua piksel yang tersentuh kotak, termasuk yang hanya sebagian
  for (const png of [stored, inBackup]) {
    for (let y = Math.floor(box.y * height / 100); y < Math.ceil((box.y + box.h) * height / 100); y += 1) {
      for (let x = Math.floor(box.x * width / 100); x < Math.ceil((box.x + box.w) * width / 100); x += 1) {
        assert.deepEqual(png.pixel(x, y), [...COVER, 255], `${x},${y}`);
      }
    }
    assert.notDeepEqual(png.pixel(150, 100), [...COVER, 255]);
  }
});
