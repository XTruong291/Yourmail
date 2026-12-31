import test from 'node:test';
import assert from 'node:assert/strict';
import { good, other, sign, setup } from './helpers.js';
import { pack, press } from './voice.js';

const A = await sign(), B = await sign({ sub: 'uid-2', email: 'binh@example.com', name: 'Bình' }), BOSS = { admin: 'uid-1' };
const jpeg = n => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b; };
const plain = async (s, token = B) => (await (await s.call('POST', '/api/letters', { token, body: { to: 'Linh Bí Mật', from: 'An Bí Mật', body: 'Nội dung bí mật', color: 'cham' } })).json()).id;
const heavy = async (s, n = 3000, token = B) => (await (await s.call('POST', '/api/letters', { token, headers: { 'Content-Type': 'application/octet-stream' },
  body: pack({ to: 'Linh Bí Mật', from: 'An Bí Mật', body: 'Nội dung bí mật', color: 'cham', memories: [{ frame: 'tim', caption: 'Lời bí mật', voice: '7'.repeat(32) }] }, [['memory0', jpeg(n)], ['paper', jpeg(100)], ['voice0', press(1)]]) })).json()).id;
const look = async (s, q = '', token = A) => { const r = await s.call('GET', '/api/admin/letters' + q, { token }); assert.equal(r.status, 200, q); return r.json(); };
const wipe = (s, letters, token = A) => s.call('POST', '/api/admin/delete', { token, body: { letters } });

