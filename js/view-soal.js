// Halaman Pembuat Soal.
import { h, button, link, hint, actions, pageHead, section, help, field, textInput, textArea, toast, printNow } from './ui.js';
import { store, commit, hooks, say } from './ctx.js';
import { OPS, LEVELS, MAX_GENERATED } from './pecahan.js';
import { parseBank, buildTest, studentSheet, keySheet, settingsKey, LETTERS, MAX_BANK } from './soal.js';
import { sampleSoal, BANK_FORMAT } from './sample.js';

const TOOL = 'soal';
let shown = 'soal-A';

// "3/4" digambar bertumpuk seperti di buku pelajaran
function math(text) {
  return String(text).split(/(\d+\/\d+)/).map((part, i) => {
    if (!(i % 2)) return part;
    const [n, d] = part.split('/');
    return h('span', { class: 'frac', role: 'img', 'aria-label': `${n} per ${d}` }, h('span', {}, n), h('span', {}, d));
  });
}
const rich = (kind, text) => (kind === 'pecahan' ? math(text) : text);

function sheetHead(paket, title) {
  return h('header', { class: 'sheet__head' }, h('h2', {}, paket.title), h('p', { class: 'sheet__packet' }, title));
}

export function studentPage(paket, name, { english = false, anonymous = false } = {}) {
  return h('article', { class: 'sheet' },
    sheetHead(paket, (english ? 'Version ' : 'Paket ') + name),
    h('p', { class: 'sheet__id' }, !anonymous && h('span', {}, 'Nama: ______________________'),
      h('span', {}, english ? 'Class: ______' : 'Kelas: ______'), h('span', {}, english ? 'Date: ______' : 'Tanggal: ______')),
    h('ol', { class: 'questions' }, studentSheet(paket, name).map((q) => h('li', {},
      h('p', { class: 'pre' }, rich(q.kind, q.text)),
      q.options.length
        ? h('ol', { class: q.kind === 'pecahan' ? 'options options--row' : 'options' }, q.options.map((o, i) => h('li', {}, h('span', { class: 'letter' }, LETTERS[i] + '.'), h('span', {}, rich(q.kind, o)))))
        : h('p', { class: 'answerline' }, english ? 'Answer: ______________' : 'Jawab: ______________')))));
}

function keyPage(paket, name) {
  return h('article', { class: 'sheet sheet--key' },
    sheetHead(paket, `Kunci dan pembahasan, paket ${name} (untuk pengajar)`),
    h('ol', { class: 'questions' }, keySheet(paket, name).map((k) => h('li', {},
      h('p', {}, h('strong', { class: 'key' }, k.letter ? [`${k.letter}. `, rich(k.kind, k.answerText)] : rich(k.kind, k.answerText))),
      k.explain ? h('p', { class: 'pre' }, rich(k.kind, k.explain)) : null,
      k.topic || k.source ? hint([k.topic && `Topik: ${k.topic}`, k.source && `Sumber: ${k.source}`].filter(Boolean).join('. ')) : null))));
}

const PAGES = { 'soal-A': ['Soal A', studentPage, 'A'], 'soal-B': ['Soal B', studentPage, 'B'], 'kunci-A': ['Kunci A', keyPage, 'A'], 'kunci-B': ['Kunci B', keyPage, 'B'] };
const pages = (paket, ids) => ids.map((id) => PAGES[id][1](paket, PAGES[id][2]));

// Ctrl+P tanpa tombol: hanya lembar siswa yang tercetak, tidak pernah kunci.
export function printDefault() {
  const { paket } = store.data(TOOL);
  return paket ? pages(paket, ['soal-A', 'soal-B']) : [];
}

