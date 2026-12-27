import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleSoal, gradingExample } from '../js/sample.js';
import { makePackets, studentSheet, keySheet, MAX_QUESTIONS } from '../js/soal.js';
import { matchQuestions, gradeSheet, worksheetChange } from '../js/koreksi.js';
import { freshStore } from './helpers.js';

const { paket } = sampleSoal();
const answers = 'DCBAACBD';

test('dua tab: draf menyalakan peringatan, hanya paket atau mode berbeda mengganti lembar', async () => {
  const { store: teacher, local } = freshStore();
  Object.assign(teacher.data('soal'), sampleSoal());
  teacher.save('soal');
  const { store: editor } = freshStore(local);
  const opened = teacher.data('soal').paket;
  const refresh = () => {
    teacher.load();
    return worksheetChange(opened, teacher.data('soal'), teacher.isSample('soal'));
  };
  assert.equal(refresh(), 'current');
  editor.data('soal').title += ' B';
  editor.save('soal');
  assert.equal(refresh(), 'stale');
  editor.data('soal').title = opened.title;
  editor.save('soal');
  assert.equal(refresh(), 'current');
  await editor.startSample('soal', sampleSoal());
  assert.equal(refresh(), 'replace');
  await editor.endSample('soal');
  editor.data('soal').paket.B.order.reverse();
  editor.save('soal');
  assert.equal(refresh(), 'replace');
  editor.data('soal').paket = null;
  editor.save('soal');
  assert.equal(refresh(), 'replace');
});

test('contoh Inggris menerjemahkan soal cetak tanpa mengubah urutan atau kunci', () => {
  const en = gradingExample(true);
  assert.deepEqual(gradingExample(false), paket);
  for (const name of ['A', 'B']) {
    assert.deepEqual(en[name], paket[name]);
    assert.deepEqual(keySheet(en, name).map(k => k.letter), keySheet(paket, name).map(k => k.letter));
    for (const q of studentSheet(en, name)) {
      assert.match(q.text, /^(Simplify|Calculate|Water|Which)/);
      assert.doesNotMatch(q.options.join(' '), /penguapan|Sungai|semua jawaban/i);
      const k = keySheet(en, name)[q.no - 1];
      assert.equal(q.options[k.letter.charCodeAt(0) - 65], k.answerText);
    }
  }
  assert.equal(gradeSheet(en, 'A', answers).correct, 8);
  assert.equal(gradeSheet(en, 'B', answers).correct, 3);
});

test('soal yang sama bisa berbeda nomor dan huruf kunci', () => {
  const a = matchQuestions(paket, 'A');
  const b = matchQuestions(paket, 'B');
  assert.deepEqual(a[0], { A: 1, B: 7, keyA: 'D', keyB: 'C', text: paket.questions[2].text, choices: 4 });
  assert.deepEqual(b[6], a[0]);
  assert.deepEqual(a.map(r => r.B), [7, 8, 5, 4, 3, 2, 6, 1]);
  assert.equal(a.map(r => r.keyA).join(''), answers);
  assert.equal(b.map(r => r.keyB).join(''), 'CCBCABCC');
  for (const row of a) {
    for (const name of ['A', 'B']) {
      const q = studentSheet(paket, name)[row[name] - 1];
      assert.equal(q.text, row.text);
      assert.equal(q.options[row['key' + name].charCodeAt(0) - 65], keySheet(paket, name)[row[name] - 1].answerText);
    }
  }
});

test('jawaban yang sama menghasilkan 8/8 di A dan 3/8 di B, tanpa mengubah paket', () => {
  const before = structuredClone(paket);
  const a = gradeSheet(paket, 'A', 'd c,b a a c b d');
  const b = gradeSheet(paket, 'B', answers);
  assert.deepEqual([a.correct, a.total, b.correct, b.total], [8, 8, 3, 8]);
  assert.deepEqual(b.rows.filter(r => r.status === 'correct').map(r => r.B), [2, 3, 5]);
  assert.equal(b.rows[0].response, 'D');
  assert.equal(b.rows[0].status, 'wrong');
  assert.equal(gradeSheet(paket, 'B', 'CCBCABCC').correct, 8);
  assert.deepEqual(paket, before);
});

test('tanda kosong tetap menempati nomor aslinya', () => {
  const result = gradeSheet(paket, 'A', 'D-B A A C B D');
  assert.deepEqual([result.correct, result.total, result.blank], [7, 8, 1]);
  assert.equal(result.rows[1].status, 'blank');
  assert.equal(result.rows[2].status, 'correct');
  assert.equal(gradeSheet(paket, 'A', '--------').blank, 8);
});

test('isian keliru tidak mendapat nilai atau bergeser ke nomor berikutnya', () => {
  for (const raw of ['', 'D C', 'DCBAACBDD', 'D,,CBAACBD', ',DCBAACBD', 'DCBAACBD,', 'D?BAACBD', 'ＤCBAACBD']) {
    const out = gradeSheet(paket, 'A', raw);
    assert.ok(out.error, raw);
    assert.equal(out.correct, undefined);
  }
  assert.deepEqual(gradeSheet(paket, 'A', 'DCBAADBD'), { error: 'choice', no: 6, last: 'C' });
  assert.deepEqual(gradeSheet(paket, 'A', 'DCBAACB'), { error: 'count', actual: 7, expected: 8 });
});

test('nomor ditautkan melalui soal asal, walau teks kembar, pilihan terkunci, dan ada enam pilihan', () => {
  const questions = [
    { text: 'Pilih', options: ['a', 'b'], locked: true, answer: 0 },
    { text: 'Pilih', options: ['a', 'b', 'c', 'd', 'e', 'f'], locked: true, answer: 5 },
  ];
  const p = { questions, ...makePackets(questions, 'kembar') };
  for (const name of ['A', 'B']) {
    const rows = matchQuestions(p, name);
    assert.deepEqual(rows.map(row => row[name]), [1, 2]);
    assert.equal(rows[0].B, rows[1].A);
    assert.equal(rows.find(r => r.choices === 6).keyB, 'F');
    assert.equal(gradeSheet(p, name, keySheet(p, name).map(k => k.letter).join('')).correct, 2);
  }
});

test('isian singkat tetap bisa dicocokkan tanpa memberi nilai otomatis pada paket campuran', () => {
  const questions = [paket.questions[0], { text: 'Jelaskan.', options: [], answer: -1 }];
  const p = { questions, ...makePackets(questions, 'campuran') };
  assert.equal(matchQuestions(p, 'B').find(r => !r.choices).keyA, '');
  assert.deepEqual(gradeSheet(p, 'A', 'A-'), { error: 'manual' });
});

test('satu karakter tidak boleh berubah menjadi dua jawaban saat huruf dibesarkan', () => {
  const questions = Array(2).fill({ text: 'Pilih', options: ['a', 'b', 'c', 'd', 'e', 'f'], locked: true, answer: 5 });
  const p = { questions, ...makePackets(questions, 'enam') };
  assert.equal(gradeSheet(p, 'A', 'ff').correct, 2);
  assert.ok(gradeSheet(p, 'A', '\uFB00').error);
});

test('satu paket penuh tetap punya satu pasangan per soal', () => {
  const questions = Array(MAX_QUESTIONS).fill(paket.questions[0]);
  const p = { questions, ...makePackets(questions, 'maksimum') };
  const result = gradeSheet(p, 'B', keySheet(p, 'B').map(k => k.letter).join(''));
  assert.equal(new Set(result.rows.map(r => r.A)).size, MAX_QUESTIONS);
  assert.equal(result.correct, MAX_QUESTIONS);
});
