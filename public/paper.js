// Mọi hình in trên giấy đều vẽ bằng canvas: mặt trước, lá thư, hoa văn lót, tem, dấu sáp.
const Paper = (() => {
  const HAND = '"Playwrite VN","Segoe Print",cursive';
  const SANS = '"Be Vietnam Pro",system-ui,sans-serif';
  const COLORS = {
    cham: { name: 'Chàm', env: '#1f4f73', ink: '#ffffff', tile: ['#f6efe0', '#1f4f73', '#c4281c', '#e9a51f'] },
    sen: { name: 'Hồng sen', env: '#d9547c', ink: '#ffffff', tile: ['#fff3ee', '#d9547c', '#14606b', '#f0b63c'] },
    nga: { name: 'Trắng', env: '#f7f2e6', ink: '#14303d', tile: ['#d6ecea', '#14606b', '#c4281c', '#ffffff'] },
  };

  // Các lựa chọn trang trí. Mục đầu của mỗi nhóm là mặc định.
  // Phông nền: base là màu nền trang, shadow là màu và độ đậm của bóng đổ, on là màu chữ trên nền.
  const INK = '#14303d';
  const STYLE = {
    paper: {
      gach: { name: 'Gạch bông' }, tron: { name: 'Trơn' }, ke: { name: 'Kẻ dòng' },
      oly: { name: 'Ô ly' }, cu: { name: 'Giấy cũ' }, hoa: { name: 'Hoa' },
    },
    paperColor: {
      kem: { name: 'Kem', base: '#fffdf6' }, trang: { name: 'Trắng', base: '#ffffff' }, hong: { name: 'Hồng', base: '#fdebea' },
      xanh: { name: 'Xanh', base: '#e8f2f8' }, vang: { name: 'Vàng', base: '#f8ebcb' },
    },
    scene: {
      tuong: { name: 'Tường vàng', base: '#f2b430', shadow: ['#7a3f05', .42], on: INK },
      dem: { name: 'Đêm sao', base: '#1a2452', shadow: ['#02061a', .5], on: '#ffffff' },
      bien: { name: 'Biển', base: '#a9dcea', shadow: ['#16505e', .3], on: INK },
      kraft: { name: 'Giấy kraft', base: '#cba572', shadow: ['#4a2c0c', .42], on: INK },
      dao: { name: 'Hoa đào', base: '#fbdcd5', shadow: ['#8a2f3d', .3], on: INK },
      phan: { name: 'Hồng phấn', base: '#f3b9c4', shadow: ['#7d2f42', .32], on: INK },
      troi: { name: 'Xanh trời', base: '#a8d0e6', shadow: ['#1f4a66', .32], on: INK },
      la: { name: 'Xanh lá', base: '#b5d3b0', shadow: ['#2c5230', .32], on: INK },
      'dem-tron': { name: 'Xanh đêm', base: '#1f3552', shadow: ['#050c18', .5], on: '#ffffff' },
    },
  };
  // Số ngẫu nhiên cố định, để hình không nhảy mỗi lần vẽ lại
  const dice = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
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

  function flower(g, x, y, r, col, core, turn = 0) {
    g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      g.rotate(Math.PI * 2 / 5);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * .75, -r * .35, r * .5, -r * 1.05, 0, -r * .88);
      g.bezierCurveTo(-r * .5, -r * 1.05, -r * .75, -r * .35, 0, 0); g.fill();
    }
    g.fillStyle = core; g.beginPath(); g.arc(0, 0, r * .2, 0, 7); g.fill();
    g.restore();
  }

  // Chùm hoa ở góc trên phải; xoay 180 độ thì thành góc dưới trái
  function spray(g) {
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#7fa38a'; g.lineWidth = 5;
    for (const [x, y, u, v] of [[-330, 60, -150, 20], [-70, 330, -20, 150], [-215, 190, -80, 90]]) {
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(u, v, x, y); g.stroke();
    }
    g.fillStyle = '#9dbfa4';
    for (const [x, y, r] of [[-250, 25, .4], [-190, 75, 2.6], [-28, 235, 1.2], [-85, 190, 2.2], [-150, 165, 2.9], [-290, 85, 2.9]]) {
      g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 34, 13, 0, 0, 7); g.fill(); g.restore();
    }
    for (const [x, y, r, c] of [[-70, 62, 66, '#ee9aa9'], [-185, 45, 44, '#f6bfae'], [-52, 178, 46, '#f3b4c0'], [-330, 60, 28, '#ee9aa9'], [-70, 330, 28, '#f6bfae'], [-215, 190, 32, '#f3b4c0'], [-128, 128, 38, '#f8d3a8']])
      flower(g, x, y, r, c, '#d9973f', x);
    g.restore();
  }

  // Nền giấy: mọi thứ nằm dưới chữ. y0, lh: vị trí dòng đầu và khoảng cách dòng của chữ.
  function sheet(g, s, W, H, M, y0, lh) {
    const kind = s.paper;
    g.fillStyle = STYLE.paperColor[s.paperColor].base; g.fillRect(0, 0, W, H);
    const rule = (col, from, to) => {
      g.strokeStyle = col; g.lineWidth = 2;
      for (let y = y0 + lh * .16; y < H - 100; y += lh) { g.beginPath(); g.moveTo(from, y); g.lineTo(to, y); g.stroke(); }
    };
    if (kind === 'gach') {
      const t = tile(COLORS[s.color].tile);
      for (const y of [0, H - 56]) for (let x = 0; x < W; x += 112) g.drawImage(t, 0, 0, 256, 128, x, y, 112, 56);
      rule('#b9d3dc', M, W - M);
    } else if (kind === 'ke') {
      rule('#a9c6df', 0, W);
      g.strokeStyle = '#e79a9a'; g.lineWidth = 3; g.beginPath(); g.moveTo(M - 24, 0); g.lineTo(M - 24, H); g.stroke();
    } else if (kind === 'oly') {
      const c = lh / 4, top = (y0 + lh * .16) % lh - lh, left = (M % lh) - lh;
      for (const [every, col, lw] of [[1, '#e2dff3', 1.5], [4, '#cdc8ea', 3]]) {
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        for (let y = top; y < H; y += c * every) { g.moveTo(0, y); g.lineTo(W, y); }
        for (let x = left; x < W; x += c * every) { g.moveTo(x, 0); g.lineTo(x, H); }
        g.stroke();
      }
    } else if (kind === 'cu') {
      const r = dice(7);
      const blot = (x, y, rad, col) => {
        const k = g.createRadialGradient(x, y, 0, x, y, rad);
        k.addColorStop(0, col); k.addColorStop(1, '#a8743000'); g.fillStyle = k; g.fillRect(0, 0, W, H);
      };
      for (let i = 0; i < 16; i++) blot(r() * W, r() * H, 200 + r() * 420, '#a8743014');
      for (let i = 0; i < 14; i++) { const e = i % 4, t = r(); blot(e < 2 ? e * W : t * W, e < 2 ? t * H : (e - 2) * H, 220 + r() * 260, '#8a552024'); }
      g.fillStyle = '#7a4a1c';
      for (let i = 0; i < 260; i++) { g.globalAlpha = .08 + r() * .2; g.beginPath(); g.arc(r() * W, r() * H, 1 + r() * 2.4, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    } else if (kind === 'hoa') {
      g.save(); g.translate(W, 0); spray(g); g.restore();
      g.save(); g.globalAlpha = .55; g.translate(0, H); g.rotate(Math.PI); spray(g); g.restore();
    }
  }

  function letter(s, k) {
    const W = 1400, H = 1980, M = 120, [c, g] = make(W, H, k), ink = '#1b3a66';
    g.textBaseline = 'alphabetic';
    let size = 60, lines, lh, room;
    do {
      size -= 2; lh = size * 1.95; room = H - 300 - lh * 4;
      g.font = `400 ${size}px ${HAND}`; lines = wrap(g, s.body, W - 2 * M);
    } while (size > 24 && lines.length * lh > room);
    const y0 = 215;
    sheet(g, s, W, H, M, y0, lh);
    g.fillStyle = ink;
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

  // Phông nền vẽ đúng tỉ lệ màn hình (w x h) để trăng, hoa không bị méo
  function backdrop(kind, w, h) {
    if (kind === 'tuong') return wall();
    const [c, g] = make(w, h), r = dice(11), m = Math.min(w, h);
    const sky = (...stops) => {
      const k = g.createLinearGradient(0, 0, 0, h);
      for (const [at, col] of stops) k.addColorStop(at, col);
      g.fillStyle = k; g.fillRect(0, 0, w, h);
    };
    g.fillStyle = STYLE.scene[kind].base; g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * .25, h * .18, 0, w * .25, h * .18, Math.max(w, h));
    glow.addColorStop(0, '#ffffff33'); glow.addColorStop(.5, '#ffffff00'); glow.addColorStop(1, '#00000014');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    if (kind === 'dem') {
      sky([0, '#0c1538'], [.6, '#26336b'], [1, '#54497f']);
      for (let i = 0; i < 190; i++) {
        g.globalAlpha = .35 + r() * .65; g.fillStyle = r() < .2 ? '#ffe3a8' : '#ffffff';
        g.beginPath(); g.arc(r() * w, r() * h * .85, m * (.0008 + r() ** 4 * .0032), 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      const x = w * .8, y = h * .19, R = m * .075, k = g.createRadialGradient(x, y, R * .8, x, y, R * 4);
      k.addColorStop(0, '#ffeebb66'); k.addColorStop(1, '#ffeebb00'); g.fillStyle = k; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffefc2'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.fillStyle = '#ecd59a88';
      for (const [a, b, q] of [[-.3, -.2, .2], [.3, .25, .26], [-.1, .45, .13]]) { g.beginPath(); g.arc(x + a * R, y + b * R, q * R, 0, 7); g.fill(); }
      for (const [col, top, amp, ph] of [['#1d2450', .86, .035, 0], ['#111738', .92, .03, 2]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let i = 0; i <= 40; i++) g.lineTo(i / 40 * w, h * (top - amp * Math.sin(i / 40 * 7 + ph) - amp * .4 * Math.sin(i / 40 * 17 + ph)));
        g.lineTo(w, h); g.fill();
      }
    }
    if (kind === 'bien') {
      const sea = h * .5, sand = h * .77;
      sky([0, '#a9dcea'], [.5, '#fdeed2'], [1, '#fdeed2']);
      const x = w * .74, y = h * .27, k = g.createRadialGradient(x, y, 0, x, y, m * .4);
      k.addColorStop(0, '#fff6d5'); k.addColorStop(.18, '#fff2c4'); k.addColorStop(.22, '#fff2c477'); k.addColorStop(1, '#fff2c400');
      g.fillStyle = k; g.fillRect(0, 0, w, sea);
      const d = g.createLinearGradient(0, sea, 0, sand); d.addColorStop(0, '#3a9fb2'); d.addColorStop(1, '#8dd6d2');
      g.fillStyle = d; g.fillRect(0, sea, w, h);
      g.lineCap = 'round'; g.strokeStyle = '#ffffff';
      for (let i = 0; i < 60; i++) {
        const t = r(), yy = sea + (sand - sea) * t * .92 + 4, len = m * (.03 + t * .12), xx = r() * w;
        g.globalAlpha = .2 + r() * .35; g.lineWidth = m * (.0015 + t * .003);
        g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + len / 2, yy - len * .08, xx + len, yy); g.stroke();
      }
      const shore = (dy, col) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
        for (let i = 0; i <= 40; i++) g.lineTo(i / 40 * w, sand + dy + m * .014 * Math.sin(i / 40 * 9));
        g.lineTo(w, h); g.fill();
      };
      g.globalAlpha = .85; shore(-m * .016, '#ffffff'); g.globalAlpha = 1; shore(0, '#f4dfb4');
      g.fillStyle = '#c79f5c';
      for (let i = 0; i < 260; i++) { g.globalAlpha = .15 + r() * .25; g.beginPath(); g.arc(r() * w, sand + m * .03 + r() * (h - sand), m * .0014, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    if (kind === 'kraft') {
      sky([0, '#d3ae7c'], [1, '#c39a65']);
      for (let i = 0; i < 2600; i++) {
        const x = r() * w, y = r() * h, a = r() * 7, l = m * (.008 + r() * .03);
        g.globalAlpha = .12 + r() * .26; g.strokeStyle = r() < .5 ? '#7d5426' : '#f3d9ae'; g.lineWidth = m * .002;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (kind === 'dao') {
      sky([0, '#fdebe4'], [1, '#f8cdc6']);
      g.lineCap = 'round';
      const pinks = ['#e9708d', '#f08ea3', '#f6abb8'];
      const branch = (x, y, a, len, wide, deep) => {
        const bend = (r() - .5) * .5, u = x + Math.cos(a) * len, v = y + Math.sin(a) * len;
        g.strokeStyle = '#6b4434'; g.lineWidth = wide;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + bend) * len / 2, y + Math.sin(a + bend) * len / 2, u, v); g.stroke();
        if (deep) for (const t of [-.6, .05, .7]) branch(u, v, a + t + (r() - .5) * .3, len * .8, wide * .6, deep - 1);
        for (let i = 0; i < 3; i++) {
          const t = .25 + i * .3 + r() * .15, q = m * (.016 + r() * .026);
          flower(g, x + (u - x) * t + (r() - .5) * q * 3, y + (v - y) * t + (r() - .5) * q * 3, q, pinks[r() * 3 | 0], '#ffd873', r() * 7);
        }
      };
      branch(w + m * .02, h * .06, 2.6, m * .3, m * .018, 2);
      branch(-m * .02, h * .84, -.75, m * .22, m * .014, 2);
      for (let i = 0; i < 26; i++) {
        g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 7); g.globalAlpha = .55; g.fillStyle = pinks[r() * 3 | 0];
        g.beginPath(); g.ellipse(0, 0, m * .013, m * .008, 0, 0, 7); g.fill(); g.restore();
      }
    }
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

  return { COLORS, STYLE, SANS, HAND, noise, tile, front, letter, seal, backdrop, leaves };
})();
