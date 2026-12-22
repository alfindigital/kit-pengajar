# Kit Pengajar

Empat alat untuk guru, pelatih, dan pemilik kursus: paket soal A dan B dengan kunci yang bisa diperiksa, slide dari kerangka, pencarian di rekaman kelas, dan petunjuk bergambar. Jalan di browser, tanpa akun, tanpa AI, dan tidak ada berkas yang diunggah.

**Coba langsung:** https://kit-pengajar.pages.dev

## Yang bisa dilakukan

- **Pembuat Soal:** soal pecahan otomatis (tambah, kurang, kali, bagi, menyederhanakan, membandingkan; tiga tingkat; pilihan ganda atau isian) dan bank soal buatanmu, boleh dicampur. Hasilnya paket A dan B dengan urutan soal dan pilihan berbeda, lembar siswa, serta lembar kunci dan pembahasan terpisah.
- **Slide Pengajar:** kerangka teks jadi slide, mode presentasi (tombol panah atau geser), tampilan pengajar dengan catatan dan pengukur waktu, cek lama sesi, cetak slide dengan atau tanpa catatan.
- **Indeks Rekaman:** baca transkrip SRT, VTT, atau baris berawalan waktu, cari kata, lompat ke detiknya di berkas video atau audio milikmu, tandai topik, lalu ekspor bab YouTube, CSV, dan daftar klip.
- **Petunjuk Layar:** ambil gambar dari rekaman layar atau tambahkan tangkapan layar, sorot, tutup bagian rahasia dengan blok pekat, tulis instruksi, daftar cek, dan tugas "coba sendiri", lalu cetak atau simpan PDF.

Tiap alat punya "Coba contoh" berisi data karangan yang terpisah dari pekerjaanmu.

## Cara kerja kunci jawaban

- Pecahan dihitung dengan bilangan bulat, tanpa pembulatan. Jawaban selalu dalam bentuk paling sederhana (boleh pecahan tidak murni, tidak ditulis campuran).
- Pilihan ganda pecahan punya tepat satu jawaban benar. Pengecoh dibuat dari kesalahan yang biasa terjadi, misalnya menjumlahkan penyebut, dan tidak pernah senilai dengan jawaban.
- Kunci paket A dan B dihitung dari posisi jawaban di paket itu sendiri.
- Paket yang sudah dibuat disimpan apa adanya. Kalau isian berubah, paket lama tetap ada sampai kamu membuatnya lagi.
- Soal dari bank soal dipakai persis seperti tulisanmu. Aplikasi tidak bisa tahu apakah kuncimu benar.

## Privasi

- Teks disimpan di `localStorage`, gambar di IndexedDB, keduanya di browser perangkatmu. Tidak ada server, akun, iklan, atau pelacak.
- Aplikasi hanya memuat berkasnya sendiri. YouTube baru dibuka kalau kamu menekan tautannya.
- Video dan audio dibaca langsung dari perangkat, tidak disalin.

## Menutup bagian rahasia

- Gambar baru hanya ada di memori halaman sampai kamu menekan "Simpan gambar". Saat disimpan, kotak penutup ditulis ke pikselnya. Tidak ada salinan tanpa penutup di penyimpanan aplikasi, cadangan baru, maupun cetakan.
- Kalau kamu menekan "Simpan gambar" dulu dan menutupnya belakangan, gambar lama ditimpa. Browser bisa saja masih menyimpan sisa data lama di berkas internalnya untuk sementara, dan aplikasi web tidak bisa menghapus itu secara paksa. Untuk layar yang berisi rahasia, tutup dulu baru simpan.
- Cadangan JSON yang kamu unduh sebelum menutup gambar masih berisi gambar aslinya. Hapus sendiri berkas itu.
- Aplikasi tidak mendeteksi rahasia. Kamu yang memeriksa tiap gambar, termasuk teks instruksinya.

## Batasan yang perlu kamu tahu

- **Tidak ada ekspor PPTX.** Slide hanya bisa dipresentasikan di browser, dicetak, atau disimpan PDF.
- **Tidak ada transkripsi otomatis.** Transkripnya harus kamu siapkan sendiri.
- **Tidak menjamin kesesuaian kurikulum.** Periksa soal sebelum dipakai. Soal otomatis hanya pecahan.
- **Tidak ada ujian daring** dan tidak ada data siswa.
- Pengacakan paket tidak membaca arti soal. Soal yang merujuk nomor soal lain ("lihat soal nomor 3") akan salah. Kunci urutan pilihan otomatis hanya mengenali frasa umum; tulis "Urutan: tetap" kalau ragu, lalu periksa paket B.
- **Satu perangkat, satu browser.** Tidak ada sinkron. Kalau data browser dihapus, pekerjaanmu hilang kecuali ada cadangan JSON.
- Data tidak dienkripsi. Siapa pun yang bisa membuka browsermu bisa membacanya, begitu juga berkas cadangan.
- Video dan audio perlu dipilih lagi sesudah halaman dimuat ulang. Format yang bisa diputar tergantung browser.
- Diuji di browser berbasis Chromium di komputer. Safari, Firefox, HP asli, dan hasil cetak di kertas belum diuji.

## Jalankan di komputer sendiri

Butuh Node.js 22 atau lebih baru. Aplikasinya (`js/`) tanpa dependensi. Halamannya dirakit dengan Astro jadi HTML biasa di `dist/`.

```
git clone https://github.com/alfindigital/kit-pengajar.git
cd kit-pengajar
npm ci
npm start        # rakit, lalu buka http://localhost:8080
npm run build    # rakit ke dist/ dan periksa hasilnya
npm test         # rakit, lalu semua tes
```

Service worker hanya aktif lewat `http://localhost` atau HTTPS.

Logika ada di `js/pecahan.js`, `js/soal.js`, `js/slide.js`, `js/rekaman.js`, `js/petunjuk.js`, `js/backup.js`, `js/store.js`; antarmuka di `js/app.js`, `js/ui.js`, dan `js/view-*.js`.

## Mengubah isi

- Judul, penjelasan, dan tanya jawab halaman depan serta panduan ada di `src/data/halaman.mjs`. Angka contohnya dihitung `js/` saat dirakit.
- Teks pembuka aplikasi ada di `js/beranda.js`, dipakai aplikasi dan halaman HTML sekaligus.
- Kalau berkas aplikasi atau daftar halaman berubah, naikkan `VERSI` di `sw.js`.
- `tools/check-dist.mjs` menggagalkan `npm run build` kalau ada tautan putus, halaman tanpa isi, atau daftar offline yang basi.
- Yang dipasang ke Cloudflare Pages adalah `dist/`, bukan folder utama.

## Lisensi

MIT. Lihat berkas `LICENSE`. Semua contoh di aplikasi karangan.
