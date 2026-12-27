// Kerangka aplikasi: rute, spanduk status, cetak, mulai.
import { h, button, link, pageHead, toast } from './ui.js';
import { store, images, hooks, theme } from './ctx.js';
import * as soal from './view-soal.js';
import { viewCorrection } from './view-koreksi.js';
import * as slide from './view-slide.js';
import * as rekaman from './view-rekaman.js';
import * as petunjuk from './view-petunjuk.js';
import { viewHome, viewData, downloadBackup } from './view-home.js';

const main = document.getElementById('main');
const banners = document.getElementById('banners');
const printArea = document.getElementById('print');
const TOOLS = { soal, slide, rekaman, petunjuk };
const ROUTES = {
  '': viewHome, soal: soal.view, slide: slide.view, rekaman: rekaman.view, petunjuk: petunjuk.view, data: viewData,
  koreksi: (sub) => viewCorrection(false, sub === 'contoh'),
  grade: (sub) => viewCorrection(true, sub === 'demo'),
};

let currentHash = null;
let route = '';
let cleanups = [];
hooks.cleanup = (fn) => cleanups.push(fn);

function render() {
  for (const fn of cleanups.splice(0)) fn();
  document.body.classList.remove('presenting');
  printArea.replaceChildren();
  const [name = '', sub] = location.hash.replace(/^#\/?/, '').split('/');
  const view = ROUTES[name];
  route = view ? name : '';
  for (const a of document.querySelectorAll('[data-tab]')) {
    if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const first = currentHash === null; // saat pertama dibuka, fokus tetap di atas
  const moved = currentHash !== location.hash;
  currentHash = location.hash;
  const y = window.scrollY;
  const content = view ? view(sub) : [pageHead('Halaman tidak ada'), link('Ke beranda', '#/', 'btn--primary')];
  main.replaceChildren(...[content].flat(9).filter(Boolean));
  renderBanners();
  document.getElementById('terang').hidden = name !== '';
  window.scrollTo(0, moved ? 0 : y);
  if (moved && !first && !document.body.classList.contains('presenting')) main.focus({ preventScroll: true });
}

function renderBanners() {
  const list = [];
  if (TOOLS[route] && store.isSample(route)) {
    list.push(h('div', { class: 'banner' }, h('span', {}, 'Ini isi contoh, semuanya karangan. Pekerjaan aslimu tidak tersentuh.'),
      button('Tutup contoh', async () => {
        if (route === 'petunjuk') { petunjuk.dropDrafts(store.data('petunjuk').steps); petunjuk.media.drop(true); }
        if (route === 'rekaman') rekaman.media.drop(true);
        await store.endSample(route);
        render();
        toast('Contoh ditutup.');
      }, 'btn--small')));
  }
  if (store.unsaved) {
    list.push(h('div', { class: 'banner banner--bad', role: 'alert' },
      h('span', {}, 'Perubahan terakhir BELUM tersimpan. Penyimpanan browser penuh atau diblokir. Unduh cadangan sebelum menutup halaman.'),
      button('Unduh cadangan', downloadBackup, 'btn--small')));
  }
  if (images.volatile) {
    list.push(h('div', { class: 'banner banner--bad', role: 'alert' }, h('span', {}, 'Browser ini tidak mengizinkan penyimpanan gambar. Gambar hilang saat halaman ditutup.'),
      button('Unduh cadangan', downloadBackup, 'btn--small')));
  }
  if (store.warning) list.push(h('div', { class: 'banner banner--bad', role: 'alert' }, h('span', {}, store.warning), link('Buka menu Data', '#/data', 'btn--small')));
  banners.replaceChildren(...list);
}

hooks.render = render;
hooks.banners = renderBanners;

document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
theme.apply();
store.load();
const closeDialog = () => { const d = document.getElementById('dlg'); if (d.open) d.close(); };
window.addEventListener('hashchange', () => { closeDialog(); render(); });
window.addEventListener('storage', (e) => {
  if (!e.key || !e.key.startsWith('kitpengajar:')) return;
  if (e.key === 'kitpengajar:tema') return theme.apply();
  if (store.unsaved || document.getElementById('dlg').open || petunjuk.drafts.size) return;
  store.load();
  if (hooks.keepOnStorage?.()) renderBanners();
  else render();
});
window.addEventListener('beforeprint', () => {
  if (!printArea.childElementCount) printArea.replaceChildren(...[TOOLS[route]?.printDefault() || []].flat(9).filter(Boolean));
});
window.addEventListener('afterprint', () => printArea.replaceChildren());
window.addEventListener('beforeunload', (e) => { if (store.unsaved || petunjuk.drafts.size) e.preventDefault(); });
render();
try { navigator.storage?.persist?.().catch(() => {}); } catch { /* abaikan */ }
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* mode offline itu bonus */ });
}
