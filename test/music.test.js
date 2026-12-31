import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, setup } from './helpers.js';
import { cutMp3, decode, encode, frames, kind, MAX_CLIP, RATE, SECONDS } from '../public/clip.js';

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
const hear = (s, id, token) => s.call('GET', `/api/letters/${id}/music`, { token });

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
test('nhạc riêng: chỉ nghe được khi thư đã bóc và chưa thu hồi', async () => {
  const s = setup(), clip = wav(2), r = await send(s, [['music', clip]]);
  assert.equal(r.status, 201);
  const { id } = await r.json();
  assert.equal((await hear(s, id)).status, 404); assert.equal((await hear(s, id, await sign({ sub: 'uid-2' }))).status, 404);
  assert.equal((await hear(s, id, await sign())).status, 200);
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: 'Chào', music: true });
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
    [[['music', mp3(1800)]], 413], [[['music', ok], ['music', ok]], 400], [[['music', 'chữ']], 400], [[], 400],
  ];
  for (const [i, [parts, status]] of cases.entries()) assert.equal((await send(s, parts)).status, status, 'ca ' + i);
  assert.equal((await send(s, [['music', ok]], 'hop')).status, 400);
  assert.equal((await send(s, [['music', ok]], 'rieng', { body: '' })).status, 400);
  assert.equal(s.rows('letters').length + s.rows('letter_music').length, 0);
});
test('nhạc tính vào trần chung; lưu hỏng thì thư cũng không được lưu', async () => {
  const clip = wav(), s = setup({ store: clip.length * 1.5 });
  assert.equal((await send(s, [['music', clip]])).status, 201);
  assert.equal((await send(s, [['music', clip]])).status, 507);
  assert.equal((await send(s, [], 'hop')).status, 201);
  const t = setup(); t.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_music BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(t, [['music', clip]])).status, 503); assert.equal(t.rows('letters').length, 0);
});
