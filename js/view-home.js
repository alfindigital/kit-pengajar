// Beranda dan menu Data.
import { h, button, hint, actions, pageHead, section, field, fileInput, toast, download, confirmDialog } from './ui.js';
import { store, hooks, theme } from './ctx.js';
import { decodeImage } from './images.js';
import { todayISO } from './format.js';
import { MAX_BACKUP_CHARS } from './backup.js';
import { drafts, dropDrafts, media as screenMedia } from './view-petunjuk.js';
import { media as recordingMedia } from './view-rekaman.js';

const TOOLS = [
  ['soal', 'Pembuat Soal', 'Tes paket A dan B dengan kunci yang bisa diperiksa.'],
  ['slide', 'Slide Pengajar', 'Kerangka jadi slide, plus cek waktu sesi.'],
  ['rekaman', 'Indeks Rekaman', 'Cari ucapan di rekaman kelas dan lompat ke detiknya.'],
  ['petunjuk', 'Petunjuk Layar', 'Tangkapan layar jadi petunjuk bergambar.'],
];

export function viewHome() {
  return [
    h('div', { class: 'welcome' },
      h('h1', {}, 'Siapkan kelas tanpa akun dan tanpa unggah berkas'),
      h('p', {}, 'Empat alat untuk guru, pelatih, dan pemilik kursus. Semuanya jalan di perangkatmu, tanpa AI.')),
    h('ol', { class: 'toc' }, TOOLS.map(([href, name, line]) => h('li', {}, h('a', { href: '#/' + href }, h('strong', {}, name), h('span', {}, line))))),
    hint('Pekerjaanmu tersimpan di browser ini saja. Buat cadangan di menu Data sebelum ganti perangkat.'),
  ];
}

export async function downloadBackup() {
  const { text, missing } = await store.backup();
  download(`kit-pengajar-cadangan-${todayISO()}.json`, text, 'application/json');
  const notes = [drafts.size ? `${drafts.size} gambar yang belum disimpan tidak ikut.` : '', missing ? `${missing} gambar tidak ditemukan.` : ''].filter(Boolean);
  toast(`Cadangan diunduh. ${notes.join(' ')}`.trim());
}

function restore([file]) {
  if (file.size > MAX_BACKUP_CHARS) return toast('Berkas terlalu besar untuk cadangan Kit Pengajar.');
  confirmDialog('Pulihkan cadangan?', 'Semua pekerjaan asli di perangkat ini diganti dengan isi berkas. Kalau pemulihan gagal, yang sekarang tetap utuh.', 'Pulihkan', async () => {
    try {
      await store.restore(await file.text(), decodeImage);
      dropDrafts();
      screenMedia.clear();
      recordingMedia.clear();
      hooks.render();
      toast('Cadangan dipulihkan.');
    } catch (err) {
      toast(err.message);
    }
  });
}

export function viewData() {
  const damaged = store.damagedKeys();
  return [
    pageHead('Data'),
    section('Cadangan',
      h('p', {}, 'Satu berkas JSON berisi pekerjaan asli dari keempat alat, termasuk gambar yang sudah disimpan. Data contoh, video, dan audio tidak ikut.'),
      h('p', { class: 'note' }, 'Cadangan lama yang dibuat sebelum kamu menutup sebuah gambar masih berisi gambar aslinya. Hapus berkas lama itu.'),
      actions(button('Unduh cadangan', downloadBackup, 'btn--primary')),
      fileInput('Pulihkan dari berkas cadangan', '.json,application/json', restore)),
    damaged.length ? section('Data yang tidak terbaca', actions(damaged.map((k) => button(`Unduh salinan ${k.split(':').slice(2).join(' ')}`, () => download('kit-pengajar-data-asli.txt', store.raw(k) || '', 'text/plain'))))) : null,
    section('Tampilan', field('Tema', h('select', { value: theme.get(), onchange: (e) => theme.set(e.target.value) },
      h('option', { value: '' }, 'Ikut perangkat'), h('option', { value: 'terang' }, 'Terang'), h('option', { value: 'gelap' }, 'Gelap')))),
    section('Hapus semua',
      hint('Menghapus pekerjaan dan gambar Kit Pengajar di browser ini. Berkas cadangan yang sudah kamu unduh tidak tersentuh.'),
      actions(button('Hapus semua data', () => confirmDialog('Hapus semua data?', 'Tidak bisa dibatalkan. Unduh cadangan dulu kalau masih perlu.', 'Hapus semua', async () => {
        dropDrafts();
        screenMedia.clear();
        recordingMedia.clear();
        await store.wipe();
        hooks.render();
        toast('Semua data dihapus.');
      }), 'btn--danger'))),
  ];
}
