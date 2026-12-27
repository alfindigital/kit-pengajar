// Satu lembar di layar. Jawaban tidak masuk ke data paket atau cadangan guru.
import { h, button, link, hint, actions } from './ui.js';
import { hooks, store } from './ctx.js';
import { gradingExample } from './sample.js';
import { matchQuestions, gradeSheet, worksheetChange } from './koreksi.js';
import { studentPage } from './view-soal.js';

const DEMO_ANSWERS = 'DCBAACBD';
const examplePath = (en) => en ? '#/grade/demo' : '#/koreksi/contoh';

function errorMessage(error, en) {
  const { no, last, actual, expected } = error;
  if (error.error === 'choice') return en
    ? `Question ${no} only accepts A to ${last} or a hyphen (-).`
    : `Nomor ${no} hanya menerima A sampai ${last} atau tanda strip (-).`;
  if (error.error === 'separator') return en
    ? 'Check the commas. Use a hyphen (-) for each blank.'
    : 'Periksa letak koma. Tulis satu tanda strip (-) untuk tiap jawaban kosong.';
  return en
    ? `You entered ${actual} of ${expected} answers. Use a hyphen (-) for each blank.`
    : `Ada ${actual} jawaban untuk ${expected} soal. Tulis satu tanda strip (-) untuk tiap jawaban kosong.`;
}

function questionList(rows, name, en) {
  const other = name === 'A' ? 'B' : 'A';
  const version = en ? 'Version ' : 'Paket ';
  const states = en
    ? { correct: 'Correct', wrong: 'Wrong', blank: 'Blank' }
    : { correct: 'Benar', wrong: 'Salah', blank: 'Kosong' };
  const list = h('ol', { class: 'pairs', role: 'list' });
  function pair(row, side) {
    const key = row['key' + side];
    return h('span', { class: 'pair' },
      h('strong', {}, side + row[side]),
      h('span', { class: 'offscreen' }, en ? ' Answer key ' : ' Kunci '),
      h('span', { class: 'pair__key' }, key || (en ? 'Written' : 'Isian')));
  }
  function draw(value) {
    const visible = value ? rows.filter((row) => row[name] === Number(value)) : rows;
    list.replaceChildren(...visible.map((row) => h('li', { class: 'pairs__line' },
      pair(row, name), pair(row, other),
      h('span', { class: 'pairs__text' }, row.text),
      row.status && h('span', { class: 'pairs__' + row.status },
        h('span', { class: 'offscreen' }, en ? 'Response ' : 'Jawaban '),
        row.response !== '-' && h('strong', {}, row.response + ' · '), states[row.status]))));
    if (!visible.length) list.append(h('li', { class: 'field-msg' },
      en ? `Enter a number from 1 to ${rows.length}.` : `Masukkan nomor 1 sampai ${rows.length}.`));
  }
  draw('');
  return h('section', { class: rows[0].status ? 'match match--scored' : 'match' },
    h('div', { class: 'match__head' }, h('h2', {}, en ? 'Numbers and keys' : 'Nomor dan kunci'),
      h('label', {}, en ? 'Find ' + name : 'Cari ' + name,
        h('input', { type: 'search', inputmode: 'numeric', placeholder: '1-' + rows.length, autocomplete: 'off',
          'aria-label': en ? 'Find ' + name + ' by question number' : 'Cari ' + name + ' berdasarkan nomor soal',
          oninput: (e) => draw(e.target.value.trim()) }))),
    h('div', { class: 'pairs__line pairs__head', 'aria-hidden': 'true' },
      h('span', {}, version + name), h('span', {}, version + other),
      h('span', { class: 'pairs__text' }, en ? 'Question' : 'Soal'),
      rows[0].status && h('span', {}, en ? 'Response' : 'Jawaban')),
    list);
}

