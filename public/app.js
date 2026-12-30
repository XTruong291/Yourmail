{
const $ = id => document.getElementById(id);
const KEY = 'phong-bi-3d';
const SAMPLE = {
  to: 'Linh', from: 'Minh An', color: 'cham', ...Paper.DEFAULTS, mode: 'chu', photoKind: 'photo', photoTint: 'goc', photoStrength: 35, own: false,
  body: 'Hôm nay trời Hội An nắng vàng như mật. Mình đi ngang quán chè cũ, thấy cái bàn gỗ hai đứa hay ngồi vẫn còn đó.\n\nMình viết thư này chỉ để nói là mình nhớ bạn. Khi nào về, nhớ ghé mình nhé.',
};
const MODES = { chu: { name: 'Gõ chữ' }, anh: { name: 'Ảnh thư viết tay' } };
const KINDS = { photo: { name: 'Giữ ảnh gốc' }, ink: { name: 'Chỉ lấy nét mực' } };
const TINTS = { goc: { name: 'Màu mực thật' }, mau: { name: 'Theo màu mực ở mục Chữ' } };
const state = { ...SAMPLE };
let lost = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k of ['to', 'from', 'body']) if (typeof saved[k] === 'string') state[k] = saved[k];
  for (const [k, all] of Object.entries({ color: Paper.COLORS, ...Paper.STYLE, mode: MODES, photoKind: KINDS, photoTint: TINTS })) if (Object.hasOwn(all, saved[k])) state[k] = saved[k];
  if (saved.photoStrength >= 0 && saved.photoStrength <= 100) state.photoStrength = +saved.photoStrength;
  lost = saved.had ?? {};
} catch {}
const save = () => {
  // Ảnh quá lớn để cất vào bản nháp, chỉ ghi là đã từng có
  const { photo, back, own, ...rest } = state;
  try { localStorage.setItem(KEY, JSON.stringify({ ...rest, had: { photo: !!photo, back: !!back } })); } catch {}
  dispatchEvent(new Event('draft'));
};

$('read').onclick = () => { fillSheet(state); $('sheet').showModal(); };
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
const changed = () => { develop(); refresh(); save(); dressPage(state); scene3d?.repaint(); };
const marks = [];
const mark = () => { for (const [b, key, k] of marks) b.setAttribute('aria-pressed', k === state[key]); };
const choices = (box, key, all, step, thumb) => {
  for (const [k, { name }] of Object.entries(all)) {
    const b = document.createElement('button');
    b.type = 'button'; b.append(thumb(k), name); marks.push([b, key, k]);
    b.onclick = () => { state[key] = k; if (key === 'paper') state.own = false; mark(); changed(); scene3d?.go(step, true); };
    $(box).append(b);
  }
};

