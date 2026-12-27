// Isi contoh. Semuanya karangan untuk aplikasi ini, bukan data siapa pun.
import { buildTest } from './soal.js';

export const BANK_FORMAT = `Topik: Daur air
Soal: Perubahan air menjadi uap karena panas disebut ...
A. pengembunan
B. penguapan
C. pembekuan
D. pencairan
Kunci: B
Pembahasan: Air yang dipanaskan berubah menjadi uap. Itu penguapan.
Sumber: Rekaman kelas 5, menit 04:10

Soal: Manakah yang termasuk sumber air di permukaan tanah?
A. Sungai
B. Danau
C. Semua jawaban benar
Kunci: C
Urutan: tetap`;

export function sampleSoal() {
  const data = { title: 'Contoh: latihan kelas 5', ops: ['tambah', 'kurang', 'sederhana'], level: 2, count: 6, mode: 'pg', seed: '2718', bank: BANK_FORMAT, paket: null };
  data.paket = buildTest(data).paket;
  return data;
}

// Hanya contoh bawaan yang diterjemahkan. Isi paket milik guru selalu dipertahankan.
export function gradingExample(english) {
  const { paket } = sampleSoal();
  if (!english) return paket;
  paket.title = 'Example: Grade 5 practice';
  const science = [
    ['Water turning into vapour when heated is called ...', ['Condensation', 'Evaporation', 'Freezing', 'Melting']],
    ['Which of these are sources of surface water?', ['Rivers', 'Lakes', 'Both are correct']],
  ];
  for (const q of paket.questions) {
    if (q.kind === 'pecahan') {
      q.text = q.text.replace(/^Hitunglah (.+)\. Tulis hasilnya dalam bentuk paling sederhana\.$/, 'Calculate $1. Give your answer in simplest form.')
        .replace(/^Tulis (.+) dalam bentuk paling sederhana\.$/, 'Simplify $1.');
    } else {
      [q.text, q.options] = science.shift();
      q.answerText = q.options[q.answer];
    }
  }
  return paket;
}

export const SLIDE_FORMAT = `# Kelas menyeduh kopi
Menit: 5
- Kenalan dan tujuan hari ini
- Alat yang dipakai
Catatan: tanya siapa yang sudah pernah menyeduh sendiri

# Perbandingan kopi dan air
Menit: 15
- Mulai dari 1 banding 15
- Terlalu pahit: giling lebih kasar
Catatan: contohkan dengan 15 gram kopi dan 225 ml air

# Giliran kamu menyeduh
Latihan: seduh satu cangkir, catat rasanya
Menit: 20
- Kerja berpasangan
Catatan: keliling, cek suhu air tiap meja

# Bahas hasil
Menit: 10
- Apa yang berubah kalau gilingan diganti?`;

export const sampleSlide = () => ({ text: SLIDE_FORMAT, minutes: 45 });

export const TRANSCRIPT_SAMPLE = `0:00 Selamat datang di kelas kebun kecil di rumah.
0:20 Hari ini kita bahas tanah, air, dan cahaya.
2:05 Pertama soal tanah. Campur tanah, kompos, dan sekam
2:14 dengan perbandingan yang sama banyak.
6:40 Sekarang soal menyiram. Siram pagi hari, jangan siang bolong.
7:02 Kalau daun menguning, sering kali akarnya terlalu
7:10 basah, bukan kurang air.
12:15 Kita masuk ke pemupukan. Pupuk cair diencerkan dulu.
13:05 Pupuk dua minggu sekali sudah cukup untuk sayur daun.
15:30 Terakhir, sesi tanya jawab.`;

export const sampleRekaman = () => ({
  transcript: TRANSCRIPT_SAMPLE, youtube: '', mediaName: '',
  topics: [
    { id: 't-a', title: 'Pembukaan', start: 0, end: 125 },
    { id: 't-b', title: 'Menyiapkan tanah', start: 125, end: 400 },
    { id: 't-c', title: 'Pemupukan', start: 735, end: 785 },
  ],
});

// Layar aplikasi fiktif untuk contoh Petunjuk Layar.
export const SAMPLE_STEPS = [
  { text: 'Buka halaman masuk Toko Contoh, lalu isi email dan kata sandi.', title: 'Masuk', rows: ['Email: guru@contoh.invalid', 'Kata sandi: rahasia-contoh-123'], button: 'Masuk' },
  { text: 'Tekan tombol "Tambah produk".', title: 'Daftar produk', rows: ['Sabun cuci piring', 'Lap dapur'], button: 'Tambah produk' },
  { text: 'Isi nama dan harga, lalu tekan "Simpan".', title: 'Produk baru', rows: ['Nama: Spons isi 3', 'Harga: 9.000'], button: 'Simpan' },
];

export function drawSample(canvas, step) {
  const g = canvas.getContext('2d');
  canvas.width = 800;
  canvas.height = 450;
  g.fillStyle = '#e8ecef'; g.fillRect(0, 0, 800, 450);
  g.fillStyle = '#2b4a66'; g.fillRect(0, 0, 800, 60);
  g.fillStyle = '#ffffff'; g.font = 'bold 26px system-ui, sans-serif'; g.fillText(`Toko Contoh: ${step.title}`, 24, 39);
  step.rows.forEach((text, i) => {
    g.fillStyle = '#ffffff'; g.fillRect(120, 110 + i * 80, 560, 56);
    g.fillStyle = '#1b2733'; g.font = '22px system-ui, sans-serif'; g.fillText(text, 140, 146 + i * 80);
  });
  g.fillStyle = '#1f6f4a'; g.fillRect(280, 310, 240, 64);
  g.fillStyle = '#ffffff'; g.font = 'bold 24px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(step.button, 400, 350); g.textAlign = 'start';
  return canvas;
}

export const SAMPLE_GUIDE = {
  title: 'Contoh: menambah produk',
  checklist: 'Sudah bisa masuk\nProduk baru muncul di daftar',
  tryIt: 'Tambahkan satu produk karanganmu sendiri, lalu cari di daftar.',
};
