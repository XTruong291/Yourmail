(window.built ??= []).read = '2.14.2';
// Trang người nhận mở thư. Nội dung chỉ được tải khi người đọc bóc thư.
{
const $ = id => document.getElementById(id);
const url = '/api/letters/' + encodeURIComponent(location.pathname.split('/')[2] || '-');
const state = { to: '', from: '', body: '', color: 'cham', ...Paper.DEFAULTS };
let scene = null, opened = false, pending = null;

// Chỉ tải Firebase nếu trình duyệt này từng đăng nhập, để người viết tự xem thư không bị tính là đã mở
let signedIn = false;
try { signedIn = !!localStorage.getItem('yourmail-signed-in'); } catch {}
const owner = signedIn
  ? import('/firebase.js').then(m => m.connect()).then(async ({ auth }) => { await auth.authStateReady(); return auth.currentUser?.getIdToken(); }).catch(() => null)
  : Promise.resolve(null);
const giveUp = ms => new Promise(r => setTimeout(r, ms));

const gone = () => {
  document.title = 'Lá thư này không còn nữa'; state.music = 'khong'; cover(false); Music.stop(); Music.quiet();
  for (const id of ['scene', 'top', 'dock']) $(id).hidden = true;
  if ($('sheet').open) $('sheet').close();
  $('gone').hidden = false;
};
const hint = text => { $('hint').textContent = text; $('hint').hidden = !text; };

const picture = async blob => {
  const u = URL.createObjectURL(blob), img = new Image();
  try { img.src = u; await img.decode(); return img; } finally { URL.revokeObjectURL(u); }
};

// Tải lần lượt từng phần nhạc; hỏng thì thử lại một lần, vẫn hỏng thì phần đó là null
const tracks = music => {
  const get = async path => {
    for (const wait of [1500, 0]) {
      try { const p = await fetch(url + path); if (p.ok) return new Uint8Array(await p.arrayBuffer()); } catch {}
      await giveUp(wait);
    }
    return null;
  };
  if (music === true) return { parts: [get('/music')] };
  const parts = []; for (let i = 0; i < music.parts; i++) { const before = parts[i - 1]; parts.push((async () => (await before) === null ? null : get('/music/' + i))()); }
  return { parts, size: music.size };
};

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
    const letter = await r.json();
    await Promise.all((letter.images ?? []).map(async kind => {
      const p = await fetch(`${url}/images/${kind}`, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
      if (!p.ok) throw new Error('HTTP ' + p.status);
      const img = await picture(await p.blob());
      if (kind === 'paper') { state.back = { id: 1, img }; state.own = true; }
      else { state.photo = { id: 1, kind, img }; state.mode = 'anh'; document.body.classList.add('by-photo'); $('read').textContent = 'Xem ảnh thư'; }
    }));
    state.memories = await Promise.all((letter.memories ?? []).map(async (m, i) => {
      const p = await fetch(`${url}/images/memory${i}`, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
      if (!p.ok) throw new Error('HTTP ' + p.status);
      let bytes = null; // chỉ tải voice khi người đọc xem tới tấm ảnh đó
      const load = () => bytes ??= fetch(`${url}/voice/${i}`, { headers: token ? { Authorization: 'Bearer ' + token } : {} })
        .then(async r => { if (!r.ok) throw new Error('HTTP ' + r.status); return new Uint8Array(await r.arrayBuffer()); }).catch(e => { bytes = null; throw e; });
      return { ...m, ...(m.voice && { voice: { ...m.voice, load } }), id: i, img: await picture(await p.blob()) };
    }));
    state.body = letter.body;
    opened = true; hint(scene ? before : ''); scene?.repaint();
    return true;
  } catch {
    hint('Chưa mở được thư. Hãy kiểm tra mạng rồi thử lại.');
    return false;
  }
}

$('read').onclick = async () => {
  if (!await unlock()) return;
  fillSheet(state);
  if (!$('sheet').open) $('sheet').showModal();
};
$('s-close').onclick = () => $('sheet').close();
$('sheet').addEventListener('close', () => Music.quiet());

// ---------- Nhạc nền ----------
// Thử phát ngay khi mở link. Điện thoại chặn tiếng tới lần chạm đầu tiên, nên nhạc được chuẩn bị sẵn và vang lên ở lần chạm đó,
// chạm chỗ nào cũng được. Người nhận tắt thì lần sau vẫn tắt.
let muted = false;
try { muted = localStorage.getItem('yourmail-muted') === '1'; } catch {}
const tune = () => { if (!muted && state.music !== 'khong') Music.play(state.music); };
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, e => { if (!$('music').contains(e.target)) tune(); }, { capture: true, passive: true });
const sounding = () => !muted && Music.state === 'running';
const showMusic = () => { $('music').hidden = state.music === 'khong'; $('music').textContent = sounding() ? 'Tắt nhạc' : 'Bật nhạc'; };
// Trình duyệt còn chặn tiếng thì che nhẹ màn hình để lần chạm đầu tiên đến sớm; lần chạm đó chỉ bật nhạc, phong bì vẫn đóng
const cover = on => {
  if (on === document.body.classList.contains('covered')) return;
  document.body.classList.toggle('covered', on);
  if (on) { $('cover').hidden = false; $('cover').focus({ preventScroll: true }); return; }
  const had = document.activeElement === $('cover');
  $('cover').classList.add('off'); setTimeout(() => { $('cover').hidden = true; }, 420);
  if (had) (scene ? $('next') : $('read')).focus({ preventScroll: true });
};
$('cover').onclick = () => cover(false);
Music.watch(() => { showMusic(); if (Music.state === 'running') cover(false); });
$('music').onclick = () => {
  muted = sounding(); muted ? Music.stop() : tune(); showMusic();
  try { localStorage.setItem('yourmail-muted', muted ? '1' : '0'); } catch {}
};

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
  const { style, music, ...rest } = letter;
  Object.assign(state, rest, style, { to: letter.to || 'bạn' });
  dressPage(state); showMusic();
  if (music) { let got = null; Music.own(async () => got ??= tracks(music)); }
  tune();
  if (!muted && state.music !== 'khong' && Music.state) setTimeout(() => { if (!sounding() && !muted) cover(true); }, 250);
  try { scene = startScene(state, unlock); } catch (e) { console.error(e); }
  if (!scene) {
    $('scene').hidden = true; $('next').hidden = true; $('read').hidden = false;
    hint('Thiết bị này không hiển thị được 3D. Bạn vẫn đọc được lá thư.');
  }
  window.phongBi = scene;
}
window.startPage = begin; // letter.html gọi khi đã đủ tệp
}
