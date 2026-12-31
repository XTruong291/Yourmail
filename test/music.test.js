import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, setup } from './helpers.js';
import { cutMp3, decode, encode, frames, kind, MAX_CLIP, RATE, SECONDS } from '../public/clip.js';
import * as song from '../public/song.js';

// Tiếng tự tạo: một nốt đơn, và các khung MP3 im lặng (128 kbps, 44,1 kHz)
const wav = (sec = 1) => encode(Float32Array.from({ length: Math.round(RATE * sec) }, (_, i) => .5 * Math.sin(i * .08)));
const mp3 = n => { const b = new Uint8Array(n * 417); for (let i = 0; i < n; i++) b.set([0xff, 0xfb, 0x90, 0xc0], i * 417); return b; };
const join = (...p) => new Uint8Array(Buffer.concat(p));
const id3 = join(Uint8Array.of(0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 1, 0), new Uint8Array(128).fill(65));
const send = async (s, parts, music = 'rieng', o = {}) => {
  const f = new FormData();
  f.append('letter', JSON.stringify({ to: 'Linh', from: 'An', body: 'Chào', color: 'cham', style: { music }, ...o }));
  for (const [k, v] of parts) typeof v === 'string' ? f.append(k, v) : f.append(k, new Blob([v], { type: 'text/html' }), 'x.html');
  return s.call('POST', '/api/letters', { token: await sign(), body: f });
};
const hear = (s, id, token, part = 0) => s.call('GET', `/api/letters/${id}/music/${part}`, { token });

test('nén rồi giải nén gần như nguyên tiếng, vừa giới hạn', () => {
  const pcm = Float32Array.from({ length: RATE * 2 }, (_, i) => .4 * Math.sin(i * .05) + .2 * Math.sin(i * .31)), out = decode(encode(pcm));
  let a = 0, b = 0; pcm.forEach((v, i) => { a += v * v; b += (v - out[i]) ** 2; });
  assert.equal(out.length, pcm.length); assert.ok(10 * Math.log10(a / b) > 25);
  assert.ok(encode(new Float32Array(RATE * SECONDS)).length <= MAX_CLIP);
});
test('cắt MP3 bỏ thẻ tên bài và ảnh bìa', () => {
  const file = join(id3, mp3(3000), new TextEncoder().encode('TAG tên bài')), all = frames(file);
  assert.equal(all.length, 3000);
  const cut = cutMp3(file, all, 10);
  assert.equal(kind(cut), 'audio/mpeg'); assert.ok(cut.length <= MAX_CLIP && cut.length / 417 * all[0].sec > SECONDS - .1);
  assert.equal(frames(wav()), null); assert.equal(kind(file), null);
});
test('nhạc riêng: có link là nghe được từ lúc chưa bóc, thu hồi thì hết', async () => {
  const s = setup(), clip = wav(2), r = await send(s, [['music', clip]]);
  assert.equal(r.status, 201);
  const { id } = await r.json();
  assert.equal((await hear(s, id)).status, 200); assert.equal(s.rows('letters')[0].opened_at, null);
  assert.deepEqual((await (await s.call('GET', '/api/letters/' + id)).json()).music, { parts: 1, size: clip.length });
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: 'Chào', music: { parts: 1, size: clip.length } });
  const got = await hear(s, id);
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), clip);
  for (const [h, v] of [['content-type', 'audio/wav'], ['cache-control', 'no-store'], ['x-content-type-options', 'nosniff']]) assert.equal(got.headers.get(h), v);
  await s.call('POST', `/api/letters/${id}/revoke`, { token: await sign() });
  assert.equal((await hear(s, id)).status, 404); assert.equal((await hear(s, id, await sign())).status, 404);
  assert.equal((await send(s, [['music', mp3(100)]])).status, 201);
});
test('từ chối nhạc sai, và không lưu gì cả', async () => {
  const s = setup(), ok = wav(), broken = wav(); broken[60 + 2] = 99;
  const cases = [
    [[['music', new TextEncoder().encode('<script>alert(1)</script>')]], 415], [[['music', new Uint8Array(0)]], 415], [[['music', ok.subarray(0, 700)]], 415], [[['music', broken]], 415],
    [[['music', join(mp3(50), new TextEncoder().encode('<html>'))]], 415], [[['music', join(id3, mp3(50))]], 415], [[['music', mp3(5)]], 415],
    [[['music', mp3(1800)]], 415], [[['music', new Uint8Array(song.MAX_SONG + 1)]], 413], [[['music', ok], ['music', ok]], 400], [[['music', 'chữ']], 400], [[], 400],
  ];
  for (const [i, [parts, status]] of cases.entries()) assert.equal((await send(s, parts)).status, status, 'ca ' + i);
  assert.equal((await send(s, [['music', ok]], 'hop')).status, 400);
  assert.equal((await send(s, [['music', ok]], 'rieng', { body: '' })).status, 400);
  assert.equal(s.rows('letters').length + s.rows('letter_music').length + s.rows('letter_music_parts').length, 0);
});
test('nhạc tính vào trần chung; lưu hỏng thì thư cũng không được lưu', async () => {
  const clip = wav(), s = setup({ store: clip.length * 1.5 });
  assert.equal((await send(s, [['music', clip]])).status, 201);
  assert.equal((await send(s, [['music', clip]])).status, 507);
  assert.equal((await send(s, [], 'hop')).status, 201);
  const t = setup(); t.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_music_parts BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(t, [['music', clip]])).status, 503); assert.equal(t.rows('letters').length, 0);
});

