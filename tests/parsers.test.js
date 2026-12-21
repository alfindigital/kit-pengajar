import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBank, buildTest, studentSheet, isPositional, settingsKey } from '../js/soal.js';
import { generate, OPS } from '../js/pecahan.js';
import { parseDeck, studentSlide, timing, parseMinutes } from '../js/slide.js';
import * as R from '../js/rekaman.js';
import { boxPixels, validBox, moveStep, fitSize } from '../js/petunjuk.js';
import { csvEscape, toCsv } from '../js/format.js';
import { emptyTool } from '../js/backup.js';
import { sampleSoal, sampleSlide, sampleRekaman, BANK_FORMAT } from '../js/sample.js';

const one = (body) => parseBank(body);

test('bank soal: format lengkap terbaca', () => {
  const { questions, errors } = one('\uFEFFTopik: Air\r\nSoal: Baris satu\r\nbaris dua\r\nA) es\r\nb. uap\r\nKunci: b\r\nPembahasan: karena\r\nSumber: rekaman menit 12:15');
  assert.deepEqual(errors, []);
  const [q] = questions;
  assert.deepEqual([q.text, q.options, q.answer, q.answerText, q.topic, q.source, q.locked], ['Baris satu\nbaris dua', ['es', 'uap'], 1, 'uap', 'Air', 'rekaman menit 12:15', false]);
  assert.equal(one(BANK_FORMAT).errors.length, 0);
});

test('bank soal: entri rusak dilaporkan dengan nomor baris, tidak dibuang diam-diam', () => {
  const cases = [
    ['Soal: x\nA. satu\nB. dua', 1, /Belum ada kunci/],
    ['Soal: x\nA. satu\nB. dua\nKunci: C', 4, /tidak ada di pilihan/],
    ['Soal: x\nA. satu\nB. dua\nKunci: A dan B', 4, /tidak ada di pilihan/],
    ['Soal: x\nA. Kucing\nB. kucing.\nKunci: A', 3, /sama dengan pilihan A/],
    ['Soal: x\nA. satu\nC. tiga\nKunci: A', 3, /berurutan/],
    ['Soal: x\nA. satu\nKunci: A', 1, /kurang dari dua/],
    ['Soal: x\nA. satu\nB. dua\nKunc: A', 4, /tidak dikenali/],
    ['Soal: x\nA. satu\nB. dua\nKunci: A\nKunci: B', 5, /dua kali/],
    ['halo\nSoal: x\nA. a\nB. b\nKunci: A', 1, /di luar soal/],
    ['Soal:\nA. a\nB. b\nKunci: A', 1, /kosong/],
    ['Soal: x\nA.\nB. b\nKunci: B', 2, /Pilihan A kosong/],
  ];
  for (const [body, line, message] of cases) {
    const { errors } = one(body);
    assert.ok(errors.some((e) => e.line === line && message.test(e.message)), `${body} -> ${JSON.stringify(errors)}`);
  }
  assert.deepEqual(one('Soal: satuan\nA. mm\nB. Mm\nKunci: A').errors, []);
  const out = buildTest({ ...emptyTool.soal(), bank: 'Soal: baik\nA. a\nB. b\nKunci: A\n\nSoal: rusak\nA. a\nB. b' });
  assert.equal(out.paket, undefined);
  assert.equal(out.errors[0].line, 6);
});

