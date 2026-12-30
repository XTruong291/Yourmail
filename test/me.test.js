import { test } from 'node:test';
import assert from 'node:assert/strict';
import { good, other, K1, K2, b64, sec, claims, sign, setup } from './helpers.js';

const rejected = async (s, token) => {
  const r = await s.me(token);
  assert.equal(r.status, 401);
  assert.deepEqual(await r.json(), { error: 'unauthorized' });
  assert.equal(s.rows().length, 0);
};

test('token đúng: tạo người dùng và chỉ trả 4 trường', async () => {
  const s = setup(), r = await s.me(await sign());
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  const { id, ...rest } = await r.json();
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(rest, { name: 'Minh Ân', email: 'an@example.com', photo: 'https://example.com/a.png' });
});
test('đăng nhập lần hai cập nhật chứ không tạo người thứ hai', async () => {
  const s = setup();
  const a = await (await s.me(await sign())).json();
  const b = await (await s.me(await sign({ name: 'Tên mới' }))).json();
  assert.equal(a.id, b.id); assert.equal(b.name, 'Tên mới');
  assert.equal(s.rows().length, 1); assert.equal(s.fetches, 1);
});

const bad = {
  'sai aud': { aud: 'du-an-khac' },
  'sai iss': { iss: 'https://securetoken.google.com/du-an-khac' },
  'hết hạn': { exp: sec() - 1 },
  'iat ở tương lai': { iat: sec() + 600 },
  'auth_time ở tương lai': { auth_time: sec() + 600 },
  'sub rỗng': { sub: '' },
  'sub không phải chuỗi': { sub: 5 },
};
for (const [name, o] of Object.entries(bad)) test(name + ' trả 401', async () => rejected(setup(), await sign(o)));

test('payload bị sửa trả 401', async () => {
  const p = (await sign()).split('.'); p[1] = b64(claims({ sub: 'ke-gian' }));
  await rejected(setup(), p.join('.'));
});
test('ký bằng khóa khác trả 401', async () => rejected(setup(), await sign({}, {}, other)));
test('alg none và HS256 trả 401', async () => {
  await rejected(setup(), b64({ alg: 'none', kid: 'k1' }) + '.' + b64(claims()) + '.');
  await rejected(setup(), await sign({}, { alg: 'HS256' }));
});
test('thiếu header hoặc token hỏng trả 401', async () => {
  const s = setup();
  for (const t of [null, 'abc', 'a.b.c', '..', b64('null') + '.' + b64('null') + '.x']) await rejected(s, t);
  assert.equal(s.fetches, 0);
});
test('kid lạ: tải lại khóa đúng một lần rồi trả 401', async () => {
  const s = setup({ time: Date.now() });
  await s.me(await sign({ exp: sec() + 9 })); s.time += 11_000;
  const token = await sign({}, { kid: 'k2' }, other);
  assert.equal((await s.me(token)).status, 401); assert.equal(s.fetches, 2);
  assert.equal((await s.me(token)).status, 401); assert.equal(s.fetches, 2);
});
test('Google đổi khóa: kid mới được nhận sau khi tải lại', async () => {
  const s = setup({ time: Date.now() });
  await s.me(await sign()); s.time += 11_000; s.keys = [K1, K2];
  assert.equal((await s.me(await sign({}, { kid: 'k2' }, other))).status, 200);
});
test('không tải được khóa của Google trả 503', async () => {
  const s = setup({ fail: true }), r = await s.me(await sign());
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: 'unavailable' });
});
