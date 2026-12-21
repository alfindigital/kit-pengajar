// Halaman Petunjuk Layar. Gambar hanya ditulis ke perangkat saat "Simpan gambar" ditekan,
// sesudah kotak penutup dibakar ke pikselnya.
import { h, button, hint, actions, pageHead, section, field, textInput, textArea, fileInput, toast, printNow, confirmDialog } from './ui.js';
import { store, images, commit, hooks, say, mediaSlot } from './ctx.js';
import * as P from './petunjuk.js';
import { canvasFromFile, toCanvas, makeCanvas, context, decodeImage, discard } from './images.js';
import { drawSample, SAMPLE_STEPS, SAMPLE_GUIDE } from './sample.js';

const TOOL = 'petunjuk';
export const media = mediaSlot();
export const drafts = new Map(); // id langkah -> canvas yang belum disimpan (hanya di memori)

// tanpa daftar: semua draf. Dengan daftar: hanya draf milik langkah itu.
export function dropDrafts(steps) {
  for (const id of steps ? steps.map((s) => s.id) : [...drafts.keys()]) {
    discard(drafts.get(id));
    drafts.delete(id);
  }
}

async function loadImages(steps) {
  const map = new Map();
  for (const s of steps) if (s.imageId) { const v = await images.get(s.imageId).catch(() => undefined); if (v) map.set(s.imageId, v); }
  return map;
}

// Cetakan hanya memakai gambar yang sudah tersimpan di perangkat.
function printPages(data, map) {
  if (data.steps.some((s) => drafts.has(s.id))) return [h('p', {}, 'Ada gambar yang belum disimpan. Simpan dulu, lalu cetak lagi.')];
  const items = data.checklist.split('\n').map((x) => x.trim()).filter(Boolean);
  return [h('article', { class: 'guide' },
    h('h1', {}, data.title.trim() || 'Petunjuk'),
    P.printModel(data.steps, map).map((s) => h('section', { class: 'guide__step' },
      h('h2', {}, `Langkah ${s.no}`), h('p', { class: 'pre' }, s.text), s.src ? h('img', { src: s.src, alt: `Gambar langkah ${s.no}` }) : null)),
    items.length ? h('section', { class: 'guide__step' }, h('h2', {}, 'Cek lagi'), h('ul', { class: 'boxes' }, items.map((x) => h('li', {}, x)))) : null,
    data.tryIt.trim() ? h('section', { class: 'guide__step' }, h('h2', {}, 'Coba sendiri'), h('p', { class: 'pre' }, data.tryIt), h('div', { class: 'blank' })) : null)];
}

// Ctrl+P tidak bisa menunggu gambar dibaca ulang dari perangkat, jadi tidak mencetak salinan lama dari memori.
export const printDefault = () => [h('p', {}, 'Cetak petunjuk lewat tombol "Cetak atau simpan PDF".')];

async function startSample() {
  const pictures = [];
  const steps = SAMPLE_STEPS.map((s, i) => {
    const imageId = `cpetunjuk-${i + 1}`;
    const canvas = drawSample(makeCanvas(1, 1), s);
    pictures.push([imageId, canvas.toDataURL('image/png')]);
    return { id: `s-contoh-${i + 1}`, text: s.text, imageId };
  });
  if (store.isSample(TOOL)) dropDrafts(store.data(TOOL).steps);
  try { await store.startSample(TOOL, { ...SAMPLE_GUIDE, steps }, pictures); } catch { toast('Penyimpanan penuh, contoh tidak bisa dimuat.'); }
  hooks.render();
}

// Menyimpan canvas yang sudah dibakar. Kalau gagal, salinan lama yang belum tertutup tetap dibuang.
async function saveImage(data, step, canvas) {
  const url = canvas.toDataURL('image/png');
  const id = step.imageId || store.imageId(TOOL);
  let ok = true;
  try { await images.put(id, url); } catch {
    await images.delete(id).catch(() => {});
    try { await images.put(id, url); } catch { ok = false; }
  }
  const old = drafts.get(step.id);
  if (ok) {
    step.imageId = id;
    drafts.delete(step.id);
    discard(canvas);
    if (old !== canvas) discard(old);
  } else {
    step.imageId = '';
    drafts.set(step.id, canvas);
    if (old !== canvas) discard(old);
  }
  const saved = commit(TOOL);
  if (!ok) toast('Penyimpanan penuh atau diblokir. Gambar ini BELUM tersimpan, dan salinan lamanya sudah dibuang.');
  else if (saved) say('Gambar disimpan.');
  else toast('Gambar tersimpan, tapi daftar langkahnya belum. Lihat peringatan di atas.');
  return ok;
}

