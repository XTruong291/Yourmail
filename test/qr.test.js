import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { matrix } from '../public/qr.js';

const LINK = 'https://yourmail.yourmail.workers.dev/t/mGH0aOfuMyVEClzpvg2VRQ';

// Dấu vân tay này lấy từ mã đã được một bộ đọc độc lập (OpenCV) đọc ra đúng LINK
test('mã QR của một link không đổi so với bản đã quét thử', () => {
  const m = matrix(LINK);
  assert.equal(m.length, 33);
  assert.ok(m.every(r => r.length === 33));
  assert.equal(createHash('sha256').update(m.map(r => r.join('')).join('\n')).digest('hex').slice(0, 16), '7fde2881ea0da1a4');
});
test('mã QR lớn dần theo độ dài link, dài quá thì báo lỗi', () => {
  assert.equal(matrix('a').length, 21);
  assert.equal(matrix('a'.repeat(180)).length, 53);
  assert.throws(() => matrix('a'.repeat(181)), /dài quá/);
});
