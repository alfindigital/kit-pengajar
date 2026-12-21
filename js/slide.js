// Kerangka teks menjadi slide, dan hitungan waktu sesi. Murni, tanpa DOM.

export const MAX_OUTLINE = 100000;
export const MAX_CHARS = 320;
export const MAX_POINTS = 6;

export function parseMinutes(str) {
  const m = String(str ?? '').trim().replace(/\s*(menit|mnt)\.?$/i, '').match(/^(\d{1,3})(?:[.,](\d))?$/);
  return m ? Number(`${m[1]}.${m[2] || 0}`) : null;
}

/*
 Format:
   # Judul slide
   - poin
   Menit: 5
   Latihan: tugas untuk murid     (slide ini dihitung sebagai latihan)
   Catatan: hanya untuk pengajar  (berlaku sampai judul, Menit, atau Latihan berikutnya)
*/
export function parseDeck(text) {
  const slides = [];
  const problems = [];
  let slide = null;
  let inNote = false;
  String(text ?? '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = raw.trim();
    let m;
    if ((m = line.match(/^#+\s*(.*)$/))) {
      slide = { title: m[1], blocks: [], notes: [], minutes: null, exercise: false };
      slides.push(slide);
      inNote = false;
      return;
    }
    if (!line) return;
    if (!slide) { problems.push(`Baris ${i + 1} ada sebelum judul pertama, jadi tidak masuk slide. Judul diawali tanda #.`); return; }
    if ((m = line.match(/^(?:[-*]\s*)?catatan(?:\s+(?:guru|pengajar))?\s*:\s*(.*)$/i))) {
      inNote = true;
      if (m[1]) slide.notes.push(m[1]);
    } else if ((m = line.match(/^menit\s*:\s*(.*)$/i))) {
      inNote = false;
      const value = parseMinutes(m[1]);
      if (value === null) problems.push(`Baris ${i + 1}: menit harus angka, contoh "Menit: 5".`);
      else slide.minutes = value;
    } else if ((m = line.match(/^latihan\s*:\s*(.*)$/i))) {
      inNote = false;
      slide.exercise = true;
      if (m[1]) slide.blocks.push({ type: 'exercise', text: m[1] });
    } else if (inNote) {
      slide.notes.push(line);
    } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      slide.blocks.push({ type: 'bullet', text: m[1] });
    } else {
      slide.blocks.push({ type: 'text', text: line });
    }
  });
  return { slides, problems };
}

// Yang boleh dilihat murid. Catatan tidak pernah ikut.
export const studentSlide = (s) => ({ title: s.title, exercise: s.exercise, blocks: s.blocks.map((b) => ({ ...b })) });

export const tooMuchText = (s) => s.blocks.length > MAX_POINTS || [s.title, ...s.blocks.map((b) => b.text)].join(' ').length > MAX_CHARS;

export const formatMinutes = (n) => String(n).replace('.', ',');

// Dihitung dalam persepuluh menit supaya tidak ada sisa pecahan desimal.
export function timing(slides, session) {
  const sum = (list) => list.reduce((a, s) => a + Math.round((s.minutes || 0) * 10), 0);
  const material = sum(slides.filter((s) => !s.exercise));
  const exercise = sum(slides.filter((s) => s.exercise));
  const total = material + exercise;
  const diff = session ? (total - Math.round(session * 10)) / 10 : null;
  const numbers = (test) => slides.map((s, i) => (test(s) ? i + 1 : 0)).filter(Boolean);
  const warnings = [];
  if (slides.length) {
    if (!session) warnings.push('Isi lama sesi supaya waktunya bisa dicek.');
    else if (diff > 0) warnings.push(`Waktunya lebih ${formatMinutes(diff)} menit dari sesi ${formatMinutes(session)} menit.`);
    else if (diff < 0) warnings.push(`Waktunya kurang ${formatMinutes(-diff)} menit dari sesi ${formatMinutes(session)} menit.`);
    if (!slides.some((s) => s.exercise)) warnings.push('Sesi ini belum punya latihan. Tambahkan baris "Latihan:" di salah satu slide.');
    const noTime = numbers((s) => s.minutes === null);
    if (noTime.length) warnings.push(`Slide tanpa menit: ${noTime.join(', ')}. Hitungan waktu belum lengkap.`);
    const long = numbers(tooMuchText);
    if (long.length) warnings.push(`Teks terlalu banyak di slide ${long.join(', ')}. Pecah jadi dua.`);
  }
  return { material: material / 10, exercise: exercise / 10, total: total / 10, diff, warnings };
}
