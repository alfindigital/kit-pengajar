// Isi halaman depan dan panduan. Contohnya dihitung js/ saat build dari data "Coba contoh",
// jadi soal, kunci, dan hitungan di panduan tidak bisa berbeda dari hasil di aplikasi.
import * as Q from '../../js/soal.js';
import * as S from '../../js/slide.js';
import * as R from '../../js/rekaman.js';
import { OPS, LEVELS, MAX_GENERATED } from '../../js/pecahan.js';
import { sampleSoal, sampleSlide, sampleRekaman, SAMPLE_STEPS, SAMPLE_GUIDE, BANK_FORMAT } from '../../js/sample.js';

export const NAMA = 'Kit Pengajar';
export const IKON_TEKS = 'Kit Pengajar';
export const SITUS = 'https://kit-pengajar.pages.dev';
export const WARNA = '#1f4a3b';
export const TEMA = 'light dark';
export const KATEGORI = 'EducationalApplication';

const { paket } = sampleSoal();
const letak = (nama, qi) => { const i = paket[nama].order.indexOf(qi); return `${nama} nomor ${i + 1}, kunci ${Q.keySheet(paket, nama)[i].letter}`; };
const pecahan = paket.questions.map((q, i) => [q, i]).filter(([q]) => q.kind === 'pecahan').slice(0, 4);

const isiSlide = sampleSlide();
const { slides } = S.parseDeck(isiSlide.text);
const waktu = S.timing(slides, isiSlide.minutes);

const rekaman = sampleRekaman();
const { cues } = R.parseTranscript(rekaman.transcript);
const cari = ['akarnya basah', 'pupuk', 'siram'].map((k) => [k, R.search(cues, k).map((x) => `${R.formatTime(x.start / 1000)} ${x.text}`).join('; ')]);

export const BERANDA = {
  judul: 'Kit Pengajar: Soal A/B, Slide, dan Rekaman Kelas',
  deskripsi: 'Empat alat gratis untuk guru dan pelatih: soal paket A dan B dengan kunci, slide dari kerangka, pencarian rekaman kelas, dan petunjuk bergambar.',
  bagian: [
    {
      h2: 'Untuk siapa Kit Pengajar',
      p: [
        'Kit Pengajar dibuat untuk guru, pelatih, dan pemilik kursus yang menyiapkan bahan sendiri. Semuanya jalan di perangkatmu, tanpa AI dan tanpa unggahan.',
        'Tiap alat punya tombol "Coba contoh" berisi data karangan. Contohnya terpisah dari pekerjaanmu.',
      ],
    },
    {
      h2: 'Yang bisa kamu siapkan',
      ul: [
        'Buat soal paket A dan B, cocokkan nomornya, lalu periksa satu lembar pilihan ganda.',
        'Slide dari kerangka teks, plus cek apakah waktunya muat di satu sesi.',
        'Daftar bab dan klip dari rekaman kelas yang sudah punya transkrip.',
        'Petunjuk langkah demi langkah dari tangkapan layar.',
      ],
    },
    {
      h2: 'Batas yang perlu kamu tahu',
      ul: [
        'Aplikasi tidak menjamin kesesuaian dengan kurikulum. Periksa soal sebelum dipakai.',
        'Soal otomatis hanya pecahan. Soal lain kamu tulis sendiri di bank soal.',
        'Pekerjaan tersimpan di browser ini saja. Unduh cadangan dari menu Data.',
      ],
    },
  ],
  tanyaJawab: [
    ['Apakah soalnya dibuat oleh AI?', 'Tidak. Soal pecahan disusun dengan hitungan bilangan bulat, jadi kuncinya bisa diperiksa langkah demi langkah.'],
    ['Apakah jawaban siswa disimpan?', 'Tidak. Kamu bisa memeriksa satu lembar tanpa nama. Jawaban dan nilai hilang saat kamu keluar dari halaman koreksi.'],
    ['Bisa dipakai di kelas tanpa internet?', 'Bisa, sesudah halamannya pernah dibuka sekali dengan internet.'],
  ],
};

