// Cadangan, pemulihan, dan penyimpanan yang penuh atau rusak.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup, checkImage, readState, emptyState, makeBackup, MAX_IMAGE_BYTES } from '../js/backup.js';
import { KEY, SAMPLE_KEY, DAMAGED_PREFIX } from '../js/store.js';
import { sampleSoal, sampleSlide, sampleRekaman } from '../js/sample.js';
import { freshStore, memoryLocal, memoryImages, encodePng } from './helpers.js';

const png = encodePng({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) });
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]).toString('base64');
const webp = 'data:image/webp;base64,' + Buffer.from('RIFF0000WEBPVP8 ').toString('base64');

async function filled() {
  const env = freshStore();
  const { store, images } = env;
  Object.assign(store.data('soal'), sampleSoal());
  Object.assign(store.data('slide'), sampleSlide());
  Object.assign(store.data('rekaman'), sampleRekaman());
  const imageId = store.imageId('petunjuk');
  await images.put(imageId, png);
  Object.assign(store.data('petunjuk'), { title: 'Judul', steps: [{ id: 's-1', text: 'satu', imageId }] });
  for (const t of ['soal', 'slide', 'rekaman', 'petunjuk']) assert.ok(store.save(t));
  return env;
}

test('cadangan, hapus semua, pulihkan, muat ulang: keempat alat kembali', async () => {
  const { store, local, images } = await filled();
  const { text } = await store.backup();
  const before = structuredClone(['soal', 'slide', 'rekaman', 'petunjuk'].map((t) => store.data(t)));
  await store.wipe();
  assert.equal(images.map.size, 0);
  assert.equal(local.keys().length, 0);
  await store.restore(text);
  const again = freshStore(local, images).store;
  const after = ['soal', 'slide', 'rekaman', 'petunjuk'].map((t) => again.data(t));
  before[3].steps[0].imageId = after[3].steps[0].imageId;
  assert.deepEqual(after, before);
  assert.equal(images.map.get(after[3].steps[0].imageId), png);
  assert.equal(images.map.size, 1);
});

test('gambar: hanya PNG, JPEG, WebP asli dalam batas ukuran', () => {
  for (const ok of [png, jpeg, webp]) assert.ok(checkImage(ok));
  const huge = 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(MAX_IMAGE_BYTES)]).toString('base64');
  for (const bad of [
    huge, 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,' + Buffer.from('<svg onload=x>').toString('base64'),
    jpeg.replace('jpeg', 'png'), 'data:text/html;base64,iVBORw0KGgo=', 'https://contoh.invalid/a.png', 'data:image/png;base64,iVBORw0KGgo="', 42, undefined,
  ]) assert.equal(checkImage(bad), false, String(bad).slice(0, 40));
});

test('pemulihan menolak berkas rusak dan data sekarang tetap utuh', async () => {
  const { store, local, images } = await filled();
  const good = (await store.backup()).text;
  const current = local.getItem(KEY);
  const change = (fn) => { const o = JSON.parse(good); fn(o); return JSON.stringify(o); };
  const bad = [
    'bukan json', '{}', change((o) => { o.app = 'lain'; }), change((o) => { o.version = 2; }),
    change((o) => { o.images = {}; }),
    change((o) => { o.images[Object.keys(o.images)[0]] = 'data:image/png;base64,AAAA'; }),
    change((o) => { delete o.data.slide; }),
    change((o) => { o.data.soal.paket.questions[0].answer = (o.data.soal.paket.questions[0].answer + 1) % 4; }),
    change((o) => { o.data.soal.paket.A.order[0] = o.data.soal.paket.A.order[1]; }),
    change((o) => { o.data.petunjuk.steps.push({ ...o.data.petunjuk.steps[0] }); }),
    change((o) => { o.data.rekaman.topics[0].start = 'x'; }),
  ];
  for (const text of bad) {
    await assert.rejects(store.restore(text), Error, text.slice(0, 50));
    assert.equal(local.getItem(KEY), current);
    assert.equal(images.map.size, 1);
  }
  await assert.rejects(store.restore(good, async () => { throw new Error('gambar rusak'); }), /gambar yang rusak/);
  assert.equal(local.getItem(KEY), current);
});

