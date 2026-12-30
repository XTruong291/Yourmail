// Mọi hình in trên giấy đều vẽ bằng canvas: mặt trước, lá thư, hoa văn lót, tem, dấu sáp.
const Paper = (() => {
  const HAND = '"Playwrite VN","Segoe Print",cursive';
  const SANS = '"Be Vietnam Pro",system-ui,sans-serif';
  const COLORS = {
    cham: { name: 'Chàm', env: '#1f4f73', ink: '#ffffff', tile: ['#f6efe0', '#1f4f73', '#c4281c', '#e9a51f'] },
    sen: { name: 'Hồng sen', env: '#d9547c', ink: '#ffffff', tile: ['#fff3ee', '#d9547c', '#14606b', '#f0b63c'] },
    nga: { name: 'Trắng', env: '#f7f2e6', ink: '#14303d', tile: ['#d6ecea', '#14606b', '#c4281c', '#ffffff'] },
  };

  // k: số lần phóng độ phân giải, tọa độ vẽ không đổi
  const make = (w, h, k = 1) => {
    const c = document.createElement('canvas');
    c.width = w * k; c.height = h * k;
    const g = c.getContext('2d');
    if (k !== 1) g.scale(k, k);
    return [c, g];
  };

  function wrap(g, text, width) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        // từ dài hơn cả dòng thì cắt theo ký tự
        while (g.measureText(word).width > width) {
          let n = word.length - 1;
          while (n > 1 && g.measureText(word.slice(0, n)).width > width) n--;
          if (line) { out.push(line); line = ''; }
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        const next = line ? line + ' ' + word : word;
        if (line && g.measureText(next).width > width) { out.push(line); line = word; } else line = next;
      }
      out.push(line);
    }
    return out;
  }

  function fitText(g, text, size, width) {
    g.font = `400 ${size}px ${HAND}`;
    while (size > 18 && g.measureText(text).width > width) g.font = `400 ${--size}px ${HAND}`;
  }

  function noise() {
    const [c, g] = make(256, 256), d = g.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 110 + Math.random() * 90; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  // Một viên gạch bông, lặp kín được theo cả hai chiều
  function tile(pal) {
    const S = 256, [c, g] = make(S, S), [bg, a, b, d] = pal;
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const petal = (x, y, r, len, w, col) => {
      g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = col;
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(w, len * .5, 0, len); g.quadraticCurveTo(-w, len * .5, 0, 0);
      g.fill(); g.restore();
    };
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) {
      g.fillStyle = a; g.beginPath(); g.arc(x, y, 92, 0, 7); g.fill();
      g.fillStyle = bg; g.beginPath(); g.arc(x, y, 74, 0, 7); g.fill();
      for (let i = 0; i < 8; i++) petal(x, y, i * Math.PI / 4, 66, 20, i % 2 ? d : b);
    }
    for (let i = 0; i < 4; i++) petal(S / 2, S / 2, i * Math.PI / 2, 122, 44, a);
    for (let i = 0; i < 4; i++) petal(S / 2, S / 2, i * Math.PI / 2 + Math.PI / 4, 62, 30, b);
    g.fillStyle = d; g.beginPath(); g.arc(S / 2, S / 2, 17, 0, 7); g.fill();
    return c;
  }

  function stamp(g, x, y, w, h) {
    g.save(); g.translate(x, y); g.rotate(.025);
    g.shadowColor = '#0005'; g.shadowBlur = 8; g.shadowOffsetY = 3;
    g.fillStyle = '#fffdf6';
    const r = 7, nx = 12, ny = Math.round(nx * h / w);
    g.beginPath(); g.rect(0, 0, w, h);
    const hole = (px, py) => { g.moveTo(px + r, py); g.arc(px, py, r, 0, Math.PI * 2, true); };
    for (let i = 0; i <= nx; i++) { hole(i * w / nx, 0); hole(i * w / nx, h); }
    for (let i = 1; i < ny; i++) { hole(0, i * h / ny); hole(w, i * h / ny); }
    g.fill(); g.shadowColor = 'transparent';
    const m = 20, W = w - 2 * m, H = h - 2 * m;
    g.translate(m, m); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f7c64a'); sky.addColorStop(1, '#f58f5c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c4281c'; g.beginPath(); g.arc(W * .66, H * .36, W * .2, 0, 7); g.fill();
    const hill = (col, pts) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
      g.lineTo(0, pts[0] * H);
      for (let i = 1; i < pts.length; i += 2) g.quadraticCurveTo(W * (i / (pts.length - 1)), pts[i] * H, W * ((i + 1) / (pts.length - 1)), pts[i + 1] * H);
      g.lineTo(W, H); g.fill();
    };
    hill('#3e8c8f', [.55, .3, .56, .68, .58]);
    hill('#1b5a6b', [.72, .62, .68, .38, .66]);
    g.fillStyle = '#e9f1e4'; g.fillRect(0, H * .72, W, H);
    g.fillStyle = '#14303d';
    g.beginPath(); g.moveTo(W * .22, H * .78); g.quadraticCurveTo(W * .45, H * .88, W * .7, H * .77);
    g.quadraticCurveTo(W * .46, H * .97, W * .22, H * .78); g.fill();
    g.fillStyle = '#c4281c';
    g.beginPath(); g.moveTo(W * .46, H * .46); g.quadraticCurveTo(W * .7, H * .62, W * .62, H * .77); g.lineTo(W * .45, H * .8); g.fill();
    g.restore();
  }

  function postmark(g, x, y, col) {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    g.save(); g.translate(x, y); g.rotate(-.18);
    g.strokeStyle = g.fillStyle = col; g.globalAlpha = .75; g.lineWidth = 5;
    for (const r of [92, 62]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 25px ${SANS}`;
    g.fillText(`${p(d.getDate())}.${p(d.getMonth() + 1)}`, 0, -11); g.fillText(d.getFullYear(), 0, 16);
    g.font = `700 19px ${SANS}`;
    [...'YOURMAIL'].forEach((ch, i) => { g.save(); g.rotate((i - 3.5) * .3); g.fillText(ch, 0, -76); g.restore(); });
    g.beginPath();
    for (let j = -2; j <= 2; j++) {
      g.moveTo(98, j * 24);
      for (let k = 0; k < 4; k++) g.bezierCurveTo(118 + k * 60, j * 24 - 18, 138 + k * 60, j * 24 + 18, 158 + k * 60, j * 24);
    }
    g.stroke(); g.restore();
  }

  function front(s, k) {
    const W = 1536, H = 1047, [c, g] = make(W, H, k), p = COLORS[s.color];
    g.fillStyle = p.env; g.fillRect(0, 0, W, H);
    g.fillStyle = p.ink; g.textBaseline = 'alphabetic';
    g.font = `600 30px ${SANS}`; g.globalAlpha = .85; g.fillText('Người gửi', 90, 120); g.fillText('Người nhận', 620, 600); g.globalAlpha = 1;
    fitText(g, s.from, 50, 700); g.fillText(s.from, 90, 205);
    fitText(g, s.to, 88, 800); g.fillText(s.to, 620, 735);
    g.globalAlpha = .5; g.fillRect(620, 790, 800, 3); g.fillRect(620, 890, 520, 3); g.globalAlpha = 1;
    stamp(g, W - 310, 70, 230, 290);
    postmark(g, W - 420, 300, s.color === 'nga' ? '#14303d' : '#ffffff');
    return c;
  }

  function letter(s, k) {
    const W = 1400, H = 1980, M = 120, [c, g] = make(W, H, k), ink = '#1b3a66';
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H);
    // dải gạch bông ở đầu và cuối trang
    const t = tile(COLORS[s.color].tile);
    for (const y of [0, H - 56]) for (let x = 0; x < W; x += 112) g.drawImage(t, 0, 0, 256, 128, x, y, 112, 56);
    g.fillStyle = ink; g.textBaseline = 'alphabetic';
    let size = 60, lines, lh, room;
    do {
      size -= 2; lh = size * 1.95; room = H - 300 - lh * 4;
      g.font = `400 ${size}px ${HAND}`; lines = wrap(g, s.body, W - 2 * M);
    } while (size > 24 && lines.length * lh > room);
    g.strokeStyle = '#b9d3dc'; g.lineWidth = 2;
    const y0 = 215;
    for (let y = y0 + lh * .16; y < H - 100; y += lh) { g.beginPath(); g.moveTo(M, y); g.lineTo(W - M, y); g.stroke(); }
    fitText(g, `Gửi ${s.to},`, size * 1.12, W - 2 * M); g.fillText(`Gửi ${s.to},`, M, y0);
    g.font = `400 ${size}px ${HAND}`;
    const max = Math.floor(room / lh);
    lines.slice(0, max).forEach((l, i) => g.fillText(i === max - 1 && lines.length > max ? l + '…' : l, M, y0 + lh * (i + 2)));
    g.textAlign = 'right'; fitText(g, s.from, size * 1.12, 700);
    g.fillText(s.from, W - M, y0 + lh * (Math.min(lines.length, max) + 3));
    // nếp gấp
    for (const y of [H / 3, H * 2 / 3]) {
      const k = g.createLinearGradient(0, y - 34, 0, y + 34);
      k.addColorStop(0, '#0000'); k.addColorStop(.49, '#5a4a2a26'); k.addColorStop(.51, '#ffffffaa'); k.addColorStop(1, '#fff0');
      g.fillStyle = k; g.fillRect(0, y - 34, W, 68);
    }
    return c;
  }

  // Bản đồ độ nổi của dấu sáp: vành tròn và bông hoa
  function seal() {
    const S = 512, [c, g] = make(S, S);
    g.fillStyle = '#777'; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2); g.shadowBlur = 9;
    const disc = (r, col) => { g.fillStyle = g.shadowColor = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    disc(182, '#ddd'); disc(164, '#333');
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate(i * Math.PI / 4); g.fillStyle = g.shadowColor = i % 2 ? '#999' : '#eee';
      const l = i % 2 ? 112 : 142, w = i % 2 ? 40 : 52;
      g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(w, -l * .6, 0, -l); g.quadraticCurveTo(-w, -l * .6, 0, -20); g.fill(); g.restore();
    }
    disc(24, '#fff');
    return c;
  }

  function wall() {
    const S = 512, [c, g] = make(S, S), k = g.createRadialGradient(130, 90, 20, 200, 200, 520);
    k.addColorStop(0, '#fbc74e'); k.addColorStop(.5, '#f2b430'); k.addColorStop(1, '#dc9420');
    g.fillStyle = k; g.fillRect(0, 0, S, S);
    const d = g.getImageData(0, 0, S, S);
    for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 7; for (let j = 0; j < 3; j++) d.data[i + j] += n; }
    g.putImageData(d, 0, 0);
    return c;
  }

  // Bóng tàu lá in lên tường. Vẽ nhỏ rồi phóng to nên tự mềm, không cần filter.
  function leaves() {
    const [c, g] = make(160, 160);
    g.fillStyle = '#8a4a08';
    const frond = (x, y, r, L) => {
      g.save(); g.translate(x, y); g.rotate(r);
      for (let i = 0; i < 15; i++) for (const s of [-1, 1]) {
        const t = i / 15, l = L * .55 * Math.sin(Math.PI * (.22 + t * .72));
        g.save(); g.translate(t * L, 0); g.rotate(s * (1.15 - t * .6));
        g.beginPath(); g.moveTo(0, -1); g.quadraticCurveTo(l * .5, -4, l, 0); g.quadraticCurveTo(l * .5, 4, 0, 1); g.fill(); g.restore();
      }
      g.fillRect(0, -1, L, 2); g.restore();
    };
    frond(158, 4, 2.5, 140); frond(160, 40, 2.95, 110); frond(120, 0, 1.9, 92);
    return c;
  }

  return { COLORS, SANS, HAND, noise, tile, front, letter, seal, wall, leaves };
})();
