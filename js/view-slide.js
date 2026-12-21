// Halaman Slide Pengajar: susun, tampilkan, tampilan pengajar, cetak.
import { h, button, link, hint, actions, pageHead, section, help, field, textInput, textArea, printNow, toast } from './ui.js';
import { store, commit, hooks } from './ctx.js';
import { parseDeck, studentSlide, timing, parseMinutes, formatMinutes, tooMuchText, MAX_OUTLINE } from './slide.js';
import { formatTime } from './rekaman.js';
import { sampleSlide, SLIDE_FORMAT } from './sample.js';

const TOOL = 'slide';
const deck = () => parseDeck(store.data(TOOL).text).slides;

// Hanya judul dan isi. Catatan tidak pernah masuk ke sini.
function slideBox(slide, number) {
  const s = studentSlide(slide);
  const body = [];
  let list = null;
  for (const b of s.blocks) {
    if (b.type === 'bullet') {
      if (!list) { list = h('ul', {}); body.push(list); }
      list.append(h('li', {}, b.text));
    } else {
      list = null;
      body.push(b.type === 'exercise' ? h('p', { class: 'slide__task' }, h('strong', {}, 'Latihan: '), b.text) : h('p', {}, b.text));
    }
  }
  return h('div', { class: 'slide' }, h('div', { class: 'slide__in' },
    h('h2', {}, s.title), s.exercise && !s.blocks.some((b) => b.type === 'exercise') ? h('p', { class: 'slide__task' }, h('strong', {}, 'Latihan')) : null,
    body, number ? h('span', { class: 'slide__no' }, String(number)) : null));
}

const notesOf = (slide) => (slide.notes.length
  ? h('div', { class: 'notes' }, h('strong', {}, 'Catatan pengajar'), slide.notes.map((n) => h('p', {}, n)))
  : null);

const printSlides = () => deck().map((s, i) => h('div', { class: 'pslide' }, slideBox(s, i + 1)));
const printNotes = () => deck().map((s, i) => h('div', { class: 'pnote' }, slideBox(s, i + 1),
  hint(s.minutes === null ? 'Menit belum diisi.' : `${formatMinutes(s.minutes)} menit${s.exercise ? ' latihan' : ''}.`), notesOf(s)));
export const printDefault = printSlides;

export function view(mode) {
  if (mode === 'tayang' || mode === 'pengajar' || mode === 'siswa') return present(mode);
  const data = store.data(TOOL);
  const status = h('div', { role: 'status' });
  const preview = h('ol', { class: 'deck' });
  const update = () => {
    const { slides, problems } = parseDeck(data.text);
    const t = timing(slides, data.minutes);
    status.replaceChildren(...[
      h('dl', { class: 'tally' }, [['Slide', slides.length], ['Materi', `${formatMinutes(t.material)} mnt`], ['Latihan', `${formatMinutes(t.exercise)} mnt`], ['Total', `${formatMinutes(t.total)} mnt`]]
        .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))),
      t.warnings.length || problems.length ? h('ul', { class: 'problems' }, [...t.warnings, ...problems].map((w) => h('li', {}, w)))
        : slides.length ? h('p', { class: 'ok' }, 'Waktunya pas dan tiap slide sudah punya menit.') : null,
    ].filter(Boolean));
    preview.replaceChildren(...slides.map((s, i) => h('li', { class: tooMuchText(s) ? 'deck__long' : '' },
      slideBox(s, i + 1),
      hint([s.minutes === null ? 'Tanpa menit' : `${formatMinutes(s.minutes)} menit`, s.exercise ? 'latihan' : '', tooMuchText(s) ? 'teks terlalu banyak' : ''].filter(Boolean).join(', ')),
      s.notes.length ? h('div', { class: 'notes' }, h('strong', {}, 'Catatan (tidak tampil di layar siswa)'), s.notes.map((n) => h('p', {}, n))) : null)));
  };
  const changed = () => { commit(TOOL); update(); };
  const need = (fn) => () => (deck().length ? fn() : toast('Belum ada slide. Judul slide diawali tanda #.'));
  update();
  return [
    pageHead('Slide Pengajar', button('Coba contoh', async () => { await store.startSample(TOOL, sampleSlide()); hooks.render(); })),
    h('p', {}, 'Tulis kerangka, jadikan slide, dan cek apakah waktunya muat di satu sesi.'),
    field('Lama sesi (menit)', textInput(formatMinutes(data.minutes || ''), (v) => { data.minutes = parseMinutes(v) || 0; changed(); }, { inputmode: 'decimal', maxlength: 5 })),
    help('Cara menulis kerangka',
      h('p', {}, '"#" memulai slide, "-" jadi poin. "Menit:" lama slide itu. "Latihan:" menandai slide latihan. "Catatan:" hanya untuk kamu.'),
      h('p', {}, 'Taruh "Catatan:" paling bawah di slide. Semua baris sesudahnya dianggap catatan sampai judul, "Menit:", atau "Latihan:" berikutnya.'),
      h('pre', {}, SLIDE_FORMAT)),
    field('Kerangka', textArea(data.text, (v) => { data.text = v; changed(); }, { rows: 12, maxlength: MAX_OUTLINE, class: 'code' })),
    status,
    actions(
      button('Presentasikan', need(() => { location.hash = '#/slide/tayang'; }), 'btn--primary'),
      button('Tampilan pengajar', need(() => { location.hash = '#/slide/pengajar'; })),
      button('Cetak slide', need(() => printNow(printSlides()))),
      button('Cetak slide dan catatan', need(() => printNow(printNotes())))),
    section('Pratinjau', preview),
  ];
}