test('pemulihan saat penyimpanan penuh tidak mengubah apa pun', async () => {
  const { store, local, images } = await filled();
  const { text } = await store.backup();
  const current = local.getItem(KEY);
  const pictures = [...images.map.keys()];
  local.full = true;
  await assert.rejects(store.restore(text), /penuh/);
  local.full = false;
  images.failAfter = 0;
  await assert.rejects(store.restore(text), /penuh/);
  assert.equal(local.getItem(KEY), current);
  assert.deepEqual([...images.map.keys()], pictures);
  assert.equal(store.data('petunjuk').steps[0].imageId, pictures[0]);
});

test('penyimpanan penuh: ditandai belum tersimpan, data tetap di layar dan di cadangan', async () => {
  const { store, local } = freshStore();
  local.full = true;
  store.data('slide').text = '# penting';
  assert.equal(store.save('slide'), false);
  assert.equal(store.unsaved, true);
  assert.equal(parseBackup((await store.backup()).text).state.slide.text, '# penting');
  local.full = false;
  store.data('rekaman').transcript = '0:01 a';
  assert.equal(store.save('rekaman'), true);
  assert.equal(store.unsaved, false, 'yang tadi gagal ikut tersimpan');
  assert.equal(JSON.parse(local.getItem(KEY)).slide.text, '# penting');
});

test('penyimpanan diblokir total: ada peringatan, tidak macet', () => {
  const local = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() {}, keys: () => [] };
  const { store } = freshStore(local);
  assert.match(store.warning, /memblokir/);
  assert.equal(store.save('slide'), false);
});

test('data rusak disisihkan; kalau tidak bisa disisihkan, tidak ditimpa', () => {
  const local = memoryLocal();
  local.setItem(KEY, '{rusak');
  const { store } = freshStore(local);
  assert.ok(store.warning);
  assert.equal(local.getItem(store.damagedKey), '{rusak');
  assert.ok(store.damagedKey.startsWith(DAMAGED_PREFIX));
  assert.ok(store.save('slide'));

  const full = memoryLocal();
  full.setItem(KEY, '{rusak');
  full.full = true;
  const second = freshStore(full).store;
  full.full = false;
  assert.equal(second.locked, true);
  assert.equal(second.save('slide'), false);
  assert.equal(full.getItem(KEY), '{rusak');
});

test('contoh terpisah dari pekerjaan asli dan tidak ikut cadangan', async () => {
  const { store, local, images } = await filled();
  const real = local.getItem(KEY);
  await store.startSample('slide', { text: '# contoh', minutes: 1 });
  await store.startSample('petunjuk', { title: 'contoh', steps: [{ id: 's-c', text: 'c', imageId: 'cpetunjuk-1' }], checklist: '', tryIt: '' }, [['cpetunjuk-1', png]]);
  store.data('slide').text = '# contoh diubah';
  store.save('slide');
  assert.equal(local.getItem(KEY), real);
  assert.ok(local.getItem(SAMPLE_KEY).includes('contoh diubah'));
  assert.doesNotMatch((await store.backup()).text, /contoh diubah|cpetunjuk/);
  const reloaded = freshStore(local, images).store;
  assert.equal(reloaded.isSample('slide'), true);
  assert.equal(reloaded.isSample('soal'), false);
  await reloaded.endSample('petunjuk');
  await reloaded.endSample('slide');
  assert.equal(images.map.has('cpetunjuk-1'), false);
  assert.equal(reloaded.data('slide').text.startsWith('# Kelas'), true);
});

test('dua tab: menyimpan satu alat tidak menimpa alat lain', () => {
  const local = memoryLocal();
  const images = memoryImages();
  const a = freshStore(local, images).store;
  const b = freshStore(local, images).store;
  a.data('slide').text = 'dari tab a';
  a.save('slide');
  b.data('rekaman').transcript = 'dari tab b';
  b.save('rekaman');
  const c = freshStore(local, images).store;
  assert.deepEqual([c.data('slide').text, c.data('rekaman').transcript], ['dari tab a', 'dari tab b']);
});

test('keadaan kosong dan cadangan kosong sah', () => {
  assert.deepEqual(readState(emptyState()).problems, []);
  assert.deepEqual(parseBackup(makeBackup(emptyState(), {})).state, emptyState());
});
