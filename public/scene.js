(window.built ??= []).scene = '2.14.2';
{
// ---------- Cảnh 3D ----------
// Đổi màu nền và màu chữ của trang theo phông nền đang chọn
function dressPage(state) {
  const { base, on } = Paper.STYLE.scene[state.scene], css = document.documentElement.style;
  css.setProperty('--wall', base); css.setProperty('--on', on);
  const dark = on === '#ffffff'; // nền tối: viền sáng cho nút chính và khung chọn bàn phím
  css.setProperty('--ring', dark ? '#ffffff73' : 'transparent'); css.setProperty('--focus', dark ? '#ffc7bd' : 'var(--red)');
  document.querySelector('meta[name=theme-color]').content = base;
}
window.dressPage = dressPage;

// Hộp đọc thư không cần 3D: chữ thường, hoặc chính tấm ảnh nếu thư viết tay
window.fillSheet = state => {
  const $ = id => document.getElementById(id), box = $('s-body');
  // Ảnh kỷ niệm đứng sau chữ, lời ghi là chữ thật để ai cũng đọc được
  $('s-from').parentNode.querySelector('.prints')?.remove();
  if (state.memories?.length) {
    const all = document.createElement('div'); all.className = 'prints';
    for (const m of state.memories) {
      const f = document.createElement('figure'), c = Paper.print({ ...m, caption: '', voice: null }, state, .6), t = document.createElement('figcaption');
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', m.caption || 'Ảnh kỷ niệm');
      t.textContent = m.caption; t.setAttribute('aria-hidden', 'true'); f.append(c, t); all.append(f);
      if (m.voice) {
        const b = document.createElement('button'), name = () => { const on = Music.talking?.voice === m.voice; b.textContent = on ? 'Dừng voice' : `Nghe voice ${Paper.time(m.voice.seconds)}`; };
        b.type = 'button'; b.className = 'line'; t.textContent = ''; name(); f.append(b);
        b.onclick = async () => { if (Music.talking?.voice === m.voice) Music.quiet(); else if (!await Music.speak(m.voice, name)) b.textContent = 'Chưa tải được voice. Bấm để thử lại'; };
      }
    }
    $('s-from').after(all);
  }
  $('s-to').textContent = `Gửi ${state.to},`; $('s-from').textContent = state.from;
  if (state.mode !== 'anh') { box.textContent = state.body; return; }
  box.textContent = state.photo ? '' : 'Chưa có ảnh lá thư.';
  if (!state.photo) return;
  const { img } = state.photo, c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; c.getContext('2d').drawImage(img, 0, 0);
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Ảnh lá thư viết tay'); box.append(c);
};

// state: {to, from, body, color} và các khóa của Paper.STYLE. unlock (chỉ ở trang đọc): lấy nội dung thư trước khi bóc,
// trả true nếu được phép bóc.
function startScene(state, unlock) {
  const $ = id => document.getElementById(id);
  const T = window.THREE;
  if (!T) return null;
  const canvas = $('scene');
  const gl = new T.WebGLRenderer({ canvas, antialias: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const W = 4.4, H = 3, LW = 4.1, LH = 5.8, PH = LH / 3;
  const { PI, sin, cos, min, max, abs } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const out = t => 1 - (1 - t) ** 3;

  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(30, 1, 2, 80);
  scene.add(new T.HemisphereLight('#ffffff', '#f3dfc4', 1.8));
  const sun = new T.DirectionalLight('#fffaf0', 1.85);
  sun.position.set(-4, 6, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 5;
  scene.add(sun);

  const aniso = min(8, gl.capabilities.getMaxAnisotropy());
  const tex = (c, srgb = true) => {
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const repeat = (t, n = 1) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(n, n); return t; };

  // Tường và bóng lá
  const wall = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial());
  const shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ color: '#7a3f05', opacity: .42 }));
  shade.receiveShadow = true;
  const leaf = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex(Paper.leaves()), transparent: true, opacity: .26, depthWrite: false }));
  wall.position.z = -3.2; leaf.position.z = -3.15; shade.position.z = -3.1;
  scene.add(wall, leaf, shade);

  // Vật liệu
  const grain = repeat(tex(Paper.noise(), false), .9);
  const paper = o => new T.MeshStandardMaterial({ roughness: .92, bumpMap: grain, bumpScale: .5, ...o });
  const envMat = paper({}), envSide = paper({}), flapOut = paper({ side: T.BackSide }), flapIn = paper({});
  const liner = paper({}), frontMat = paper({ bumpMap: null });
  const sheetMat = paper({ bumpMap: null }), sheetBack = paper({ color: '#fffdf6', side: T.BackSide });
  const wax = new T.MeshPhysicalMaterial({ roughness: .38, clearcoat: .35, clearcoatRoughness: .35 });
  wax.bumpScale = 6;
  let pressed = '';
  const press = () => {
    wax.color.set(Paper.STYLE.sealColor[state.sealColor].base);
    const key = state.sealMark + (state.sealMark === 'chu' ? Paper.initial(state.from) : '');
    if (pressed === key) return;
    pressed = key; wax.bumpMap?.dispose();
    wax.bumpMap = tex(Paper.seal(state.sealMark, state.from), false); wax.bumpMap.repeat.set(1.02, 1.02); wax.bumpMap.offset.set(.5, .5);
  };
  press();
  // Chữ hiện dần: trộn trang trắng với trang có chữ, theo từng dòng từ trái sang phải
  const quill = { uBlank: { value: null }, uPen: { value: -1 }, uRows: { value: new T.Vector4() } };
  sheetMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, quill);
    s.fragmentShader = 'uniform sampler2D uBlank; uniform float uPen; uniform vec4 uRows;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 page = texture2D(map, vMapUv);
        if (uPen >= 0.) {
          float seen = uPen;
          if (uRows.y > 0.) seen = (uPen - floor((1. - vMapUv.y - uRows.x) / uRows.y) - (vMapUv.x - uRows.z) / uRows.w) * 7.;
          page = mix(texture2D(uBlank, vMapUv), page, smoothstep(0., 1., seen));
        }
        diffuseColor *= page;
      #endif`);
  };

  const mesh = (g, m, parent, cast = true) => {
    const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
  };
  const root = new T.Group(), env = new T.Group(); scene.add(root); root.add(env);

  // Mặt trước (có địa chỉ), quay về -z
  const F = -.07, B = .07;
  mesh(new T.PlaneGeometry(W, H).rotateY(PI), frontMat, env).position.z = F;
  mesh(new T.PlaneGeometry(W, H), envMat, env).position.z = F;
  const worldUV = (g, s) => {
    const p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / s, p.getY(i) / s);
    return g;
  };
  mesh(worldUV(new T.PlaneGeometry(W - .24, H - .12), .62), liner, env, false).position.z = F + .006;
  for (const x of [-1, 1]) mesh(new T.BoxGeometry(.014, H, B - F), envSide, env).position.x = x * (W / 2 - .007);
  mesh(new T.BoxGeometry(W, .014, B - F), envSide, env).position.y = -H / 2 + .007;

  // Ba nắp dán ở mặt sau, đỉnh bo tròn
  const pocket = (a, b, tip, z, mat) => {
    const s = new T.Shape(), n = .9, q = p => [lerp(p[0], tip[0], n), lerp(p[1], tip[1], n)];
    s.moveTo(...a); s.lineTo(...b); s.lineTo(...q(b)); s.quadraticCurveTo(...tip, ...q(a)); s.lineTo(...a);
    const g = new T.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 1 });
    mesh(g, mat, env).position.z = z;
  };
  const w = W / 2, h = H / 2;
  pocket([-w, h], [-w, -h], [.12, -.02], B - .016, envSide);
  pocket([w, -h], [w, h], [-.12, -.02], B - .008, envSide);
  pocket([-w, -h], [w, -h], [0, .16], B, envMat);

  // Nắp trên: dải giấy uốn cong, tích phân góc theo chiều dài
  const R = .088, FL = PI * R + H / 2 + .36, N = 40, COLS = 14, FINE = 90;
  const path = Array.from({ length: FINE + 1 }, () => [0, 0, 0]);
  const at = s => {
    const f = clamp(s / FL) * FINE, i = min(FINE - 1, f | 0), t = f - i, a = path[i], b = path[i + 1];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  };
  const bend = t => {
    let y = h, z = F;
    for (let i = 0; i <= FINE; i++) {
      const s = i / FINE, closed = min(PI, s * FL / R), open = -.04 - .16 * s;
      const k = ease(clamp(t * 1.55 - .55 * s));
      const a = lerp(closed, open, k);
      path[i][0] = y; path[i][1] = z; path[i][2] = a;
      y += cos(a) * FL / FINE; z += sin(a) * FL / FINE;
    }
  };
  const rowS = j => j <= 8 ? PI * R * j / 8 : lerp(PI * R, FL, 1 - (1 - (j - 8) / (N - 8)) ** 1.5);
  const strip = (inset, lift, uvs) => {
    const g = new T.PlaneGeometry(1, 1, COLS, N), p = g.attributes.position, u = g.attributes.uv;
    const len = FL - inset * 2.1;
    const upd = () => {
      for (let j = 0, i = 0; j <= N; j++) {
        const s = rowS(j) * len / FL, x = clamp((FL - rowS(j)) / (FL - PI * R)), hw = (w - inset) * (.9 * x + .1 * Math.sqrt(x)), [y, z, a] = at(s);
        for (let c = 0; c <= COLS; c++, i++) {
          const X = (c / COLS * 2 - 1) * hw;
          p.setXYZ(i, X, y - sin(a) * lift, z + cos(a) * lift);
          u.setXY(i, X / uvs, s / uvs);
        }
      }
      p.needsUpdate = true; g.computeVertexNormals();
    };
    // Hàng 0 ở bản lề và đi lên, nên đảo thứ tự tam giác để mặt trong là mặt trước
    const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
    return { g, upd };
  };
  const outer = strip(0, 0, 1), inner = strip(.13, .007, .62);
  for (const m of [mesh(outer.g, flapOut, env), mesh(outer.g, flapIn, env, false), mesh(inner.g, liner, env, false)]) m.frustumCulled = false;

  // Dấu sáp: một bản nguyên, hai nửa để vỡ, vài mảnh vụn
  const SR = .43, SY = -.16, rim = a => SR * (1 + .045 * sin(3 * a + .6) + .035 * sin(5 * a + 2));
  const jag = [[-.72, .05], [-.45, -.05], [-.2, .06], [.08, -.04], [.35, .07], [.68, -.03]];
  const waxGeo = part => {
    const pts = [], full = part === 0, a0 = part < 0 ? PI : 0, a1 = full ? 2 * PI : a0 + PI;
    for (let i = 0; i <= (full ? 63 : 32); i++) { const a = lerp(a0, a1, i / (full ? 64 : 32)); pts.push(new T.Vector2(rim(a) * cos(a), rim(a) * sin(a))); }
    if (!full) for (const [x, y] of part > 0 ? jag : [...jag].reverse()) pts.push(new T.Vector2(x * SR, y * SR));
    return new T.ExtrudeGeometry(new T.Shape(pts), { depth: .035, bevelEnabled: true, bevelThickness: .035, bevelSize: full ? .04 : .012, bevelSegments: full ? 5 : 2, curveSegments: 4 }).translate(0, 0, .035);
  };
  const seal = new T.Group(); env.add(seal);
  const whole = mesh(waxGeo(0), wax, seal), upper = mesh(waxGeo(1), wax, seal), lower = mesh(waxGeo(-1), wax, env);
  const bits = Array.from({ length: 9 }, (_, i) => {
    const m = mesh(new T.TetrahedronGeometry(.03 + (i % 3) * .014), wax, env);
    m.userData = { x: (i / 8 - .5) * .7, vx: (i / 8 - .5) * 1.7, vy: .7 + (i * 7 % 5) * .22, r: 3 + i };
    return m;
  });
  const hit = new T.Mesh(new T.CircleGeometry(.62, 20), new T.MeshBasicMaterial({ visible: false })); seal.add(hit); hit.position.z = .08;

  // Lá thư gấp ba
  const sheet = new T.Group(); root.add(sheet);
  const slice = (n, dy) => {
    const g = new T.PlaneGeometry(LW, PH, 1, 1), u = g.attributes.uv;
    for (let i = 0; i < 4; i++) u.setY(i, (u.getY(i) + n) / 3);
    return g.translate(0, dy, 0);
  };
  const hingeT = new T.Group(), hingeB = new T.Group(); sheet.add(hingeT, hingeB);
  hingeT.position.y = PH / 2; hingeB.position.y = -PH / 2;
  const leafs = [];
  for (const [g, parent] of [[slice(1, 0), sheet], [slice(2, PH / 2), hingeT], [slice(0, -PH / 2), hingeB]]) leafs.push(mesh(g, sheetMat, parent), mesh(g, sheetBack, parent, false));

  // Ảnh kỷ niệm: nằm hé sau lá thư; chạm vào thì tấm đó lại gần, các tấm khác nằm phía sau
  const prints = [], MW = 1, MH = 1.2, printGeo = new T.PlaneGeometry(MW, MH);
  let album = false, gaze = 0, sink = 0, over = -1, held = false, found = false;
  // Nút voice là một tấm nhỏ gắn trên ảnh, để lúc phát chỉ phải vẽ lại tấm này
  const talkGeo = new T.PlaneGeometry(.78, .15), noTalk = p => { if (p.v) { p.m.remove(p.v); p.v.material.map?.dispose(); p.v.material.dispose(); p.v = null; } };
  const drawTalk = (i, part, on) => { const p = prints[i], v = state.memories[i]?.voice; if (p?.v && v) { swap(p.v.material, Paper.voice(v, state, part, on, .8)); dirty = true; } };
  const dropPrint = p => { noTalk(p); root.remove(p.m); p.m.material.map?.dispose(); p.m.material.dispose(); };
  const dressPrints = () => {
    const all = state.memories ?? [];
    while (prints.length > all.length) dropPrint(prints.pop());
    all.forEach((m, i) => {
      const p = prints[i] ??= { m: new T.Mesh(printGeo, new T.MeshBasicMaterial({ transparent: true, alphaTest: .01 })), key: '', at: null };
      if (!p.m.parent) root.add(p.m);
      const key = [m.id ?? i, m.frame, m.caption, state.font, state.ink, ready].join('|');
      if (p.key !== key) { p.key = key; swap(p.m.material, Paper.print({ ...m, apart: true }, state, .8)); }
      const vkey = m.voice ? [m.voice.bars, m.voice.seconds, m.frame, state.ink, ready].join('|') : '';
      if (p.vkey !== vkey) {
        p.vkey = vkey;
        if (!vkey) noTalk(p); else {
          if (!p.v) { p.v = new T.Mesh(talkGeo, new T.MeshBasicMaterial({ transparent: true, alphaTest: .01 })); p.m.add(p.v); }
          p.v.position.set(0, (600 - Paper.FRAMES[m.frame].cap) / 1000, .002); drawTalk(i, 0, false);
        }
      }
    });
    if (!all.length) album = false;
    gaze = clamp(gaze, 0, max(0, all.length - 1));
  };
  const spots = () => {
    const unit = max(FRAMES[5][0] / max(120, view.w - inset.r), FRAMES[5][1] / max(120, view.h - inset.t - inset.b));
    const aw = (view.w - inset.r) * unit, ah = (view.h - inset.t - inset.b) * unit, wide = aw > ah * 1.1, n = prints.length;
    // Các tấm còn lại chia hai bên (hoặc trên dưới) tấm đang xem để tấm nào cũng ló ra và chạm được
    const fan = i => {
      const first = n > 2 ? i === (gaze === 0 ? 1 : 0) : i < gaze, d = first ? -1 : 1, turn = [.07, -.06, .05][i];
      if (wide) { const s = min(aw * .28, ah * .6); return [d * min(aw / 2 - s * .56, ah * .41 + s * .3), .1 * d, s, turn]; }
      const s = min(aw * .56, ah * .32); return [d * (aw - s) * .4, -d * (ah / 2 - s * .6), s, turn];
    };
    // Gọn sau khúc giữa của tờ thư, nên thư gấp hay mở thì ảnh vẫn được che kín
    const tuck = i => ({ x: 0, y: 0, z: .94 - i * .03, s: 1.3, r: 0, d: 1 }), out = goal === 5 && P > 4.75;
    return { tuck, floor: -(ah / 2 + inset.b * unit) - LH / 2 - 1.2, at: i => {
      if (!out && P < 5) return tuck(i);
      const big = i === over ? 1.07 : 1;
      // gấp thư: ảnh thụt dần vào sau tờ giấy còn mở
      if (!out) { const [x, y] = wide ? [[-.6, .5], [.6, .2], [-.6, -.4]][i] : [[-.4, .9], [.4, .9], [0, .9]][i]; return { x, y, z: .94 - i * .03, s: 1.6, r: 0, d: 1 }; }
      if (album) {
        const [x, y, s, r] = fan(i);
        return i === gaze ? { x: 0, y: 0, z: 1.04, s: min(aw * .94, ah * .82), r: 0, d: 1 } : { x, y, z: .85 - i * .03, s: s * big, r, d: i === over ? .75 : .45 };
      }
      if (wide) return { ...[{ x: -2.2, y: 1.35, r: .13 }, { x: 2.25, y: .35, r: -.1 }, { x: -2.15, y: -1.3, r: -.07 }][i], z: .94 - i * .03, s: 1.9 * big, d: 1 };
      return { ...[{ x: -1, r: .1 }, { x: 1.05, r: -.09 }, { x: .05, r: .03 }][i], y: min(2.75, ah / 2 - .7), z: .94 - i * .03, s: 1.7 * big, d: 1 };
    } };
  };
  // Đi tới đích như lò xo tắt dần: khởi động và dừng đều êm, đổi hướng giữa chừng cũng không giật
  const glide = (o, key, to, sec, dt) => {
    const v = o.v ??= {}, now = o[key], w = 2 / sec, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x ** 3), t = ((v[key] ?? 0) + w * (now - to)) * dt;
    v[key] = ((v[key] ?? 0) - w * t) * e; o[key] = to + (now - to + t) * e;
    if (calm.matches || (abs(o[key] - to) < .003 && abs(v[key]) < .02)) { o[key] = to; v[key] = 0; return false; }
    return true;
  };
  const drift = { sink: 0 };
  // Ảnh luôn ở sau mặt tờ thư (z 1.1), nên khi thư hạ xuống hay dâng lên không tấm nào xuyên qua giấy.
  // Trả về true khi ảnh còn đang chuyển động
  const movePrints = dt => {
    if (!prints.length) { sink = drift.sink = 0; held = false; return false; }
    const { floor, at, tuck } = spots(), seen = P > 4.15;
    let busy = glide(drift, 'sink', album ? floor : 0, .24, dt); sink = drift.sink;
    prints.forEach((p, i) => {
      p.m.visible = seen;
      const to = at(i);
      p.at ??= tuck(i); // chui ra từ sau tờ giấy
      for (const n in to) if (glide(p.at, n, to[n], goal === 5 ? .24 : P === 5 ? .36 : .16, dt)) busy = true;
      p.m.rotation.z = p.at.r; p.m.scale.setScalar(p.at.s); p.m.material.color.setScalar(p.at.d); p.m.renderOrder = Math.round(p.at.z * 100); if (p.v) { p.v.visible = seen; p.v.material.color.setScalar(p.at.d); p.v.renderOrder = p.m.renderOrder + .5; }
    });
    // Thư chỉ bắt đầu gấp khi ảnh đã lùi hết về phía sau
    held = goal < 5 && P === 5 && (sink < -.05 || prints.some(({ at: a }) => abs(a.x) > 1 || abs(a.y) > 1.3 || a.s > 1.75));
    return busy;
  };

  // ---------- Vẽ lại giấy ----------
  let hung = '';
  const hang = () => {
    const kind = state.scene, k = min(1, 1024 / max(view.w, view.h)) * min(dpr, 1.5);
    const w = Math.round(view.w * k), h = Math.round(view.h * k);
    const key = kind === 'tuong' ? kind : [kind, w, h].join();
    if (key === hung) return;
    hung = key; swap(wall.material, Paper.backdrop(kind, w, h));
    const [col, dark] = Paper.STYLE.scene[kind].shadow;
    shade.material.color.set(col); shade.material.opacity = dark; leaf.visible = kind === 'tuong';
  };
  // Điện thoại chỉ cho trang một lượng bộ nhớ nhỏ cho canvas: đưa lên card màn hình xong thì bỏ ngay bản nháp.
  // Khi card màn hình bị thu hồi rồi trả lại thì các bản này được vẽ lại từ đầu.
  const drop2d = t => { if (t?.image) t.image.width = t.image.height = 0; };
  const swap = (m, c, wrapIt) => {
    m.map?.dispose();
    const t = m.map = wrapIt ? repeat(tex(c)) : tex(c); m.needsUpdate = true;
    gl.initTexture(t); drop2d(t); // đưa lên ngay, nên lúc bóc thư không bao giờ có nhiều bản nháp cùng lúc
  };
  canvas.addEventListener('webglcontextrestored', () => {
    printed.clear(); hung = crisp = ''; ready++;
    for (const p of prints) p.key = p.vkey = '';
    repaint();
  });
  // Chỉ vẽ lại mặt giấy khi thứ in trên nó đổi. Trả về true nếu vừa vẽ.
  const printed = new Map();
  const print = (m, parts, draw, wrapIt) => {
    const key = JSON.stringify(parts);
    if (printed.get(m) === key) return false;
    printed.set(m, key); swap(m, draw(), wrapIt); return true;
  };
  let stale = 0, ready = 0;
  // Khi phóng to thì vẽ lại mặt giấy đang xem ở độ phân giải cao, về cỡ thường thì trả lại bộ nhớ
  const FINE_K = min(1.6, gl.capabilities.maxTextureSize / 1980);
  let crisp = '';
  const paint = (side, k) => swap(side === 'letter' ? sheetMat : frontMat, Paper[side](state, k));
  const sharpen = () => {
    if (pinch) return;
    const side = aim.s > .999 ? '' : aim.s > .7 ? crisp : P >= 4.9 ? 'letter' : P < .1 ? 'front' : '';
    if (side === crisp) return;
    if (crisp) paint(crisp);
    if (side) paint(side, FINE_K);
    crisp = side; dirty = true;
  };
  // Đợi phông viết tay tải xong rồi mới vẽ, quá 3 giây thì vẽ tạm bằng phông dự phòng
  const loaded = new Map();
  const loadFont = kind => {
    if (!loaded.has(kind)) loaded.set(kind, document.fonts ? document.fonts.load(Paper.hand({ font: kind }, 40), 'Gửi ạếữđ').catch(() => {}) : Promise.resolve());
    return loaded.get(kind);
  };
  let turn = 0;
  const repaint = () => {
    clearTimeout(stale);
    const mine = ++turn;
    stale = setTimeout(async () => {
      const kind = state.font, late = loadFont(kind);
      if (printed.size) {
        const slow = await Promise.race([late, new Promise(r => setTimeout(r, 3000, 'slow'))]) === 'slow';
        if (slow) late.then(() => { ready++; printed.clear(); repaint(); });
        if (mine !== turn) return;
      }
      const c = Paper.COLORS[state.color];
      envMat.color.set(c.env); flapOut.color.set(c.env); flapIn.color.set(c.env);
      envSide.color.set(c.env).multiplyScalar(.86);
      const { to, from, body, color, paper, paperColor, ink, deco, stamp, font, size, align } = state;
      print(liner, [color], () => Paper.tile(c.tile), true);
      if (print(frontMat, [to, from, color, stamp, font], () => Paper.front(state)) && crisp === 'front') crisp = '';
      if (print(sheetMat, [state.mode === 'anh' && (state.photo?.id ?? -1), state.own && state.back?.id, to, from, body, font, size, align, paper, paperColor, ink, deco, paper === 'gach' && color], () => Paper.letter(state)) && crisp === 'letter') crisp = '';
      sheetBack.color.set(Paper.STYLE.paperColor[state.paperColor].base); hang(); press(); dressEffects(); dressPrints(); if ($('album')) label();
      dirty = true;
    }, 60);
  };

  // ---------- Hiệu ứng lúc mở thư ----------
  const FALL = 24, BURST = 90, spot = new T.Object3D(), tint = new T.Color();
  const luck = Array.from({ length: BURST }, (_, i) => [1, 2, 3, 4, 5].map(k => { const v = sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); }));
  const swarm = (n, w, h) => {
    const m = new T.InstancedMesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, alphaTest: .3 }), n);
    m.frustumCulled = false; m.visible = false; scene.add(m); return m;
  };
  let falling = null, paperBits = null, boom = -1, dressed = '';
  const dressEffects = () => {
    const key = [state.fall, state.burst, state.color].join();
    if (key === dressed) return;
    dressed = key;
    const paint = (m, cols) => { for (let i = 0; i < m.count; i++) m.setColorAt(i, tint.set(cols[i % cols.length])); m.instanceColor.needsUpdate = true; };
    if (falling) { scene.remove(falling); falling.material.map.dispose(); falling.material.dispose(); falling.geometry.dispose(); falling.dispose(); falling = null; }
    if (paperBits && state.burst === 'khong') { scene.remove(paperBits); paperBits.material.dispose(); paperBits.geometry.dispose(); paperBits.dispose(); paperBits = null; }
    if (state.fall !== 'khong') {
      falling = swarm(FALL, .3, .3); falling.material.map = tex(Paper.fleck(state.fall));
      paint(falling, { hoa: ['#f49ab0', '#fbc3cf', '#ee7f9b'], tim: ['#d8344f', '#f08aa0', '#f6b7c2'], tet: ['#f5bd1f', '#ee86a0', '#f7cf55'] }[state.fall]);
    }
    if (state.burst !== 'khong') { paperBits ??= swarm(BURST, .15, .09); paint(paperBits, [...Paper.COLORS[state.color].tile.slice(1), '#ffffff']); }
  };
  const flurry = (dist, wx, ws) => {
    if (falling) {
      // bay phía sau phong bì, và tan đi khi thư mở ra để không vướng chữ
      const near = 1 - ease(clamp((P - 3.6) / 1.1));
      falling.visible = near > 0 && !calm.matches;
      if (falling.visible) for (let i = 0; i < FALL; i++) {
        const [a, b, c, d, e] = luck[i], t = (clock * (.045 + .035 * b) + a) % 1, z = -2.6 + 1.7 * c;
        spot.position.set(cam.position.x + ((i + d) / FALL - .5) * wx * .86 + .25 * sin(clock * .9 + e * 6), cam.position.y + ws * (.5 - t), z);
        spot.rotation.set(clock * (.5 + b) + a * 6, clock * (.4 + c) + b * 6, e * 6 + clock * .3);
        spot.scale.setScalar((.7 + .7 * d) * near * min(1, ws / 7)); spot.updateMatrix(); falling.setMatrixAt(i, spot.matrix);
      }
      falling.instanceMatrix.needsUpdate = true;
    }
    if (paperBits) {
      const t = clock - boom; paperBits.visible = boom >= 0 && t < 2.3;
      if (paperBits.visible) for (let i = 0; i < BURST; i++) {
        const [a, b, c, d, e] = luck[i], way = (a - .5) * 2.3, push = 4.2 + 5.5 * b, slow = (1 - Math.exp(-2.6 * t)) / 2.6;
        spot.position.set(sin(way) * push * slow + .2 * sin(t * 5 + e * 6), .1 + cos(way) * push * slow - 1.5 * t * t, .35 + 2.2 * c * slow);
        spot.rotation.set(t * (5 + 6 * d) + a * 6, t * (3 + 5 * e), b * 6 + t * 2);
        spot.scale.setScalar(1.1 * clamp(t * 12) * clamp((2.3 - t) * 2.2)); spot.updateMatrix(); paperBits.setMatrixAt(i, spot.matrix);
      }
      paperBits.instanceMatrix.needsUpdate = true;
    }
  };
  // pen: 0 chưa viết, tăng dần tới penEnd; -1 là hiện đủ
  let penEnd = 0, penTime = 1;
  const showAll = () => { if (quill.uPen.value < 0) return; quill.uPen.value = -1; quill.uBlank.value?.dispose(); quill.uBlank.value = null; dirty = true; };
  const armPen = () => {
    showAll();
    const c = Paper.letter(state, .6, true), r = c.rows;
    quill.uBlank.value = tex(c); quill.uPen.value = 0;
    if (r) { quill.uRows.value.set(r.top, r.step, r.left, r.wide); penEnd = r.n + .3; penTime = clamp(r.n * .32, 1.4, 5); }
    else { quill.uRows.value.set(0, 0, 0, 0); penEnd = 1; penTime = 1.6; }
  };

  // ---------- Dáng của cả cảnh theo một biến P ----------
  // 0 mặt trước · 1 mặt sau · 2 sáp vỡ · 3 nắp mở · 4 thư ra khỏi bì · 5 thư mở phẳng
  let P = 0, goal = 0, yaw = 0, pitch = 0, vYaw = 0, drag = null, dirty = true, clock = 0;
  const DUR = [1.1, .75, 1.25, 1.1, 1.7];
  const FRAMES = [[5.1, 3.7, 0], [5.1, 3.7, 0], [5.1, 3.7, 0], [5, 5.4, .95], [5, 5.6, 1.1], [4.3, 6.05, 0]];
  const baseYaw = p => PI * (1 - ease(clamp(p)));

  const pose = () => {
    const crack = clamp(P - 1), flap = max(clamp(P - 2), .07 * ease(clamp(P * 4 - 7))), rise = ease(clamp(P - 3)), u = clamp(P - 4);
    const idle = calm.matches || drag ? 0 : 1, rest = 1 - ease(clamp(P - 1));
    root.rotation.y = baseYaw(P) + yaw + rest * (-.3 * (1 - ease(clamp(P))) + .16 * ease(clamp(P)) + idle * .05 * sin(clock * .8));
    root.rotation.x = pitch + rest * -.06;
    root.rotation.z = rest * -.035;
    root.position.y = rest * idle * .05 * sin(clock * 1.1);

    bend(flap); outer.upd(); inner.upd();
    const sS = PI * R + (h - SY), [sy, sz, sa] = at(sS);
    seal.position.set(0, sy + sin(sa) * .004, sz - cos(sa) * .004); seal.rotation.x = sa + PI;
    const broken = crack > .3, k = clamp((crack - .3) / .7), t = k * .75;
    whole.visible = !broken; upper.visible = broken;
    // rung nhẹ trước khi vỡ
    whole.rotation.z = broken ? 0 : sin(crack * 90) * .05 * clamp(crack * 5);
    whole.scale.setScalar(1 + (broken ? 0 : crack * .12));
    lower.visible = broken && k < 1;
    lower.position.set(.25 * t, SY - .2 * t - 9 * t * t, .108 + 1.5 * t); lower.rotation.set(-2.4 * t, .8 * t, -1.6 * t);
    for (const b of bits) {
      const d = b.userData; b.visible = lower.visible;
      b.position.set(d.x + d.vx * t, SY + d.vy * t - 6 * t * t, .16 + 2 * t); b.rotation.set(d.r * t, d.r * 2 * t, 0);
    }

    // phong bì lùi xuống khi thư tiến ra
    const away = ease(clamp(u * 1.5));
    env.position.set(0, -4.4 * away + sink * .6, -1.6 * away); env.rotation.x = -.35 * away;
    const come = ease(clamp(u * 1.25));
    sheet.position.set(0, lerp(lerp(-.46, 2.62, rise), 0, come) + sink, lerp(-.03, 1.1, come));
    sheet.rotation.x = -.12 * sin(PI * come);
    // ảnh đi theo tờ thư
    for (const { m, at: a } of prints) if (a) { m.position.set(a.x, a.y + sheet.position.y - sink, a.z + sheet.position.z - 1.1); m.rotation.x = sheet.rotation.x; }
    const oT = ease(clamp((u - .3) / .6)), oB = ease(clamp((u - .45) / .55));
    hingeT.rotation.x = lerp(PI * .991, .045, oT);
    hingeB.rotation.x = -lerp(PI * .994, .045, oB);

    // máy quay
    const i = min(4, P | 0), q = ease(P - i), [fw, fh, cy] = FRAMES[i].map((v, n) => lerp(v, FRAMES[i + 1][n], q));
    const vw = max(120, view.w - inset.r), vh = max(120, view.h - inset.t - inset.b), tan = Math.tan(cam.fov * PI / 360);
    const unit = max(fw / vw, fh / vh), dist = unit * view.h / (2 * tan) + sheet.position.z * come;
    cam.position.set(inset.r / 2 * unit, cy + (inset.t - inset.b) / 2 * unit, dist);
    hit.scale.setScalar(max(1, now.s * .6)); // hình nhỏ thì vùng chạm dấu sáp vẫn đủ rộng
    // khi thu nhỏ thì tường giãn ra vừa bằng phần nhìn thấy, nên trông như đứng yên
    const far = max(1, now.s), px = (dist + 3.2) * 2 * tan / view.h, ws = view.h * px * 1.02 * far, wx = ws * cam.aspect;
    const ox = far > 1 ? now.x + view.w * (far - 1) / 2 : 0, oy = far > 1 ? now.y + view.h * (far - 1) / 2 : 0;
    for (const m of [wall, shade, leaf]) { m.position.x = cam.position.x + ox * px; m.position.y = cam.position.y - oy * px; }
    wall.scale.set(wx, ws, 1); shade.scale.set(wx, ws, 1);
    const ls = min(ws, max(wx, ws * .6)) * .95;
    leaf.scale.set(ls, ls, 1); leaf.position.x += wx / 2 - ls * .46; leaf.position.y += ws / 2 - ls * .46;
    flurry(dist, wx, ws);
    leaf.rotation.z = calm.matches ? 0 : .018 * sin(clock * .6);
    if (abs(now.s - 1) > 1e-4) cam.setViewOffset(view.w, view.h, now.x, now.y, view.w * now.s, view.h * now.s);
    else if (cam.view?.enabled) cam.clearViewOffset();
  };

  // ---------- Thu phóng ----------
  // Khung nhìn là một phần của khung gốc: góc trái trên (x, y), cỡ s = 1 / độ phóng.
  // x, y thay đổi tuyến tính theo s nên khi chuyển động, điểm được phóng luôn đứng yên.
  const MIN_ZOOM = .4, MAX_ZOOM = 3, now = { s: 1, x: 0, y: 0 }, aim = { ...now };
  const back = $('zoom-reset');
  // Giữ phong bì hoặc tờ giấy trong màn hình. Lề chừa chỗ cho thanh trên và thanh dưới.
  const slide = (x, size, full, lo, hi) => {
    const a = min(lo, hi - size), b = max(lo, hi - size);
    return clamp(clamp(x, a, b), 0, full - size);
  };
  const keep = v => {
    const [fw, fh] = FRAMES[goal], vw = view.w - want.r, vh = view.h - want.t - want.b;
    // thu nhỏ: phong bì luôn ở giữa phần trống của màn hình
    if (v.s > 1) { v.x = vw / 2 * (1 - v.s); v.y = (want.t + vh / 2) * (1 - v.s); return; }
    const unit = max(fw / max(120, vw), fh / max(120, vh)), cx = vw / 2, cy = want.t + vh / 2, hw = fw / 2 / unit, hh = fh / 2 / unit;
    v.x = slide(v.x, view.w * v.s, view.w, cx - hw, cx + hw);
    v.y = slide(v.y, view.h * v.s, view.h, cy - hh - want.t * v.s, cy + hh + want.b * v.s);
  };
  const showZoom = () => {
    const changed = abs(aim.s - 1) > .001;
    if (back) back.hidden = !changed;
    document.body.classList.toggle('zoomed', aim.s < .999);
  };
  // Phóng tới mức z, giữ điểm (bx, by) của khung gốc nằm ở (mx, my) trên màn hình
  const hold = (bx, by, mx, my, z, jump) => {
    if (jump && abs(z - 1) < .05) z = 1; // chụm gần cỡ ban đầu thì dính vào đó
    aim.s = 1 / clamp(z, MIN_ZOOM, MAX_ZOOM); aim.x = bx - mx * aim.s; aim.y = by - my * aim.s; keep(aim);
    if (jump || calm.matches) Object.assign(now, aim);
    showZoom(); dirty = true;
  };
  const zoomAt = (mx, my, z) => hold(aim.x + mx * aim.s, aim.y + my * aim.s, mx, my, z);
  const unzoom = () => zoomAt(0, 0, 1);
  if (back) back.onclick = () => { unzoom(); $('next').focus(); };
  // Safari trên iPhone: không cho cả trang phóng theo khi chụm trên cảnh 3D
  canvas.addEventListener('gesturestart', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    // chụm hai ngón trên bàn di chuột cũng tới đây, kèm ctrlKey
    const d = clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120);
    zoomAt(e.clientX, e.clientY, Math.exp(-d * (e.ctrlKey ? .01 : .002)) / aim.s);
  }, { passive: false });

  // ---------- Kích thước ----------
  const view = { w: 1, h: 1 }, inset = { t: 70, b: 120, r: 0 }, want = { ...inset };
  const layout = () => {
    const p = $('panel'), open = !!p && !p.hidden, side = innerWidth > 720;
    if (document.body.classList.contains('typing')) return; // bàn phím đang mở, cảnh 3D bị che
    // trên điện thoại, khi bảng viết thư mở thì cảnh 3D chỉ chiếm phần màn hình phía trên
    view.w = innerWidth; view.h = innerHeight - (open && !side ? min(p.offsetHeight, innerHeight * .62) : 0);
    canvas.style.height = view.h + 'px';
    want.t = open && !side ? 64 : 76;
    want.r = open && side ? p.offsetWidth : 0;
    want.b = open ? (side ? 30 : 14) : $('dock').offsetHeight + 14;
    gl.setPixelRatio(dpr); gl.setSize(view.w, view.h, false);
    cam.aspect = view.w / view.h; cam.updateProjectionMatrix(); keep(aim); keep(now); dirty = true;
    if (hung) hang();
  };
  addEventListener('resize', layout);

  // ---------- Các bước ----------
  const STEP = {
    0: ['Kéo để xoay phong bì, hoặc lật mặt sau để mở.', 'Lật phong bì', 1],
    1: ['Chạm vào dấu sáp để bóc thư.', 'Bóc dấu sáp', 2],
    2: ['Vuốt lên để mở nắp phong bì.', 'Mở nắp', 3],
    3: ['Vuốt lên để rút lá thư.', 'Rút thư ra', 5],
    5: ['', 'Gấp thư lại', 0],
  };
  let lost = false;
  const label = () => {
    const s = [...STEP[goal] || STEP[1]], n = state.memories?.length ?? 0;
    if (goal === 5 && album) {
      const m = state.memories[gaze]; found = true;
      s[0] = `Ảnh ${gaze + 1}/${n}${m.voice ? `: voice ${Paper.time(m.voice.seconds)}` : m.caption ? ': ' + m.caption : ''}`; s[1] = 'Đọc lại thư';
    } else if (goal === 5 && n && !found) s[0] = 'Chạm vào ảnh để xem.';
    $('hint').textContent = s[0]; $('hint').hidden = !s[0]; $('hint').classList.toggle('chip', goal === 5 && !album); $('next').textContent = s[1]; $('next').disabled = false;
    // Cảnh 3D không đọc được bằng trình đọc màn hình, nên thư đã mở có thêm bản chữ ẩn
    const words = goal === 5 ? [`Gửi ${state.to},`, state.mode === 'anh' ? 'Lá thư là một ảnh viết tay.' : state.body, state.from, ...(state.memories ?? []).map((m, i) => `Ảnh ${i + 1}: ${m.voice ? `có voice dài ${m.voice.seconds} giây` : m.caption || 'không có lời ghi'}`)].join('\n') : '';
    if ($('plain') && $('plain').textContent !== words) $('plain').textContent = words;
    if ($('talk')) {
      const v = album && goal === 5 ? state.memories[gaze]?.voice : null, on = v && Music.talking?.voice === v;
      $('talk').hidden = !v; $('talk').textContent = on ? 'Dừng voice' : 'Nghe voice'; if (!v) lost = false; else if (lost && !on) s[0] = 'Chưa tải được voice. Bấm "Nghe voice" để thử lại.';
    }
    if ($('album')) {
      $('album').hidden = goal !== 5 || !n || (album && n < 2);
      $('album').textContent = album ? 'Ảnh tiếp theo' : 'Xem ảnh';
      $('album').classList.toggle('unseen', !album); // chưa xem ảnh thì nút chỉ dành cho bàn phím
    }
    want.b = !$('panel') || $('panel').hidden ? $('dock').offsetHeight + 14 : want.b;
    keep(aim); dirty = true;
  };
  // jump: tới thẳng gần mặt cần xem, không diễn lại cả quá trình mở thư
  // Máy tắt chuyển động: cảnh đổi ngay, chỉ mờ rồi hiện trong chốc lát
  const blink = () => { if (calm.matches) canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], 220); };
  const go = async (n, jump) => {
    hushTalk(); album = false; over = -1;
    if (n !== goal) { unzoom(); blink(); }
    if (n > 1 && unlock && !(await unlock())) return;
    // chỉ viết dần khi thư vừa được rút ra, không viết lại lúc đang soạn
    const editing = $('panel') && !$('panel').hidden;
    if (n === 5 && goal < 5 && P < 4.5 && !jump && !editing && !calm.matches && state.reveal === 'dan') armPen();
    else if (n !== 5 ? P > 4.5 : jump) showAll();
    if (jump && abs(n - P) > 1) P = n > 1 ? n - 1 : 1;
    goal = n; label(); if (calm.matches) P = n; dirty = true;
  };
  // Trả phong bì về lúc chưa mở, để người viết tự mở thử như người nhận
  const play = () => { go(0); found = false; P = yaw = pitch = 0; boom = -1; dirty = true; label(); };
  // Voice của tấm đang xem: bấm lần nữa để dừng, bỏ tấm ra là dừng
  let spoke = -1, mineTalk = false;
  const hushTalk = () => { lost = false; if (mineTalk) { mineTalk = false; Music.quiet(); } };
  const talkNow = async () => {
    const v = state.memories[gaze]?.voice, i = gaze; if (!album || !v) return;
    if (Music.talking?.voice === v) return hushTalk();
    lost = false; mineTalk = true;
    const ok = await Music.speak(v, () => { if (state.memories[i]?.voice === v) drawTalk(i, 0, Music.talking?.voice === v); spoke = Music.talking?.voice === v ? i : -1; label(); });
    if (!ok && album && gaze === i) { lost = true; label(); }
  };
  if ($('talk')) $('talk').onclick = talkNow;
  // Đưa tấm thứ i lại gần
  const show = i => {
    if (goal !== 5 || !state.memories?.length) return;
    const n = state.memories.length; blink(); showAll(); if ((i + n) % n !== gaze || !album) hushTalk(); state.memories[(i + n) % n].voice?.load().catch(() => {}); unzoom(); album = true; over = -1; gaze = (i + n) % n; label();
  };
  const shut = () => { hushTalk(); blink(); unzoom(); album = false; over = -1; label(); };
  // Khi đang soạn: tới thẳng chỗ xem ảnh
  const display = i => { go(5, true).then(() => { if (state.memories?.length) show(i); }); };
  if ($('album')) $('album').onclick = () => show(album ? gaze + 1 : 0);
  addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], n = state.memories?.length;
    if (!album || !n || document.querySelector('dialog[open]') || e.target.closest?.('input,textarea,[role=tab],#panel')) return;
    if (d) { e.preventDefault(); show(gaze + d); }
    else if (e.key === 'Escape') shut();
  });
  // Đang diễn dở một bước thì chưa nhận bước sau, để chạm nhanh cũng không bỏ qua bước nào
  const settled = () => goal === 5 || P > goal - .1;
  $('next').onclick = () => { if (album) shut(); else if (settled()) go((STEP[goal] || STEP[1])[2]); };

  // ---------- Kéo, chạm, vuốt ----------
  const ray = new T.Raycaster(), pt = new T.Vector2();
  const facingBack = () => cos(root.rotation.y) > 0;
  const pick = e => {
    pt.set(e.clientX / view.w * 2 - 1, 1 - e.clientY / view.h * 2); ray.setFromCamera(pt, cam);
    if (P >= 4) return ray.intersectObjects(leafs).length ? 'letter' : '';
    if (facingBack() && P < 1.1 && ray.intersectObject(hit).length) return 'seal';
    return ray.intersectObject(env, true).length || ray.intersectObjects(leafs).length ? 'env' : '';
  };
  // Ảnh đang nằm dưới ngón tay, -1 nếu không có. Mép ảnh ló ra khá hẹp nên nhận cả chỗ sát bên ngoài.
  const printAt = e => {
    if (goal !== 5 || P < 4.9 || !prints.length) return -1;
    const all = prints.map(p => p.m), look = (dx, dy) => {
      pt.set((e.clientX + dx) / view.w * 2 - 1, 1 - (e.clientY + dy) / view.h * 2); ray.setFromCamera(pt, cam);
      return ray.intersectObjects([...leafs, ...all], false)[0]?.object;
    };
    const o = look(0, 0); if (o) return all.indexOf(o);
    const near = e.pointerType === 'mouse' ? 6 : 20;
    for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { const i = all.indexOf(look(x * near, y * near)); if (i >= 0) return i; }
    return -1;
  };
  // Chạm vào nút voice của tấm đang xem; ngón tay được lệch ra ngoài một chút
  const talkAt = e => {
    const v = album && prints[gaze]?.v; if (!v) return false;
    pt.set(e.clientX / view.w * 2 - 1, 1 - e.clientY / view.h * 2); ray.setFromCamera(pt, cam);
    const h = ray.intersectObject(prints[gaze].m, false)[0]; if (!h) return false;
    return abs(h.uv.x - .5) < .42 && abs((h.uv.y - .5) * MH - v.position.y) < .115;
  };
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || drag || pinch) return;
    const i = printAt(e); over = album && i === gaze ? -1 : i; canvas.style.cursor = i >= 0 || talkAt(e) ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => { over = -1; });
  // Dừng ở mặt nào thì coi như đang ở bước của mặt đó
  const settle = () => {
    if (P > 1 || goal > 1) return;
    const total = baseYaw(P) + yaw, back = cos(total) > 0;
    P = goal = back ? 1 : 0; yaw = total - baseYaw(P); yaw = Math.atan2(sin(yaw), cos(yaw)); label();
  };
  const fingers = new Map(), reading = () => goal === 5 && P > 4.5;
  let pinch = null, tap = { t: -1e9, x: 0, y: 0 };
  const span = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  canvas.addEventListener('pointerdown', e => {
    if (fingers.size > 1) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      // ngón thứ hai chạm xuống: thôi xoay, chuyển sang phóng
      const d = drag, m = span(); drag = null; vYaw = 0;
      if (d?.moved) d.pull ? go(d.pull) : settle();
      Object.assign(aim, now);
      pinch = { bx: now.x + m.x * now.s, by: now.y + m.y * now.s, d: m.d, z: 1 / now.s };
      return;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, pull: (goal === 2 || goal === 3) && P === goal ? goal : 0 };
    vYaw = 0;
  });
  canvas.addEventListener('pointermove', e => {
    const f0 = fingers.get(e.pointerId);
    if (f0) { f0.x = e.clientX; f0.y = e.clientY; }
    if (pinch) {
      if (f0) { const m = span(); hold(pinch.bx, pinch.by, m.x, m.y, pinch.z * m.d / pinch.d, true); }
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) drag.moved = true;
    if (!drag.moved) return;
    // thư đã mở và đang phóng to: kéo để di chuyển trên trang giấy
    if (reading() && aim.s < .99) { aim.x -= dx * aim.s; aim.y -= dy * aim.s; keep(aim); Object.assign(now, aim); dirty = true; return; }
    if (album) { drag.dx = e.clientX - drag.x0; return; }
    if (drag.pull) P = drag.pull + clamp((drag.y0 - e.clientY) / (view.h * .32));
    else pitch = clamp(pitch + dy * .004, -.5, .5);
    const f = P > 1 ? .003 : .009;
    yaw += dx * f; vYaw = dx * f * 60;
    if (P > 1) yaw = clamp(yaw, -.55, .55);
    dirty = true;
  });
  const drop = e => {
    fingers.delete(e.pointerId);
    if (pinch) { pinch = null; return; }
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (album) {
      const n = prints.length;
      if (d.moved) { if (n > 1 && abs(d.dx) > 40) show(gaze + (d.dx < 0 ? 1 : -1)); return; }
      if (e.type !== 'pointerup') return;
      if (talkAt(e)) return talkNow();
      const i = printAt(e);
      i >= 0 && i !== gaze ? show(i) : shut();
      return;
    }
    const i = d.moved || e.type !== 'pointerup' ? -1 : printAt(e);
    if (i >= 0) { tap.t = -1e9; show(i); return; }
    if (d.moved) {
      if (d.pull) go(P > d.pull + .28 ? STEP[d.pull][2] : d.pull);
      else if (P <= 1 && goal <= 1) { yaw += clamp(vYaw * .16, -.6, .6); settle(); }
    } else if (e.type === 'pointerup' && quill.uPen.value > 0) showAll();
    else if (e.type === 'pointerup') {
      // Chạm có việc để làm (lật, bóc, rút thư) thì làm ngay, chạm hai lần chỉ phóng ở chỗ còn lại
      const twice = e.timeStamp - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 32;
      tap = { t: -1e9, x: e.clientX, y: e.clientY };
      settle();
      const what = pick(e);
      if (what === 'seal') go(2);
      else if (what === 'env' && goal === 0) go(1);
      else if (what === 'env' && (goal === 2 || goal === 3)) { if (settled()) go(STEP[goal][2]); }
      else if (twice) zoomAt(e.clientX, e.clientY, abs(aim.s - 1) > .01 ? 1 : 2.2);
      else tap.t = e.timeStamp;
    }
  };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  // ---------- Vòng lặp ----------
  let last = 0, slow = 0, drawn = 0;
  const tick = time => {
    requestAnimationFrame(tick);
    const raw = (time - last) / 1000; last = time;
    const dt = min(raw, .05); clock += dt;
    // máy yếu thì giảm độ phân giải
    slow = clamp(slow + (raw > .026 ? 1 : -.5), 0, 45);
    if (slow >= 45 && dpr > 1) { dpr = max(1, dpr - .5); slow = 0; layout(); }

    let moving = !!drag;
    if (spoke >= 0 && time - drawn > 90) { drawn = time; const t = Music.talking; if (t && t.voice === state.memories[spoke]?.voice) drawTalk(spoke, t.part, true); }
    if (movePrints(dt)) moving = true;
    if (!(drag?.pull && drag.moved) && P !== goal && !held) {
      const back = goal < P, seg = back ? Math.ceil(P) - 1 : P | 0;
      const v = dt / DUR[clamp(seg, 0, 4)] * (back ? 1.9 : 1);
      const was = P;
      P = back ? max(goal, P - v) : min(goal, P + v); moving = true;
      if (paperBits && was < 1.3 && P >= 1.3 && !calm.matches) boom = clock;
    }
    if (paperBits && boom >= 0) { if (clock - boom < 2.4) moving = true; else boom = -1; }
    if (quill.uPen.value >= 0 && P > 4.9) {
      quill.uPen.value += dt * penEnd / penTime; moving = true;
      if (quill.uPen.value >= penEnd) showAll();
    }
    if (!drag && (abs(yaw) + abs(pitch) > .0005)) { const k = Math.exp(-dt * 4.5); yaw *= k; pitch *= k; moving = true; }
    for (const k in want) if (abs(want[k] - inset[k]) > .3) { inset[k] = calm.matches ? want[k] : lerp(inset[k], want[k], 1 - Math.exp(-dt * 7)); moving = true; }
    if (abs(now.s - aim.s) + abs(now.x - aim.x) + abs(now.y - aim.y) > .001) {
      const near = abs(now.s - aim.s) < .001 && abs(now.x - aim.x) + abs(now.y - aim.y) < .3, k = near ? 1 : 1 - Math.exp(-dt * 12);
      for (const i in now) now[i] = lerp(now[i], aim[i], k);
      moving = true;
    } else sharpen();
    // khi thư đã mở phẳng và không ai chạm thì không vẽ lại, đỡ tốn pin
    if (moving || dirty || (!calm.matches && P < 5)) { dirty = false; pose(); gl.render(scene, cam); }
  };

  layout(); Object.assign(inset, want); repaint();
  const fonts = document.fonts
    ? Promise.all([loadFont(state.font), document.fonts.load(`600 30px ${Paper.SANS}`, 'Người'), document.fonts.load(`700 30px ${Paper.SANS}`, 'ữ')]).catch(() => {})
    : Promise.resolve();
  fonts.then(() => { printed.clear(); pressed = ''; ready++; repaint(); });
  label(); layout(); requestAnimationFrame(tick);
  showZoom();
  return { go, play, display, get look() { return [album, gaze]; }, get prints() { return prints.map(p => ({ ...p.at, on: p.m.visible, y3: p.m.position.y })); }, repaint, layout, unzoom, get p() { return P; }, get zoom() { return { ...now, z: 1 / now.s }; } };
}
window.startScene = startScene;
}