// ---------- presentasi ----------

let at = 0;
const clock = { since: null, total: 0 };
const elapsed = () => (clock.total + (clock.since ? Date.now() - clock.since : 0)) / 1000;

function present(mode) {
  const slides = deck();
  if (!slides.length) return [pageHead('Belum ada slide'), link('Kembali menyusun', '#/slide', 'btn--primary')];
  const data = store.data(TOOL);
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('kit-pengajar-slide') : null;
  const root = h('div', { class: `stage stage--${mode}`, tabindex: '-1' });
  const clamp = (i) => Math.min(slides.length - 1, Math.max(0, i));
  at = clamp(at);
  const time = h('output', { class: 'timer' });
  const tick = () => { time.textContent = `${formatTime(elapsed())} dari ${formatMinutes(data.minutes)} menit`; };

  const draw = () => {
    const s = slides[at];
    const nav = h('nav', { class: 'stage__nav', 'aria-label': 'Pindah slide' },
      button('Sebelumnya', () => go(at - 1), 'btn--small'),
      h('span', {}, `${at + 1} / ${slides.length}`),
      button('Berikutnya', () => go(at + 1), 'btn--small'),
      mode === 'siswa' ? null : link('Keluar', '#/slide', 'btn--small'));
    if (mode !== 'pengajar') { root.replaceChildren(slideBox(s, at + 1), nav); return; }
    const planned = slides.slice(0, at + 1).reduce((a, x) => a + (x.minutes || 0), 0);
    root.replaceChildren(
      h('h1', {}, 'Tampilan pengajar'),
      h('div', { class: 'stage__clock' }, time,
        button(clock.since ? 'Jeda' : 'Mulai waktu', () => { if (clock.since) { clock.total += Date.now() - clock.since; clock.since = null; } else clock.since = Date.now(); draw(); }, 'btn--small'),
        button('Nolkan', () => { clock.total = 0; if (clock.since) clock.since = Date.now(); tick(); }, 'btn--small')),
      hint(`Menurut rencana, slide ini selesai di menit ${formatMinutes(Math.round(planned * 10) / 10)}.`),
      slideBox(s, at + 1), nav,
      h('div', { class: 'notes', 'aria-live': 'polite' }, h('strong', {}, 'Catatan'), s.notes.length ? s.notes.map((n) => h('p', {}, n)) : h('p', {}, 'Tidak ada catatan di slide ini.')),
      hint(slides[at + 1] ? `Sesudah ini: ${slides[at + 1].title}` : 'Ini slide terakhir.'),
      h('div', { class: 'actions' }, button('Buka layar siswa', () => {
        const w = window.open(`${location.pathname}#/slide/siswa`, 'kit-pengajar-siswa');
        if (!w) toast('Jendela baru diblokir browser. Izinkan pop-up untuk situs ini.');
      }, 'btn--small')),
      hint('Geser jendela layar siswa ke proyektor. Jangan proyeksikan halaman ini karena berisi catatanmu.'));
    tick();
  };
  const go = (i, tell = true) => {
    const focused = document.activeElement?.textContent;
    at = clamp(i);
    draw();
    if (tell) channel?.postMessage({ at });
    ([...root.querySelectorAll('button')].find((b) => b.textContent === focused) || root).focus({ preventScroll: true });
  };

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onControl = e.target.closest?.('button, a, input');
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !onControl)) go(at + 1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(slides.length - 1);
    else if (e.key === 'Escape' && mode !== 'siswa') location.hash = '#/slide';
    else return;
    e.preventDefault();
  };
  let touch = null;
  root.addEventListener('pointerdown', (e) => { touch = e.target.closest('button, a') ? null : [e.clientX, e.clientY]; });
  root.addEventListener('pointerup', (e) => {
    if (!touch) return;
    const dx = e.clientX - touch[0];
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - touch[1])) go(at + (dx < 0 ? 1 : -1));
    touch = null;
  });
  if (channel) {
    channel.onmessage = ({ data: msg }) => {
      if (msg.hello && mode !== 'siswa') channel.postMessage({ at });
      else if (Number.isInteger(msg.at) && msg.at !== at) go(msg.at, false);
    };
    if (mode === 'siswa') channel.postMessage({ hello: true });
  }
  window.addEventListener('keydown', onKey);
  const timer = mode === 'pengajar' ? setInterval(tick, 500) : null;
  hooks.cleanup(() => { window.removeEventListener('keydown', onKey); channel?.close(); clearInterval(timer); });
  document.body.classList.add('presenting');
  draw();
  queueMicrotask(() => root.focus({ preventScroll: true }));
  return root;
}
