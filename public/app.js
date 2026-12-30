{
const $ = id => document.getElementById(id);
const KEY = 'phong-bi-3d';
const SAMPLE = {
  to: 'Linh', from: 'Minh An', color: 'cham', ...Paper.DEFAULTS,
  body: 'Hôm nay trời Hội An nắng vàng như mật. Mình đi ngang quán chè cũ, thấy cái bàn gỗ hai đứa hay ngồi vẫn còn đó.\n\nMình viết thư này chỉ để nói là mình nhớ bạn. Khi nào về, nhớ ghé mình nhé.',
};
const state = { ...SAMPLE };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k of ['to', 'from', 'body']) if (typeof saved[k] === 'string') state[k] = saved[k];
  for (const [k, all] of Object.entries({ color: Paper.COLORS, ...Paper.STYLE })) if (Object.hasOwn(all, saved[k])) state[k] = saved[k];
} catch {}
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  dispatchEvent(new Event('draft'));
};

const fillSheet = () => {
  $('s-to').textContent = `Gửi ${state.to},`;
  $('s-body').textContent = state.body;
  $('s-from').textContent = state.from;
};
$('read').onclick = () => { fillSheet(); $('sheet').showModal(); };
$('s-close').onclick = () => $('sheet').close();

dressPage(state);
let scene3d = null;
try { scene3d = startScene(state); } catch (e) { console.error(e); }
if (!scene3d) {
  // Máy không chạy được WebGL vẫn đọc được thư
  $('scene').hidden = true; $('next').hidden = true; $('read').hidden = false;
  $('hint').textContent = 'Thiết bị này không hiển thị được 3D. Bạn vẫn đọc được lá thư.';
}

// ---------- Bảng viết thư ----------
$('title').textContent = `${state.to || 'Bạn'} có một lá thư`;
for (const k of ['to', 'from', 'body']) {
  const f = $('f-' + k);
  f.value = state[k];
  f.addEventListener('input', () => {
    state[k] = f.value; save();
    $('title').textContent = `${state.to || 'Bạn'} có một lá thư`;
    scene3d?.repaint();
  });
  f.addEventListener('focus', () => scene3d?.go(k === 'body' ? 5 : 0));
}
// Mỗi nhóm là một hàng nút có hình nhỏ, bấm là thấy ngay trên cảnh 3D
const changed = () => { save(); dressPage(state); scene3d?.repaint(); };
const marks = [];
const mark = () => { for (const [b, key, k] of marks) b.setAttribute('aria-pressed', k === state[key]); };
const choices = (box, key, all, step, thumb) => {
  for (const [k, { name }] of Object.entries(all)) {
    const b = document.createElement('button');
    b.type = 'button'; b.append(thumb(k), name); marks.push([b, key, k]);
    b.onclick = () => { state[key] = k; mark(); changed(); scene3d?.go(step, true); };
    $(box).append(b);
  }
};
const dot = color => { const i = document.createElement('i'); i.style.background = color; return i; };
choices('colors', 'color', Paper.COLORS, 0, k => dot(Paper.COLORS[k].env));
// Tên kiểu chữ viết bằng chính kiểu chữ đó; trình duyệt chỉ tải phông khi mục này hiện ra
const word = (text, k) => { const e = document.createElement('b'); e.textContent = text; e.style.font = Paper.hand({ font: k }, 19); return e; };
choices('fonts', 'font', Paper.STYLE.font, 5, k => word('Thương', k));
choices('sizes', 'size', Paper.STYLE.size, 5, () => '');
choices('aligns', 'align', Paper.STYLE.align, 5, () => '');
choices('papers', 'paper', Paper.STYLE.paper, 5, k => Paper.letter({ ...state, paper: k, paperColor: 'kem', to: '…', from: '', body: '' }, .12));
choices('paper-colors', 'paperColor', Paper.STYLE.paperColor, 5, k => dot(Paper.STYLE.paperColor[k].base));
choices('scenes', 'scene', Paper.STYLE.scene, 0, k => Paper.backdrop(k, 168, 126));
choices('stamps', 'stamp', Paper.STYLE.stamp, 0, k => Paper.thumb('stamp', k));
choices('seal-colors', 'sealColor', Paper.STYLE.sealColor, 1, k => dot(Paper.STYLE.sealColor[k].base));
choices('seal-marks', 'sealMark', Paper.STYLE.sealMark, 1, k => Paper.thumb('sealMark', k));
choices('inks', 'ink', Paper.STYLE.ink, 5, k => dot(Paper.STYLE.ink[k].base));
choices('decos', 'deco', Paper.STYLE.deco, 5, k => Paper.thumb('deco', k));
mark();
for (const { name, ...set } of Object.values(Paper.PRESETS)) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = name;
  b.onclick = () => { Object.assign(state, set); mark(); changed(); scene3d?.go(0, true); };
  $('presets').append(b);
}

// ---------- Các mục trong bảng ----------
const tabs = [...document.querySelectorAll('#tabs button')];
const pickTab = t => {
  for (const x of tabs) {
    x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1;
    $(x.getAttribute('aria-controls')).hidden = x !== t;
  }
};
for (const [i, t] of tabs.entries()) {
  t.onclick = () => pickTab(t);
  t.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const n = tabs[(i + d + tabs.length) % tabs.length]; pickTab(n); n.focus();
  };
}
const panel = open => {
  $('panel').hidden = !open; $('edit').hidden = open; $('dock').hidden = open;
  $('edit').setAttribute('aria-expanded', open);
  scene3d?.unzoom(); scene3d?.layout();
  if (!open) { scene3d?.go(0); $('edit').focus(); }
};
$('edit').onclick = () => panel(true);
$('close').onclick = () => panel(false);

window.phongBi = scene3d;
window.draft = state;
}
