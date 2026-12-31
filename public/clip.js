// Đoạn nhạc của người viết. Dùng chung cho trang web và máy chủ.
// Có hai dạng: MP3 cắt thẳng từ tệp gốc (không giảm chất lượng), hoặc WAV nén IMA ADPCM do trang tự nén.
export const MAX_CLIP = 720 * 1024, SECONDS = 45, RATE = 32000;

// ---------- MP3 ----------
const BITS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
// Đọc đầu một khung MPEG Layer III; trả về null nếu không phải
function frame(b, i) {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe6) !== 0xe2) return null;
  const v = b[i + 1] >> 3 & 3, rate = RATES[v]?.[b[i + 2] >> 2 & 3], bits = BITS[v === 3 ? 3 : 2][b[i + 2] >> 4];
  if (!rate || !bits) return null;
  const size = Math.floor((v === 3 ? 144000 : 72000) * bits / rate) + (b[i + 2] >> 1 & 1);
  return { at: i, size, sec: (v === 3 ? 1152 : 576) / rate, rate, v };
}
// Mọi khung nhạc trong tệp, bỏ qua thẻ tên bài và ảnh bìa. Trả về null nếu không phải MP3.
export function frames(b) {
  let i = 0;
  while (b[i] === 0x49 && b[i + 1] === 0x44 && b[i + 2] === 0x33) i += 10 + (b[i + 6] << 21 | b[i + 7] << 14 | b[i + 8] << 7 | b[i + 9]) + (b[i + 5] & 0x10 ? 10 : 0);
  const end = Math.min(b.length, i + 65536);
  for (; i < end; i++) { const f = frame(b, i), g = f && frame(b, i + f.size), h = g && frame(b, i + f.size + g.size); if (h && g.rate === f.rate && h.rate === f.rate) break; }
  if (i >= end) return null;
  const all = [], first = frame(b, i);
  for (let f = first; f && f.rate === first.rate && f.v === first.v && f.at + f.size <= b.length; f = frame(b, f.at + f.size)) all.push(f);
  // khung đầu có thể chỉ chứa thông tin Xing hoặc Info
  const text = String.fromCharCode(...b.subarray(all[0].at + 4, all[0].at + 44));
  if (/Xing|Info/.test(text)) all.shift();
  return all.length ? all : null;
}
export function cutMp3(b, all, from, seconds = SECONDS) {
  const sec = all[0].sec, a = Math.min(all.length - 1, Math.round(from / sec)), z = Math.min(all.length, a + Math.floor(seconds / sec));
  return b.slice(all[a].at, all[z - 1].at + all[z - 1].size);
}

// ---------- WAV nén IMA ADPCM, một kênh, 4 bit mỗi mẫu ----------
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8], BLOCK = 512, PER = (BLOCK - 4) * 2 + 1, HEAD = 60;
const next = (s, n) => {
  const step = STEP[s.i]; let d = step >> 3; if (n & 4) d += step; if (n & 2) d += step >> 1; if (n & 1) d += step >> 2;
  s.v = Math.max(-32768, Math.min(32767, s.v + (n & 8 ? -d : d))); s.i = Math.max(0, Math.min(88, s.i + MOVE[n & 7])); return s.v;
};
export function encode(pcm) {
  const blocks = Math.ceil(pcm.length / PER), out = new Uint8Array(HEAD + blocks * BLOCK), d = new DataView(out.buffer);
  const word = (at, t) => { for (let i = 0; i < 4; i++) out[at + i] = t.charCodeAt(i); };
  word(0, 'RIFF'); d.setUint32(4, out.length - 8, true); word(8, 'WAVE'); word(12, 'fmt '); d.setUint32(16, 20, true);
  d.setUint16(20, 17, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, Math.round(RATE * BLOCK / PER), true);
  d.setUint16(32, BLOCK, true); d.setUint16(34, 4, true); d.setUint16(36, 2, true); d.setUint16(38, PER, true);
  word(40, 'fact'); d.setUint32(44, 4, true); d.setUint32(48, pcm.length, true); word(52, 'data'); d.setUint32(56, blocks * BLOCK, true);
  const s = { v: 0, i: 0 }, at = i => Math.max(-32768, Math.min(32767, Math.round((pcm[i] ?? 0) * 32767)));
  for (let k = 0; k < blocks; k++) {
    let o = HEAD + k * BLOCK, i = k * PER;
    s.v = at(i++); d.setInt16(o, s.v, true); out[o + 2] = s.i; o += 4;
    for (; o < HEAD + (k + 1) * BLOCK; o++) for (const shift of [0, 4]) {
      let diff = at(i++) - s.v, n = 0, step = STEP[s.i]; if (diff < 0) { n = 8; diff = -diff; }
      if (diff >= step) { n |= 4; diff -= step; } step >>= 1; if (diff >= step) { n |= 2; diff -= step; } step >>= 1; if (diff >= step) n |= 1;
      next(s, n); out[o] |= n << shift;
    }
  }
  return out;
}
const isWav = b => {
  if (b.length < HEAD + BLOCK || (b.length - HEAD) % BLOCK) return false;
  const d = new DataView(b.buffer, b.byteOffset, b.length), word = at => String.fromCharCode(...b.subarray(at, at + 4)), blocks = (b.length - HEAD) / BLOCK, n = d.getUint32(48, true);
  if (word(0) + word(8) + word(12) + word(40) + word(52) !== 'RIFFWAVEfmt factdata' || d.getUint32(4, true) !== b.length - 8 || d.getUint32(56, true) !== blocks * BLOCK) return false;
  if (d.getUint32(16, true) !== 20 || d.getUint16(20, true) !== 17 || d.getUint16(22, true) !== 1 || d.getUint32(24, true) !== RATE || d.getUint16(32, true) !== BLOCK || d.getUint16(38, true) !== PER) return false;
  if (n > blocks * PER || n <= (blocks - 1) * PER) return false;
  for (let k = 0; k < blocks; k++) if (b[HEAD + k * BLOCK + 2] > 88) return false;
  return true;
};
export function decode(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.length), out = new Float32Array(d.getUint32(48, true)), s = { v: 0, i: 0 };
  for (let o = HEAD, i = 0; o < b.length; o += BLOCK) {
    s.v = d.getInt16(o, true); s.i = b[o + 2]; if (i < out.length) out[i++] = s.v / 32768;
    for (let j = 4; j < BLOCK; j++) for (const n of [b[o + j] & 15, b[o + j] >> 4]) { next(s, n); if (i < out.length) out[i++] = s.v / 32768; }
  }
  return out;
}
// Loại thật của đoạn nhạc, hoặc null. MP3 phải là các khung nối liền nhau từ byte đầu tới byte cuối.
export function kind(b) {
  if (isWav(b)) return 'audio/wav';
  const first = frame(b, 0); if (!first) return null;
  let i = 0, n = 0;
  for (let f = first; f && f.rate === first.rate && f.v === first.v; f = frame(b, i)) { i += f.size; n++; }
  return i === b.length && n > 9 ? 'audio/mpeg' : null;
}
