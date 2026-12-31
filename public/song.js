// Bộ nén nhạc riêng của Yourmail, tự viết để máy nào cũng gửi và nghe được như nhau.
// Cách làm giống các bộ nén quen thuộc: đổi từng khung sang phổ (MDCT), làm tròn theo mức tai khó nhận ra, rồi mã hóa số học.
// Tệp gồm: 'YMA1', số kênh, 0, số khối (2 byte), số mẫu (4 byte), độ dài từng khối (2 byte mỗi khối), rồi các khối.
// Mỗi khối 32 khung (khoảng 1 giây) giải mã được mà không cần các khối sau, nên vừa tải vừa nghe được.
export const RATE = 32000, MAX_SONG = 2400000, LONGEST = 300;
// Voice: tối đa 60 giây, một kênh, khoảng 32 kbps
export const VOICE = 60, MAX_VOICE = 300000, TALK = 32000;
const N = 1024, SHORT = 128, PER = 32, HEAD = 12;
const EDGE = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 152, 176, 208, 240, 280, 320, 376, 432, 504, 584, 680, 792, 920, 1024], BANDS = EDGE.length - 1;
const FILL = .17, HIGH = 14; // từ dải HIGH (khoảng 2,7 kHz) trở lên, chỗ bị làm tròn về 0 được bù chút nhiễu

// Đọc phần đầu. Trả về null nếu không phải tệp hợp lệ; b có thể mới tải được một phần nếu cho biết size.
export function info(b, size = b.length) {
  if (b.length < HEAD || size > MAX_SONG || b[0] !== 0x59 || b[1] !== 0x4d || b[2] !== 0x41 || b[3] !== 0x31 || b[5]) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.length), channels = b[4], blocks = d.getUint16(6, true), samples = d.getUint32(8, true);
  if (channels < 1 || channels > 2 || !samples || samples > (LONGEST + 1) * RATE || blocks !== Math.ceil((Math.ceil(samples / N) + 1) / PER) || b.length < HEAD + 2 * blocks) return null;
  const at = [HEAD + 2 * blocks];
  for (let i = 0; i < blocks; i++) { const n = d.getUint16(HEAD + 2 * i, true); if (n < 5) return null; at.push(at[i] + n); }
  return at[blocks] === size ? { channels, blocks, samples, at } : null;
}

