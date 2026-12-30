import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const db = first => ({ DB: { prepare: () => ({ first }) } });
const call = (path, env, init) => worker.fetch(new Request('https://x.test' + path, init), env);

test('health báo database hoạt động', async () => {
  const r = await call('/api/health', db(async () => ({ 1: 1 })));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, database: true });
});
test('health trả 503 khi database lỗi', async () => {
  const r = await call('/api/health', db(async () => { throw new Error('down'); }));
  assert.equal(r.status, 503);
});
test('đường dẫn lạ trả 404, sai phương thức trả 405', async () => {
  assert.equal((await call('/api/khong-co', {})).status, 404);
  assert.equal((await call('/api/health', {}, { method: 'POST' })).status, 405);
});
