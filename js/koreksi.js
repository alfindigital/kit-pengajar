import { LETTERS, keySheet, settingsKey } from './soal.js';

// Draf dapat berubah di tab lain sebelum guru membuat ulang lembar cetak.
export function worksheetChange(opened, draft, modeChanged) {
  if (modeChanged || (opened !== draft.paket && JSON.stringify(opened) !== JSON.stringify(draft.paket))) return 'replace';
  return opened && opened.key !== settingsKey(draft) ? 'stale' : 'current';
}

// Nomor mengikuti lembar cetak. Indeks soal asal tetap sama, termasuk saat teksnya kembar.
export function matchQuestions(paket, name) {
  const byQuestion = (version) => {
    const keys = keySheet(paket, version);
    const lookup = [];
    paket[version].order.forEach((id, i) => { lookup[id] = keys[i]; });
    return lookup;
  };
  const a = byQuestion('A');
  const b = byQuestion('B');
  return paket[name].order.map((id) => ({
    A: a[id].no, B: b[id].no, keyA: a[id].letter, keyB: b[id].letter,
    text: paket.questions[id].text, choices: paket.questions[id].options.length,
  }));
}

export function gradeSheet(paket, name, raw) {
  const rows = matchQuestions(paket, name);
  if (!rows.length || rows.some((r) => !r.choices)) return { error: 'manual' };
  const compact = raw.replace(/\s/g, '');
  if (/^,|,,|,$/.test(compact)) return { error: 'separator' };
  const letters = Array.from(compact.replaceAll(',', ''), (letter) => letter.toUpperCase());
  if (letters.length !== rows.length) return { error: 'count', actual: letters.length, expected: rows.length };
  let correct = 0;
  let blank = 0;
  for (const [i, row] of rows.entries()) {
    const response = letters[i];
    if (response === '-') {
      blank += 1;
      row.status = 'blank';
    } else {
      if (response.length !== 1 || !LETTERS.slice(0, row.choices).includes(response)) {
        return { error: 'choice', no: i + 1, last: LETTERS[row.choices - 1] };
      }
      row.status = response === row['key' + name] ? 'correct' : 'wrong';
      if (row.status === 'correct') correct += 1;
    }
    row.response = response;
  }
  return { rows, correct, blank, total: rows.length };
}
