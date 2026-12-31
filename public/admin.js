// Màn quản trị. Máy chủ quyết định ai được vào; trang này chỉ hiện những gì máy chủ trả về.
import { connect } from './firebase.js';

const $ = id => document.getElementById(id), say = text => { $('msg').textContent = text; };
const KINDS = { photo: 'ảnh lá thư', paper: 'giấy riêng', memory: 'ảnh kỷ niệm', music: 'nhạc', voice: 'voice' };
const size = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toLocaleString('vi', { maximumFractionDigits: 1 }) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n ? 'dưới 1 KB' : '0 KB';
const date = t => new Date(t).toLocaleString('vi', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
let user = null, filter = 'all', page = 0, letters = [], ticket = 0;
const picked = new Set();

const api = async (path, body) => {
  const r = await fetch('/api/admin/' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + await user.getIdToken(), ...(body && { 'Content-Type': 'application/json' }) } });
  if (r.status === 404) throw Object.assign(new Error('Không có gì ở địa chỉ này.'), { out: true });
  if (!r.ok) throw new Error('Máy chủ đang bận. Hãy thử lại sau ít phút.');
  return r.json();
};
const chosen = () => letters.filter(l => picked.has(l.handle));
const count = () => {
  const n = picked.size;
  $('wipe').disabled = !n; $('wipe').hidden = false; $('ask').hidden = true;
  $('wipe').textContent = n ? `Xóa hẳn ${n} thư, lấy lại ${size(chosen().reduce((s, l) => s + l.size, 0))}` : 'Chọn thư để xóa';
  $('all').checked = n > 0 && n === letters.length; $('all').indeterminate = n > 0 && n < letters.length;
};
const row = l => {
  const li = document.createElement('li'), label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'), b = document.createElement('b'), small = document.createElement('small');
  label.className = 'pick'; box.type = 'checkbox';
  box.onchange = () => { box.checked ? picked.add(l.handle) : picked.delete(l.handle); count(); };
  b.textContent = `${date(l.created_at)} · ${size(l.size)}`;
  small.textContent = [l.status === 'revoked' ? 'Đã thu hồi' : l.opened ? 'Đã mở' : 'Chưa mở', l.kinds.map(k => KINDS[k]).join(', ') || 'chỉ có chữ'].join(' · ');
  text.append(b, small); label.append(box, text); li.append(label); return li;
};
async function load() {
  const me = ++ticket;
  for (const b of document.querySelectorAll('#filters button')) b.setAttribute('aria-pressed', b.dataset.f === filter);
  $('age').hidden = filter !== 'unopened';
  try {
    const d = await api(`letters?filter=${filter}&days=${$('days').value}&page=${page}`); if (me !== ticket) return;
    letters = d.letters; picked.clear();
    $('use').textContent = `${d.total} lá thư, đã dùng ${size(d.used)} trên ${size(d.room)}`; $('bar-use').value = d.used / d.room * 100;
    $('log').textContent = d.log.length ? 'Lần dọn gần đây: ' + d.log.map(l => `${date(l.at)} (${l.count} thư)`).join('; ') : '';
    $('list').replaceChildren(...letters.map(row)); $('none').hidden = letters.length > 0; $('all-row').hidden = !letters.length;
    $('back').hidden = !page; $('more').hidden = !d.more; $('board').hidden = false; count(); say('');
  } catch (e) { if (me !== ticket) return; if (e.out) $('board').hidden = true; say(e.message || 'Không kết nối được.'); }
}
for (const b of document.querySelectorAll('#filters button')) b.onclick = () => { filter = b.dataset.f; page = 0; load(); };
$('days').onchange = () => { page = 0; load(); };
$('back').onclick = () => { page--; load(); }; $('more').onclick = () => { page++; load(); };
$('all').onchange = () => { picked.clear(); if ($('all').checked) for (const l of letters) picked.add(l.handle); for (const b of $('list').querySelectorAll('input')) b.checked = $('all').checked; count(); };
$('wipe').onclick = () => {
  $('ask-text').textContent = `${picked.size} thư sẽ mất hẳn, lấy lại ${size(chosen().reduce((s, l) => s + l.size, 0))}. Link của các thư này không mở được nữa và không lấy lại được.`;
  $('wipe').hidden = true; $('ask').hidden = false; $('no').focus();
};
$('no').onclick = () => { count(); $('wipe').focus(); };
$('yes').onclick = async () => {
  $('yes').disabled = $('no').disabled = true;
  try {
    const d = await api('delete', { letters: [...picked] }); if (page && picked.size === letters.length) page--;
    await load(); say(`Đã xóa hẳn ${d.deleted} thư, lấy lại ${size(d.freed)}.`);
  } catch (e) { count(); say(e.message); }
  $('yes').disabled = $('no').disabled = false; scrollTo(0, 0);
};

try {
  const { A, auth } = await connect(), google = new A.GoogleAuthProvider(); auth.languageCode = 'vi'; google.setCustomParameters({ prompt: 'select_account' });
  $('enter').onclick = () => A.signInWithPopup(auth, google).catch(e => { if (!/closed-by-user|cancelled/.test(e.code)) say('Chưa đăng nhập được. Hãy thử lại.'); });
  $('leave').onclick = () => A.signOut(auth);
  A.onAuthStateChanged(auth, u => {
    user = u; ticket++; $('enter').hidden = !!u; $('leave').hidden = !u; $('board').hidden = true; letters = []; picked.clear(); $('list').replaceChildren();
    say(u ? 'Đang tải…' : 'Hãy đăng nhập để tiếp tục.'); if (u) load();
  });
} catch { say('Không tải được phần đăng nhập. Hãy tải lại trang.'); }
