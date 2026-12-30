import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, setup } from './helpers.js';

const JPEG = [0xff, 0xd8, 0xff, 0xe0], PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], WEBP = [...Buffer.from('RIFF....WEBP')];
const pic = (head = JPEG, size = 2000) => { const b = new Uint8Array(size).map((_, i) => i * 7); b.set(head); return b; };
const letter = o => ({ to: 'Linh', from: 'An', body: '', color: 'cham', ...o });
const send = async (s, parts, { token, ...o } = {}) => {
  const f = new FormData();
  f.append('letter', JSON.stringify(letter(o)));
  for (const [k, v] of parts) typeof v === 'string' ? f.append(k, v) : f.append(k, new Blob([v], { type: 'text/html' }), 'x.html');
  return s.call('POST', '/api/letters', { token: token === undefined ? await sign() : token, body: f });
};
const made = async (s, parts, o) => { const r = await send(s, parts, o); assert.equal(r.status, 201); return (await r.json()).id; };
const view = (s, id, kind, token) => s.call('GET', `/api/letters/${id}/images/${kind}`, { token });

test('thư là ảnh: bóc rồi mới xem được ảnh, đúng từng byte', async () => {
  const s = setup(), photo = pic(JPEG, 700 * 1024), paper = pic(PNG), id = await made(s, [['photo', photo], ['paper', paper]]);
  assert.equal((await view(s, id, 'photo')).status, 404);
  assert.equal((await view(s, id, 'photo', await sign({ sub: 'uid-2' }))).status, 404);
  assert.equal((await view(s, id, 'photo', await sign())).status, 200); // người viết xem trước, chưa tính là đã mở
  assert.ok(!('images' in await (await s.call('GET', '/api/letters/' + id)).json()));
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: '', images: ['paper', 'photo'] });
  const r = await view(s, id, 'photo');
  assert.equal(r.status, 200);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), photo);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await view(s, id, 'paper')).headers.get('content-type'), 'image/png');
  assert.equal((await view(s, id, 'ink')).status, 404);
  assert.equal((await view(s, id, 'gi-do')).status, 404);
});
test('thu hồi rồi thì không ai xem được ảnh', async () => {
  const s = setup(), id = await made(s, [['ink', pic(WEBP)]]);
  await s.call('POST', `/api/letters/${id}/open`);
  assert.equal((await view(s, id, 'ink')).headers.get('content-type'), 'image/webp');
  await s.call('POST', `/api/letters/${id}/revoke`, { token: await sign() });
  assert.equal((await view(s, id, 'ink')).status, 404);
  assert.equal((await view(s, id, 'ink', await sign())).status, 404);
});
test('từ chối ảnh sai, và không lưu gì cả', async () => {
  const s = setup(), html = new TextEncoder().encode('<svg onload=alert(1)>');
  const cases = [
    [[['photo', html]], 415], [[['photo', new Uint8Array(0)]], 415], [[['photo', pic([0x47, 0x49, 0x46, 0x38])]], 415],
    [[['photo', pic(JPEG, 700 * 1024 + 1)]], 413], [[['photo', pic(JPEG, 3e6)]], 413],
    [[['photo', pic()], ['photo', pic()]], 400], [[['photo', pic()], ['ink', pic()]], 400], [[['anh', pic()]], 400], [[['photo', 'chữ']], 400],
    [[['paper', pic()]], 400], // có nền nhưng thư trống
    [[], 400],
  ];
  for (const [parts, status] of cases) assert.equal((await send(s, parts)).status, status, parts.map(p => p[0]).join() + status);
  assert.equal((await send(s, [['photo', pic()]], { token: null })).status, 401);
  assert.equal((await send(s, [['photo', pic()]], { color: 'x' })).status, 400);
  assert.equal((await s.call('POST', '/api/letters', { token: await sign(), body: 'x', headers: { 'Content-Type': 'multipart/form-data; boundary=a' } })).status, 400);
  assert.equal(s.rows('letters').length + s.rows('letter_images').length, 0);
});
test('chữ gõ vẫn đi cùng ảnh nền', async () => {
  const s = setup(), id = await made(s, [['paper', pic()]], { body: 'Chào' });
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: 'Chào', images: ['paper'] });
});
test('hết chỗ chứa ảnh thì thư chữ vẫn gửi được', async () => {
  const s = setup({ store: 5000 });
  await made(s, [['photo', pic()], ['paper', pic()]]);
  const r = await send(s, [['photo', pic()]]);
  assert.equal(r.status, 507);
  assert.deepEqual(await r.json(), { error: 'images_full' });
  assert.equal(s.rows('letters').length, 1);
  assert.equal((await send(s, [], { body: 'Chữ' })).status, 201);
});
test('thư ảnh cũng tính vào 20 thư mỗi ngày', async () => {
  const s = setup();
  for (let i = 0; i < 20; i++) await made(s, [['photo', pic()]]);
  assert.equal((await send(s, [['photo', pic()]])).status, 429);
  assert.equal(s.rows('letter_images').length, 20);
});
test('lưu ảnh lỗi thì lá thư cũng không được lưu', async () => {
  const s = setup();
  s.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_images BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(s, [['photo', pic()]])).status, 503);
  assert.equal(s.rows('letters').length, 0);
});