export function view() {
  const data = store.data(TOOL);
  const result = h('div', {});
  const bankStatus = h('div', { role: 'status' });
  const stale = h('p', { class: 'note', role: 'status' });
  const message = h('div', { role: 'alert' });

  const changed = () => {
    commit(TOOL);
    stale.hidden = !data.paket || data.paket.key === settingsKey(data);
  };

  const showBank = () => {
    const { questions, errors } = parseBank(data.bank);
    const locked = questions.filter((q) => q.locked).length;
    bankStatus.replaceChildren(...[
      data.bank.trim() ? h('p', { class: errors.length ? 'field-msg' : 'ok' }, errors.length
        ? `${questions.length} soal terbaca, ${errors.length} masalah. Paket belum bisa dibuat sebelum diperbaiki.`
        : `${questions.length} soal terbaca.${locked ? ` ${locked} soal urutan pilihannya dikunci.` : ''}`) : null,
      errors.length ? h('ul', { class: 'problems' }, errors.slice(0, 100).map((e) => h('li', {}, `Baris ${e.line}: ${e.message}`))) : null,
      errors.length > 100 ? hint(`Dan ${errors.length - 100} masalah lagi.`) : null,
    ].filter(Boolean));
  };

  const showResult = () => {
    const paket = data.paket;
    stale.textContent = 'Isian di atas sudah berubah. Paket di bawah masih yang lama sampai kamu menekan "Buat paket A dan B".';
    stale.hidden = !paket || paket.key === settingsKey(data);
    if (!paket) { result.replaceChildren(); return; }
    const print = (ids, label) => button(label, () => printNow(pages(paket, ids)));
    result.replaceChildren(section(`Hasil: ${paket.questions.length} soal`,
      actions(link('Cocokkan nomor dan periksa jawaban', '#/koreksi', 'btn--primary')),
      h('p', { class: 'note' }, 'Periksa semua soal dan kuncinya sebelum dipakai. Aplikasi ini tidak menjamin kesesuaian dengan kurikulum.'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Lembar yang ditampilkan' }, Object.entries(PAGES).map(([id, [label]]) => h('button', {
        type: 'button', class: 'btn', 'aria-pressed': String(id === shown), onclick: () => { shown = id; showResult(); result.querySelector('[aria-pressed="true"]').focus(); },
      }, label))),
      actions(print(['soal-A', 'soal-B'], 'Cetak soal A dan B'), print(['kunci-A', 'kunci-B'], 'Cetak kunci A dan B'), print([shown], 'Cetak yang tampil')),
      hint('Untuk PDF, pilih "Simpan sebagai PDF" di dialog cetak.'),
      h('div', { class: 'paper' }, pages(paket, [shown]))));
  };

  const build = () => {
    const out = buildTest(data);
    message.replaceChildren();
    if (out.error) {
      message.append(h('p', { class: 'field-msg' }, out.error));
      showBank();
      return;
    }
    data.paket = out.paket;
    shown = 'soal-A';
    commit(TOOL);
    showResult();
    say(`Paket A dan B dibuat, ${out.paket.questions.length} soal.`);
    result.scrollIntoView();
  };

  const check = (op) => h('label', { class: 'check' }, h('input', {
    type: 'checkbox', checked: data.ops.includes(op),
    onchange: (e) => { data.ops = e.target.checked ? [...data.ops, op] : data.ops.filter((x) => x !== op); changed(); },
  }), OPS[op]);
  const select = (value, options, onchange) => h('select', { value, onchange: (e) => onchange(e.target.value) }, options.map(([v, label]) => h('option', { value: v }, label)));
  const seed = textInput(data.seed, (v) => { data.seed = v.trim(); changed(); }, { inputmode: 'numeric', maxlength: 40 });

  showBank();
  showResult();
  return [
    pageHead('Pembuat Soal', button('Coba contoh', async () => { await store.startSample(TOOL, sampleSoal()); hooks.render(); })),
    h('p', {}, 'Campur soal pecahan dan soal buatanmu. Pilihan ganda bisa langsung diperiksa.'),
    actions(link('Coba koreksi A/B', '#/koreksi/contoh'), data.paket && link('Periksa paket terakhir', '#/koreksi')),
    field('Judul tes', textInput(data.title, (v) => { data.title = v; changed(); }, { maxlength: 200, placeholder: 'Ulangan harian 2' })),
    section('1. Pecahan otomatis',
      hint('Tidak butuh pecahan? Biarkan semua jenis tidak dicentang.'),
      h('fieldset', { class: 'checks' }, h('legend', {}, 'Jenis soal'), Object.keys(OPS).map(check)),
      h('div', { class: 'grid' },
        field('Tingkat', select(String(data.level), Object.entries(LEVELS), (v) => { data.level = Number(v); changed(); })),
        field('Jumlah soal pecahan', textInput(String(data.count), (v) => {
          data.count = Math.min(MAX_GENERATED, Number(v.replace(/\D/g, '')) || 0); changed();
        }, { inputmode: 'numeric', maxlength: 3 }), `Paling banyak ${MAX_GENERATED}.`),
        field('Cara menjawab', select(data.mode, [['pg', 'Pilihan ganda'], ['isian', 'Isian singkat']], (v) => { data.mode = v; changed(); })),
        field('Nomor acak', seed, 'Pengaturan dan nomor yang sama menghasilkan tes yang sama.')),
      actions(button('Ganti nomor acak', () => { data.seed = String(1000 + Math.floor(Math.random() * 9000)); seed.value = data.seed; changed(); }, 'btn--small'))),
    section('2. Bank soal sendiri',
      help('Cara menulis soal',
        h('p', {}, 'Tiap soal diawali "Soal:", lalu pilihan A, B, C (2 sampai 6), lalu "Kunci:". Pembahasan, Topik, Sumber, dan "Urutan: tetap" boleh ditambah.'),
        h('p', {}, '"Urutan: tetap" menjaga pilihan tidak diacak. Pilihan seperti "semua jawaban benar" atau "A dan B" dikunci otomatis. Tetap periksa lembar paket B.'),
        h('pre', {}, BANK_FORMAT)),
      field('Soal buatanmu', textArea(data.bank, (v) => { data.bank = v; changed(); showBank(); }, { rows: 10, maxlength: MAX_BANK, class: 'code', spellcheck: 'false' })),
      bankStatus),
    actions(button('Buat paket A dan B', build, 'btn--primary btn--wide')),
    message, stale, result,
  ];
}
