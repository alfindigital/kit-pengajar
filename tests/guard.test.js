// Aturan keras proyek, diperiksa otomatis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (dir) => readdirSync(new URL(dir + '/', root)).map((f) => `${dir}/${f}`);
const js = list('js');
const src = readdirSync(new URL('src/', root), { recursive: true }).filter((f) => /\.\w+$/.test(f)).map((f) => `src/${f.replaceAll('\\', '/')}`);
// Halaman jadi. Alamat situs sendiri dan schema.org di dalamnya cuma keterangan, bukan permintaan keluar.
const HALAMAN = 'dist/index.html';
const tanpaAlamatSendiri = (f) => read(f).replaceAll(/https:\/\/kit-pengajar\.pages\.dev|https:\/\/schema\.org/g, '');
const all = [...js, ...src, 'astro.config.mjs', HALAMAN, ...list('css'), ...list('tests'), ...list('tools'), 'sw.js', 'manifest.webmanifest', '_headers', 'README.md', 'package.json', 'LICENSE'];

test('tidak ada innerHTML, eval, penulisan HTML mentah, atau atribut style', () => {
  for (const f of js) assert.doesNotMatch(read(f), /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|document\.write|\beval\(|new Function|[{,]\s*style:|setAttribute\(['"]style/, f);
});

test('tidak ada em dash di berkas mana pun', () => {
  for (const f of all) assert.ok(!read(f).includes('\u2014'), f);
});

test('tidak ada permintaan keluar: satu-satunya alamat luar adalah tautan YouTube yang diklik pengguna', () => {
  for (const f of [...js, ...list('css'), HALAMAN, 'manifest.webmanifest']) {
    const urls = (tanpaAlamatSendiri(f).match(/https?:\/\/[^\s'"`)]+/g) || []).filter((u) => !u.startsWith('https://www.youtube.com/watch?v='));
    assert.deepEqual(urls, [], f);
    assert.doesNotMatch(read(f), /XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bfetch\(|@import|url\(/, f);
  }
});

test('CSP ketat di halaman dan header', () => {
  const want = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  assert.ok(read(HALAMAN).includes(`content="${want}"`));
  assert.ok(read('_headers').includes(`Content-Security-Policy: ${want}; frame-ancestors 'none'`));
  assert.doesNotMatch(read(HALAMAN), /<script(?![^>]*(?:src=|ld\+json))|\son\w+=|\sstyle=/);
});

test('service worker menyimpan semua berkas aplikasi', () => {
  const sw = read('sw.js');
  for (const f of [...js, 'css/style.css', 'manifest.webmanifest', ...list('icons')]) assert.ok(sw.includes(`'/${f}'`), f);
});

test('gambar hanya ditulis lewat jalur yang sudah dibakar', () => {
  const view = read('js/view-petunjuk.js');
  const body = view.slice(view.indexOf('async function saveImage'), view.indexOf('const copyOf'));
  // di halaman, images.put hanya ada di dalam saveImage
  assert.equal(view.split('images.put(').length, body.split('images.put(').length);
  assert.ok(body.includes('images.put('));
  assert.doesNotMatch(view, /localStorage|filter\s*=\s*['"]blur|pixelat/i);
});

test('membuka atau menutup contoh tidak membuang draf gambar pekerjaan asli', () => {
  for (const f of ['js/view-petunjuk.js', 'js/app.js']) {
    const calls = read(f).split('\n').filter((l) => /dropDrafts\(\)/.test(l) && !l.includes('function'));
    assert.deepEqual(calls, [], f);
  }
});

test('koreksi satu lembar tidak menulis data, mengirim formulir, atau mencetak penilaian', () => {
  const logic = read('js/koreksi.js');
  const view = read('js/view-koreksi.js');
  for (const code of [logic, view]) {
    assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|\.save\(|\bcommit\(|\.setItem\(|navigator\.clipboard|download\(|\.backup\(|h\('form'|type: 'file'/);
  }
  assert.match(view, /autocomplete: 'off'/);
  assert.match(view, /studentPage\(/);
  assert.doesNotMatch(view, /keyPage|printNow|\.innerHTML/);
  assert.match(view, /pagehide/);
});

test('lembar siswa di halaman tidak membaca kunci', () => {
  const view = read('js/view-soal.js');
  const page = view.slice(view.indexOf('function studentPage'), view.indexOf('function keyPage'));
  assert.doesNotMatch(page, /keySheet|\.answer|answerText|explain|source|topic|\.questions\b/);
});
