// Transkrip, pencarian, topik, klip, dan tautan YouTube. Murni, tanpa DOM.

export const MAX_TRANSCRIPT = 1500000;
export const MAX_SECONDS = 100 * 3600;

// "12:15", "1:02:03", "00:00:01,500", "01:02.250" -> milidetik. Tidak sah -> null.
export function parseTime(str) {
  const m = String(str ?? '').trim().match(/^(?:(\d{1,3}):)?(\d{1,3}):([0-5]\d)(?:[.,](\d{1,3}))?$/);
  if (!m) return null;
  const [, h, min, sec, ms = ''] = m;
  if (h !== undefined && Number(min) > 59) return null;
  return ((Number(h || 0) * 60 + Number(min)) * 60 + Number(sec)) * 1000 + Number((ms + '00').slice(0, 3));
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&quot;': '"', '&#39;': "'" };
const clean = (s) => s
  .replace(/<\/?[A-Za-z0-9][^<>]*>/g, '')
  .replace(/\{\\[^}]*\}/g, '')
  .replace(/&(amp|lt|gt|nbsp|quot|#39);/g, (e) => ENTITIES[e])
  .replace(/\s+/g, ' ')
  .trim();

// -> { cues: [{ start, end, text }] (milidetik), bad: jumlah bagian rusak yang dilewati }
export function parseTranscript(input) {
  const text = String(input ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const cues = [];
  let bad = 0;
  if (text.includes('-->')) {
    for (const block of text.split(/\n[ \t]*\n/)) {
      const lines = block.split('\n').filter((l) => l.trim());
      if (!lines.length || /^(WEBVTT|NOTE|STYLE|REGION)\b/.test(lines[0]) && !block.includes('-->')) continue;
      // satu blok bisa berisi beberapa cue kalau baris kosong pemisahnya hilang
      const marks = lines.map((l, i) => (l.includes('-->') ? i : -1)).filter((i) => i >= 0);
      if (!marks.length) { bad += 1; continue; }
      marks.forEach((at, k) => {
        const m = lines[at].match(/^\s*(\S+)\s*-->\s*(\S+)/);
        const start = m ? parseTime(m[1]) : null;
        const end = m ? parseTime(m[2]) : null;
        let stop = k + 1 < marks.length ? marks[k + 1] : lines.length;
        if (k + 1 < marks.length && /^\s*\d+\s*$/.test(lines[stop - 1])) stop -= 1; // nomor urut milik cue berikutnya
        const body = clean(lines.slice(at + 1, stop).join(' '));
        if (start === null || end === null || end < start || !body) bad += 1;
        else cues.push({ start, end, text: body });
      });
    }
  } else {
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || line === 'WEBVTT') continue;
      const m = line.match(/^[[(]?((?:\d{1,3}:)?\d{1,3}:\d{2}(?:[.,]\d{1,3})?)[\])]?(?=\s|$|-)\s*(?:[-|]\s*)?(.*)$/);
      if (m) {
        const start = parseTime(m[1]);
        if (start === null) bad += 1;
        else cues.push({ start, end: null, text: clean(m[2]) });
      } else if (cues.length && !/^[[(]?\d+:/.test(line)) {
        const last = cues[cues.length - 1];
        last.text = clean(`${last.text} ${line}`);
      } else bad += 1;
    }
    bad += cues.filter((c) => !c.text).length;
  }
  return { cues: cues.filter((c) => c.text).sort((a, b) => a.start - b.start), bad };
}

export const words = (query) => String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);

// Semua kata harus ada, di satu baris atau tersebar di dua baris bersebelahan.
export function search(cues, query) {
  const need = words(query);
  if (!need.length) return [];
  const low = cues.map((c) => c.text.toLowerCase());
  const all = (s) => need.every((w) => s.includes(w));
  const hits = [];
  low.forEach((s, i) => {
    if (all(s)) hits.push({ index: i, start: cues[i].start, text: cues[i].text });
    else if (i + 1 < cues.length && !all(low[i + 1]) && all(`${s} ${low[i + 1]}`)) {
      hits.push({ index: i, start: cues[i].start, text: `${cues[i].text} ${cues[i + 1].text}` });
    }
  });
  return hits;
}

export const seekSeconds = (hit) => Math.floor(hit.start / 1000);
export const clipSeconds = (start, end) => (end === null ? null : end - start);

export const sortTopics = (topics) => topics.slice().sort((a, b) => a.start - b.start);

export function topicProblem({ title, start, end }, duration = null) {
  if (!title.trim()) return 'Isi nama topiknya.';
  if (start === null) return 'Waktu mulai harus seperti 12:15 atau 1:02:03.';
  if (end !== null && end <= start) return 'Waktu selesai harus sesudah waktu mulai.';
  if (duration && (start >= duration || (end !== null && end > Math.ceil(duration)))) return `Waktunya melewati panjang rekaman (${formatTime(duration)}).`;
  return '';
}

// Syarat bab YouTube: mulai 0:00, minimal tiga, menaik, tiap bab minimal 10 detik.
export function chapterProblems(topics, duration = null) {
  const list = sortTopics(topics);
  if (!list.length) return [];
  const out = [];
  if (list[0].start !== 0) out.push('Bab pertama harus mulai di 0:00.');
  if (list.length < 3) out.push('YouTube butuh minimal 3 bab.');
  if (list.some((t, i) => i && t.start === list[i - 1].start)) out.push('Ada dua bab dengan waktu mulai yang sama.');
  const short = list.some((t, i) => {
    const next = i + 1 < list.length ? list[i + 1].start : duration;
    return next !== null && next - t.start < 10;
  });
  if (short) out.push('Tiap bab minimal 10 detik.');
  return out;
}

const oneLine = (s) => s.replace(/\s+/g, ' ').trim();

export const descriptionText = (topics) => sortTopics(topics).map((t) => `${formatTime(t.start)} ${oneLine(t.title)}`).join('\n');

export const topicRows = (topics) => [
  ['Topik', 'Mulai', 'Selesai', 'Mulai (detik)', 'Durasi (detik)'],
  ...sortTopics(topics).map((t) => [oneLine(t.title), formatTime(t.start), t.end === null ? '' : formatTime(t.end), t.start, clipSeconds(t.start, t.end) ?? '']),
];

export const clipText = (topics) => sortTopics(topics).map((t) => (t.end === null
  ? `${formatTime(t.start)} - (selesai belum diisi)  ${oneLine(t.title)}`
  : `${formatTime(t.start)} - ${formatTime(t.end)}  durasi ${formatTime(clipSeconds(t.start, t.end))}  ${oneLine(t.title)}`)).join('\n');

const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];

export function youtubeId(link) {
  let url;
  try { url = new URL(String(link ?? '').trim()); } catch { return ''; }
  if (!['https:', 'http:'].includes(url.protocol) || !HOSTS.includes(url.hostname) || url.username || url.password || url.port) return '';
  let id = '';
  if (url.hostname === 'youtu.be') id = url.pathname.split('/')[1] || '';
  else if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
  else id = url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] || '';
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
}

export const youtubeLink = (id, seconds) => `https://www.youtube.com/watch?v=${id}&t=${Math.max(0, Math.floor(seconds))}`;