test('urutan pilihan dikunci otomatis untuk kalimat yang bergantung posisi', () => {
  for (const o of ['Semua jawaban benar', 'semua benar', 'Semua di atas benar', 'Semuanya salah', 'Tidak ada jawaban yang benar', 'Tidak ada yang benar', 'Jawaban A dan B benar', 'A dan C', '(1) dan jawaban di atas benar', 'Kedua-duanya benar', 'A, B, dan C benar', 'Benar semua', 'Hanya B dan C yang tepat menurut jawaban A', 'Opsi A', 'Pernyataan 1 benar, A dan C saja']) {
    assert.ok(isPositional(['x', o]), o);
  }
  for (const o of ['Sungai', 'Air dan udara', 'Semua makhluk hidup bernapas', 'Vitamin A dan vitamin C']) assert.ok(!isPositional(['x', o]), o);
  assert.ok(isPositional(['a', 'b'], 'x', 'Jawaban B karena air menguap.'));
  const { paket } = buildTest({ ...emptyTool.soal(), bank: 'Soal: q\nA. satu\nB. dua\nC. Semua jawaban benar\nKunci: C\n\nSoal: r\nA. p\nB. q\nC. r\nKunci: A\nUrutan: tetap' });
  for (const name of ['A', 'B']) for (const q of studentSheet(paket, name)) assert.ok(q.options[2] === 'Semua jawaban benar' || q.options.join() === 'p,q,r');
});

test('lembar siswa tidak membawa kunci, pembahasan, topik, atau sumber', () => {
  const data = sampleSoal();
  assert.ok(data.paket);
  assert.equal(data.paket.key, settingsKey(data));
  for (const q of studentSheet(data.paket, 'A')) assert.deepEqual(Object.keys(q), ['no', 'kind', 'op', 'text', 'options']);
});

test('pecahan: benih sama menghasilkan tes sama, isian benar, jumlah berlebih ditolak jujur', () => {
  const cfg = { ops: Object.keys(OPS), level: 2, count: 30, mode: 'isian', seed: '7' };
  assert.deepEqual(generate(cfg), generate(cfg));
  assert.notDeepEqual(generate(cfg), generate({ ...cfg, seed: '8' }));
  const out = generate({ ops: ['banding'], level: 3, count: 50, mode: 'isian', seed: '1' });
  assert.ok(out.questions.some((q) => q.answerText === '='));
  for (const q of out.questions) {
    const [a, b, c, d] = q.text.match(/(\d+)\/(\d+) \.\.\. (\d+)\/(\d+)/).slice(1).map(Number);
    assert.equal(q.answerText, ['<', '=', '>'][Math.sign(a * d - c * b) + 1], q.text);
  }
  const few = generate({ ops: ['sederhana'], level: 1, count: 100, mode: 'pg', seed: '1' });
  assert.equal(few.questions, undefined);
  assert.match(few.error, new RegExp(`hanya ada ${few.available} soal berbeda`));
  assert.equal(generate({ ops: ['sederhana'], level: 1, count: few.available, mode: 'pg', seed: '1' }).questions.length, few.available);
  assert.ok(generate({ ops: ['tambah'], level: 1, count: 101, mode: 'pg', seed: '1' }).error);
  // setiap jenis dan tingkat bisa dipakai sampai 25 soal, dua cara menjawab
  for (const op of Object.keys(OPS)) for (const level of [1, 2, 3]) for (const mode of ['pg', 'isian']) assert.equal(generate({ ops: [op], level, count: 20, mode, seed: 'x' }).error, undefined, `${op} ${level} ${mode}`);
});

test('slide: catatan tidak pernah ikut tampilan siswa, juga baris lanjutannya', () => {
  const { slides, problems } = parseDeck('teks liar\n# Satu\n- poin\nCatatan: rahasia-1\nrahasia-2\n\n- rahasia-3\n- Catatan guru: rahasia-4\nMenit: 2,5\n- poin dua\n# Dua\ncatatan : rahasia-5\nLatihan: coba\nMenit: x');
  assert.equal(problems.length, 2);
  const seen = JSON.stringify(slides.map(studentSlide));
  assert.doesNotMatch(seen, /rahasia/);
  assert.match(seen, /poin dua/);
  assert.equal(slides[0].minutes, 2.5);
  assert.equal(slides[0].notes.length, 4);
  assert.equal(slides[1].exercise, true);
});

