# Uji koreksi satu lembar

Jalankan `npm ci`, lalu `npm test`. Untuk memeriksa tampilan, jalankan `node tools/serve.js` setelah tes berhasil.
Buka [contoh Indonesia](http://localhost:8080/#/koreksi/contoh) dan [contoh Inggris](http://localhost:8080/#/grade/demo).
Gunakan materi buatan sendiri tanpa nama siswa.

## Dua paket, satu urutan jawaban

Ulangi dengan lebar 390 dan 1366 piksel di kedua bahasa.

| Langkah | Hasil yang diharapkan |
| --- | --- |
| Pilih A. Ketik `DCBAACBD` dan tekan Enter. | 8/8. Soal A1 berkunci D sama dengan B7 berkunci C. |
| Pilih B tanpa mengetik ulang. | 3/8. Nomor 2, 3, dan 5 benar. |
| Cari nomor 7 di B. | Satu baris memasangkan B7 dengan A1. |
| Ganti bahasa. | Teks contoh berubah. Paket, jawaban dan nilai tetap. |
| Pilih A. Isi `D-BAACBD`. | 7/8. Nomor 2 kosong. |
| Ketik `DCBAADBD`. | Nilai lama langsung hilang. Saat diperiksa, nomor 6 menolak D. |
| Tekan Kosongkan atau muat ulang. | Jawaban dan nilai kosong. |

## Data dan cetakan

- Buat paket sendiri di Pembuat Soal. Beri penanda khusus dalam pembahasan. Cocokkan kedua kunci dengan hasil koreksi.
- Bandingkan data cadangan sebelum dan sesudah koreksi dengan mengabaikan `exportedAt`. Isinya sama. Periksa juga penyimpanan lokal, alamat halaman dan lalu lintas jaringan.
- Saat kunci guru terbuka, gunakan Ctrl+P. Ulangi dari halaman koreksi setelah nilai tampil. Periksa PDF kedua paket. Penanda, kunci, nilai dan jawaban siswa tidak boleh muncul.
- Uji paket yang mencampur soal isian dan pilihan ganda. Nomor tetap berpasangan. Penilaian otomatis tidak tersedia.
- Buka contoh slide di tab lain. Jawaban yang sedang diperiksa harus tetap ada.
- Saat memeriksa B, ubah judul di tab kedua. Peringatan draf muncul. Nilai, jawaban dan pilihan B tetap ada.
- Kembalikan judul. Peringatan hilang. Buat paket berbeda dan pastikan jawaban lama hilang.
- Setelah aplikasi tersimpan untuk penggunaan offline, hentikan server lokal. Muat ulang contoh dan ulangi pemeriksaan.
