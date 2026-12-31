// Mã QR tự tạo ngay trên máy người viết, link lá thư không gửi đi đâu cả. Theo chuẩn ISO/IEC 18004:
// kiểu byte, mức sửa lỗi M (mờ hay che khoảng 15% vẫn đọc được), cỡ 1 tới 9, đủ cho link dài 180 byte.
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5], TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function ecc(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const next = Array(gen.length + 1).fill(0); gen.forEach((g, k) => { next[k] ^= g; next[k + 1] ^= times(g, EXP[i]); }); gen = next; }
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) gen.forEach((g, k) => { rest[i + k] ^= times(g, f); }); }
  return rest.slice(data.length);
}
function codewords(bytes) {
  const v = TOTAL.findIndex((t, i) => t - ECC[i] * BLOCKS[i] >= bytes.length + 2);
  if (v < 0) throw new Error('Link dài quá nên không tạo được mã QR.');
  const room = TOTAL[v] - ECC[v] * BLOCKS[v], bits = [0, 1, 0, 0], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(bytes.length, 8); for (const b of bytes) put(b, 8);
  put(0, 4); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
  // chia khối, khối ngắn trước, rồi xếp xen kẽ
  const n = BLOCKS[v], short = Math.floor(room / n), long = room % n, parts = []; let at = 0;
  for (let i = 0; i < n; i++) { const size = short + (i >= n - long ? 1 : 0); parts.push(data.slice(at, at += size)); }
  const checks = parts.map(p => ecc(p, ECC[v])), out = [];
  for (let i = 0; i <= short; i++) for (const p of parts) if (i < p.length) out.push(p[i]);
  for (let i = 0; i < ECC[v]; i++) for (const c of checks) out.push(c[i]);
  return [v + 1, out];
}
const MASKS = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2,
  (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
const check = (value, poly, len) => { let x = value << len; for (let i = 31 - Math.clz32(x); i >= len; i = 31 - Math.clz32(x)) x ^= poly << i - len; return value << len | x; };

// Trả về các hàng ô, 1 là ô đậm
export function matrix(text) {
  const [v, words] = codewords(new TextEncoder().encode(text)), n = 17 + 4 * v;
  const grid = Array.from({ length: n }, () => Array(n).fill(0)), fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) { grid[r][c] = on ? 1 : 0; fixed[r][c] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [r, c] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(r + y, c + x, d !== 2 && d !== 4); }
  // cỡ 2 tới 6 có một ô định vị nhỏ, cỡ 7 tới 9 có sáu
  const line = v === 1 ? [] : v < 7 ? [6, n - 7] : [6, (n - 1) / 2, n - 7];
  for (const r of line) for (const c of line) {
    if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  const format = mask => {
    const f = check(mask, 0x537, 10) ^ 0x5412, bit = i => f >> i & 1; // hai bit đầu 00 là mức M
    for (let i = 0; i < 6; i++) set(i, 8, bit(i));
    set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8));
    for (let i = 9; i < 15; i++) set(8, 14 - i, bit(i));
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) set(n - 15 + i, 8, bit(i));
    set(n - 8, 8, 1);
  };
  format(0);
  if (v >= 7) { const f = check(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3), on = f >> i & 1; set(b, a, on); set(a, b, on); } }
  let k = 0, up = true;
  for (let c = n - 1; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) for (const x of [c, c - 1]) { const r = up ? n - 1 - i : i; if (!fixed[r][x]) { grid[r][x] = k < words.length * 8 ? words[k >> 3] >> 7 - (k & 7) & 1 : 0; k++; } }
  }
  const flip = mask => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!fixed[r][c] && !MASKS[mask](r, c)) grid[r][c] ^= 1; };
  // chọn kiểu mặt nạ dễ đọc nhất theo cách chấm điểm của chuẩn
  const score = () => {
    let s = 0, dark = 0;
    for (const at of [(a, b) => grid[a][b], (a, b) => grid[b][a]]) for (let a = 0; a < n; a++) {
      let run = 0, last = -1, row = '';
      for (let b = 0; b < n; b++) { const x = at(a, b); row += x; if (x === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { last = x; run = 1; } }
      for (const p of ['10111010000', '00001011101']) for (let i = row.indexOf(p); i >= 0; i = row.indexOf(p, i + 1)) s += 40;
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += grid[r][c]; if (r && c && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) s += 3; }
    return s + 10 * Math.floor(Math.abs(dark * 20 / (n * n) - 10));
  };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const s = score(); if (s < low) { low = s; best = m; } flip(m); }
  flip(best); format(best);
  return grid;
}

// ---------- Tấm thiệp mã QR ----------
const W = 1200, H = 1500, INK = '#14232b';
// about: {link, to, color, sealColor, font}. Mã luôn đen trên nền trắng, chừa lề 4 ô, không hình nào đè lên.
export function card(kind, about, Paper) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  const env = Paper.COLORS[about.color].env, wax = Paper.STYLE.sealColor[about.sealColor].base, cells = matrix(about.link), all = cells.length + 8;
  const code = (x, y, size) => {
    const u = Math.floor(size / all), full = u * all, a = Math.round(x - full / 2), b = Math.round(y - full / 2);
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(a - 14, b - 14, full + 28, full + 28, 18); g.fill();
    g.fillStyle = INK; cells.forEach((row, r) => row.forEach((on, k) => { if (on) g.fillRect(a + (k + 4) * u, b + (r + 4) * u, u, u); }));
  };
  const words = (y, col) => {
    let size = 92; const text = 'Gửi ' + about.to;
    // y là giữa dòng tên; chữ viết tay cao thấp khác nhau nên canh theo nét chữ thật
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; let m;
    do { size -= 2; g.font = Paper.hand({ font: about.font }, size); m = g.measureText(text); } while (size > 30 && (m.width > W - 220 || m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 128));
    g.fillText(text, W / 2, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    g.font = `600 44px ${Paper.SANS}`; g.fillText('Quét để mở thư', W / 2, y + 128);
  };
  if (kind === 'phong') {
    g.fillStyle = env; g.fillRect(0, 0, W, H);
    // nắp phong bì ở trên, dấu sáp ở mũi nắp
    g.save(); g.shadowColor = '#00000055'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = env; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W / 2, 250); g.fill(); g.restore();
    g.fillStyle = '#ffffff1f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W / 2, 250); g.fill();
    g.fillStyle = wax; g.beginPath(); g.arc(W / 2, 222, 64, 0, 7); g.fill(); g.strokeStyle = '#00000030'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, 222, 46, 0, 7); g.stroke();
    code(W / 2, 710, 780);
    g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(70, 1180, W - 140, 260, 18); g.fill(); words(1272, INK);
  } else if (kind === 'tim') {
    g.fillStyle = '#fdf0ea'; g.fillRect(0, 0, W, H); g.fillStyle = wax;
    g.beginPath(); g.moveTo(600, 1200); g.bezierCurveTo(-60, 820, -40, 60, 330, 60); g.bezierCurveTo(470, 60, 560, 130, 600, 220); g.bezierCurveTo(640, 130, 730, 60, 870, 60); g.bezierCurveTo(1240, 60, 1260, 820, 600, 1200); g.fill();
    code(W / 2, 580, 640); words(1290, INK);
  } else {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.strokeStyle = env; g.lineWidth = 14; g.beginPath(); g.roundRect(40, 40, W - 80, H - 80, 28); g.stroke();
    code(W / 2, 620, 960); words(1230, INK);
  }
  return c;
}