test('slide: tanda waktu kurang, tanpa latihan, tanpa menit, teks terlalu panjang', () => {
  const t = timing(parseDeck(`# a\nMenit: 10\n# b\n- ${'panjang '.repeat(60)}`).slides, 45);
  assert.equal(t.diff, -35);
  assert.equal(t.warnings.length, 4);
  assert.match(t.warnings.join(' '), /kurang 35 menit.*belum punya latihan.*tanpa menit: 2.*slide 2/);
  assert.equal(timing(parseDeck(sampleSlide().text).slides, 50).diff, 0);
  assert.equal(timing(parseDeck('# a\nLatihan: x\nMenit: 0,1\n# b\nMenit: 0,2').slides, 0.3).diff, 0);
  assert.equal(parseMinutes('45 menit'), 45);
  assert.equal(parseMinutes('-3'), null);
});

test('transkrip: SRT dengan CRLF, BOM, koma dan titik, tag, dan cue rusak', () => {
  const srt = '\uFEFF1\r\n00:00:01,500 --> 00:00:04,000\r\n<i>Halo</i> <font color="red">semua</font>\r\n\r\n2\r\n00:12:15.000 --> 00:12:20.000\r\npupuk &amp; air, 3 < 5\r\n\r\n3\r\n00:00:xx --> 00:00:09,000\r\nrusak\r\n\r\nsampah tanpa waktu\r\n\r\n4\r\n00:00:10,000 --> 00:00:09,000\r\nterbalik\r\n';
  const { cues, bad } = R.parseTranscript(srt);
  assert.deepEqual(cues.map((c) => [c.start, c.text]), [[1500, 'Halo semua'], [735000, 'pupuk & air, 3 < 5']]);
  assert.equal(bad, 3);
});

test('transkrip: VTT dan baris berawalan waktu', () => {
  const vtt = 'WEBVTT\n\nNOTE catatan\n\nintro\n00:01.000 --> 00:02.000 align:start\n<v Bu Guru>satu</v> <00:00:01.500><c>dua</c>';
  assert.deepEqual(R.parseTranscript(vtt), { cues: [{ start: 1000, end: 2000, text: 'satu dua' }], bad: 0 });
  const lines = R.parseTranscript('judul tanpa waktu\n12:15 pupuk cair\nsambungan baris\n[1:02:03] - akhir\n1:99 salah\n13:00\nbaris di bawah waktu');
  assert.deepEqual(lines.cues.map((c) => [c.start / 1000, c.text]), [[735, 'pupuk cair sambungan baris'], [780, 'baris di bawah waktu'], [3723, 'akhir']]);
  assert.equal(lines.bad, 2);
});

test('cari: tanpa peduli huruf besar, beberapa kata, dan lintas dua baris', () => {
  const { cues } = R.parseTranscript('0:10 kita siapkan PUPUK\n0:20 cair untuk sayur\n0:30 pupuk cair lagi');
  assert.deepEqual(R.search(cues, 'Pupuk Cair').map((h) => h.start), [10000, 30000]);
  assert.deepEqual(R.search(cues, 'sayur pupuk').map((h) => h.start), [10000, 20000]);
  assert.deepEqual(R.search(cues, 'kedelai'), []);
  assert.deepEqual(R.search(cues, '  '), []);
});

