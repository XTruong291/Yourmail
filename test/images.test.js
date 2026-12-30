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

const about = (n, o) => Array.from({ length: n }, () => ({ frame: 'polaroid', caption: 'Hội An', ...o }));
test('ảnh kỷ niệm: đúng thứ tự, khung và lời ghi, chỉ xem được khi thư đã bóc', async () => {
  const s = setup(), a = pic(JPEG, 300 * 1024), b = pic(PNG);
  const memories = [{ frame: 'tim', caption: ' Đà\nLạt ' }, { frame: 'phim', caption: '' }];
  const id = await made(s, [['memory1', b], ['memory0', a]], { body: 'Chào', memories });
  assert.equal((await view(s, id, 'memory0')).status, 404);
  assert.equal((await view(s, id, 'memory0', await sign())).status, 200);
  assert.ok(!('memories' in await (await s.call('GET', '/api/letters/' + id)).json()));
  assert.deepEqual(await (await s.call('POST', `/api/letters/${id}/open`)).json(), { body: 'Chào', memories: [{ frame: 'tim', caption: 'Đà Lạt' }, { frame: 'phim', caption: '' }] });
  assert.deepEqual(new Uint8Array(await (await view(s, id, 'memory0')).arrayBuffer()), a);
  assert.equal((await view(s, id, 'memory1')).headers.get('content-type'), 'image/png');
  for (const k of ['memory2', 'memory3', 'memory']) assert.equal((await view(s, id, k)).status, 404);
  await s.call('POST', `/api/letters/${id}/revoke`, { token: await sign() });
  assert.equal((await view(s, id, 'memory0')).status, 404);
  assert.equal((await view(s, id, 'memory0', await sign())).status, 404);
});
test('từ chối ảnh kỷ niệm sai, và không lưu gì cả', async () => {
  const s = setup(), body = 'Chào', m = i => ['memory' + i, pic()];
  const cases = [
    [[m(0)], about(1, { frame: 'vang' }), 400], [[m(0)], about(1, { frame: undefined }), 400], [[m(0)], about(1, { frame: ['tim'] }), 400],
    [[m(0)], about(1, { caption: 'a'.repeat(61) }), 400], [[m(0)], about(1, { caption: 5 }), 400], [[m(0)], [null], 400], [[m(0)], 'x', 400],
    [[m(0), m(1), m(2), m(3)], about(4), 400], [[m(0), m(1), m(2)], about(4), 400], [[m(0)], undefined, 400], [[], about(1), 400], [[m(1)], about(1), 400], [[m(0), m(0)], about(2), 400],
    [[['memory0', 'chữ']], about(1), 400], [[['memory0', new TextEncoder().encode('<svg>')]], about(1), 415], [[['memory0', pic(JPEG, 300 * 1024 + 1)]], about(1), 413],
  ];
  for (const [parts, memories, status] of cases) assert.equal((await send(s, parts, { body, memories })).status, status, JSON.stringify(memories) + parts.length);
  assert.equal((await send(s, [m(0)], { memories: about(1) })).status, 400); // thư trống
  assert.equal((await s.call('POST', '/api/letters', { token: await sign(), body: letter({ body, memories: about(1) }) })).status, 400);
  assert.equal(s.rows('letters').length + s.rows('letter_memories').length, 0);
  assert.equal((await send(s, [m(0)], { body, memories: about(1, { caption: 'a'.repeat(60) }) })).status, 201);
});
test('ảnh kỷ niệm và ảnh thư dùng chung một trần dung lượng', async () => {
  const s = setup({ store: 7000 });
  await made(s, [['photo', pic()], ['memory0', pic()]], { memories: about(1) });
  await made(s, [['memory0', pic()]], { body: 'Chào', memories: about(1) });
  assert.equal((await send(s, [['memory0', pic()]], { body: 'Chào', memories: about(1) })).status, 507);
  assert.equal((await send(s, [['photo', pic()]])).status, 507);
  assert.equal(s.rows('letters').length, 2);
});
test('đủ mọi loại ảnh ở cỡ lớn nhất vẫn gửi được; lưu hỏng thì không còn gì', async () => {
  const s = setup(), all = [['photo', pic(JPEG, 700 * 1024)], ['paper', pic(JPEG, 700 * 1024)], ...[0, 1, 2].map(i => ['memory' + i, pic(JPEG, 300 * 1024)])];
  await made(s, all, { memories: about(3) });
  s.db.exec("CREATE TRIGGER hong BEFORE INSERT ON letter_memories BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.equal((await send(s, all, { memories: about(3) })).status, 503);
  assert.deepEqual([s.rows('letters').length, s.rows('letter_images').length], [1, 2]);
});
