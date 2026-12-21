// Halaman Indeks Rekaman.
import { h, button, hint, actions, pageHead, section, help, field, textInput, textArea, fileInput, toast, download, copyText, confirmDialog } from './ui.js';
import { store, commit, hooks, say, mediaSlot } from './ctx.js';
import * as R from './rekaman.js';
import { toCsv, todayISO } from './format.js';
import { newId } from './petunjuk.js';
import { sampleRekaman } from './sample.js';

const TOOL = 'rekaman';
export const media = mediaSlot();
let query = '';

export const printDefault = () => [];

export function view() {
  const data = store.data(TOOL);
  const mode = store.isSample(TOOL);
  const changed = () => commit(TOOL);
  const { cues, bad } = R.parseTranscript(data.transcript);
  const slot = () => media.get(mode);

  const playerBox = h('div', {});
  const transcriptStatus = h('p', { role: 'status' });
  const chosen = h('p', { class: 'chosen', role: 'status' });
  const results = h('div', {});
  const topicBox = h('div', {});
  const ytMessage = h('p', { class: 'field-msg', role: 'alert' });

  const startField = textInput('', () => {}, { inputmode: 'numeric', placeholder: '12:15', maxlength: 9 });
  const endField = textInput('', () => {}, { inputmode: 'numeric', placeholder: '13:05', maxlength: 9 });
  const titleField = textInput('', () => {}, { maxlength: 200 });
  const formMessage = h('p', { class: 'field-msg', role: 'alert' });

  const ytLink = (seconds) => {
    const id = R.youtubeId(data.youtube);
    return id ? h('a', { href: R.youtubeLink(id, seconds), target: '_blank', rel: 'noopener noreferrer', class: 'yt' }, `YouTube ${R.formatTime(seconds)}`) : null;
  };

  const seek = (seconds) => {
    const s = slot();
    if (s) { s.el.currentTime = seconds; }
    chosen.replaceChildren(...[
      h('strong', {}, `Dipilih: ${R.formatTime(seconds)}`), s ? ' Pemutar sudah pindah ke sini.' : ' Belum ada berkas rekaman, jadi hanya waktunya yang tampil.',
      ytLink(seconds)].filter(Boolean));
    startField.value = R.formatTime(seconds);
  };

  const mark = (text) => {
    const need = R.words(query);
    if (!need.length) return text;
    const pattern = new RegExp(`(${need.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return text.split(pattern).map((part, i) => (i % 2 ? h('mark', {}, part) : part));
  };

  const showResults = () => {
    const searching = R.words(query).length > 0;
    const list = searching ? R.search(cues, query) : cues.map((c, index) => ({ index, start: c.start, text: c.text }));
    results.replaceChildren(...[
      cues.length ? hint(searching ? `${list.length} hasil.` : `${cues.length} baris. Ketik di kotak cari untuk menyaring.`) : null,
      h('ul', { class: 'cues' }, list.slice(0, 200).map((hit) => h('li', {},
        h('button', { type: 'button', class: 'cue', onclick: () => seek(R.seekSeconds(hit)) },
          h('span', { class: 'stamp' }, R.formatTime(R.seekSeconds(hit))), h('span', {}, mark(hit.text))),
        ytLink(R.seekSeconds(hit))))),
      list.length > 200 ? hint(`Baru 200 pertama yang tampil dari ${list.length}. Persempit pencarian.`) : null,
    ].filter(Boolean));
  };

  const showPlayer = () => {
    const s = slot();
    const note = hint('Rekaman diputar langsung dari perangkatmu. Tidak disalin dan tidak diunggah, jadi sesudah halaman dimuat ulang kamu perlu memilih berkasnya lagi.');
    playerBox.replaceChildren(...[
      fileInput('Berkas video atau audio (opsional)', 'video/*,audio/*', ([file]) => {
        const next = media.set(mode, file);
        next.el.addEventListener('error', () => toast('Browser ini tidak bisa memutar berkas itu. Coba MP4 atau MP3.'));
        data.mediaName = file.name.slice(0, 300);
        changed();
        showPlayer();
        showTopics();
      }),
      s ? h('p', {}, `Diputar: ${s.name}`) : data.mediaName ? h('p', { class: 'note' }, `Terakhir kamu memakai "${data.mediaName}". Pilih lagi berkasnya: aplikasi ini tidak menyimpan rekaman.`) : null,
      s ? s.el : null, note,
    ].filter(Boolean));
  };

  const duration = () => { const d = slot()?.el.duration; return Number.isFinite(d) ? d : null; };
  const stamp = (name) => `${name}-${todayISO()}`;

  const showTopics = () => {
    const topics = R.sortTopics(data.topics);
    const warnings = R.chapterProblems(data.topics, duration());
    const copy = async () => {
      const ok = await copyText(R.descriptionText(data.topics));
      toast(ok ? 'Daftar bab disalin.' : 'Tidak bisa menyalin. Pakai tombol unduh.');
    };
    topicBox.replaceChildren(...[
      topics.length ? h('ul', { class: 'list' }, topics.map((t) => h('li', { class: 'item' },
        h('button', { type: 'button', class: 'cue', onclick: () => seek(t.start) },
          h('span', { class: 'stamp' }, R.formatTime(t.start)),
          h('span', {}, t.title, t.end === null ? null : h('small', {}, ` sampai ${R.formatTime(t.end)}, durasi ${R.formatTime(R.clipSeconds(t.start, t.end))}`))),
        ytLink(t.start),
        button(`Hapus`, () => confirmDialog('Hapus topik?', `"${t.title}" akan dihapus.`, 'Hapus', () => {
          data.topics = data.topics.filter((x) => x.id !== t.id);
          changed();
          showTopics();
        }), 'btn--small btn--danger')))) : hint('Belum ada topik.'),
      warnings.length ? h('div', { class: 'note' }, h('strong', {}, 'Belum bisa jadi bab YouTube:'), h('ul', {}, warnings.map((w) => h('li', {}, w))))
        : topics.length ? h('p', { class: 'ok' }, 'Daftar ini memenuhi syarat bab YouTube.') : null,
      topics.length ? actions(
        button('Salin untuk deskripsi YouTube', copy),
        button('Unduh teks bab', () => download(`${stamp('bab')}.txt`, R.descriptionText(data.topics) + '\n', 'text/plain')),
        button('Unduh CSV topik', () => download(`${stamp('topik')}.csv`, toCsv(R.topicRows(data.topics)), 'text/csv')),
        button('Unduh daftar klip', () => download(`${stamp('klip')}.txt`, R.clipText(data.topics) + '\n', 'text/plain'))) : null,
      topics.length ? h('pre', { class: 'out' }, R.clipText(data.topics)) : null,
    ].filter(Boolean));
  };

  const addTopic = (e) => {
    e.preventDefault();
    const start = R.parseTime(startField.value);
    const endRaw = endField.value.trim();
    const end = endRaw ? R.parseTime(endRaw) : null;
    const topic = { id: newId('t-'), title: titleField.value.trim(), start: start === null ? null : Math.floor(start / 1000), end: end === null ? null : Math.floor(end / 1000) };
    const problem = endRaw && end === null ? 'Waktu selesai harus seperti 13:05 atau 1:02:03.'
      : data.topics.length >= 500 ? 'Paling banyak 500 topik.' : R.topicProblem(topic, duration());
    formMessage.textContent = problem;
    if (problem) return;
    data.topics = [...data.topics, topic];
    changed();
    titleField.value = ''; startField.value = ''; endField.value = '';
    showTopics();
    say('Topik ditambahkan.');
    titleField.focus();
  };
  const now = (input) => button('Pakai waktu pemutar', () => {
    const s = slot();
    if (!s) return toast('Pilih berkas rekaman dulu, atau ketik waktunya.');
    input.value = R.formatTime(s.el.currentTime);
  }, 'btn--small');

  const load = (text) => {
    if (text.length > R.MAX_TRANSCRIPT) return toast('Transkrip terlalu panjang untuk disimpan. Pecah per sesi.');
    data.transcript = text;
    changed();
    hooks.render();
  };

  const count = data.transcript.trim()
    ? `${cues.length} baris transkrip terbaca.${bad ? ` ${bad} bagian rusak dilewati.` : ''}${cues.length ? '' : ' Pakai SRT, VTT, atau baris yang diawali waktu seperti 12:15.'}`
    : 'Belum ada transkrip.';
  transcriptStatus.textContent = count;
  if (bad) transcriptStatus.className = 'field-msg';

  const yt = textInput(data.youtube, (v) => {
    data.youtube = v.trim().slice(0, 300);
    changed();
    ytMessage.textContent = data.youtube && !R.youtubeId(data.youtube) ? 'Ini bukan tautan video YouTube yang dikenali.' : '';
    showResults();
    showTopics();
  }, { type: 'url', inputmode: 'url', maxlength: 300, placeholder: 'Tempel tautan video' });
  ytMessage.textContent = data.youtube && !R.youtubeId(data.youtube) ? 'Ini bukan tautan video YouTube yang dikenali.' : '';

  showPlayer();
  showResults();
  showTopics();
  return [
    pageHead('Indeks Rekaman', button('Coba contoh', async () => { query = ''; await store.startSample(TOOL, sampleRekaman()); hooks.render(); })),
    h('p', {}, 'Cari ucapan di rekaman kelas, lompat ke detiknya, lalu susun daftar bab dan klip.'),
    section('1. Transkrip dan rekaman',
      fileInput('Berkas transkrip (SRT, VTT, atau TXT)', '.srt,.vtt,.txt,text/plain,text/vtt', async ([file]) => load(await file.text())),
      help('Atau tempel transkrip',
        field('Transkrip', textArea(data.transcript, () => {}, { rows: 8, class: 'code', onchange: (e) => load(e.target.value) }), 'Terbaca begitu kamu keluar dari kotak ini.')),
      transcriptStatus,
      playerBox,
      field('Tautan YouTube rekaman ini (opsional)', yt), ytMessage),
    section('2. Cari',
      field('Kata yang dicari', textInput(query, (v) => { query = v; showResults(); }, { type: 'search', placeholder: 'contoh: pupuk cair', maxlength: 200 })),
      chosen, results),
    section('3. Tandai topik',
      h('form', { class: 'stack', novalidate: true, onsubmit: addTopic },
        field('Nama topik', titleField),
        h('div', { class: 'grid' },
          h('div', {}, field('Mulai', startField), now(startField)),
          h('div', {}, field('Selesai (opsional)', endField), now(endField))),
        formMessage,
        h('button', { type: 'submit', class: 'btn btn--primary' }, 'Tambah topik')),
      topicBox),
  ];
}