export function viewCorrection(english, demo) {
  const root = h('div', { class: 'mark' });
  const opened = store.data('soal').paket;
  const sample = store.isSample('soal');
  const warning = h('p', { class: 'note', role: 'status', hidden: true });
  hooks.keepOnStorage = () => {
    if (demo) return true;
    const change = worksheetChange(opened, store.data('soal'), sample !== store.isSample('soal'));
    warning.hidden = change !== 'stale';
    return change !== 'replace';
  };
  hooks.keepOnStorage();
  const tabs = document.querySelector('.tabs');
  const skip = document.getElementById('skip');
  const original = { title: document.title, skip: skip.textContent };
  let name = 'A';
  let paket;
  let input;
  let checked = false;
  const language = button('', () => {
    english = !english;
    const path = demo ? examplePath(english) : english ? '#/grade' : '#/koreksi';
    history.replaceState(null, '', path);
    render();
  }, 'btn--small');
  tabs.hidden = true;
  tabs.after(language);

  function render() {
    const en = english;
    const heading = en ? 'Grade a test' : 'Koreksi paket A/B';
    document.documentElement.lang = en ? 'en' : 'id';
    document.title = heading + ' | Kit Pengajar';
    skip.textContent = en ? 'Skip to content' : original.skip;
    language.textContent = en ? 'Bahasa Indonesia' : 'English';
    language.lang = en ? 'id' : 'en';
    const back = h('a', { href: '#/soal', hreflang: 'id' }, en ? 'Test builder (ID)' : 'Pembuat Soal');
    paket = demo ? gradingExample(en) : opened;
    root.replaceChildren(h('div', { class: 'pagehead' }, h('h1', {}, heading), back));
    if (!paket?.questions.length) {
      root.append(h('div', { class: 'empty' },
        h('p', {}, en ? 'Create a test first, or try the eight sample questions.' : 'Buat paket dulu atau coba delapan soal contoh.'),
        actions(link(en ? 'Try the example' : 'Coba contoh', examplePath(en), 'btn--primary'))));
      return;
    }
    warning.textContent = en
      ? 'This is the last test you generated. Your edits are not in these versions yet.'
      : 'Ini paket terakhir yang kamu buat. Perubahan di Pembuat Soal belum masuk ke paket ini.';
    if (!demo) root.append(warning);
    if (!demo && sample) root.append(h('p', { class: 'note' }, en
      ? 'You are using the example in the test builder.' : 'Kamu sedang memakai contoh dari Pembuat Soal.'));
    const count = paket.questions.length;
    const manual = paket.questions.some((q) => !q.options.length);
    const version = en ? 'Version ' : 'Paket ';
    const result = h('div', { class: 'mark__score', role: 'status', 'aria-atomic': 'true' });
    const error = h('p', { id: 'mark-error', class: 'field-msg', role: 'alert' });
    const table = h('div', {});
    const selector = h('div', { class: 'seg', role: 'group', 'aria-label': en ? 'Version to check' : 'Paket yang diperiksa' },
      ['A', 'B'].map((side) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(side === name),
        onclick: () => {
          if (name === side) return;
          name = side;
          render();
          root.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
        } }, version + side)));
    const box = h('section', { class: 'mark__box' },
      h('div', { class: 'mark__title' }, h('h2', {}, paket.title), selector));
    root.append(box, result, table);

    function update(check) {
      checked = check;
      const score = check ? gradeSheet(paket, name, input.value) : null;
      error.textContent = score?.error ? errorMessage(score, en) : '';
      input?.setAttribute('aria-invalid', String(!!score?.error));
      result.replaceChildren();
      if (score && !score.error) {
        const wrong = score.total - score.correct - score.blank;
        result.append(h('strong', {}, score.correct + '/' + score.total),
          h('span', {}, en ? `Version ${name} · ${wrong} wrong · ${score.blank} blank` : `Paket ${name} · ${wrong} salah · ${score.blank} kosong`));
      }
      table.replaceChildren(questionList(score?.rows || matchQuestions(paket, name), name, en));
    }
    if (manual) {
      box.append(h('p', { class: 'note' }, en
        ? 'This test includes written answers. Match the numbers below and grade this sheet by hand.'
        : 'Ada soal isian. Cocokkan nomor di bawah, lalu periksa lembar ini secara manual.'));
    } else {
      const check = () => {
        update(true);
        if (error.textContent) input.focus();
      };
      const previous = input?.value || '';
      input = h('textarea', { id: 'responses', autocomplete: 'off', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'characters',
        rows: Math.min(4, Math.ceil(count / 24)), 'aria-describedby': 'mark-help mark-error',
        oninput: () => { if (checked) update(false); },
        onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); } } });
      input.value = previous;
      box.append(h('label', { for: 'responses' }, en ? `Answers for version ${name} (${count})` : `Jawaban paket ${name} (${count} soal)`),
        h('p', { class: 'hint', id: 'mark-help' }, en
          ? 'One letter per question. Use a hyphen (-) for a blank.'
          : 'Satu huruf per nomor. Tulis tanda strip (-) jika kosong.'),
        h('div', { class: 'mark__entry' }, input, button(en ? 'Grade' : 'Periksa', check, 'btn--primary')),
        error,
        h('div', { class: 'mark__tools' },
          demo && button(en ? 'Try sample answers' : 'Pakai contoh', () => {
            input.value = DEMO_ANSWERS;
            check();
          }, 'btn--small'),
          button(en ? 'Clear' : 'Kosongkan', () => { clear(); input.focus(); }, 'btn--small'),
          hint(en ? 'Answers and scores are never saved.' : 'Jawaban dan nilai tidak disimpan.')));
    }
    update(checked);
    root.append(actions(button(en ? 'Print student copies A and B' : 'Cetak lembar siswa A dan B', () => window.print())),
      hint(en ? 'Only questions and choices are printed.' : 'Hanya soal dan pilihan yang ikut tercetak.'));
  }

  function clear() {
    if (!input) return;
    input.value = '';
    checked = false;
    render();
  }
  function printStudents() {
    if (paket) document.getElementById('print').replaceChildren(
      ...['A', 'B'].map((side) => studentPage(paket, side, { english, anonymous: true })));
  }
  window.addEventListener('beforeprint', printStudents);
  window.addEventListener('pagehide', clear);
  hooks.cleanup(() => {
    window.removeEventListener('beforeprint', printStudents);
    window.removeEventListener('pagehide', clear);
    delete hooks.keepOnStorage;
    if (input) input.value = '';
    tabs.hidden = false;
    language.remove();
    document.documentElement.lang = 'id';
    document.title = original.title;
    skip.textContent = original.skip;
  });
  render();
  return root;
}
