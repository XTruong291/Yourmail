{
const $ = id => document.getElementById(id);
const KEY = 'phong-bi-3d';
const SAMPLE = {
  to: 'Linh', from: 'Minh An', color: 'cham',
  body: 'Hôm nay trời Hội An nắng vàng như mật. Mình đi ngang quán chè cũ, thấy cái bàn gỗ hai đứa hay ngồi vẫn còn đó.\n\nMình viết thư này chỉ để nói là mình nhớ bạn. Khi nào về, nhớ ghé mình nhé.',
};
const state = { ...SAMPLE };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k of ['to', 'from', 'body']) if (typeof saved[k] === 'string') state[k] = saved[k];
  if (Object.hasOwn(Paper.COLORS, saved.color)) state.color = saved.color;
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
$('colors').innerHTML = Object.entries(Paper.COLORS).map(([k, c]) =>
  `<button type="button" id="c-${k}" data-c="${k}" aria-pressed="${k === state.color}"><i style="background:${c.env}"></i>${c.name}</button>`).join('');
$('colors').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  state.color = b.dataset.c; save();
  for (const x of $('colors').children) x.setAttribute('aria-pressed', x === b);
  scene3d?.repaint();
};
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
