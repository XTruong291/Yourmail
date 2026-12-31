import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, setup } from './helpers.js';
import { pack, press } from './voice.js';
import * as song from '../public/song.js';

const A = await sign(), B = await sign({ sub: 'uid-2' }), BARS = '0123456789'.repeat(3) + '99';
const jpeg = (n = 500) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b; };
const letter = (memories, o = {}) => ({ to: 'Linh', from: 'An', body: 'Chào', color: 'cham', memories: memories.map(v => ({ frame: 'tim', caption: '', ...(v && { voice: v }) })), ...o });
const post = (s, body, type = 'application/octet-stream') => s.call('POST', '/api/letters', { token: A, body, headers: { 'Content-Type': type } });
const send = (s, voices, parts) => post(s, pack(letter(voices), [...voices.map((_, i) => ['memory' + i, jpeg()]), ...parts]));
const hear = (s, id, slot, token) => s.call('GET', `/api/letters/${id}/voice/${slot}`, { token });
const one = press(2), minute = press(60);

// Trang web luôn gộp voice thành một kênh, nên sửa phần đầu để giả tệp hai kênh
const stereo = one.slice(); stereo[4] = 2;
test('một phút voice nằm gọn trong giới hạn', () => {
  assert.ok(minute.length <= song.MAX_VOICE && minute.length < 260000, String(minute.length));
});
test('voice: chỉ nghe được khi thư đã bóc và chưa thu hồi, đúng tấm ảnh', async () => {
  const s = setup(), r = await send(s, [null, BARS], [['voice1', one]]);
  assert.equal(r.status, 201); const { id } = await r.json();
  assert.equal((await hear(s, id, 1)).status, 404); assert.equal((await hear(s, id, 1, B)).status, 404); assert.equal((await hear(s, id, 1, A)).status, 200);
  assert.ok(!(await (await s.call('GET', '/api/letters/' + id)).text()).includes(BARS));
  const { memories } = await (await s.call('POST', `/api/letters/${id}/open`)).json();
  assert.deepEqual(memories, [{ frame: 'tim', caption: '' }, { frame: 'tim', caption: '', voice: { seconds: 2, bars: BARS } }]);
  const got = await hear(s, id, 1); assert.deepEqual(new Uint8Array(await got.arrayBuffer()), one);
  for (const [h, v] of [['content-type', 'application/octet-stream'], ['cache-control', 'no-store'], ['x-content-type-options', 'nosniff']]) assert.equal(got.headers.get(h), v);
  assert.equal((await hear(s, id, 0)).status, 404); assert.equal((await hear(s, id, 3)).status, 404);
  await s.call('POST', `/api/letters/${id}/revoke`, { token: A });
  assert.equal((await hear(s, id, 1)).status, 404); assert.equal((await hear(s, id, 1, A)).status, 404);
});
test('từ chối voice sai, và không lưu gì cả', async () => {
  const s = setup(), text = new TextEncoder().encode('<script>alert(1)</script>');
  const cases = [
    [[BARS], [['voice0', text]], 415], [[BARS], [['voice0', new Uint8Array(0)]], 415], [[BARS], [['voice0', one.subarray(0, 900)]], 415],
    [[BARS], [['voice0', stereo]], 415], [[BARS], [['voice0', press(62)]], 415], [[BARS], [['voice0', new Uint8Array(song.MAX_VOICE + 1)]], 413],
    [[BARS], [['voice0', one], ['voice0', one]], 400], [[BARS], [], 400], [[null], [['voice0', one]], 400], [[BARS], [['voice1', one]], 400], [[BARS], [['voice3', one]], 400],
    [['12'], [['voice0', one]], 400], [['x'.repeat(32)], [['voice0', one]], 400], [[7], [['voice0', one]], 400],
  ];
  for (const [i, [bars, parts, status]] of cases.entries()) assert.equal((await send(s, bars, parts)).status, status, 'ca ' + i);
  assert.equal(s.rows('letters').length + s.rows('letter_memories').length + s.rows('letter_voices').length, 0);
});
test('gói thư hỏng bị từ chối gọn', async () => {
  const s = setup(), ok = [['memory0', jpeg()]], L = letter([null]), big = new Uint8Array(4); new DataView(big.buffer).setUint32(0, 1e6, true);
  for (const [i, [body, status]] of [
    [new Uint8Array(0), 400], [new Uint8Array(3), 400], [Uint8Array.of(9, 0, 0, 0, 1), 400], [big, 413], [Uint8Array.of(2, 0, 0, 0, 65, 66), 400], [Uint8Array.of(4, 0, 0, 0, 110, 117, 108, 108), 400],
    [pack(L, ok, [499]), 400], [pack(L, ok, [501]), 400], [pack(L, ok, [-1]), 400], [pack(L, ok, [1.5]), 400], [pack(L, ok, ['500']), 400],
    [pack(L, Array(10).fill(ok[0])), 400], [pack(undefined, ok), 400], [pack(L, [['letter', jpeg()]]), 400],
  ].entries()) assert.equal((await post(s, body)).status, status, 'ca ' + i);
  assert.equal(s.rows('letters').length, 0); assert.equal((await post(s, pack(L, ok))).status, 201);
});
test('voice tính vào trần chung; lưu hỏng thì cả thư không được lưu', async () => {
  const s = setup({ store: (one.length + 500) * 1.5 });
  assert.equal((await send(s, [BARS], [['voice0', one]])).status, 201); assert.equal((await send(s, [BARS], [['voice0', one]])).status, 507);
  const t = setup(); t.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_voices BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(t, [BARS], [['voice0', one]])).status, 503); assert.equal(t.rows('letters').length + t.rows('letter_memories').length, 0);
});