// ---------- Ảnh thư viết tay và ảnh nền ----------
// scan: ảnh gốc, bốn góc cắt, ảnh đã cắt phẳng và số liệu tách nét của nó
let scan = null, rear = null, serial = 0, made = '';
function develop() {
  if (!scan) return;
  const { photoKind: kind, photoStrength, photoTint } = state, tint = photoTint === 'mau' ? Paper.STYLE.ink[state.ink].base : null;
  const key = kind === 'photo' ? scan.id + kind : [scan.id, kind, photoStrength, tint].join();
  if (key === made) return;
  made = key;
  if (kind === 'ink') scan.study ??= Photo.study(scan.img);
  state.photo = { id: ++serial, kind, img: kind === 'ink' ? Photo.ink(scan.study, photoStrength, tint) : scan.img };
}
function refresh() {
  const byPhoto = state.mode === 'anh';
  $('by-text').hidden = byPhoto; $('by-photo').hidden = !byPhoto;
  $('photo-tools').hidden = $('photo-crop').hidden = $('photo-drop').hidden = !scan;
  $('photo-pick').textContent = scan ? 'Đổi ảnh' : 'Chọn ảnh';
  $('ink-tools').hidden = state.photoKind !== 'ink';
  $('own-use').hidden = $('own-crop').hidden = $('own-drop').hidden = !rear;
  $('own-pick').textContent = rear ? 'Đổi ảnh' : 'Dùng ảnh của bạn';
  $('own-use').setAttribute('aria-pressed', state.own);
  for (const b of $('papers').children) b.classList.toggle('off', state.own);
  document.body.classList.toggle('by-photo', byPhoto);
  $('read').textContent = byPhoto ? 'Xem ảnh thư' : 'Đọc dạng chữ';
}
const say = (id, text) => { $(id).textContent = text; };
// Chọn tệp rồi cắt; lỗi hay thôi giữa chừng thì ảnh đang có vẫn giữ nguyên
const pick = (input, note, use) => {
  $(input).onchange = async () => {
    const file = $(input).files[0]; $(input).value = '';
    if (!file) return;
    say(note, 'Đang đọc ảnh…');
    try {
      const cut = await Photo.crop(await Photo.open(file));
      say(note, ''); if (cut) use(cut);
    } catch (e) { say(note, e.message); }
  };
};
const usePhoto = cut => { scan = { ...cut, id: ++serial }; changed(); scene3d?.go(5, true); };
const useBack = cut => { rear = cut; state.back = { id: ++serial, img: cut.img }; state.own = true; changed(); scene3d?.go(5, true); };
pick('photo-file', 'photo-msg', usePhoto); pick('own-file', 'own-msg', useBack);
$('photo-crop').onclick = async () => { const cut = await Photo.crop(scan.src, scan.quad); if (cut) usePhoto(cut); };
$('own-crop').onclick = async () => { const cut = await Photo.crop(rear.src, rear.quad); if (cut) useBack(cut); };
$('photo-drop').onclick = () => { scan = null; made = ''; delete state.photo; changed(); $('photo-file').focus(); };
$('own-drop').onclick = () => { rear = null; delete state.back; state.own = false; changed(); $('own-file').focus(); };
$('own-use').onclick = () => { state.own = !state.own; changed(); scene3d?.go(5, true); };
let wait = 0;
$('photo-strength').value = state.photoStrength;
$('photo-strength').oninput = () => { state.photoStrength = +$('photo-strength').value; clearTimeout(wait); wait = setTimeout(changed, 60); };
const LOST = 'Tải lại trang làm mất ảnh đã chọn. Hãy chọn lại ảnh.';
if (lost.photo) say('photo-msg', LOST);
if (lost.back) say('own-msg', LOST);

const dot = color => { const i = document.createElement('i'); i.style.background = color; return i; };
choices('colors', 'color', Paper.COLORS, 0, k => dot(Paper.COLORS[k].env));
// Tên kiểu chữ viết bằng chính kiểu chữ đó; trình duyệt chỉ tải phông khi mục này hiện ra
const word = (text, k) => { const e = document.createElement('b'); e.textContent = text; e.style.font = Paper.hand({ font: k }, 19); return e; };
choices('fonts', 'font', Paper.STYLE.font, 5, k => word('Thương', k));
choices('sizes', 'size', Paper.STYLE.size, 5, () => '');
choices('aligns', 'align', Paper.STYLE.align, 5, () => '');
choices('modes', 'mode', MODES, 5, () => '');
choices('photo-kinds', 'photoKind', KINDS, 5, () => '');
choices('photo-tints', 'photoTint', TINTS, 5, () => '');
choices('papers', 'paper', Paper.STYLE.paper, 5, k => Paper.letter({ ...state, paper: k, paperColor: 'kem', to: '…', from: '', body: '' }, .12));
choices('paper-colors', 'paperColor', Paper.STYLE.paperColor, 5, k => dot(Paper.STYLE.paperColor[k].base));
choices('scenes', 'scene', Paper.STYLE.scene, 0, k => Paper.backdrop(k, 168, 126));
choices('stamps', 'stamp', Paper.STYLE.stamp, 0, k => Paper.thumb('stamp', k));
choices('seal-colors', 'sealColor', Paper.STYLE.sealColor, 1, k => dot(Paper.STYLE.sealColor[k].base));
choices('seal-marks', 'sealMark', Paper.STYLE.sealMark, 1, k => Paper.thumb('sealMark', k));
choices('inks', 'ink', Paper.STYLE.ink, 5, k => dot(Paper.STYLE.ink[k].base));
choices('decos', 'deco', Paper.STYLE.deco, 5, k => Paper.thumb('deco', k));
mark(); refresh();
for (const { name, ...set } of Object.values(Paper.PRESETS)) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = name;
  b.onclick = () => { Object.assign(state, set); if ('paper' in set) state.own = false; mark(); changed(); scene3d?.go(0, true); };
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
