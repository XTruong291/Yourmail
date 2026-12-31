import { encode, RATE, TALK } from '../public/song.js';

// Voice tự tạo bằng một nốt đơn
export const press = sec => {
  const job = encode([Float32Array.from({ length: Math.round(RATE * sec) }, (_, i) => .4 * Math.sin(i * .05))], TALK);
  for (let r = job.next(); ; r = job.next()) if (r.done) return r.value;
};
// Gói thư như trang web gửi, cách đóng gói ghi ở src/letters.js
export const pack = (letter, parts, sizes) => {
  const head = Buffer.from(JSON.stringify({ letter, parts: parts.map(([k, b], i) => [k, sizes?.[i] ?? b.length]) })), n = Buffer.alloc(4);
  n.writeUInt32LE(head.length); return new Uint8Array(Buffer.concat([n, head, ...parts.map(p => p[1])]));
};