// ---------- Cả bài ----------
const press = (parts, bps) => { const job = song.encode(parts, bps); for (let r = job.next(); ; r = job.next()) if (r.done) return r.value; };
const press2 = sec => press([Float32Array.from({ length: song.RATE * sec }, (_, i) => .3 * Math.sin(i * .05) * (1 + Math.sin(i * .0003)) / 2 + .2 * Math.sin(i * .31))]);
const unpack = b => { const m = song.info(b), d = song.decoder(m), out = []; for (let i = 0; i < m.blocks; i++) { assert.ok(d.need <= b.length); out.push(...d.next(b)[0]); } return out; };
// Tệp đúng khuôn, ruột trống, để thử độ lớn mà không phải nén
const shell = (sec, each) => {
  const samples = sec * song.RATE, blocks = Math.ceil((Math.ceil(samples / 1024) + 1) / 32), b = new Uint8Array(12 + blocks * (2 + each)), d = new DataView(b.buffer);
  b.set([0x59, 0x4d, 0x41, 0x31, 1]); d.setUint16(6, blocks, true); d.setUint32(8, samples, true); for (let i = 0; i < blocks; i++) d.setUint16(12 + 2 * i, each, true); return b;
};

test('bộ nén nhạc: đủ độ dài, gần nguyên tiếng, không vượt giới hạn', () => {
  const n = song.RATE * 6 + 123, pcm = Float32Array.from({ length: n }, (_, i) => .3 * Math.sin(i * .05) + .1 * Math.sin(i * .4) + (i % 16000 < 900 ? .3 * Math.sin(i * .9) : 0));
  const file = press([pcm]), out = unpack(file); let a = 0, b = 0; pcm.forEach((v, i) => { a += v * v; b += (v - out[i]) ** 2; });
  assert.equal(out.length, n); assert.ok(10 * Math.log10(a / b) > 20); assert.ok(file.length < n / song.RATE * 128000 / 8 * 1.1);
  const two = song.info(press([pcm, pcm.map(v => v * .3)])); assert.equal(two.channels, 2);
  for (const sec of [240, 300]) assert.ok(song.speed(sec) / 8 * sec < song.MAX_SONG);
  // im lặng hoàn toàn cũng không hỏng
  assert.ok(unpack(press([new Float32Array(song.RATE * 2)])).every(v => Math.abs(v) < 1e-3));
});
test('tệp nhạc hỏng bị từ chối, giải mã rác không treo', () => {
  const ok = press2(3); assert.ok(song.info(ok));
  const edit = f => { const b = ok.slice(); f(b, new DataView(b.buffer)); return song.info(b); };
  assert.equal(edit(b => { b[0] = 0; }), null); assert.equal(edit(b => { b[4] = 3; }), null); assert.equal(edit(b => { b[5] = 1; }), null);
  assert.equal(edit((b, d) => d.setUint32(8, 1e9, true)), null); assert.equal(edit((b, d) => d.setUint16(12, 9, true)), null); assert.equal(edit((b, d) => d.setUint16(6, 1, true)), null);
  assert.equal(song.info(ok.subarray(0, -1)), null); assert.equal(song.info(ok.subarray(0, 8)), null); assert.equal(song.info(shell(305, 500)), null);
  const junk = ok.slice(); for (let i = 40; i < junk.length; i++) junk[i] = i * 167 & 255; assert.ok(unpack(junk).every(Number.isFinite));
});
test('cả bài được chia phần, nối lại đúng từng byte', async () => {
  const s = setup(), file = shell(300, 8000); assert.ok(file.length > 2.3e6 && file.length <= song.MAX_SONG);
  const { id } = await (await send(s, [['music', file]])).json(), { music } = await (await s.call('POST', `/api/letters/${id}/open`)).json();
  assert.deepEqual(music, { parts: 5, size: file.length });
  const got = []; for (let i = 0; i < music.parts; i++) { const r = await hear(s, id, null, i); assert.equal(r.headers.get('content-type'), 'application/octet-stream'); got.push(new Uint8Array(await r.arrayBuffer())); }
  assert.ok(Buffer.concat(got).equals(Buffer.from(file)));
  assert.ok(s.rows('letter_music_parts').every(r => r.data.length < 2e6)); assert.equal((await hear(s, id, null, 5)).status, 404);
  assert.equal((await send(s, [['music', shell(300, 8200)]])).status, 413);
  await s.call('POST', `/api/letters/${id}/revoke`, { token: await sign() }); for (let i = 0; i < 5; i++) assert.equal((await hear(s, id, null, i)).status, 404);
});
test('một phần lưu hỏng thì không phần nào được lưu; trần tính theo tổng các phần', async () => {
  const file = shell(300, 8000), s = setup({ store: file.length * 1.5 });
  assert.equal((await send(s, [['music', file]])).status, 201); assert.equal((await send(s, [['music', file]])).status, 507); assert.equal(s.rows('letter_music_parts').length, 5);
  const t = setup(); t.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_music_parts WHEN NEW.part = 3 BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(t, [['music', file]])).status, 503); assert.equal(t.rows('letters').length + t.rows('letter_music_parts').length, 0);
});
test('đoạn nhạc của thư gửi từ bản 2.10 vẫn nghe được', async () => {
  const s = setup(), clip = wav(2), { id } = await (await send(s, [['music', clip]])).json();
  s.db.exec('INSERT INTO letter_music SELECT letter_id, type, size, data FROM letter_music_parts; DELETE FROM letter_music_parts');
  assert.equal((await s.call('GET', `/api/letters/${id}/music`)).status, 200); assert.equal((await (await s.call('GET', `/api/letters/${id}`)).json()).music, true); assert.equal(s.rows('letters')[0].opened_at, null);
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: 'Chào', music: true });
  assert.deepEqual(new Uint8Array(await (await s.call('GET', `/api/letters/${id}/music`)).arrayBuffer()), clip);
});
