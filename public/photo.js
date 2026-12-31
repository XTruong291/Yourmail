(window.built ??= []).photo = '2.14.2';
// Xử lý ảnh ngay trên máy người viết: đọc tệp, cắt phẳng tờ giấy, tách nét mực, nén lại.
// Ảnh gửi đi luôn được vẽ lại từ đầu nên không còn thông tin vị trí của ảnh gốc.
const Photo = (() => {
  const LONG = 1600, LIMIT = 680 * 1024;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);

  async function load(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    try { img.src = url; await img.decode(); if (!img.naturalWidth) throw 0; return img; }
    catch { throw new Error('Không đọc được ảnh này. Hãy chọn ảnh JPEG, PNG hoặc WebP. Ảnh HEIC của iPhone có thể phải đổi sang JPEG trước.'); }
    finally { URL.revokeObjectURL(url); }
  }
  // Ảnh gốc thu về cỡ vừa đủ để cắt
  async function open(file) {
    const img = await load(file), k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = make(img.naturalWidth * k, img.naturalHeight * k), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function turn(src) {
    const c = make(src.height, src.width), g = c.getContext('2d');
    g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0);
    return c;
  }

  // Bốn góc [x, y] từ 0 đến 1, theo thứ tự trên trái, trên phải, dưới phải, dưới trái
  const WHOLE = () => [[0, 0], [1, 0], [1, 1], [0, 1]];
  const convex = q => q.every((p, i) => {
    const a = q[(i + 1) % 4], b = q[(i + 2) % 4];
    return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]) > .004;
  });
  function flatten(src, quad) {
    const q = quad.map(([x, y]) => [x * (src.width - 1), y * (src.height - 1)]), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let w = Math.max(far(q[0], q[1]), far(q[3], q[2])), h = Math.max(far(q[0], q[3]), far(q[1], q[2]));
    const k = Math.min(1, LONG / Math.max(w, h)); w = Math.max(16, Math.round(w * k)); h = Math.max(16, Math.round(h * k));
    const out = make(w, h), g = out.getContext('2d');
    if (quad.flat().join() === WHOLE().flat().join()) { g.drawImage(src, 0, 0, w, h); return out; }
    // phép chiếu đưa hình vuông đơn vị vào tứ giác
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, det = dx1 * dy2 - dx2 * dy1;
    const u = (sx * dy2 - dx2 * sy) / det, v = (dx1 * sy - sx * dy1) / det;
    const a = x1 - x0 + u * x1, b = x3 - x0 + v * x3, d = y1 - y0 + u * y1, e = y3 - y0 + v * y3;
    const from = pixels(src), S = from.data, W = src.width, H = src.height, to = g.createImageData(w, h), D = to.data;
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
      const s = (i + .5) / w, t = (j + .5) / h, z = u * s + v * t + 1;
      const x = Math.min(W - 1.001, Math.max(0, (a * s + b * t + x0) / z)), y = Math.min(H - 1.001, Math.max(0, (d * s + e * t + y0) / z));
      const X = x | 0, Y = y | 0, fx = x - X, fy = y - Y, n = (Y * W + X) * 4, m = n + W * 4;
      for (let c = 0; c < 3; c++) D[o + c] = (S[n + c] * (1 - fx) + S[n + 4 + c] * fx) * (1 - fy) + (S[m + c] * (1 - fx) + S[m + 4 + c] * fx) * fy;
      D[o + 3] = 255;
    }
    g.putImageData(to, 0, 0);
    return out;
  }

  // ---------- Tách nét mực ----------
  // Chia ảnh thành ô nhỏ, đoán màu giấy của từng ô rồi chia màu ảnh cho màu giấy.
  // Nhờ vậy bóng đổ và ánh đèn vàng biến mất, chỉ còn chỗ có mực là tối.
  function study(src) {
    const { data: S, width: w, height: h } = pixels(src), cell = Math.max(8, Math.round(Math.max(w, h) / 64));
    const cw = Math.ceil(w / cell), ch = Math.ceil(h / cell), bg = new Float32Array(cw * ch * 3);
    const lum = n => (S[n] * 77 + S[n + 1] * 150 + S[n + 2] * 29) >> 8;
    const hist = new Uint32Array(256);
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      const xa = cx * cell, xb = Math.min(w, xa + cell), ya = cy * cell, yb = Math.min(h, ya + cell);
      hist.fill(0); let count = 0;
      for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { hist[lum((y * w + x) * 4)]++; count++; }
      let cut = 255, left = count * .4; while (cut > 0 && (left -= hist[cut]) > 0) cut--;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { const i = (y * w + x) * 4; if (lum(i) >= cut) { r += S[i]; g += S[i + 1]; b += S[i + 2]; n++; } }
      bg.set([r / n, g / n, b / n], (cy * cw + cx) * 3);
    }
    // làm mượt giữa các ô
    const soft = new Float32Array(bg.length);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) for (let c = 0; c < 3; c++) {
      let t = 0, n = 0;
      for (let j = Math.max(0, y - 1); j <= Math.min(ch - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(cw - 1, x + 1); i++) { t += bg[(j * cw + i) * 3 + c]; n++; }
      soft[(y * cw + x) * 3 + c] = t / n;
    }
    const color = new Uint8ClampedArray(w * h * 3), light = new Uint8ClampedArray(w * h);
    for (let y = 0, p = 0; y < h; y++) {
      const v = Math.min(ch - 1, Math.max(0, (y + .5) / cell - .5)), y0 = v | 0, y1 = Math.min(ch - 1, y0 + 1), fy = v - y0;
      for (let x = 0; x < w; x++, p++) {
        const u = Math.min(cw - 1, Math.max(0, (x + .5) / cell - .5)), x0 = u | 0, x1 = Math.min(cw - 1, x0 + 1), fx = u - x0;
        for (let c = 0; c < 3; c++) {
          const paper = (soft[(y0 * cw + x0) * 3 + c] * (1 - fx) + soft[(y0 * cw + x1) * 3 + c] * fx) * (1 - fy) + (soft[(y1 * cw + x0) * 3 + c] * (1 - fx) + soft[(y1 * cw + x1) * 3 + c] * fx) * fy;
          color[p * 3 + c] = S[p * 4 + c] * 255 / Math.max(24, paper);
        }
        light[p] = (color[p * 3] * 77 + color[p * 3 + 1] * 150 + color[p * 3 + 2] * 29) >> 8;
      }
    }
    return { w, h, color, light };
  }
  // Mực trên nền trắng tinh; khi vẽ lên thư thì nhân màu nên chỗ trắng thành trong suốt.
  // strength 0..100: càng cao càng giữ nét nhạt. tint: màu mực, bỏ trống thì giữ màu thật.
  function ink({ w, h, color, light }, strength, tint) {
    const out = make(w, h), g = out.getContext('2d'), im = g.createImageData(w, h), D = im.data;
    const mid = 255 * (.6 + .32 * strength / 100), lo = mid - 28, hi = Math.min(250, mid + 20), curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const t = Math.min(1, Math.max(0, (hi - i) / (hi - lo))); curve[i] = t * t * (3 - 2 * t); }
    const own = tint && [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
    for (let p = 0, o = 0; p < light.length; p++, o += 4) {
      const a = curve[light[p]];
      // màu thật thì làm đậm thêm một chút, để nét bút chì cũng đọc được
      for (let c = 0; c < 3; c++) D[o + c] = 255 - a * (255 - (own ? own[c] : color[p * 3 + c] * .8));
      D[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return out;
  }

  // Nén JPEG tới khi vừa giới hạn
  async function pack(src, limit = LIMIT) {
    for (let k = 1; k > .3; k *= .8) {
      const c = k === 1 ? src : make(src.width * k, src.height * k);
      if (c !== src) c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      for (const q of [.86, .74, .6]) {
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
        if (b && b.size <= limit) return b;
      }
    }
    throw new Error('Không nén được ảnh này. Hãy thử ảnh khác.');
  }

  // ---------- Hộp cắt ảnh ----------
  // Trả về {src, quad, img}, hoặc null nếu người viết thôi không dùng
  function crop(src, quad = WHOLE()) {
    const $ = id => document.getElementById(id), box = $('crop'), view = $('crop-view'), line = $('crop-line'), dots = [...box.querySelectorAll('.corner')];
    quad = quad.map(p => [...p]);
    const place = () => {
      dots.forEach((d, i) => { d.style.left = quad[i][0] * 100 + '%'; d.style.top = quad[i][1] * 100 + '%'; });
      line.setAttribute('points', quad.map(([x, y]) => `${x * 100},${y * 100}`).join(' '));
      const ok = convex(quad); $('crop-ok').disabled = !ok;
      $('crop-msg').textContent = ok ? 'Kéo bốn chấm vào bốn góc tờ giấy.' : 'Bốn góc đang chéo nhau. Hãy kéo lại cho đúng thứ tự.';
    };
    const show = () => {
      const k = Math.min((Math.min(innerWidth - 32, 620) - 100) / src.width, Math.max(160, innerHeight - 330) / src.height);
      view.width = src.width * k * 2; view.height = src.height * k * 2;
      view.style.width = src.width * k + 'px'; view.style.height = src.height * k + 'px';
      view.getContext('2d').drawImage(src, 0, 0, view.width, view.height); place();
    };
    const clamp = v => Math.min(1, Math.max(0, v));
    dots.forEach((d, i) => {
      let grab = null;
      d.onpointerdown = e => { e.preventDefault(); d.focus(); try { d.setPointerCapture(e.pointerId); } catch {} const r = d.getBoundingClientRect(); grab = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
      d.onpointermove = e => { if (!grab) return; const r = view.getBoundingClientRect(); quad[i] = [clamp((e.clientX - grab[0] - r.left) / r.width), clamp((e.clientY - grab[1] - r.top) / r.height)]; place(); };
      d.onpointerup = d.onpointercancel = () => { grab = null; };
      d.onkeydown = e => {
        const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return;
        e.preventDefault(); const s = e.shiftKey ? .05 : .01; quad[i] = [clamp(quad[i][0] + m[0] * s), clamp(quad[i][1] + m[1] * s)]; place();
      };
    });
    $('crop-turn').onclick = () => { src = turn(src); quad = WHOLE(); show(); };
    $('crop-all').onclick = () => { quad = WHOLE(); place(); };
    addEventListener('resize', show); show(); box.showModal();
    return new Promise(done => {
      let result = null;
      $('crop-ok').onclick = () => { result = { src, quad, img: flatten(src, quad) }; box.close(); };
      $('crop-no').onclick = () => box.close();
      box.onclose = () => { removeEventListener('resize', show); done(result); };
    });
  }

  // ---------- Cắt theo tỉ lệ khung ảnh kỷ niệm ----------
  // look: {x, y} là tâm phần giữ lại (0 đến 1), z là độ phóng
  const part = (src, ratio, { x, y, z }) => {
    const w = Math.min(src.width, src.height * ratio) / z, h = w / ratio;
    return [Math.min(src.width - w, Math.max(0, x * src.width - w / 2)), Math.min(src.height - h, Math.max(0, y * src.height - h / 2)), w, h];
  };
  function cut(src, ratio, look) {
    const [x, y, w, h] = part(src, ratio, look), k = Math.min(1, 1000 / Math.max(w, h)), c = make(w * k, h * k);
    c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    return c;
  }
  // Trả về {src, look}, hoặc null nếu người viết thôi
  function trim(src, ratio, from = { x: .5, y: .5, z: 1 }) {
    const $ = id => document.getElementById(id), box = $('trim'), view = $('trim-view'), zoom = $('trim-zoom');
    let look = { ...from }, grab = null;
    const draw = () => {
      const h = Math.min(Math.max(150, innerHeight - 330), Math.min(innerWidth - 80, 460) / ratio);
      view.width = h * ratio * 2; view.height = h * 2; view.style.width = h * ratio + 'px'; view.style.height = h + 'px';
      const [x, y, w, H] = part(src, ratio, look);
      look.x = (x + w / 2) / src.width; look.y = (y + H / 2) / src.height; // kéo quá mép thì dừng ở mép
      view.getContext('2d').drawImage(src, x, y, w, H, 0, 0, view.width, view.height);
    };
    const move = (dx, dy) => { const [, , w, h] = part(src, ratio, look); look.x += dx * w / src.width; look.y += dy * h / src.height; draw(); };
    zoom.value = look.z; zoom.oninput = () => { look.z = +zoom.value; draw(); };
    view.onpointerdown = e => { try { view.setPointerCapture(e.pointerId); } catch {} grab = [e.clientX, e.clientY]; };
    view.onpointermove = e => { if (!grab) return; const r = view.getBoundingClientRect(); move((grab[0] - e.clientX) / r.width, (grab[1] - e.clientY) / r.height); grab = [e.clientX, e.clientY]; };
    view.onpointerup = view.onpointercancel = () => { grab = null; };
    view.onkeydown = e => { const m = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] }[e.key]; if (m) { e.preventDefault(); move(...m); } };
    $('trim-turn').onclick = () => { src = turn(src); look = { x: .5, y: .5, z: look.z }; draw(); };
    addEventListener('resize', draw); draw(); box.showModal();
    return new Promise(done => {
      let result = null;
      $('trim-ok').onclick = () => { result = { src, look }; box.close(); };
      $('trim-no').onclick = () => box.close();
      box.onclose = () => { removeEventListener('resize', draw); done(result); };
    });
  }

  return { cut, trim, load, open, crop, flatten, study, ink, pack, turn };
})();