// ---------- Đổi giữa tiếng và phổ ----------
function dct4(n) {
  const h = n / 2, bits = Math.log2(h), re = new Float64Array(h), im = new Float64Array(h), c = new Float64Array(h), s = new Float64Array(h), wc = new Float64Array(h / 2), ws = new Float64Array(h / 2), rev = new Uint16Array(h), k = Math.sqrt(2 / n);
  for (let i = 0; i < h; i++) { const a = -Math.PI * (4 * i + 1) / (4 * n); c[i] = Math.cos(a); s[i] = Math.sin(a); for (let j = 0; j < bits; j++) if (i >> j & 1) rev[i] |= 1 << (bits - 1 - j); }
  for (let i = 0; i < h / 2; i++) { wc[i] = Math.cos(2 * Math.PI * i / h); ws[i] = -Math.sin(2 * Math.PI * i / h); }
  return u => {
    for (let i = 0; i < h; i++) { const a = u[2 * i], b = u[n - 1 - 2 * i], r = rev[i]; re[r] = a * c[i] - b * s[i]; im[r] = a * s[i] + b * c[i]; }
    for (let m = 1; m < h; m *= 2) for (let i = 0, step = h / 2 / m; i < h; i += 2 * m) for (let j = 0; j < m; j++) {
      const p = i + j, q = p + m, x = wc[j * step], y = ws[j * step], a = re[q] * x - im[q] * y, b = re[q] * y + im[q] * x;
      re[q] = re[p] - a; im[q] = im[p] - b; re[p] += a; im[p] += b;
    }
    for (let i = 0; i < h; i++) { u[2 * i] = (re[i] * c[i] - im[i] * s[i]) * k; u[n - 1 - 2 * i] = -(re[i] * s[i] + im[i] * c[i]) * k; }
  };
}
const slope = n => Float64Array.from({ length: n }, (_, i) => Math.sin(Math.PI / 2 * Math.sin(Math.PI * (i + .5) / (2 * n)) ** 2));
const kit = () => ({ long: dct4(N), short: dct4(SHORT), L: slope(N), S: slope(SHORT), tmp: new Float64Array(2 * N), u: new Float64Array(N), v: new Float64Array(SHORT) });
// Sườn trái của cửa sổ dài; sườn phải là ảnh gương
const edge = (t, i, sharp) => { if (!sharp) return t.L[i]; const j = i - (N - SHORT) / 2; return j < 0 ? 0 : j < SHORT ? t.S[j] : 1; };
const fold = (x, at, n, u) => { const h = n / 2; for (let i = 0; i < h; i++) { u[i] = -x[at + 3 * h - 1 - i] - x[at + 3 * h + i]; u[i + h] = x[at + i] - x[at + n - 1 - i]; } };
function forward(t, x, at, a, me, z, out) { // a, me, z: khung trước, khung này, khung sau có chia nhỏ không
  const y = t.tmp;
  if (!me) {
    for (let i = 0; i < N; i++) { y[i] = (x[at + i] ?? 0) * edge(t, i, a); y[2 * N - 1 - i] = (x[at + 2 * N - 1 - i] ?? 0) * edge(t, i, z); }
    fold(y, 0, N, out); t.long(out); return;
  }
  for (let w = 0; w < 8; w++) {
    const o = at + (N - SHORT) / 2 + w * SHORT;
    for (let i = 0; i < SHORT; i++) { y[i] = (x[o + i] ?? 0) * t.S[i]; y[2 * SHORT - 1 - i] = (x[o + 2 * SHORT - 1 - i] ?? 0) * t.S[i]; }
    fold(y, 0, SHORT, t.v); t.short(t.v); for (let i = 0; i < SHORT; i++) out[i * 8 + w] = t.v[i];
  }
}
// Cộng khung vào mem (2N mẫu); N mẫu đầu là phần đã xong nếu sườn trái khớp với khung trước
function inverse(t, X, a, me, z, mem) {
  const spread = (u, n, at, win) => { const h = n / 2; for (let i = 0; i < h; i++) { mem[at + i] += u[i + h] * win(i, 0); mem[at + n - 1 - i] -= u[i + h] * win(n - 1 - i, 0); mem[at + 3 * h - 1 - i] -= u[i] * win(n - 1 - (h - 1 - i), 1); mem[at + 3 * h + i] -= u[i] * win(n - 1 - (h + i), 1); } };
  if (!me) { t.u.set(X); t.long(t.u); spread(t.u, N, 0, (i, right) => edge(t, i, right ? z : a)); return; }
  for (let w = 0; w < 8; w++) { for (let i = 0; i < SHORT; i++) t.v[i] = X[i * 8 + w]; t.short(t.v); spread(t.v, SHORT, (N - SHORT) / 2 + w * SHORT, i => t.S[i]); }
}