test('chỉ đúng tài khoản quản trị vào được, ai khác như gõ nhầm địa chỉ', async () => {
  const s = setup(BOSS); await plain(s); const [{ handle }] = (await look(s)).letters, nowhere = await (await s.call('GET', '/api/khong-co')).text();
  const same = async (r, name) => { assert.equal(r.status, 404, name); assert.equal(await r.text(), nowhere, name); };
  const tokens = { thiếu: null, 'người khác': B, rác: 'abc', 'hết hạn': await sign({ exp: 1 }), 'ký bằng khóa khác': await sign({}, {}, other) };
  for (const [name, token] of Object.entries(tokens)) { await same(await s.call('GET', '/api/admin/letters', { token }), name); await same(await wipe(s, [handle], token), name); }
  await same(await s.call('GET', '/api/admin/delete', { token: A }), 'sai cách gọi'); await same(await s.call('DELETE', '/api/admin/letters', {}), 'sai cách gọi');
  for (const admin of [undefined, '']) { const t = setup({ admin }); await same(await t.call('GET', '/api/admin/letters', { token: A }), 'chưa đặt secret'); }
  assert.equal(s.rows('letters')[0].body, 'Nội dung bí mật'); assert.ok(good);
});
test('không bao giờ trả về tên, nội dung, email, link hay id', async () => {
  const s = setup(BOSS), ids = [await plain(s), await heavy(s)], r = await s.call('GET', '/api/admin/letters', { token: A }), text = await r.text(), d = JSON.parse(text);
  for (const secret of [...ids, 'Bí Mật', 'bí mật', 'example.com', 'Bình', 'uid-', '777777', '/t/', 'tim', ...s.rows('users').map(u => u.id)]) assert.ok(!text.includes(secret), secret);
  assert.deepEqual(Object.keys(d).sort(), ['letters', 'log', 'more', 'room', 'total', 'used']);
  for (const l of d.letters) assert.deepEqual(Object.keys(l).sort(), ['created_at', 'handle', 'kinds', 'opened', 'size', 'status']);
  assert.deepEqual(d.letters.map(l => l.kinds), [['paper', 'memory', 'voice'], []]);
  assert.equal(d.letters[0].size, d.used); assert.equal(d.letters[0].size, 3100 + press(1).length); assert.equal(d.total, 2);
  assert.ok(r.headers.get('cache-control') === 'no-store');
});
test('lọc thư đã thu hồi, lâu chưa mở, nặng nhất, và chia trang', async () => {
  const s = setup(BOSS), old = Date.now() - 100 * 86400000, [a, b, c, d] = [await plain(s), await heavy(s, 2000), await heavy(s, 9000), await plain(s)];
  s.db.prepare('UPDATE letters SET created_at = ? WHERE id IN (?, ?)').run(old, a, b);
  await s.call('POST', `/api/letters/${b}/open`); await s.call('POST', `/api/letters/${d}/revoke`, { token: B });
  const at = id => { const { n, created_at } = s.db.prepare('SELECT rowid AS n, created_at FROM letters WHERE id = ?').get(id); return `${n}-${created_at}`; };
  const of = async q => (await look(s, q)).letters.map(l => l.handle);
  assert.deepEqual(await of('?filter=revoked'), [at(d)]); assert.deepEqual(await of('?filter=unopened&days=90'), [at(a)]); assert.deepEqual(await of('?filter=unopened&days=101'), []);
  assert.deepEqual((await of('?filter=large')).slice(0, 2), [at(c), at(b)]);
  for (const q of ['?filter=x', '?filter=toString', '?days=0', '?days=-1', '?days=1e9', '?page=-1', '?page=a']) assert.equal((await s.call('GET', '/api/admin/letters' + q, { token: A })).status, 400, q);
  for (let i = 0; i < 60; i++) s.db.prepare("INSERT INTO letters (id, user_id, sender_name, recipient_name, body, envelope_color, created_at) SELECT ?, id, '', '', '', '', ? FROM users LIMIT 1").run('x' + i, i);
  const [p, q] = [await look(s), await look(s, '?page=1')]; assert.deepEqual([p.letters.length, p.more, q.letters.length, q.more], [50, true, 14, false]);
  assert.equal(new Set([...p.letters, ...q.letters].map(l => l.handle)).size, 64);
});
test('chỉ xóa đúng thư được chọn, xóa như "Xóa hẳn", và chỉ ghi lúc xóa với số thư', async () => {
  const s = setup(BOSS), [a, b, c] = [await heavy(s), await heavy(s), await heavy(s, 3000, A)], { letters, used } = await look(s), at = id => s.db.prepare("SELECT rowid || '-' || created_at AS h FROM letters WHERE id = ?").get(id).h;
  const [n, time] = at(b).split('-');
  assert.deepEqual(await (await wipe(s, [`${n}-${+time + 1}`, '999-5'])).json(), { deleted: 0, freed: 0 }); assert.equal(s.rows('admin_log').length, 0);
  assert.deepEqual(await (await wipe(s, [at(a), at(c), at(a)])).json(), { deleted: 2, freed: used / 3 * 2 });
  const after = await look(s); assert.deepEqual(after.letters.map(l => l.handle), [at(b)]); assert.equal(after.used, used / 3);
  for (const t of ['letter_images', 'letter_memories', 'letter_voices']) assert.ok(s.rows(t).length === 1 && s.rows(t)[0].letter_id === b, t);
  for (const l of s.rows('letters')) assert.equal(l.body, l.id === b ? 'Nội dung bí mật' : '');
  assert.equal((await s.call('POST', `/api/letters/${a}/open`)).status, 404); assert.equal((await s.call('POST', `/api/letters/${b}/open`)).status, 200);
  assert.equal((await (await wipe(s, letters.map(l => l.handle).filter(h => h !== at(b)))).json()).deleted, 0);
  const log = s.rows('admin_log'); assert.equal(log.length, 1); assert.deepEqual(Object.keys(log[0]), ['at', 'count']); assert.equal(log[0].count, 2);
});
test('yêu cầu xóa sai thì không xóa gì', async () => {
  const s = setup(BOSS); await plain(s); const [{ handle }] = (await look(s)).letters;
  for (const letters of [undefined, null, [], 'all', { filter: 'all' }, Array(51).fill(handle), [handle, 5], [handle, "1' OR 1=1"], ['%'], [null]]) assert.equal((await wipe(s, letters)).status, 400, JSON.stringify(letters));
  assert.equal((await s.call('POST', '/api/admin/delete', { token: A, body: '{' })).status, 400); assert.equal((await s.call('POST', '/api/admin/delete', { token: A, body: 'x'.repeat(9000) })).status, 413);
  assert.equal((await s.call('POST', '/api/admin/delete', { token: A, body: '{}', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  s.db.exec("CREATE TRIGGER hong BEFORE INSERT ON admin_log BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await wipe(s, [handle])).status, 503); assert.equal(s.rows('letters')[0].body, 'Nội dung bí mật');
});
