// Pembantu DOM. Semua teks masuk lewat textContent / text node, tidak pernah lewat HTML.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(9).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  if (tag === 'select' && attrs && attrs.value !== undefined) el.value = attrs.value;
  return el;
}

export const button = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, label);
export const link = (label, href, cls = '') => h('a', { href, class: 'btn ' + cls }, label);
export const hint = (...c) => h('p', { class: 'hint' }, ...c);
export const actions = (...c) => h('div', { class: 'actions' }, ...c);
export const pageHead = (title, ...extra) => h('div', { class: 'pagehead' }, h('h1', {}, title), ...extra);
export const section = (title, ...c) => h('section', { class: 'block' }, title ? h('h2', {}, title) : null, ...c);
export const help = (summary, ...c) => h('details', {}, h('summary', {}, summary), h('div', { class: 'help' }, ...c));

let fieldNo = 0;
export function field(label, input, note) {
  input.id ||= `f${(fieldNo += 1)}`;
  if (note) input.setAttribute('aria-describedby', input.id + 'h');
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, note ? h('p', { class: 'hint', id: input.id + 'h' }, note) : null);
}
export const textInput = (value, oninput, attrs = {}) => h('input', { type: 'text', autocomplete: 'off', value, oninput: (e) => oninput(e.target.value, e.target), ...attrs });
export const textArea = (value, oninput, attrs = {}) => h('textarea', { value, oninput: (e) => oninput(e.target.value, e.target), ...attrs });
export function fileInput(label, accept, onfiles, attrs = {}) {
  const input = h('input', {
    type: 'file', accept, ...attrs,
    onchange: () => { const files = [...input.files]; input.value = ''; if (files.length) onfiles(files); },
  });
  return field(label, input);
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { readonly: true, class: 'offscreen', value: text });
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

export function confirmDialog(title, text, submit, onYes) {
  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  dlg.className = 'no-print';
  dlg.replaceChildren(h('h2', {}, title), h('p', {}, text), actions(
    button('Batal', () => dlg.close()),
    button(submit, () => { dlg.close(); onYes(); }, 'btn--danger')));
  dlg.showModal();
}

// Cetak: isi #print dulu, baru panggil dialog cetak browser.
export function printNow(nodes) {
  document.getElementById('print').replaceChildren(...[nodes].flat(9).filter(Boolean));
  window.print();
}