// ---------- Mã hóa số học, xác suất tự học ----------
const CTX = 36, TOP = 14, COEF = CTX * 16, TOTAL = COEF + 400;
class Model { constructor() { this.a = new Uint16Array(TOTAL).fill(32768); this.b = new Uint16Array(TOTAL).fill(32768); } }
class Writer {
  constructor() { this.low = 0; this.range = 0xffffffff; this.cache = 0; this.wait = 1; this.out = []; }
  shift() {
    if (this.low < 0xff000000 || this.low >= 4294967296) { const c = this.low >= 4294967296 ? 1 : 0; let v = this.cache; do { this.out.push(v + c & 255); v = 255; } while (--this.wait); this.cache = this.low >>> 24 & 255; }
    this.wait++; this.low = (this.low & 0xffffff) * 256;
  }
  bit(m, i, v) {
    const a = m.a[i], b = m.b[i], cut = (this.range >>> 12) * Math.min(4064, Math.max(32, a + b >>> 5));
    if (v) { this.low += cut; this.range -= cut; m.a[i] = a - (a >> 4); m.b[i] = b - (b >> 7); } else { this.range = cut; m.a[i] = a + (65535 - a >> 4); m.b[i] = b + (65535 - b >> 7); }
    while (this.range < 16777216) { this.range = this.range * 256; this.shift(); }
    return v;
  }
  raw(v) { this.range = this.range >>> 1; if (v) this.low += this.range; while (this.range < 16777216) { this.range = this.range * 256; this.shift(); } return v; }
  end() { for (let i = 0; i < 5; i++) this.shift(); return this.out; }
}
class Reader {
  constructor(b, from, to) { this.b = b; this.i = from + 1; this.to = to; this.range = 0xffffffff; this.code = 0; for (let i = 0; i < 4; i++) this.code = this.code * 256 + this.next(); }
  next() { return this.i < this.to ? this.b[this.i++] : 0; }
  bit(m, i) {
    const a = m.a[i], b = m.b[i], cut = (this.range >>> 12) * Math.min(4064, Math.max(32, a + b >>> 5)); let v;
    if (this.code >= cut) { v = 1; this.code -= cut; this.range -= cut; m.a[i] = a - (a >> 4); m.b[i] = b - (b >> 7); } else { v = 0; this.range = cut; m.a[i] = a + (65535 - a >> 4); m.b[i] = b + (65535 - b >> 7); }
    while (this.range < 16777216) { this.range *= 256; this.code = this.code * 256 + this.next(); }
    return v;
  }
  raw() { this.range = this.range >>> 1; let v = 0; if (this.code >= this.range) { v = 1; this.code -= this.range; } while (this.range < 16777216) { this.range *= 256; this.code = this.code * 256 + this.next(); } return v; }
}
// Cùng một hàm cho cả ghi và đọc: c là Writer hay Reader, và Writer trả lại đúng giá trị đã ghi
function whole(c, m, at, many, v) { // số không âm: đếm tới many rồi Exp-Golomb
  let n = 0; while (n < many && c.bit(m, at + n, v > n ? 1 : 0)) n++;
  if (n < many) return n;
  let k = 0; const r = v - many + 1; while (k < 15 && c.raw(r >> (k + 1) ? 1 : 0)) k++;
  let x = 1; for (let i = k - 1; i >= 0; i--) x = x * 2 + c.raw(r >> i & 1);
  return x - 1 + many;
}
const near = Uint8Array.from({ length: 256 }, (_, v) => v < 3 ? v : v < 5 ? 3 : v < 9 ? 4 : 5);
// f: {q, s, last}; p: khung trước của cùng kênh
function frame(c, m, f, p, side) {
  const at = COEF + side * 190;
  let last = 0; for (let i = 4, node = 1; i >= 0; i--) { const v = c.bit(m, at + node, f.last >> i & 1); node = node * 2 + v; last = last * 2 + v; }
  f.last = last = Math.min(last, BANDS);
  let lean = 0;
  for (let b = 0; b < last; b++) {
    const guess = p.s[b] + (lean >> 1), d = f.s[b] - guess, zero = c.bit(m, at + 40 + Math.min(2, Math.abs(lean)), d ? 1 : 0); let v = 0;
    if (zero) { const neg = c.bit(m, at + 44 + (lean > 0 ? 1 : lean < 0 ? 2 : 0), d < 0 ? 1 : 0); v = 1 + whole(c, m, at + 50, 20, Math.abs(d) - 1); if (neg) v = -v; }
    f.s[b] = guess + v; lean = f.s[b] - p.s[b];
  }
  for (let b = last; b < BANDS; b++) f.s[b] = p.s[b];
  const q = f.q, o = p.q, end = EDGE[last], base = side ? 0 : 0;
  for (let b = 0; b < last; b++) {
    // dải toàn số 0 chỉ tốn một bit
    if (!c.bit(m, at + 80 + b * 2 + (p.any[b] ? 1 : 0), f.any[b] ? 1 : 0)) { f.any[b] = 0; q.fill(0, EDGE[b], EDGE[b + 1]); continue; }
    f.any[b] = 1;
    for (let i = EDGE[b]; i < EDGE[b + 1]; i++) {
      const l = 2 * (i ? Math.abs(q[i - 1]) : 0) + (i > 1 ? Math.abs(q[i - 2]) : 0), r = (i ? Math.abs(o[i - 1]) : 0) + 2 * Math.abs(o[i]) + (i + 1 < N ? Math.abs(o[i + 1]) : 0);
      const v = whole(c, m, base + (near[Math.min(255, l)] * 6 + near[Math.min(255, r)]) * 16, TOP, Math.abs(q[i]));
      q[i] = v && c.raw(q[i] < 0 ? 1 : 0) ? -v : v;
    }
  }
  q.fill(0, end); f.any.fill(0, last);
}
const blank = () => ({ q: new Int32Array(N), s: new Int32Array(BANDS).fill(-40), any: new Uint8Array(BANDS), last: 0 });
const size = s => 2 ** (s / 4);

