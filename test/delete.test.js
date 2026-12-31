import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, setup } from './helpers.js';
import { encode, RATE } from '../public/clip.js';
import { press } from './voice.js';

const A = await sign(), B = await sign({ sub: 'uid-2', email: 'b@example.com' });
const TABLES = ['letter_images', 'letter_memories', 'letter_music', 'letter_music_parts', 'letter_voices'];
const jpeg = n => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b; };
// Thư đủ mọi thứ: ảnh giấy riêng, hai ảnh kỷ niệm, nhạc
const full = (s, token = A) => {
  const f = new FormData();
  f.append('letter', JSON.stringify({ to: 'Linh', from: 'An', body: 'Bí mật', color: 'cham', style: { music: 'rieng' }, memories: [0, 1].map(i => ({ frame: 'tim', caption: 'Biển', ...(i === 1 && { voice: '5'.repeat(32) }) })) }));
  f.append('paper', new Blob([jpeg(5000)])); for (const i of [0, 1]) f.append('memory' + i, new Blob([jpeg(3000)])); f.append('music', new Blob([encode(new Float32Array(RATE))])); f.append('voice1', new Blob([press(1)]));
  return s.call('POST', '/api/letters', { token, body: f });
};
const remove = (s, id, token) => s.call('POST', `/api/letters/${id}/delete`, { token });
const used = s => TABLES.reduce((n, t) => n + s.rows(t).reduce((k, r) => k + r.size, 0), 0);
const listOf = async (s, token = A) => (await (await s.call('GET', '/api/letters', { token })).json()).letters;

test('xóa hẳn: chỉ chủ thư, xóa rồi thì không còn gì ngoài dòng trống', async () => {
  const s = setup(), { id } = await (await full(s)).json(), keep = await (await full(s)).json(), all = used(s);
  s.db.prepare("INSERT INTO letter_music VALUES (?, 'audio/wav', 5, 'eA==')").run(id);
  await s.call('POST', `/api/letters/${id}/open`);
  assert.equal((await remove(s, id)).status, 401); assert.equal((await remove(s, id, B)).status, 404); assert.equal((await remove(s, 'A'.repeat(22), A)).status, 404);
  assert.equal(used(s), all + 5); assert.equal(s.rows('letters')[0].body, 'Bí mật');
  assert.equal((await s.call('GET', `/api/letters/${id}/delete`, { token: A })).status, 405);
  assert.equal((await remove(s, id, A)).status, 200); assert.equal((await remove(s, id, A)).status, 404);
  assert.equal(used(s), all / 2);
  for (const t of TABLES) assert.ok(s.rows(t).every(r => r.letter_id === keep.id));
  const { created_at, deleted_at, user_id, ...left } = s.rows('letters').find(l => l.id === id);
  assert.ok(created_at && deleted_at && user_id);
  assert.deepEqual(left, { id, sender_name: '', recipient_name: '', body: '', envelope_color: '', status: 'revoked', opened_at: null, style: null });
  assert.deepEqual((await listOf(s)).map(l => l.id), [keep.id]);
  // link và mọi địa chỉ ảnh, nhạc trả lời giống hệt thư không tồn tại
  for (const token of [undefined, A]) for (const [m, p] of [['GET', ''], ['POST', '/open'], ['GET', '/images/paper'], ['GET', '/images/memory0'], ['GET', '/music'], ['GET', '/music/0'], ['GET', '/voice/1']]) {
    const [a, b] = await Promise.all([id, 'A'.repeat(22)].map(x => s.call(m, `/api/letters/${x}${p}`, { token })));
    assert.equal(a.status, 404, p); assert.equal(await a.text(), await b.text());
  }
  assert.equal((await s.call('POST', `/api/letters/${id}/revoke`, { token: A })).status, 404);
  assert.equal((await s.call('POST', `/api/letters/${keep.id}/open`)).status, 200);
});
test('thư đã thu hồi cũng xóa được, và chỗ chứa trả lại ngay', async () => {
  const probe = setup(); await full(probe); const one = used(probe), s = setup({ store: one * 1.5 });
  const { id } = await (await full(s)).json(); assert.equal((await full(s)).status, 507);
  await s.call('POST', `/api/letters/${id}/revoke`, { token: A }); assert.equal((await full(s)).status, 507);
  assert.equal((await remove(s, id, A)).status, 200); assert.equal(used(s), 0); assert.equal((await full(s)).status, 201);
});
test('xóa không làm lại lượt gửi trong ngày; xóa hỏng giữa chừng thì thư còn nguyên', async () => {
  const s = setup(), ids = [];
  for (let i = 0; i < 20; i++) ids.push((await (await s.call('POST', '/api/letters', { token: A, body: { to: '', from: '', body: 'x', color: 'cham' } })).json()).id);
  for (const id of ids) assert.equal((await remove(s, id, A)).status, 200);
  assert.equal((await full(s)).status, 429); assert.deepEqual(await listOf(s), []);
  const t = setup(), { id } = await (await full(t)).json(), before = used(t);
  t.db.exec("CREATE TRIGGER hong BEFORE DELETE ON letter_music_parts BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await remove(t, id, A)).status, 503); assert.equal(used(t), before); assert.equal(t.rows('letters')[0].body, 'Bí mật');
});