export const HALAMAN = [
  {
    jalur: '/soal-paket-a-b/',
    h1: 'Cara membuat soal paket A dan B dengan kunci',
    tanya: 'Bagaimana membuat dua paket soal tanpa salah menyusun kunci?',
    judul: 'Buat Soal Paket A dan B Beserta Kunci | Kit Pengajar',
    deskripsi: 'Buat soal pecahan otomatis atau dari bank soalmu, lalu acak jadi paket A dan B. Kunci dan pembahasan tiap paket ikut tersusun. Siap cetak, gratis.',
    buka: ['Buka Pembuat Soal', '#/soal'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          `Pilih jenis soal pecahan: ${Object.values(OPS).join(', ').toLowerCase()}. Tingkatnya ${Object.values(LEVELS).join(', ').toLowerCase()}, paling banyak ${MAX_GENERATED} soal.`,
          'Tambahkan soal buatanmu di bank soal kalau perlu.',
          'Tekan "Buat paket A dan B".',
          'Periksa, lalu cetak lembar soal dan lembar kunci secara terpisah.',
        ],
      },
      {
        h2: 'Contoh soal, kunci, dan pembahasan',
        p: ['Soal yang sama ada di kedua paket, dengan nomor dan urutan pilihan yang diacak.'],
        tabel: {
          nama: 'Contoh soal pecahan di dua paket', kepala: ['Soal', 'Jawaban dan pembahasan', 'Letak'],
          baris: pecahan.map(([q, i]) => [q.text, `${q.answerText}. ${q.explain}`, `${letak('A', i)}; ${letak('B', i)}`]),
        },
      },
      {
        h2: 'Cara memeriksa satu lembar',
        p: [
          'Setelah membuat paket, pilih "Cocokkan nomor dan periksa jawaban". Pilih paket yang tertulis di lembar siswa. Setiap baris memperlihatkan nomor dan kunci untuk soal yang sama di kedua paket.',
          'Untuk paket pilihan ganda, tulis satu huruf per nomor. Pakai tanda strip (-) bila siswa melewati soal. Tekan "Periksa". Setelah mencatat nilai, tekan "Kosongkan" sebelum memeriksa lembar berikutnya.',
          'Jika ada soal isian, cocokkan nomor lalu periksa sendiri. Jawaban dan nilai siswa tidak masuk ke cadangan.',
        ],
      },
      { h2: 'Cara menulis soal sendiri', p: ['Tulis dengan format ini di bank soal. Pembahasan, topik, dan sumber boleh dikosongkan.'], pre: BANK_FORMAT },
    ],
    tanyaJawab: [
      ['Apakah pilihan "semua jawaban benar" ikut diacak?', 'Tidak. Frasa umum seperti itu dikenali, lalu urutan pilihannya dikunci. Kalimat yang tidak umum bisa terlewat, jadi tulis "Urutan: tetap" kalau ragu dan periksa paket B.'],
      ['Dari mana pilihan jawaban yang salah dibuat?', 'Untuk soal hitung pecahan, dari kesalahan yang biasa terjadi, misalnya menjumlahkan penyebut. Untuk soal membandingkan, dari pecahan lain. Nilainya tidak pernah sama dengan jawaban yang benar. Di bank soal, kamu yang menulis pilihannya.'],
      ['Bisakah membuat ulang tes yang sama?', 'Bisa. Pengaturan dan nomor acak yang sama menghasilkan tes yang sama.'],
      ['Apakah lembar siswa berisi kunci?', 'Tidak. Lembar siswa hanya berisi soal dan pilihan. Kunci dan pembahasan ada di lembar terpisah.'],
    ],
  },
  {
    jalur: '/slide-dari-kerangka/',
    h1: 'Cara membuat slide mengajar dari kerangka teks',
    tanya: 'Apakah materimu muat dalam satu sesi?',
    judul: 'Buat Slide Mengajar dari Teks | Kit Pengajar',
    deskripsi: 'Tulis kerangka, jadikan slide, dan cek apakah waktunya muat dalam satu sesi. Ada tampilan pengajar dengan catatan dan pengukur waktu. Gratis.',
    buka: ['Buka Slide Pengajar', '#/slide'],
    bagian: [
      {
        h2: 'Cara menulis kerangka',
        ul: [
          'Tanda # memulai slide baru, dan tanda - menjadi poin.',
          '"Menit:" mengisi lama slide itu.',
          '"Latihan:" menandai slide latihan untuk murid.',
          '"Catatan:" hanya tampil untuk pengajar. Taruh paling bawah di slidenya.',
        ],
        pre: isiSlide.text,
      },
      {
        h2: 'Contoh cek waktu',
        p: [`Kerangka di atas dipakai untuk sesi ${S.formatMinutes(isiSlide.minutes)} menit.`],
        tabel: {
          nama: 'Waktu tiap slide contoh', kepala: ['Slide', 'Menit', 'Jenis'],
          baris: slides.map((s) => [s.title, S.formatMinutes(s.minutes), s.exercise ? 'Latihan' : 'Materi']),
        },
        akhir: [`Materi ${S.formatMinutes(waktu.material)} menit dan latihan ${S.formatMinutes(waktu.exercise)} menit, total ${S.formatMinutes(waktu.total)} menit. ${waktu.warnings.join(' ')}`],
      },
      {
        h2: 'Saat mengajar',
        p: ['Pindah slide dengan tombol panah atau geseran jari. Tampilan pengajar menunjukkan catatan dan pengukur waktu, sedangkan layar murid hanya menunjukkan slidenya.'],
      },
    ],
    tanyaJawab: [
      ['Bisa diekspor ke PowerPoint?', 'Tidak. Slide bisa dipresentasikan di browser, dicetak, atau disimpan sebagai PDF.'],
      ['Apakah murid bisa melihat catatan pengajar?', 'Tidak di mode presentasi. Catatan muncul di layar penyusunan, tampilan pengajar, dan cetakan dengan catatan. Jangan tampilkan ketiganya ke murid.'],
      ['Kapan sebuah slide dianggap terlalu penuh?', `Kalau butirnya lebih dari ${S.MAX_POINTS} atau tulisannya lebih dari ${S.MAX_CHARS} huruf. Aplikasi menyarankan slidenya dipecah.`],
    ],
  },
  {
    jalur: '/cari-rekaman-kelas/',
    h1: 'Cara mencari ucapan di rekaman kelas',
    tanya: 'Di menit berapa topik itu dibahas?',
    judul: 'Cari Ucapan di Rekaman Kelas dan Buat Bab | Kit Pengajar',
    deskripsi: 'Cari kata di transkrip rekaman kelas dan lompat ke detiknya. Tandai topik, lalu ekspor bab YouTube, CSV, dan daftar klip. Rekaman tidak diunggah.',
    buka: ['Buka Indeks Rekaman', '#/rekaman'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          'Muat transkrip SRT, VTT, atau teks yang tiap barisnya diawali waktu, misalnya 12:15.',
          'Pilih berkas video atau audionya, atau isi tautan YouTube rekaman itu.',
          'Ketik kata yang dicari, lalu lompat ke detiknya.',
          'Tandai topiknya, lalu unduh teks bab, CSV, atau daftar klip.',
        ],
      },
      {
        h2: 'Contoh pencarian',
        p: ['Transkrip kelas berkebun ini karangan. Dua kata yang terbagi di dua baris berurutan tetap ketemu.'],
        tabel: { nama: 'Contoh hasil pencarian transkrip', kepala: ['Dicari', 'Ditemukan di'], baris: cari },
      },
      {
        h2: 'Contoh bab YouTube',
        p: ['Tempel teks seperti ini di deskripsi video:'],
        pre: R.descriptionText(rekaman.topics),
        akhir: ['Aplikasi memeriksa syaratnya: bab pertama mulai di 0:00, minimal tiga bab, dan tiap bab minimal 10 detik.'],
      },
    ],
    tanyaJawab: [
      ['Apakah aplikasi membuat transkrip otomatis?', 'Tidak. Siapkan transkripnya dulu dari aplikasi lain, lalu muat di sini.'],
      ['Apakah rekaman kelasku diunggah?', 'Tidak. Rekaman diputar langsung dari perangkatmu dan tidak disalin. Pilih lagi berkasnya sesudah halaman dimuat ulang.'],
      ['Apakah aplikasi memotong videonya?', 'Tidak. Yang keluar adalah daftar waktu mulai, selesai, dan durasinya. Pemotongannya di aplikasi edit video.'],
    ],
  },
  {
    jalur: '/petunjuk-bergambar/',
    h1: 'Cara membuat petunjuk bergambar dari tangkapan layar',
    tanya: 'Bagaimana menjelaskan langkah di layar tanpa membocorkan data?',
    judul: 'Buat Petunjuk Langkah dari Tangkapan Layar | Kit Pengajar',
    deskripsi: 'Susun tangkapan layar jadi petunjuk langkah demi langkah. Sorot tombol, tutup data rahasia dengan blok pekat, lalu cetak atau simpan PDF. Gratis.',
    buka: ['Buka Petunjuk Layar', '#/petunjuk'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          'Ambil gambar dari rekaman layar, atau tambahkan tangkapan layar.',
          'Tutup bagian rahasia dulu, lalu sorot bagian yang harus ditekan.',
          'Tekan "Simpan gambar". Kotak penutupnya ditulis ke gambar.',
          'Tulis instruksi, daftar cek, dan tugas "coba sendiri". Cetak atau simpan PDF.',
        ],
      },
      {
        h2: 'Contoh susunan petunjuk',
        p: [`Judul: ${SAMPLE_GUIDE.title.replace('Contoh: ', '')}. Tokonya karangan.`],
        ol: SAMPLE_STEPS.map((s) => s.text),
        akhir: [`Daftar cek: ${SAMPLE_GUIDE.checklist.split('\n').join(', ').toLowerCase()}.`, `Coba sendiri: ${SAMPLE_GUIDE.tryIt}`],
      },
      {
        h2: 'Yang harus ditutup',
        ul: [
          'Kata sandi, kode OTP, dan nomor rekening.',
          'Nama, nomor HP, dan alamat pelanggan atau siswa.',
          'Notifikasi yang kebetulan muncul di layar.',
        ],
        akhir: ['Pakai blok pekat, jangan efek buram. Tulisan yang hanya diburamkan kadang masih bisa ditebak.'],
      },
    ],
    tanyaJawab: [
      ['Apakah data yang ditutup bisa dibuka lagi?', 'Kalau ditutup sebelum disimpan, isi di bawah penutup tidak ikut tersimpan di aplikasi maupun cetakan.'],
      ['Bagaimana kalau gambarnya telanjur disimpan tanpa penutup?', 'Tutup lalu simpan lagi, dan hapus cadangan lama yang kamu unduh. Browser bisa saja masih menyimpan sisa data lama untuk sementara. Jadi untuk layar berisi rahasia, tutup dulu baru simpan.'],
      ['Apakah aplikasi mendeteksi data rahasia sendiri?', 'Tidak. Kamu yang memeriksa tiap gambar dan teksnya sebelum dibagikan.'],
    ],
  },
];