// ---------- Nén ----------
const BARK = Array.from({ length: BANDS }, (_, b) => { const f = (EDGE[b] + EDGE[b + 1]) / 2 * RATE / 2 / N; return 13 * Math.atan(.00076 * f) + 3.5 * Math.atan((f / 7500) ** 2); });
const SPREAD = BARK.map(b => BARK.map(j => 10 ** (-(b < j ? 27 * (j - b) : 11 * (b - j)) / 10)));
// Tai nhạy với nhiễu ở tiếng trầm và trung hơn ở tiếng cao
const NEED = BARK.map(b => .05 * 10 ** (Math.max(-5, Math.min(4, (b - 14) * .8)) / 10));
// Chỗ tiếng bật lên đột ngột (trống, gảy đàn) thì chia khung nhỏ để không nghe tiếng rè đi trước
function attacks(x, frames) {
  const out = new Uint8Array(frames + 2), n = Math.floor(x.length / SHORT); let avg = 1e-7, a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    let e = 0; for (let j = i * SHORT; j < (i + 1) * SHORT; j++) { const v = x[j] - 1.6 * a + .7 * b; b = a; a = x[j]; e += v * v; }
    e /= SHORT;
    if (e > 10 * avg && e > 3e-6) { const k = Math.floor((i * SHORT - 448) / N) + 1; if (k >= 0 && k < frames) out[k] = 1; }
    avg = Math.max(1e-7, avg * .75 + e * .25);
  }
  return out;
}
// Tốc độ theo độ dài: đoạn ngắn giữ chất lượng cao, cả bài thì nhẹ hơn
export const speed = sec => Math.min(sec <= 60 ? 128000 : sec <= 120 ? 96000 : 72000, (MAX_SONG - 6000) * 8 / sec * .985);
// parts: một hoặc hai kênh Float32Array ở 32 kHz. Là generator, mỗi lần nhường lại cho biết đã xong bao nhiêu phần.
export function* encode(parts, bps = speed(parts[0].length / RATE)) {
  const len = parts[0].length, frames = Math.ceil(len / N) + 1, blocks = Math.ceil(frames / PER), t = kit();
  let two = parts.length > 1 && bps >= 90000, src = parts;
  if (parts.length > 1) {
    const [l, r] = parts, mid = new Float32Array(len), side = two ? new Float32Array(len) : null; let e = 0, d = 0;
    for (let i = 0; i < len; i++) { mid[i] = (l[i] + r[i]) / 2; const v = (l[i] - r[i]) / 2; if (side) side[i] = v; e += mid[i] ** 2; d += v * v; }
    two = two && d > e * 1e-4; src = two ? [mid, side] : [mid];
  }
  yield .01;
  const sharp = attacks(src[0], frames), wide = bps < 90000 ? BANDS - 1 : BANDS, budget = Math.min(MAX_SONG - 6000 - 2 * blocks, bps * len / RATE / 8);
  const X = src.map(() => new Float64Array(N)), E = src.map(() => new Float64Array(BANDS));
  const block = (k, g) => {
    const c = new Writer(), m = new Model(); let old = src.map(blank), now = src.map(blank);
    for (let f = k * PER; f < Math.min(frames, (k + 1) * PER); f++) {
      c.raw(sharp[f]); let first = null;
      for (let ch = 0; ch < src.length; ch++) {
        forward(t, src[ch], (f - 1) * N, f ? sharp[f - 1] : 0, sharp[f], sharp[f + 1], X[ch]);
        const x = X[ch], e = E[ch], cur = now[ch], thr = new Float64Array(BANDS); let last = 0;
        for (let b = 0; b < BANDS; b++) { let s = 0; for (let i = EDGE[b]; i < EDGE[b + 1]; i++) s += x[i] * x[i]; e[b] = s; }
        for (let b = 0; b < BANDS; b++) { let s = 0; for (let j = 0; j < BANDS; j++) s += e[j] * SPREAD[b][j]; thr[b] = Math.max(s * NEED[b] / (EDGE[b + 1] - EDGE[b]), 2e-9); if (first) thr[b] = Math.max(thr[b], first[b] * .3); }
        if (!ch) first = thr;
        for (let b = 0; b < wide; b++) {
          const w = EDGE[b + 1] - EDGE[b]; let s = Math.round(4 * Math.log2(Math.sqrt(12 * thr[b])) + g), any = 0;
          // giữ nguyên bước cũ nếu gần bằng, đỡ tốn chỗ
          if (f > k * PER && Math.abs(s - old[ch].s[b]) <= 1) s = old[ch].s[b];
          const step = size(s);
          for (let i = EDGE[b]; i < EDGE[b + 1]; i++) { const v = Math.floor(Math.abs(x[i]) / step + .4); if (v) any = 1; cur.q[i] = x[i] < 0 ? -v : v; }
          const rms = Math.sqrt(e[b] / w);
          if (!any) { s = rms > 1e-5 ? Math.min(s, Math.round(4 * Math.log2(rms / FILL))) : -80; if (Math.abs(s - old[ch].s[b]) <= 2 && s > -80) s = old[ch].s[b]; }
          cur.s[b] = Math.max(-80, s); cur.any[b] = any; if (any || rms > 3e-4) last = b + 1;
        }
        cur.last = last; frame(c, m, cur, old[ch], ch);
      }
      [old, now] = [now, old];
    }
    return c.end();
  };
  // Dò độ thô trên vài khối mẫu rải đều, rồi chỉnh dần trong lúc nén thật
  const some = []; for (let i = 0; i < Math.min(12, blocks); i++) some.push(Math.floor((i + .5) * blocks / Math.min(12, blocks)));
  let lo = -14, hi = 30;
  for (let i = 0; i < 6; i++) { const g = (lo + hi) / 2; let n = 0; for (const k of some) n += block(k, g).length; if (n / some.length * blocks > budget) lo = g; else hi = g; yield .02 + .02 * i; }
  for (let more = 0; ; more += 2) {
    const all = []; let used = 0;
    for (let k = 0; k < blocks; k++) {
      const left = (budget - used) / (budget * (1 - k / blocks)), g = hi + more + Math.max(-2, Math.min(6, (1 - left) * 25));
      const b = block(k, g); all.push(b); used += b.length; if (k % 4 === 3) yield .14 + .86 * k / blocks;
    }
    const total = HEAD + 2 * blocks + used; if (total > MAX_SONG && more < 40) continue;
    const out = new Uint8Array(total), d = new DataView(out.buffer); out.set([0x59, 0x4d, 0x41, 0x31, src.length]); d.setUint16(6, blocks, true); d.setUint32(8, len, true);
    let at = HEAD + 2 * blocks; all.forEach((b, i) => { d.setUint16(HEAD + 2 * i, b.length, true); out.set(b, at); at += b.length; });
    return out;
  }
}
// Cắt đoạn, đưa về độ to chung và làm êm hai đầu, để hết đoạn quay lại đầu không bị giật
export function shape(parts, start, sec) {
  const a = Math.round(start * RATE), z = Math.min(parts[0].length, a + Math.round(sec * RATE)), cut = parts.map(p => p.slice(a, z)), n = z - a;
  let top = 1e-4, sum = 1e-6; for (const p of cut) for (let i = 0; i < n; i++) { const v = Math.abs(p[i]); if (v > top) top = v; sum += v * v; }
  const k = Math.min(.7 / top, .14 / Math.sqrt(sum / n / cut.length)), up = Math.min(n >> 2, a ? RATE * .4 : RATE * .01), down = Math.min(n >> 2, z < parts[0].length - RATE ? RATE * 2.5 : RATE * .05);
  for (const p of cut) for (let i = 0; i < n; i++) p[i] *= k * Math.min(1, i / up, (n - i) / down);
  return cut;
}