const copyOf = (canvas) => { const c = makeCanvas(canvas.width, canvas.height); context(c).drawImage(canvas, 0, 0); return c; };

async function openEditor(data, step, after) {
  let source = drafts.get(step.id);
  if (!source) {
    const url = await images.get(step.imageId).catch(() => undefined);
    if (!url) return toast('Gambarnya tidak ditemukan di perangkat.');
    const img = await decodeImage(url);
    source = toCanvas(img, img.naturalWidth, img.naturalHeight);
  }
  const owned = !drafts.has(step.id);
  const pixels = context(source).getImageData(0, 0, source.width, source.height);
  const canvas = makeCanvas(source.width, source.height);
  canvas.className = 'editor__canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Pratinjau gambar. Seret untuk membuat kotak, atau isi angka di bawah.');
  let boxes = [];
  let tool = 'tutup';
  let drag = null;
  const listBox = h('div', {});

  const paint = (all) => {
    const image = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
    context(canvas).putImageData(P.burn(image, all), 0, 0);
  };
  const refresh = () => {
    paint(boxes);
    listBox.replaceChildren(...[
      boxes.length ? h('ol', { class: 'boxlist' }, boxes.map((b, i) => h('li', {},
        `${b.kind === 'tutup' ? 'Tutup' : 'Sorot'}: kiri ${Math.round(b.x)}%, atas ${Math.round(b.y)}%, lebar ${Math.round(b.w)}%, tinggi ${Math.round(b.h)}%`,
        button('Buang', () => { boxes.splice(i, 1); refresh(); }, 'btn--small')))) : hint('Belum ada kotak.'),
      boxes.length ? actions(button('Urungkan kotak terakhir', () => { boxes.pop(); refresh(); }, 'btn--small')) : null,
    ].filter(Boolean));
  };
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    const clamp = (v) => Math.min(100, Math.max(0, v));
    return [clamp(((e.clientX - r.left) / r.width) * 100), clamp(((e.clientY - r.top) / r.height) * 100)];
  };
  const dragged = (e) => {
    const [x, y] = point(e);
    return { kind: tool, x: Math.min(x, drag[0]), y: Math.min(y, drag[1]), w: Math.abs(x - drag[0]), h: Math.abs(y - drag[1]) };
  };
  canvas.addEventListener('pointerdown', (e) => { drag = point(e); canvas.setPointerCapture?.(e.pointerId); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => { if (drag) { const b = dragged(e); paint(P.validBox(b) ? [...boxes, b] : boxes); } });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const b = dragged(e);
    drag = null;
    if (b.w > 0.5 && b.h > 0.5 && P.validBox(b)) boxes.push(b);
    refresh();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; refresh(); });

  const nums = [['Kiri (%)', '10'], ['Atas (%)', '10'], ['Lebar (%)', '30'], ['Tinggi (%)', '10']]
    .map(([label, v]) => [label, textInput(v, () => {}, { inputmode: 'decimal', maxlength: 5 })]);
  const boxMessage = h('p', { class: 'field-msg', role: 'alert' });
  const addByNumber = () => {
    const [x, y, w, hh] = nums.map(([, i]) => (i.value.trim() ? Number(i.value.trim().replace(',', '.')) : NaN));
    const box = { kind: tool, x, y, w, h: hh };
    boxMessage.textContent = P.validBox(box) ? '' : 'Isi angka 0 sampai 100. Lebar dan tinggi harus lebih dari 0.';
    if (P.validBox(box)) { boxes.push(box); refresh(); }
  };

  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  dlg.className = 'no-print editor';
  let saved = false;
  const close = () => {
    discard(canvas);
    if (owned && !saved) discard(source);
    boxes = [];
  };
  const radio = (value, label) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'alat', checked: tool === value, onchange: () => { tool = value; } }), label);
  dlg.replaceChildren(
    h('h2', {}, 'Tandai atau tutup gambar'),
    h('p', { class: 'note' }, 'Kotak hanya bisa diurungkan sebelum gambar disimpan. Sesudah disimpan, isi di bawah penutup hilang permanen.'),
    h('fieldset', { class: 'checks' }, h('legend', {}, 'Jenis kotak'), radio('tutup', 'Tutup (blok hitam pekat)'), radio('sorot', 'Sorot (garis merah)')),
    canvas,
    h('fieldset', {}, h('legend', {}, 'Atau buat kotak dengan angka'),
      h('div', { class: 'nums' }, nums.map(([label, input]) => field(label, input))),
      boxMessage, actions(button('Tambah kotak', addByNumber, 'btn--small'))),
    listBox,
    actions(
      button('Batal', () => dlg.close()),
      button('Simpan gambar', async () => {
        if (drag || saved) return; // klik kedua akan menyimpan piksel yang sudah dikosongkan
        const out = makeCanvas(source.width, source.height);
        context(out).putImageData(P.burn(new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height), boxes), 0, 0);
        saved = true;
        pixels.data.fill(0);
        if (owned) discard(source);
        await saveImage(data, step, out);
        dlg.close();
        after();
      }, 'btn--primary')));
  dlg.addEventListener('close', close, { once: true });
  refresh();
  dlg.showModal();
}

