import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sign, setup } from './helpers.js';
import { COLORS, FRAMES, STYLE } from '../src/letters.js';

const LETTER = { to: 'Linh', from: 'Minh An', body: 'Mình nhớ bạn.\nVề nhé.', color: 'sen' };
const A = await sign(), B = await sign({ sub: 'uid-2', email: 'b@example.com' });
const send = async (s, o = {}, token = A) => s.call('POST', '/api/letters', { token, body: { ...LETTER, ...o } });
const sent = async (s, ...a) => { const r = await send(s, ...a); assert.equal(r.status, 201); return r.json(); };
const listOf = async (s, token = A) => (await (await s.call('GET', '/api/letters', { token })).json()).letters;

test('gửi thư trả id ngẫu nhiên và link', async () => {
  const s = setup(), a = await sent(s), b = await sent(s);
  assert.match(a.id, /^[A-Za-z0-9_-]{22}$/); assert.notEqual(a.id, b.id);
  assert.equal(a.link, 'https://x.test/t/' + a.id);
  assert.equal(s.rows('letters')[0].body, LETTER.body);
});
test('gửi, xem danh sách, thu hồi đều cần đăng nhập', async () => {
  const s = setup(), { id } = await sent(s);
  for (const [m, p] of [['POST', '/api/letters'], ['GET', '/api/letters'], ['POST', `/api/letters/${id}/revoke`]])
    assert.equal((await s.call(m, p, m === 'POST' ? { body: LETTER } : {})).status, 401);
  assert.equal(s.rows('letters').length, 1);
});
test('phong bì chỉ có tên và màu, không đánh dấu đã mở', async () => {
  const s = setup(), { id } = await sent(s), r = await s.call('GET', '/api/letters/' + id);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await r.json(), { from: 'Minh An', to: 'Linh', color: 'sen', style: null });
  assert.equal(s.rows('letters')[0].opened_at, null);
});
test('danh sách chỉ có thư của mình, mới nhất trước, không có nội dung', async () => {
  const s = setup(); await sent(s, { to: 'Một' }); await sent(s, { to: 'Hai' }); await sent(s, { to: 'Khác' }, B);
  const l = await listOf(s);
  assert.deepEqual(l.map(x => x.to), ['Hai', 'Một']);
  assert.deepEqual(Object.keys(l[0]).sort(), ['created_at', 'id', 'link', 'opened_at', 'status', 'to']);
});
test('mở thư trả nội dung và chỉ ghi giờ mở lần đầu', async () => {
  const s = setup(), { id } = await sent(s), open = o => s.call('POST', `/api/letters/${id}/open`, o);
  assert.deepEqual(await (await open()).json(), { body: LETTER.body });
  s.db.exec('UPDATE letters SET opened_at = 123');
  assert.equal((await open()).status, 200); assert.equal((await open({ token: B })).status, 200);
  assert.equal((await listOf(s))[0].opened_at, 123);
});
test('người viết tự mở không tính là đã mở; token hỏng coi như khách', async () => {
  const s = setup(), { id } = await sent(s), open = token => s.call('POST', `/api/letters/${id}/open`, { token });
  assert.deepEqual(await (await open(A)).json(), { body: LETTER.body });
  assert.equal(s.rows('letters')[0].opened_at, null);
  assert.equal((await open('a.b.c')).status, 200);
  assert.ok(s.rows('letters')[0].opened_at);
});
test('chỉ chủ thư thu hồi được; thư thu hồi và thư không có trả 404 giống nhau', async () => {
  const s = setup(), { id } = await sent(s), revoke = token => s.call('POST', `/api/letters/${id}/revoke`, { token });
  assert.equal((await revoke(B)).status, 404); assert.equal(s.rows('letters')[0].status, 'sent');
  assert.equal((await revoke(A)).status, 200);
  const seen = [];
  for (const x of [id, 'A'.repeat(22)]) for (const [m, p] of [['GET', ''], ['POST', '/open']]) {
    const r = await s.call(m, `/api/letters/${x}${p}`);
    seen.push(r.status + await r.text() + r.headers.get('Cache-Control'));
  }
  assert.deepEqual(new Set(seen), new Set(['404{"error":"not_found"}no-store']));
  assert.equal(s.rows('letters')[0].opened_at, null);
  assert.equal((await listOf(s))[0].status, 'revoked');
});
test('kiểm tra dữ liệu gửi lên', async () => {
  const s = setup();
  const cases = [{ body: '' }, { body: ' \n ' }, { body: 'a'.repeat(901) }, { body: 5 }, { to: 'a'.repeat(29) }, { from: 'a'.repeat(29) }, { to: null }, { color: 'x' }, { color: 'toString' }];
  for (const c of cases) assert.equal((await send(s, c)).status, 400, JSON.stringify(c));
  const raw = (body, headers) => s.call('POST', '/api/letters', { token: A, body, headers });
  assert.equal((await raw('{hỏng')).status, 400); assert.equal((await raw('null')).status, 400);
  assert.equal((await raw(JSON.stringify(LETTER), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await raw(JSON.stringify({ ...LETTER, x: 'a'.repeat(20000) }))).status, 413);
  assert.equal(s.rows('letters').length, 0);
  assert.equal((await send(s, { body: 'ữ'.repeat(900), to: 'a'.repeat(28), from: '' })).status, 201);
});
test('tối đa 20 thư trong 24 giờ, kể cả gửi cùng lúc và thư đã thu hồi', async () => {
  const s = setup();
  const codes = (await Promise.all(Array.from({ length: 30 }, () => send(s)))).map(r => r.status);
  assert.equal(codes.filter(c => c === 201).length, 20); assert.equal(codes.filter(c => c === 429).length, 10);
  s.db.exec("UPDATE letters SET status = 'revoked'"); assert.equal((await send(s)).status, 429);
  assert.equal((await send(s, {}, B)).status, 201);
  s.db.exec('UPDATE letters SET created_at = created_at - 86400001'); assert.equal((await send(s)).status, 201);
});
test('trang /t/ lấy từ tệp tĩnh, có noindex và no-referrer', async () => {
  const asked = [], s = setup({ ASSETS: { fetch: async r => { asked.push(new URL(r.url).pathname); return new Response('<html>', { headers: { 'Referrer-Policy': 'x' } }); } } });
  const r = await s.call('GET', '/t/' + 'A'.repeat(22));
  assert.equal(r.status, 200); assert.deepEqual(asked, ['/letter']);
  assert.equal(r.headers.get('X-Robots-Tag'), 'noindex'); assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(r.headers.get('X-Frame-Options'), 'DENY');
});
test('lưu kiểu thư; chỉ nhận khóa và giá trị có thật', async () => {
  const s = setup(), get = async style => { const { id } = await sent(s, { style }); return (await (await s.call('GET', '/api/letters/' + id)).json()).style; };
  assert.deepEqual(await get({ paper: 'oly', paperColor: 'xanh', scene: 'dem' }), { paper: 'oly', paperColor: 'xanh', scene: 'dem' });
  assert.deepEqual(await get({ scene: 'bien' }), { scene: 'bien' });
  assert.deepEqual(await get({ font: 'mem', size: 'lon', align: 'giua', ink: 'nau', stamp: 'meo', sealColor: 'vang', sealMark: 'chu', deco: 'tet' }), { font: 'mem', size: 'lon', align: 'giua', ink: 'nau', stamp: 'meo', sealColor: 'vang', sealMark: 'chu', deco: 'tet' });
  assert.equal(await get(null), null);
  const n = s.rows('letters').length;
  for (const style of ['dem', ['dem'], 5, { paper: 'x' }, { ink: 'trang' }, { font: 'Arial' }, { size: 60 }, { sealMark: 'A' }, { deco: 1 }, { fall: 'tuyet' }, { burst: 'hoa' }, { reveal: true }, { music: 'nhac' }, { music: ['tet'] }, { music: 'rieng' }, { paper: null }, { scene: 'constructor' }, { scene: ['dem'] }, { la: 1 }, JSON.parse('{"__proto__":"gach"}')])
    assert.equal((await send(s, { style })).status, 400, JSON.stringify(style));
  assert.equal(s.rows('letters').length, n);
});
test('danh sách lựa chọn ở máy chủ khớp với trang web', () => {
  const window = {}, Paper = new Function('window', readFileSync(new URL('../public/paper.js', import.meta.url), 'utf8') + ';return Paper')(window);
  const same = (a, b) => assert.deepEqual(Object.keys(a).sort(), [...b].sort());
  same(Paper.FRAMES, FRAMES); same(Paper.COLORS, COLORS); same(Paper.STYLE, Object.keys(STYLE));
  for (const k in STYLE) same(Paper.STYLE[k], STYLE[k]);
  for (const { name, color, ...style } of Object.values(Paper.PRESETS)) {
    assert.ok(name && COLORS.includes(color)); same({ ...style, music: 0 }, Object.keys(STYLE)); // bộ phối không tự bật nhạc
    for (const k in style) assert.ok(STYLE[k].includes(style[k]), k);
  }
});

test('mọi tệp giao diện cùng một số phiên bản', () => {
  const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
  const v = /data-v="([^"]+)"/.exec(read('index.html'))[1];
  assert.equal(/data-v="([^"]+)"/.exec(read('letter.html'))[1], v);
  // địa chỉ kèm số bản; auth.js thì không, vì send.js nhập nó bằng địa chỉ trần và chỉ được có một bản chạy
  for (const f of ['index.html', 'letter.html']) {
    const named = [...read(f).matchAll(/(?:src|href)="\/?([a-z]+\.(?:js|css))(?:\?v=([^"]+))?"/g)].filter(m => m[1] !== 'auth.js');
    assert.ok(named.length >= 5); for (const [, name, at] of named) assert.equal(at, v, name);
  }
  for (const f of ['paper', 'scene', 'photo', 'music', 'app', 'read']) assert.equal(new RegExp(`built \\?\\?= \\[\\]\\)\\.${f} = '([^']+)'`).exec(read(f + '.js'))[1], v, f);
  assert.ok(!/setTimeout\([^)]*reload/.test(read('index.html') + read('letter.html')));
});

test('nhạc nền: khớp danh sách, đủ to, không vỡ tiếng và nối vòng êm', async () => {
  const window = {}, Music = new Function('window', readFileSync(new URL('../public/music.js', import.meta.url), 'utf8') + ';return Music')(window);
  assert.deepEqual(['khong', 'rieng', ...Object.keys(Music.TUNES)].sort(), [...STYLE.music].sort());
  for (const [k, t] of Object.entries(Music.TUNES)) {
    for (const [at, , long, vol] of t.notes()) assert.ok(at >= 0 && at < t.beats && long > 0 && vol > 0, k);
    const d = await Music.render(k, () => {}), sec = d.length / Music.RATE;
    assert.ok(sec > 15 && sec < 45, k + sec);
    let top = 0, sum = 0, jump = 0;
    for (let i = 0; i < d.length; i++) { top = Math.max(top, Math.abs(d[i])); sum += d[i] ** 2; if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1])); }
    assert.ok(Math.abs(top - .7) < 1e-3 && Math.sqrt(sum / d.length) > .03, k);
    assert.ok(Math.abs(d[0] - d.at(-1)) <= jump, k);
  }
});