// ---------- Nghe ----------
// Giải mã lần lượt từng khối; next(b) trả về các kênh trái, phải của khối kế tiếp, hết bài thì quay lại đầu
export function decoder(meta) {
  const t = kit(), { channels, samples, at, blocks } = meta, frames = Math.ceil(samples / N) + 1; let k = 0, mem, held, was;
  const X = new Float64Array(N); let seed = 1;
  const reset = () => { k = 0; mem = Array.from({ length: channels }, () => new Float64Array(3 * N)); held = null; was = 0; };
  reset();
  return {
    get need() { return at[k + 1]; },
    // Khung chỉ dựng được khi biết khung sau có chia nhỏ không, nên luôn giữ lại một khung
    next(b) {
      const c = new Reader(b, at[k], at[k + 1]), m = new Model(), end = Math.min(frames, (k + 1) * PER), out = Array.from({ length: channels }, () => new Float32Array((PER + 1) * N)); let fill = 0;
      let old = Array.from({ length: channels }, blank), now = Array.from({ length: channels }, blank);
      const build = (h, z) => {
        const show = h.f > 0;
        for (let ch = 0; ch < channels; ch++) {
          const y = mem[ch]; inverse(t, h.X[ch], h.a, h.me, z, y);
          if (show) out[ch].set(y.subarray(0, N), fill);
          y.copyWithin(0, N); y.fill(0, 2 * N);
        }
        if (show) fill += N;
      };
      for (let f = k * PER; f < end; f++) {
        const me = c.raw(); if (held) build(held, me);
        const spec = [];
        for (let ch = 0; ch < channels; ch++) {
          const cur = now[ch]; frame(c, m, cur, old[ch], ch); X.fill(0);
          for (let b = 0; b < cur.last; b++) {
            const step = size(Math.max(-80, Math.min(40, cur.s[b]))), r = !cur.any[b] ? FILL * 1.73 : b >= HIGH ? .2 : 0;
            for (let i = EDGE[b]; i < EDGE[b + 1]; i++) { const q = cur.q[i]; if (q) X[i] = (q > 0 ? q + .04 : q - .04) * step; else if (r) { seed = Math.imul(seed, 1664525) + 1013904223 | 0; X[i] = seed / 2147483648 * r * step; } }
          }
          spec.push(X.slice());
        }
        held = { X: spec, a: was, me, f }; was = me; [old, now] = [now, old];
      }
      if (++k === blocks) { build(held, 0); fill = Math.min(fill, 0 + fill - (((frames - 1) * N) - samples)); reset(); }
      if (channels === 2) for (let i = 0; i < fill; i++) { const a = out[0][i], s = out[1][i]; out[0][i] = a + s; out[1][i] = a - s; }
      return out.map(o => o.subarray(0, fill));
    },
  };
}