export function view() {
  const data = store.data(TOOL);
  const mode = store.isSample(TOOL);
  const changed = () => commit(TOOL);
  const list = h('ol', { class: 'steps' });
  const videoBox = h('div', {});

  const showSteps = async (focusId) => {
    const map = await loadImages(data.steps);
    list.replaceChildren(...data.steps.map((step, i) => {
      const draft = drafts.get(step.id);
      const src = map.get(step.imageId);
      const thumb = draft ? copyOf(draft) : src ? h('img', { src, alt: `Gambar langkah ${i + 1}` }) : null;
      if (draft) { thumb.className = 'thumb'; thumb.setAttribute('role', 'img'); thumb.setAttribute('aria-label', `Gambar langkah ${i + 1}, belum disimpan`); }
      const move = (d) => { data.steps = P.moveStep(data.steps, step.id, d); changed(); showSteps(step.id); };
      return h('li', { class: 'step', 'data-id': step.id },
        h('h3', {}, `Langkah ${i + 1}`),
        draft ? h('p', { class: 'unsaved' }, 'Gambar belum disimpan. Hilang kalau halaman ditutup.') : null,
        thumb || h('p', { class: 'note' }, 'Belum ada gambar tersimpan untuk langkah ini.'),
        field(`Instruksi langkah ${i + 1}`, textArea(step.text, (v) => { step.text = v; changed(); }, { rows: 2, maxlength: 2000 })),
        thumb ? actions(
          button('Tandai atau tutup', () => openEditor(data, step, () => showSteps(step.id))),
          draft ? button('Simpan gambar', async (e) => {
            if (e.currentTarget.disabled) return;
            e.currentTarget.disabled = true;
            await saveImage(data, step, copyOf(drafts.get(step.id)));
            showSteps(step.id);
          }, 'btn--primary') : null)
          : fileInput('Pilih gambar untuk langkah ini', 'image/png,image/jpeg,image/webp', async ([file]) => {
            try { drafts.set(step.id, await canvasFromFile(file)); } catch { return toast('Berkas itu bukan gambar yang bisa dibaca.'); }
            showSteps(step.id);
          }),
        actions(
          h('button', { type: 'button', class: 'btn btn--small', disabled: i === 0, onclick: () => move(-1) }, 'Naik'),
          h('button', { type: 'button', class: 'btn btn--small', disabled: i === data.steps.length - 1, onclick: () => move(1) }, 'Turun'),
          button('Hapus langkah', () => confirmDialog('Hapus langkah?', `Langkah ${i + 1} beserta gambarnya akan dihapus.`, 'Hapus', async () => {
            discard(drafts.get(step.id));
            drafts.delete(step.id);
            if (step.imageId) await images.delete(step.imageId).catch(() => toast('Gambar lama tidak bisa dibuang dari penyimpanan.'));
            data.steps = P.removeStep(data.steps, step.id);
            changed();
            showSteps();
          }), 'btn--small btn--danger')));
    }));
    if (!data.steps.length) list.replaceChildren(h('li', { class: 'empty' }, 'Belum ada langkah. Ambil gambar dari video, atau tambahkan tangkapan layar.'));
    if (focusId) list.querySelector(`[data-id="${focusId}"] textarea`)?.focus({ preventScroll: true });
  };

  const addDraft = (canvas) => {
    if (data.steps.length >= P.MAX_STEPS) { discard(canvas); toast(`Paling banyak ${P.MAX_STEPS} langkah.`); return false; }
    data.steps = P.addStep(data.steps);
    drafts.set(data.steps.at(-1).id, canvas);
    changed();
    return true;
  };

  const capture = async () => {
    const v = media.get(mode)?.el;
    if (!v) return toast('Pilih video dulu.');
    if (v.seeking) await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
    if (!v.videoWidth || v.readyState < 2) return toast('Videonya belum siap, coba lagi sebentar.');
    if (addDraft(toCanvas(v, v.videoWidth, v.videoHeight))) {
      await showSteps();
      toast(`Gambar diambil jadi langkah ${data.steps.length}. Periksa, tutup yang rahasia, lalu simpan.`);
    }
  };

  const showVideo = () => {
    const s = media.get(mode);
    videoBox.replaceChildren(...[
      fileInput('Video rekaman layar', 'video/*', ([file]) => {
        const next = media.set(mode, file);
        next.el.addEventListener('error', () => toast('Browser ini tidak bisa memutar video itu. Coba MP4 atau WebM.'));
        showVideo();
      }),
      s ? h('p', {}, `Video: ${s.name}`) : null,
      s ? s.el : null,
      s ? actions(button('Ambil gambar', capture, 'btn--primary')) : null,
      hint('Video dibaca dari perangkatmu dan tidak disimpan. Sesudah halaman dimuat ulang, pilih lagi kalau masih perlu mengambil gambar.'),
    ].filter(Boolean));
  };

  showVideo();
  showSteps();
  return [
    pageHead('Petunjuk Layar', button('Coba contoh', startSample)),
    h('p', {}, 'Ubah rekaman atau tangkapan layarmu jadi petunjuk bergambar langkah demi langkah.'),
    h('p', { class: 'note' }, h('strong', {}, 'Periksa setiap gambar: '), 'kata sandi, nomor rekening, data pelanggan, notifikasi. Tutup dengan blok hitam sebelum dibagikan.'),
    field('Judul petunjuk', textInput(data.title, (v) => { data.title = v; changed(); }, { maxlength: 200 })),
    section('1. Ambil gambar',
      videoBox,
      fileInput('Atau tambahkan gambar (PNG, JPEG, WebP)', 'image/png,image/jpeg,image/webp', async (files) => {
        for (const file of files) {
          try { if (!addDraft(await canvasFromFile(file))) break; } catch { toast(`"${file.name}" bukan gambar yang bisa dibaca.`); }
        }
        showSteps();
      }, { multiple: true })),
    section('2. Susun langkah', list),
    section('3. Penutup petunjuk',
      field('Daftar cek (satu baris satu butir)', textArea(data.checklist, (v) => { data.checklist = v; changed(); }, { rows: 4, maxlength: 5000 })),
      field('Tugas "coba sendiri"', textArea(data.tryIt, (v) => { data.tryIt = v; changed(); }, { rows: 3, maxlength: 5000 }))),
    actions(button('Cetak atau simpan PDF', async () => {
      if (!data.steps.length) return toast('Belum ada langkah untuk dicetak.');
      if (data.steps.some((s) => drafts.has(s.id))) return toast('Ada gambar yang belum disimpan. Simpan dulu sebelum mencetak.');
      const nodes = printPages(data, await loadImages(data.steps));
      await Promise.all(nodes.flatMap((n) => [...n.querySelectorAll('img')]).map((img) => img.decode().catch(() => {})));
      printNow(nodes);
    }, 'btn--primary btn--wide')),
  ];
}