test('waktu, bab YouTube, dan tautan', () => {
  assert.equal(R.formatTime(3723), '1:02:03');
  assert.equal(R.formatTime(735), '12:15');
  const topic = (start, end = null, title = 't') => ({ start, end, title });
  assert.deepEqual(R.chapterProblems([topic(0), topic(10), topic(20)]), []);
  assert.equal(R.chapterProblems([topic(5), topic(10)]).length, 3);
  assert.match(R.chapterProblems([topic(0), topic(10), topic(10)]).join(), /sama/);
  assert.match(R.chapterProblems([topic(0), topic(10), topic(20)], 25).join(), /10 detik/);
  assert.match(R.topicProblem(topic(10, 10)), /sesudah/);
  assert.match(R.topicProblem(topic(900), 800), /melewati/);
  assert.equal(R.descriptionText(sampleRekaman().topics), '0:00 Pembukaan\n2:05 Menyiapkan tanah\n12:15 Pemupukan');
  assert.match(R.clipText([topic(735, 785, 'Pupuk')]), /^12:15 - 13:05 {2}durasi 0:50 {2}Pupuk$/);
  assert.deepEqual(R.topicRows([topic(735, 785, 'x')])[1], ['x', '12:15', '13:05', 735, 50]);
  for (const url of ['https://youtu.be/abcdefghijk?si=1', 'https://www.youtube.com/watch?v=abcdefghijk&t=5', 'https://m.youtube.com/shorts/abcdefghijk', 'https://youtube.com/live/abcdefghijk']) assert.equal(R.youtubeId(url), 'abcdefghijk', url);
  for (const url of ['https://youtube.com.evil.example/watch?v=abcdefghijk', 'https://evil.example/youtu.be/abcdefghijk', 'javascript:alert(1)', 'https://youtube.com@evil.example/watch?v=abcdefghijk', 'https://notyoutube.com/watch?v=abcdefghijk', 'https://youtu.be/pendek', 'bukan tautan']) assert.equal(R.youtubeId(url), '', url);
  assert.equal(R.youtubeLink('abcdefghijk', 735.9), 'https://www.youtube.com/watch?v=abcdefghijk&t=735');
});

test('kotak penutup, urutan langkah, ukuran gambar, dan CSV', () => {
  assert.deepEqual(boxPixels({ x: 10, y: 10, w: 30, h: 10 }, 800, 450), { x0: 80, y0: 45, x1: 320, y1: 90 });
  assert.deepEqual(boxPixels({ x: 90, y: 90, w: 50, h: 50 }, 101, 101), { x0: 90, y0: 90, x1: 101, y1: 101 });
  assert.ok(!validBox({ x: 0, y: 0, w: 0, h: 5 }) && !validBox({ x: NaN, y: 0, w: 1, h: 1 }));
  const steps = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(moveStep(steps, 'b', -1).map((s) => s.id), ['b', 'a']);
  assert.equal(moveStep(steps, 'a', -1), steps);
  assert.deepEqual(fitSize(4000, 3000), { width: 1280, height: 960 });
  assert.deepEqual(fitSize(320, 200), { width: 320, height: 200 });
  for (const bad of ['=1+1', '+62', '-2', '@x', ' =x', '\t=x']) assert.ok(csvEscape(bad).replace(/^"/, '').startsWith("'"), bad);
  assert.equal(toCsv([['a,b', 'c"d']]), '\uFEFF"a,b","c""d"\r\n');
});

test('baris mirip pilihan di pembahasan ditolak, tidak diam-diam menjadi pilihan baru', () => {
  const bank = 'Soal: Contoh bakteri usus?\nA. Escherichia\nB. Ragi\nC. Jamur\nD. Virus\nKunci: A\nPembahasan: Bakteri usus besar.\nE. coli hidup di usus.\n';
  const r = parseBank(bank);
  assert.equal(r.questions.length, 0);
  assert.equal(r.errors[0].line, 8);
  const joined = parseBank(bank.replace('besar.\nE. coli', 'besar. E. coli'));
  assert.equal(joined.errors.length, 0);
  assert.equal(joined.questions[0].options.length, 4);
});

test('pilihan "bukan salah satu di atas" dan sejenisnya tidak diacak', () => {
  for (const o of ['Bukan salah satu di atas', 'Tidak satu pun benar', 'Bukan semuanya', 'Kedua jawaban benar']) assert.equal(isPositional(['x', 'y', o]), true, o);
  assert.equal(isPositional(['Semua makhluk hidup', 'Kucing', 'Batu']), false);
});
