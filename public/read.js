// Trang người nhận mở thư. Nội dung chỉ được tải khi người đọc bóc thư.
{
const $ = id => document.getElementById(id);
const url = '/api/letters/' + encodeURIComponent(location.pathname.split('/')[2] || '-');
const state = { to: '', from: '', body: '', color: 'cham', paper: 'gach', paperColor: 'kem', scene: 'tuong' };
let scene = null, opened = false, pending = null;

// Chỉ tải Firebase nếu trình duyệt này từng đăng nhập, để người viết tự xem thư không bị tính là đã mở
let signedIn = false;
try { signedIn = !!localStorage.getItem('yourmail-signed-in'); } catch {}
const owner = signedIn
  ? import('/firebase.js').then(m => m.connect()).then(async ({ auth }) => { await auth.authStateReady(); return auth.currentUser?.getIdToken(); }).catch(() => null)
  : Promise.resolve(null);
const giveUp = ms => new Promise(r => setTimeout(r, ms));

const gone = () => {
  document.title = 'Lá thư này không còn nữa';
  for (const id of ['scene', 'top', 'dock']) $(id).hidden = true;
  if ($('sheet').open) $('sheet').close();
  $('gone').hidden = false;
};
const hint = text => { $('hint').textContent = text; $('hint').hidden = !text; };

// Gọi /open đúng một lần, bấm nhiều lần vẫn dùng chung một yêu cầu
const unlock = () => opened || (pending ??= load().finally(() => { pending = null; }));
async function load() {
  const before = $('hint').textContent;
  hint('Đang mở thư…');
  try {
    const token = await Promise.race([owner, giveUp(5000)]);
    const r = await fetch(url + '/open', { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {} });
    if (r.status === 404) { gone(); return false; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    state.body = (await r.json()).body;
    opened = true; hint(scene ? before : ''); scene?.repaint();
    return true;
  } catch {
    hint('Chưa mở được thư. Hãy kiểm tra mạng rồi thử lại.');
    return false;
  }
}

$('read').onclick = async () => {
  if (!await unlock()) return;
  $('s-to').textContent = `Gửi ${state.to},`;
  $('s-body').textContent = state.body;
  $('s-from').textContent = state.from;
  if (!$('sheet').open) $('sheet').showModal();
};
$('s-close').onclick = () => $('sheet').close();

async function begin() {
  $('next').disabled = true; hint('Đang mang thư tới…');
  let letter;
  try {
    const r = await fetch(url);
    if (r.status === 404) return gone();
    if (!r.ok) throw new Error('HTTP ' + r.status);
    letter = await r.json();
  } catch {
    hint('Chưa tải được lá thư. Hãy kiểm tra mạng rồi thử lại.');
    $('next').textContent = 'Thử lại'; $('next').disabled = false; $('next').onclick = begin;
    return;
  }
  $('title').textContent = `${letter.to || 'Bạn'} có một lá thư`;
  const { style, ...rest } = letter;
  Object.assign(state, rest, style, { to: letter.to || 'bạn' });
  dressPage(state);
  try { scene = startScene(state, unlock); } catch (e) { console.error(e); }
  if (!scene) {
    $('scene').hidden = true; $('next').hidden = true; $('read').hidden = false;
    hint('Thiết bị này không hiển thị được 3D. Bạn vẫn đọc được lá thư.');
  }
  window.phongBi = scene;
}
begin();
}
