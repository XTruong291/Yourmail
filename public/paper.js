(window.built ??= []).paper = '2.14.2';
// Mọi hình in trên giấy đều vẽ bằng canvas: mặt trước, lá thư, hoa văn lót, tem, dấu sáp.
const Paper = (() => {
  const SANS = '"Be Vietnam Pro",system-ui,sans-serif';
  const COLORS = {
    cham: { name: 'Chàm', env: '#1f4f73', ink: '#ffffff', tile: ['#f6efe0', '#1f4f73', '#c4281c', '#e9a51f'] },
    sen: { name: 'Hồng sen', env: '#d9547c', ink: '#ffffff', tile: ['#fff3ee', '#d9547c', '#14606b', '#f0b63c'] },
    nga: { name: 'Trắng', env: '#f7f2e6', ink: '#14303d', tile: ['#d6ecea', '#14606b', '#c4281c', '#ffffff'] },
    do: { name: 'Đỏ', env: '#a9261f', ink: '#ffffff', tile: ['#fff1d8', '#a9261f', '#1f6b4f', '#e9a51f'] },
    luc: { name: 'Lục', env: '#2f6650', ink: '#ffffff', tile: ['#f4efdc', '#2f6650', '#c4543c', '#e9b54a'] },
    oai: { name: 'Oải hương', env: '#b7a6d9', ink: '#14303d', tile: ['#f7f3fc', '#7a62ab', '#c9557c', '#efc25c'] },
    kraft: { name: 'Kraft', env: '#c89f68', ink: '#14303d', tile: ['#f8ecd6', '#8a5a2b', '#1f6b6b', '#c4543c'] },
    den: { name: 'Đen', env: '#2a2b31', ink: '#ffffff', tile: ['#f3eee2', '#2a2b31', '#a9261f', '#d9a53a'] },
  };

  // Các lựa chọn trang trí. Mục đầu của mỗi nhóm là mặc định.
  // Phông nền: base là màu nền trang, shadow là màu và độ đậm của bóng đổ, on là màu chữ trên nền.
  const INK = '#14303d';
  const STYLE = {
    // scale: chỉnh cỡ để các kiểu chữ trông to ngang nhau
    font: {
      thanh: { name: 'Nét thanh', base: 'Playwrite VN', scale: 1 }, mem: { name: 'Mềm mại', base: 'Dancing Script', scale: 1.4 },
      but: { name: 'Bút bi', base: 'Patrick Hand', scale: 1.36 }, tron: { name: 'Tròn trịa', base: 'Mali', scale: 1.12 },
      net: { name: 'Hồn nhiên', base: 'Pangolin', scale: 1.24 }, co: { name: 'Bút lông', base: 'Charm', scale: 1.32 },
      tho: { name: 'Phóng khoáng', base: 'Sriracha', scale: 1.22 },
    },
    size: { vua: { name: 'Vừa', base: 60 }, nho: { name: 'Nhỏ', base: 48 }, lon: { name: 'Lớn', base: 78 } },
    align: { trai: { name: 'Căn trái' }, giua: { name: 'Căn giữa' } },
    paper: {
      gach: { name: 'Gạch bông' }, tron: { name: 'Trơn' }, ke: { name: 'Kẻ dòng' },
      oly: { name: 'Ô ly' }, cu: { name: 'Giấy cũ' }, hoa: { name: 'Hoa' },
    },
    paperColor: {
      kem: { name: 'Kem', base: '#fffdf6' }, trang: { name: 'Trắng', base: '#ffffff' }, hong: { name: 'Hồng', base: '#fdebea' },
      xanh: { name: 'Xanh', base: '#d8eaf7' }, vang: { name: 'Vàng', base: '#f8ebcb' },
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
    ink: {
      xanh: { name: 'Xanh mực', base: '#1b3a66' }, den: { name: 'Đen', base: '#1d1d22' }, reu: { name: 'Lục đậm', base: '#1b4632' },
      man: { name: 'Đỏ mận', base: '#6e1a2d' }, tia: { name: 'Tím', base: '#47286c' }, nau: { name: 'Nâu', base: '#4f2d17' },
    },
    stamp: {
      thuyen: { name: 'Thuyền' }, sen: { name: 'Hoa sen' }, den: { name: 'Đèn lồng' }, non: { name: 'Nón lá' }, dao: { name: 'Hoa đào' },
      tet: { name: 'Bánh chưng' }, tim: { name: 'Trái tim' }, banh: { name: 'Bánh kem' }, meo: { name: 'Mèo' },
    },
    sealColor: {
      do: { name: 'Đỏ', base: '#b81f16' }, vang: { name: 'Vàng đồng', base: '#c08a2a' }, hong: { name: 'Hồng', base: '#d0587a' },
      luc: { name: 'Lục', base: '#1f6b50' }, cham: { name: 'Chàm', base: '#1f4570' }, den: { name: 'Đen', base: '#26262b' },
    },
    sealMark: { hoa: { name: 'Hoa' }, tim: { name: 'Trái tim' }, sao: { name: 'Ngôi sao' }, trang: { name: 'Trăng' }, chu: { name: 'Chữ cái' } },
    deco: {
      khong: { name: 'Không dán' }, tim: { name: 'Trái tim' }, sao: { name: 'Trăng sao' },
      sen: { name: 'Hoa sen' }, tet: { name: 'Tết' }, tiec: { name: 'Sinh nhật' },
    },
    // Hiệu ứng lúc mở thư, mặc định đều tắt
    fall: { khong: { name: 'Không' }, hoa: { name: 'Cánh hoa' }, tim: { name: 'Trái tim' }, tet: { name: 'Hoa mai, hoa đào' } },
    burst: { khong: { name: 'Không' }, giay: { name: 'Pháo giấy' } },
    reveal: { ngay: { name: 'Hiện ngay' }, dan: { name: 'Hiện dần' } },
    music: { khong: { name: 'Không' }, piano: { name: 'Piano nhẹ' }, dan: { name: 'Đàn guitar' }, hop: { name: 'Hộp nhạc' }, tet: { name: 'Ngày xuân' }, sinh: { name: 'Sinh nhật' }, rieng: { name: 'Nhạc của bạn' } },
  };
  const DEFAULTS = Object.fromEntries(Object.entries(STYLE).map(([k, all]) => [k, Object.keys(all)[0]]));
  // Bộ phối sẵn: bấm một lần là đổi hết
  const PRESETS = {
    tet: { name: 'Tết', color: 'do', paper: 'tron', paperColor: 'vang', font: 'co', size: 'vua', align: 'trai', ink: 'man', scene: 'dao', stamp: 'tet', sealColor: 'vang', sealMark: 'hoa', deco: 'tet', fall: 'tet', burst: 'khong', reveal: 'ngay' },
    tiec: { name: 'Sinh nhật', color: 'nga', paper: 'ke', paperColor: 'trang', font: 'net', size: 'vua', align: 'trai', ink: 'xanh', scene: 'troi', stamp: 'banh', sealColor: 'hong', sealMark: 'sao', deco: 'tiec', fall: 'khong', burst: 'giay', reveal: 'ngay' },
    yeu: { name: 'Tình yêu', color: 'sen', paper: 'tron', paperColor: 'hong', font: 'mem', size: 'vua', align: 'trai', ink: 'man', scene: 'dem', stamp: 'tim', sealColor: 'do', sealMark: 'tim', deco: 'tim', fall: 'tim', burst: 'khong', reveal: 'dan' },
    camon: { name: 'Cảm ơn', color: 'luc', paper: 'tron', paperColor: 'kem', font: 'thanh', size: 'vua', align: 'trai', ink: 'reu', scene: 'kraft', stamp: 'sen', sealColor: 'vang', sealMark: 'hoa', deco: 'sen', fall: 'khong', burst: 'khong', reveal: 'dan' },
    diu: { name: 'Hồng dịu', color: 'sen', paper: 'hoa', paperColor: 'hong', font: 'mem', size: 'vua', align: 'giua', ink: 'man', scene: 'phan', stamp: 'dao', sealColor: 'hong', sealMark: 'hoa', deco: 'khong', fall: 'hoa', burst: 'khong', reveal: 'dan' },
    dau: { name: 'Như ban đầu', color: 'cham', ...DEFAULTS },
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

  // Phông viết tay theo cỡ chung; chưa tải được thì dùng phông dự phòng của máy
  const hand = (s, size) => { const f = STYLE.font[s.font]; return `400 ${size * f.scale}px "${f.base}","Segoe Print",cursive`; };
  function fitText(g, s, text, size, width) {
    g.font = hand(s, size);
    while (size > 18 && g.measureText(text).width > width) g.font = hand(s, --size);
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

  // Hình nhỏ dùng cho tem và hình dán, vẽ quanh gốc tọa độ, bán kính khoảng 1
  const heart = g => { g.beginPath(); g.moveTo(0, .92); g.bezierCurveTo(-1.45, -.02, -.8, -1.12, 0, -.42); g.bezierCurveTo(.8, -1.12, 1.45, -.02, 0, .92); };
  const star = (g, inner = .5) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? inner : 1; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    g.closePath();
  };
  const oval = (g, x, y, a, b, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const box = (g, x, y, w, h, q) => { g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
  const ICONS = {
    tim(g, col = '#d8344f') {
      g.fillStyle = col; heart(g); g.fill();
      g.fillStyle = '#ffffff66'; oval(g, -.46, -.36, .2, .11, -.7);
    },
    sao(g, col = '#f3b62c') { g.fillStyle = g.strokeStyle = col; g.lineWidth = .16; g.lineJoin = 'round'; star(g, .52); g.fill(); g.stroke(); },
    trang(g) { g.fillStyle = '#f7d774'; g.beginPath(); g.arc(0, 0, .95, .75, 5.1); g.arc(.42, -.22, .72, 4.75, 1.1, true); g.fill(); },
    sen(g) {
      const petal = (turn, len, wide, col) => {
        g.save(); g.translate(0, .55); g.rotate(turn); g.fillStyle = col;
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-wide, -len * .35, -wide * .8, -len * .75, 0, -len); g.bezierCurveTo(wide * .8, -len * .75, wide, -len * .35, 0, 0); g.fill(); g.restore();
      };
      for (const t of [-1, 1]) { petal(t * 1.25, 1.05, .36, '#f7b9c6'); petal(t * .85, 1.25, .42, '#f19db0'); }
      for (const t of [-1, 1]) petal(t * .42, 1.4, .44, '#ea7f98');
      petal(0, 1.45, .46, '#f7b9c6');
      g.fillStyle = '#4f9068'; g.beginPath(); g.ellipse(0, .62, .62, .16, 0, 0, 7); g.fill();
    },
    la(g) {
      g.fillStyle = '#5f9c72'; g.beginPath(); g.moveTo(-.95, .5); g.bezierCurveTo(-.7, -.7, .4, -.95, .95, -.6); g.bezierCurveTo(.8, .4, -.1, .9, -.95, .5); g.fill();
      g.strokeStyle = '#d5e8cf'; g.lineWidth = .07; g.beginPath(); g.moveTo(-.95, .5); g.quadraticCurveTo(0, .1, .65, -.42); g.stroke();
    },
    mai(g) { flower(g, 0, 0, 1.1, '#f5bd1f', '#c4541c'); },
    dao(g) { flower(g, 0, 0, 1.1, '#ee86a0', '#ffd873'); },
    lixi(g) {
      g.fillStyle = '#c4281c'; box(g, -.62, -.95, 1.24, 1.9, .1);
      g.fillStyle = '#a51d14'; g.beginPath(); g.moveTo(-.62, -.85); g.lineTo(.62, -.85); g.quadraticCurveTo(0, -.1, -.62, -.85); g.fill();
      g.fillStyle = '#f3c04b'; oval(g, 0, .12, .36, .36);
      flower(g, 0, .12, .28, '#c4281c', '#f3c04b');
    },
    chung(g) {
      g.fillStyle = '#3d7a42'; box(g, -.88, -.88, 1.76, 1.76, .14);
      g.fillStyle = '#5b9a56'; for (const x of [-.7, -.12, .46]) box(g, x, -.8, .24, 1.6, .06);
      g.fillStyle = '#f0dfa2'; for (const q of [-.42, .3]) { g.fillRect(q, -.88, .1, 1.76); g.fillRect(-.88, q, 1.76, .1); }
    },
    bong(g, col = '#e4586e') {
      g.strokeStyle = '#7c8a92'; g.lineWidth = .06; g.beginPath(); g.moveTo(0, .4); g.quadraticCurveTo(.22, .7, 0, 1.05); g.stroke();
      g.fillStyle = col; oval(g, 0, -.3, .6, .72); g.beginPath(); g.moveTo(-.12, .52); g.lineTo(.12, .52); g.lineTo(0, .36); g.fill();
      g.fillStyle = '#ffffff77'; oval(g, -.22, -.58, .1, .2, .5);
    },
    banh(g) {
      g.fillStyle = '#e8a33a'; box(g, -.045, -.82, .09, .42, .03);
      g.fillStyle = '#f26b3a'; g.beginPath(); g.moveTo(0, -1.12); g.quadraticCurveTo(.16, -.86, 0, -.8); g.quadraticCurveTo(-.16, -.86, 0, -1.12); g.fill();
      g.fillStyle = '#f2a0b2'; box(g, -.85, -.42, 1.7, 1.2, .14);
      g.fillStyle = '#fffaf0'; box(g, -.85, -.42, 1.7, .34, .14);
      for (const [x, l] of [[-.72, .3], [-.42, .16], [-.12, .34], [.18, .18], [.48, .28]]) box(g, x, -.24, .24, l + .12, .12);
      g.fillStyle = '#d8344f'; for (const x of [-.55, 0, .55]) oval(g, x, -.46, .12, .12);
      g.fillStyle = '#8fc3cf'; box(g, -1, .74, 2, .14, .07);
    },
    qua(g) {
      g.fillStyle = '#4f9fb8'; box(g, -.75, -.3, 1.5, 1.15, .08); g.fillStyle = '#3b89a2'; box(g, -.85, -.5, 1.7, .36, .08);
      g.fillStyle = '#f6c445'; g.fillRect(-.13, -.5, .26, 1.35);
      for (const t of [-1, 1]) oval(g, t * .3, -.68, .32, .17, t * -.45);
    },
    meo(g) {
      g.fillStyle = '#ee9a45'; oval(g, 0, .12, .86, .74);
      for (const t of [-1, 1]) {
        g.fillStyle = '#ee9a45'; g.beginPath(); g.moveTo(t * .8, .0); g.lineTo(t * .74, -.95); g.lineTo(t * .14, -.52); g.fill();
        g.fillStyle = '#f9cfc0'; g.beginPath(); g.moveTo(t * .66, -.32); g.lineTo(t * .65, -.72); g.lineTo(t * .34, -.5); g.fill();
      }
      g.fillStyle = '#fff3e2'; oval(g, 0, .42, .42, .3);
      g.fillStyle = '#c9702a'; for (const x of [-.22, 0, .22]) box(g, x - .045, -.58, .09, .28, .04);
      g.fillStyle = '#2b2a33'; for (const t of [-1, 1]) oval(g, t * .36, .08, .1, .13);
      g.fillStyle = '#d8566a'; oval(g, 0, .3, .09, .06);
      g.strokeStyle = '#2b2a33'; g.lineWidth = .045; g.lineCap = 'round';
      g.beginPath(); g.arc(-.11, .37, .11, 0, 2.6); g.moveTo(.22, .37); g.arc(.11, .37, .11, 0, 2.6); g.stroke();
      g.beginPath(); for (const t of [-1, 1]) for (const y of [.3, .46]) { g.moveTo(t * .5, y); g.lineTo(t * .98, y + (y - .38) * .8); } g.stroke();
    },
  };
  const icon = (g, name, x, y, size, turn = 0, col) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(size, size); ICONS[name](g, col); g.restore(); };

  // Hình dán: hình nhỏ có viền trắng và bóng nhẹ
  function sticker(g, name, x, y, size, turn, col) {
    const k = g.getTransform().a, S = Math.ceil(size * 2.8), edge = size * .1;
    const [pic, p] = make(S, S, k); icon(p, name, S / 2, S / 2, size, turn, col);
    const [rim, q] = make(S, S, k);
    for (let i = 0; i < 24; i++) q.drawImage(pic, Math.cos(i * Math.PI / 12) * edge, Math.sin(i * Math.PI / 12) * edge, S, S);
    q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffffff'; q.fillRect(0, 0, S, S);
    g.save(); g.shadowColor = '#3a2a1a55'; g.shadowBlur = 8 * k; g.shadowOffsetY = 3 * k;
    g.drawImage(rim, x - S / 2, y - S / 2, S, S); g.restore();
    g.drawImage(pic, x - S / 2, y - S / 2, S, S);
  }
  // Mỗi bộ có hai cụm [tên, x, y, cỡ, xoay, màu]: cụm trên trong khung 300 x 190, cụm dưới 460 x 130
  const DECO = {
    khong: [[], []],
    tim: [[['tim', 200, 88, 74, .2], ['tim', 85, 128, 44, -.25, '#f08aa0'], ['tim', 268, 160, 26, .4, '#f3b4c0']],
      [['tim', 60, 66, 48, -.2, '#f08aa0'], ['tim', 158, 78, 34, .25], ['tim', 236, 62, 24, -.3, '#f3b4c0']]],
    sao: [[['trang', 210, 92, 76, .1], ['sao', 90, 70, 36, -.2], ['sao', 112, 152, 24, .3, '#f6cf6d']],
      [['sao', 58, 68, 50, .15], ['sao', 156, 82, 30, -.25, '#f6cf6d'], ['sao', 232, 56, 24, .3]]],
    sen: [[['sen', 190, 98, 78, .06], ['la', 72, 130, 46, .2]],
      [['la', 60, 78, 46, -.1], ['sen', 164, 66, 48, -.08], ['la', 262, 82, 34, .5]]],
    tet: [[['lixi', 208, 96, 80, .16], ['mai', 96, 72, 46, .2], ['dao', 122, 154, 34, 0]],
      [['chung', 64, 66, 52, -.1], ['mai', 168, 80, 38, .5], ['dao', 244, 58, 28, .2]]],
    tiec: [[['bong', 232, 92, 82, .12], ['bong', 140, 104, 70, -.14, '#4f9fb8'], ['bong', 58, 122, 54, .08, '#f3b62c']],
      [['banh', 66, 68, 54, -.05], ['qua', 188, 74, 46, .1], ['sao', 276, 60, 24, .2]]],
  };
  function decorate(g, s, W, H) {
    const [top, low] = DECO[s.deco], hoa = s.paper === 'hoa'; // giấy hoa đã có hoa ở hai góc
    if (!hoa) for (const [n, x, y, ...o] of top) sticker(g, n, W - 390 + x, 72 + y, ...o);
    for (const [n, x, y, ...o] of low) sticker(g, n, (hoa ? 430 : 96) + x, H - 204 + y, ...o);
  }

  function stampArt(g, kind, W, H) {
    const fill = (a, b) => { const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, a); k.addColorStop(1, b); g.fillStyle = k; g.fillRect(0, 0, W, H); };
    const X = W / 2, U = W * .36;
    if (kind === 'sen') {
      fill('#cfe8e2', '#7dbcb4'); g.fillStyle = '#ffffff66'; for (const [x, y, l] of [[.12, .82, .3], [.55, .9, .34], [.3, .74, .16]]) box(g, x * W, y * H, l * W, 5, 2);
      g.fillStyle = '#3f8a6a'; oval(g, W * .3, H * .74, W * .27, H * .06); oval(g, W * .76, H * .8, W * .22, H * .05);
      icon(g, 'sen', X, H * .46, U * 1.05);
    }
    if (kind === 'den') {
      fill('#22305f', '#5a4a86'); const r = dice(3);
      g.fillStyle = '#ffe9b8'; for (let i = 0; i < 16; i++) oval(g, r() * W, r() * H, 1.6, 1.6);
      for (const [x, y, q, col] of [[.27, .34, .2, '#f3b62c'], [.78, .4, .17, '#e98aa2'], [.52, .56, .3, '#d8392b']]) {
        const X1 = x * W, Y1 = y * H, a = q * W, b = a * .82;
        const k = g.createRadialGradient(X1, Y1, a * .4, X1, Y1, a * 1.9); k.addColorStop(0, col + '88'); k.addColorStop(1, col + '00'); g.fillStyle = k; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#e9c98a'; g.lineWidth = 2; g.beginPath(); g.moveTo(X1, 0); g.lineTo(X1, Y1 - b); g.moveTo(X1, Y1 + b); g.lineTo(X1, Y1 + b * 1.85); g.stroke();
        g.fillStyle = col; oval(g, X1, Y1, a, b);
        g.strokeStyle = '#ffffff66'; g.beginPath(); for (const t of [.35, .72]) { g.moveTo(X1 + a * t, Y1); g.ellipse(X1, Y1, a * t, b, 0, 0, 7); } g.stroke();
        g.fillStyle = '#6b3a1c'; box(g, X1 - a * .36, Y1 - b * 1.08, a * .72, b * .2, 2); box(g, X1 - a * .36, Y1 + b * .88, a * .72, b * .2, 2);
        g.fillStyle = col; box(g, X1 - 3, Y1 + b * 1.4, 6, b * .55, 3);
      }
    }
    if (kind === 'non') {
      fill('#e4f0cf', '#8fc07a');
      g.fillStyle = '#6fa863'; g.beginPath(); g.moveTo(0, H * .7); g.quadraticCurveTo(W * .3, H * .55, W * .6, H * .7); g.quadraticCurveTo(W * .85, H * .8, W, H * .66); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      g.strokeStyle = '#4f8c4f'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i < 9; i++) { const x = W * (.06 + i * .11); g.moveTo(x, H); g.quadraticCurveTo(x, H * .9, x + (i % 2 ? 7 : -7), H * .83); } g.stroke();
      const y = H * .62, a = W * .42;
      g.strokeStyle = '#d8566a'; g.lineWidth = 6; g.beginPath(); g.moveTo(X - a * .55, y); g.quadraticCurveTo(X - a * .3, H * .86, X + 4, H * .87); g.quadraticCurveTo(X + a * .4, H * .85, X + a * .55, y); g.stroke();
      g.fillStyle = '#b98b4c'; oval(g, X, y, a, H * .06);
      g.fillStyle = '#f3dfae'; g.beginPath(); g.moveTo(X, H * .2); g.quadraticCurveTo(X + a * .4, H * .42, X + a, y); g.quadraticCurveTo(X, y + H * .075, X - a, y); g.quadraticCurveTo(X - a * .4, H * .42, X, H * .2); g.fill();
      g.strokeStyle = '#c9a25e'; g.lineWidth = 2; g.beginPath();
      for (const t of [.25, .5, .75]) { const h = H * .2 + (y - H * .2) * t; g.moveTo(X - a * t * .86, h); g.quadraticCurveTo(X, h + H * .06 * t, X + a * t * .86, h); }
      for (const t of [-.5, 0, .5]) { g.moveTo(X, H * .2); g.lineTo(X + a * t, y + H * .032); } g.stroke();
    }
    if (kind === 'dao') {
      fill('#fdf0e6', '#f6cfc6'); g.strokeStyle = '#6b4434'; g.lineCap = 'round';
      for (const [w, ...p] of [[8, 0, .92, .3, .6, .82, .2], [5, .4, .6, .62, .62, .86, .5], [5, .28, .7, .22, .45, .3, .24]]) { g.lineWidth = w; g.beginPath(); g.moveTo(p[0] * W, p[1] * H); g.quadraticCurveTo(p[2] * W, p[3] * H, p[4] * W, p[5] * H); g.stroke(); }
      for (const [x, y, q, t] of [[.42, .55, .22, .2], [.76, .28, .19, .7], [.3, .25, .15, 0], [.84, .54, .14, .4], [.18, .76, .13, 1]]) icon(g, 'dao', x * W, y * H, q * W, t);
    }
    if (kind === 'tim') {
      fill('#fde3df', '#f6b3b8'); const r = dice(5);
      for (let i = 0; i < 12; i++) icon(g, 'tim', r() * W, r() * H, 7 + r() * 7, r() - .5, '#ffffffaa');
      icon(g, 'tim', X, H * .5, U * 1.08, -.08);
    }
    if (kind === 'tet') {
      fill('#fbe3a4', '#f2b94c'); icon(g, 'chung', X, H * .6, U * .98, -.06);
      icon(g, 'mai', W * .2, H * .18, W * .15, .3); icon(g, 'dao', W * .8, H * .2, W * .13); icon(g, 'mai', W * .52, H * .12, W * .09, .8);
    }
    if (kind === 'banh') {
      fill('#cfe6f2', '#9cc9e0'); const r = dice(9), cols = ['#e4586e', '#f3b62c', '#ffffff', '#4f9fb8'];
      for (let i = 0; i < 26; i++) { g.save(); g.translate(r() * W, r() * H * .6); g.rotate(r() * 7); g.fillStyle = cols[i % 4]; g.fillRect(-5, -2, 10, 4); g.restore(); }
      icon(g, 'banh', X, H * .6, U);
    }
    if (kind === 'meo') { fill('#d9e4c8', '#9fbf98'); g.fillStyle = '#ffffff55'; oval(g, X, H * .52, W * .44, W * .44); icon(g, 'meo', X, H * .54, U * .98); }
  }

  function stamp(g, x, y, w, h, kind) {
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
    if (kind !== 'thuyen') { stampArt(g, kind, W, H); g.restore(); return; }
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
    fitText(g, s, s.from, 50, 700); g.fillText(s.from, 90, 205);
    fitText(g, s, s.to, 88, 800); g.fillText(s.to, 620, 735);
    g.globalAlpha = .5; g.fillRect(620, 790, 800, 3); g.fillRect(620, 890, 520, 3); g.globalAlpha = 1;
    stamp(g, W - 310, 70, 230, 290, s.stamp);
    postmark(g, W - 420, 300, p.ink);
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

  // Đặt ảnh vừa khung và giữ tỉ lệ. Lệch rất ít so với khung, hoặc fill, thì phủ kín.
  function place(g, img, x, y, w, h, fill) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, a = w / iw, b = h / ih;
    const k = fill || Math.abs(a / b - 1) < .08 ? Math.max(a, b) : Math.min(a, b);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.drawImage(img, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k); g.restore();
  }

  // bare: chỉ có giấy và hình dán, để chữ hiện dần lên trên
  function letter(s, k, bare) {
    const W = 1400, H = 1980, M = 120, [c, g] = make(W, H, k), ink = STYLE.ink[s.ink].base;
    const photo = s.mode === 'anh' ? s.photo : null, typed = s.mode !== 'anh', body = typed ? s.body : '';
    g.textBaseline = 'alphabetic';
    let size = STYLE.size[s.size].base, lines, lh, room;
    do {
      size -= 2; lh = size * 1.95; room = H - 300 - lh * 4;
      g.font = hand(s, size); lines = wrap(g, body, W - 2 * M);
    } while (size > 24 && lines.length * lh > room);
    const y0 = 215;
    if (s.own && s.back) {
      // ảnh nền phủ một lớp màu giấy để chữ luôn dễ đọc
      place(g, s.back.img, 0, 0, W, H, true);
      g.globalAlpha = .74; g.fillStyle = STYLE.paperColor[s.paperColor].base; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    } else sheet(g, s, W, H, M, y0, lh);
    if (!bare && photo?.kind === 'photo') place(g, photo.img, 0, 0, W, H);
    decorate(g, s, W, H);
    if (!bare && photo?.kind === 'ink') { g.globalCompositeOperation = 'multiply'; place(g, photo.img, 50, 70, W - 100, H - 140); g.globalCompositeOperation = 'source-over'; }
    if (typed && !bare) words();
    folds();
    // vị trí các dòng chữ theo tỉ lệ trang, tính cả dòng chào và dòng tên
    c.rows = typed && { top: (y0 - lh * .7) / H, step: lh / H, left: M / W, wide: 1 - 2 * M / W, n: Math.min(lines.length, Math.floor(room / lh)) + 4 };
    return c;

    function words() {
    g.fillStyle = ink;
    const mid = s.align === 'giua', X = mid ? W / 2 : M;
    if (mid) g.textAlign = 'center';
    fitText(g, s, `Gửi ${s.to},`, size * 1.12, W - 2 * M); g.fillText(`Gửi ${s.to},`, X, y0);
    g.font = hand(s, size);
    const max = Math.floor(room / lh);
    lines.slice(0, max).forEach((l, i) => g.fillText(i === max - 1 && lines.length > max ? l + '…' : l, X, y0 + lh * (i + 2)));
    g.textAlign = mid ? 'center' : 'right'; fitText(g, s, s.from, size * 1.12, 700);
    g.fillText(s.from, mid ? X : W - M, y0 + lh * (Math.min(lines.length, max) + 3));
    }
    function folds() {
    for (const y of [H / 3, H * 2 / 3]) {
      const k = g.createLinearGradient(0, y - 34, 0, y + 34);
      k.addColorStop(0, '#0000'); k.addColorStop(.49, '#5a4a2a26'); k.addColorStop(.51, '#ffffffaa'); k.addColorStop(1, '#fff0');
      g.fillStyle = k; g.fillRect(0, y - 34, W, 68);
    }
    }
  }

  // Bản đồ độ nổi của dấu sáp: vành tròn và bông hoa
  // Chữ cái đầu của tên người gửi, giữ nguyên dấu; không có thì trả về rỗng
  const initial = name => (name.normalize('NFC').match(/[\p{L}\p{N}]/u)?.[0] ?? '').toLocaleUpperCase('vi');
  function seal(kind, name = '') {
    const ch = kind === 'chu' ? initial(name) : '';
    if (kind === 'chu' && !ch) kind = 'hoa';
    const S = 512, [c, g] = make(S, S);
    g.fillStyle = '#777'; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2); g.shadowBlur = 9;
    const disc = (r, col) => { g.fillStyle = g.shadowColor = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    disc(182, '#ddd'); disc(164, '#333');
    if (kind !== 'hoa') {
      g.scale(112, 112); g.fillStyle = g.strokeStyle = g.shadowColor = '#eee'; g.lineJoin = 'round'; g.lineWidth = .14;
      if (ch) {
        g.setTransform(1, 0, 0, 1, S / 2, S / 2); g.font = `700 210px ${SANS}`; g.textAlign = 'center';
        const m = g.measureText(ch), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, q = Math.min(1, 235 / (up + down), 220 / m.width);
        g.scale(q, q); g.fillText(ch, 0, (up - down) / 2); return c;
      }
      if (kind === 'trang') { g.beginPath(); g.arc(-.08, 0, .95, .75, 5.53); g.arc(.34, 0, .74, 5.25, 1.03, true); g.closePath(); }
      else if (kind === 'tim') { g.translate(0, .06); heart(g); } else star(g, .48);
      g.fill(); g.stroke(); return c;
    }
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

  // Hình nhỏ trên các nút chọn
  // ---------- Ảnh kỷ niệm ----------
  // photo: chỗ đặt ảnh [x, y, rộng, cao] trên tấm 1000 x 1200, tính cả lề trong suốt 30; cap: giữa dòng ghi chú
  const FRAMES = {
    polaroid: { name: 'Polaroid', photo: [90, 90, 820, 820], cap: 1035 },
    tem: { name: 'Viền tem', photo: [110, 110, 780, 800], cap: 1035 },
    phim: { name: 'Cuộn phim', photo: [160, 80, 680, 850], cap: 1040, light: true },
    bang: { name: 'Băng dính', photo: [75, 105, 850, 810], cap: 1035 },
    go: { name: 'Khung gỗ', photo: [135, 135, 730, 770], cap: 1050, plate: true },
    tim: { name: 'Trái tim', photo: [70, 60, 860, 860], cap: 1060, plate: true },
  };
  // Nút phát và vạch sóng âm nằm dưới ảnh, tấm 780 x 150. part: phần đã nghe, on: đang phát
  const time = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
  function voice(v, s, part = 0, on = false, k = 1) {
    const W = 780, H = 150, [c, g] = make(W, H, k), ink = STYLE.ink[s.ink].base, bars = v.bars, n = bars.length;
    g.fillStyle = '#fff8e8'; g.strokeStyle = ink + '55'; g.lineWidth = 3; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 71); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(75, 75, 54, 0, 7); g.fill(); g.fillStyle = '#fff8e8';
    if (on) { g.fillRect(55, 52, 14, 46); g.fillRect(81, 52, 14, 46); } else { g.beginPath(); g.moveTo(59, 46); g.lineTo(59, 104); g.lineTo(106, 75); g.fill(); }
    for (let i = 0; i < n; i++) { const h = 12 + +bars[i] / 9 * 78; g.fillStyle = (i + .5) / n <= part ? ink : ink + '59'; g.beginPath(); g.roundRect(156 + i * 14.4, 75 - h / 2, 8, h, 4); g.fill(); }
    g.fillStyle = ink; g.font = `600 40px ${SANS}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(time(on || part ? v.seconds * (1 - part) : v.seconds), W - 36, 78);
    return c;
  }
  // m: {frame, caption, img, voice}; s: lấy kiểu chữ và màu mực của lá thư. Chỗ trống ngoài khung là trong suốt.
  function print(m, s, k = 1) {
    const W = 1000, H = 1200, [c, g] = make(W, H, k), f = FRAMES[m.frame], [x, y, w, h] = f.photo, rnd = dice(7);
    const lift = on => { g.shadowColor = on ? '#2a1a0a66' : 'transparent'; g.shadowBlur = on ? 22 * k : 0; g.shadowOffsetY = on ? 8 * k : 0; };
    const card = (col, a = 30, b = 30, cw = W - 60, ch = H - 60, r = 6) => { lift(true); g.fillStyle = col; g.beginPath(); g.roundRect(a, b, cw, ch, r); g.fill(); lift(false); };
    const photo = () => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#e9e4d8'; g.fillRect(x, y, w, h); if (m.img) place(g, m.img, x, y, w, h, true); g.restore(); };
    if (m.frame === 'polaroid') { card('#fffefa'); photo(); g.strokeStyle = '#00000022'; g.lineWidth = 3; g.strokeRect(x, y, w, h); }
    else if (m.frame === 'tem') {
      // khoét răng cưa quanh mép rồi mới đổ bóng
      const [t, q] = make(W, H, k); q.fillStyle = '#fff8e8'; q.fillRect(40, 40, W - 80, H - 80); q.globalCompositeOperation = 'destination-out';
      const nx = 18, ny = 22;
      for (let i = 0; i <= nx; i++) for (const b of [40, H - 40]) { q.beginPath(); q.arc(40 + (W - 80) * i / nx, b, 16, 0, 7); q.fill(); }
      for (let i = 0; i <= ny; i++) for (const a of [40, W - 40]) { q.beginPath(); q.arc(a, 40 + (H - 80) * i / ny, 16, 0, 7); q.fill(); }
      lift(true); g.drawImage(t, 0, 0, W, H); lift(false); photo();
      g.strokeStyle = '#c4281c'; g.lineWidth = 5; g.strokeRect(x - 14, y - 14, w + 28, h + 28);
    } else if (m.frame === 'phim') {
      card('#1d1b1a'); photo(); g.fillStyle = '#f3ead6';
      for (const a of [62, W - 122]) for (let i = 0; i < 12; i++) { g.beginPath(); g.roundRect(a, 66 + i * 91, 60, 48, 10); g.fill(); }
    } else if (m.frame === 'bang') {
      card('#ffffff', 45, 75, W - 90, H - 105); photo();
      for (const [a, b, turn] of [[150, 95, -.5], [W - 150, 95, .5]]) {
        g.save(); g.translate(a, b); g.rotate(turn); g.globalAlpha = .88; g.fillStyle = '#f2b8a8'; g.fillRect(-135, -38, 270, 76);
        g.fillStyle = '#ffffff'; g.globalAlpha = .5; for (let i = -120; i < 135; i += 34) g.fillRect(i, -38, 12, 76); g.restore();
      }
    } else if (m.frame === 'go') {
      card('#9a6233'); g.save(); g.beginPath(); g.rect(30, 30, W - 60, H - 60); g.clip();
      for (let i = 0; i < 130; i++) { g.globalAlpha = .1 + .16 * rnd(); g.fillStyle = rnd() < .6 ? '#5f3716' : '#d9a469'; const b = 30 + rnd() * (H - 60); g.fillRect(30 + rnd() * 500, b, 200 + rnd() * 740, 2 + rnd() * 5); }
      g.restore(); g.lineWidth = 8; g.strokeStyle = '#6b3f1c'; g.strokeRect(42, 42, W - 84, H - 84);
      g.fillStyle = '#fbf6ea'; g.fillRect(x - 32, y - 32, w + 64, h + 64); g.lineWidth = 6; g.strokeStyle = '#4d2b10'; g.strokeRect(x - 32, y - 32, w + 64, h + 64); photo();
    } else {
      const shape = r => { g.save(); g.translate(x + w / 2, y + h * .53); g.scale(r, r * 1.05); heart(g); g.restore(); };
      lift(true); g.fillStyle = '#fffefa'; shape(465); g.fill(); lift(false);
      g.save(); shape(425); g.clip(); g.fillStyle = '#f3d6d6'; g.fillRect(x, y, w, h); if (m.img) place(g, m.img, x, y, w, h, true); g.restore();
    }
    const text = m.voice ? '' : m.caption?.trim();
    if (m.voice && !m.apart) g.drawImage(voice(m.voice, s, 0, false, k), W / 2 - 390, f.cap - 75, 780, 150);
    if (text) {
      let size = 78, lines;
      do { size -= 2; g.font = hand(s, size); lines = wrap(g, text, f.plate ? 700 : 780); } while (size > 34 && (lines.length > 2 || lines.length * size * 1.6 > 165));
      const lh = size * 1.6;
      if (f.plate) { const wide = Math.max(...lines.map(l => g.measureText(l).width)) + 80; card('#fff8e8', (W - wide) / 2, f.cap - lines.length * lh / 2 - 4, wide, lines.length * lh + 8, 8); }
      g.fillStyle = f.light ? '#fff6e2' : STYLE.ink[s.ink].base; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, i) => g.fillText(l, W / 2, f.cap + (i - (lines.length - 1) / 2) * lh));
    }
    return c;
  }

  function thumb(key, kind) {
    const [c, g] = make(168, 126);
    g.fillStyle = key === 'deco' ? STYLE.paperColor.kem.base : '#e9e4d6'; g.fillRect(0, 0, 168, 126);
    if (key === 'stamp') { g.translate(43, 9); g.scale(.36, .36); stamp(g, 0, 0, 230, 290, kind); }
    if (key === 'sealMark') {
      g.translate(84, 63); g.beginPath(); g.arc(0, 0, 54, 0, 7); g.clip();
      g.fillStyle = STYLE.sealColor.do.base; g.fillRect(-60, -60, 120, 120);
      g.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 2; i++) g.drawImage(seal(kind, 'Ă'), -75, -75, 150, 150);
    }
    if (key === 'deco') {
      if (kind === 'khong') { g.strokeStyle = '#8b979b'; g.lineWidth = 4; g.beginPath(); g.arc(84, 63, 26, 0, 7); g.moveTo(66, 81); g.lineTo(102, 45); g.stroke(); }
      g.translate(-4, 9); g.scale(.55, .55); for (const [n, ...o] of DECO[kind][0]) sticker(g, n, ...o);
    }
    return c;
  }

  // Một cánh hoa, trái tim hay bông hoa trắng để cảnh 3D tô màu
  function fleck(kind) {
    const [c, g] = make(64, 64);
    g.translate(32, 32); g.scale(26, 26); g.fillStyle = '#ffffff';
    if (kind === 'tim') { heart(g); g.fill(); }
    else if (kind === 'tet') flower(g, 0, 0, 1.1, '#ffffff', '#ffe9a0');
    else { g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-1.1, .3, -.8, -.9, -.12, -.95); g.lineTo(0, -.72); g.lineTo(.12, -.95); g.bezierCurveTo(.8, -.9, 1.1, .3, 0, 1); g.fill(); }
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

  return { COLORS, STYLE, DEFAULTS, PRESETS, FRAMES, print, voice, time, thumb, initial, SANS, hand, noise, tile, fleck, front, letter, seal, backdrop, leaves };
})();
