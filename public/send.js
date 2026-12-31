// Lấy link cho lá thư đang viết, và danh sách thư đã gửi
import { onUser, signIn, token } from './auth.js';

const $ = id => document.getElementById(id);
const NOTE = 'Ai có link đều đọc được lá thư này.';
const ERRORS = {
  400: 'Lá thư chưa có nội dung hoặc quá dài.',
  401: 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.',
  413: 'Ảnh, nhạc hoặc voice quá nặng. Hãy thử tệp khác.',
  415: 'Ảnh, nhạc hoặc voice không đúng loại. Hãy chọn lại tệp.',
  507: 'Yourmail tạm hết chỗ chứa. Thư không kèm ảnh, voice và nhạc riêng vẫn gửi được.',
  429: 'Bạn đã gửi 20 lá thư trong 24 giờ qua. Hãy thử lại sau.',
};
const FAIL = 'Chưa kết nối được. Hãy kiểm tra mạng rồi thử lại.';

let user = null;
async function api(path, body) {
  let r;
  try {
    r = await fetch('/api/letters' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + await token(), ...(body && { 'Content-Type': body instanceof Blob ? 'application/octet-stream' : 'application/json' }) },
      body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error(FAIL); }
  if (!r.ok) throw new Error(ERRORS[r.status] ?? 'Máy chủ đang bận. Hãy thử lại sau.');
  return r.json();
}
async function copy(text, button) {
  try { await navigator.clipboard.writeText(text); } catch { return false; }
  button.textContent = 'Đã chép';
  setTimeout(() => { button.textContent = 'Sao chép'; }, 2000);
  return true;
}

// ---------- Lấy link ----------
const get = $('get-link'), msg = $('send-msg');
const idle = () => {
  $('result').hidden = true; get.hidden = false;
  msg.textContent = user ? NOTE : 'Cần đăng nhập Google để lấy link. Bản nháp vẫn được giữ trên máy này.';
};
// Trong lúc gửi thì khóa bản nháp, để link luôn đúng với thư đang thấy
const lock = on => {
  get.disabled = on; $('fields').inert = on;
};
addEventListener('draft', idle);

get.onclick = async () => {
  if (get.disabled) return;
  const byPhoto = window.draft.mode === 'anh';
  if (byPhoto && !window.draft.photo) { $('t-text').click(); msg.textContent = 'Hãy chọn ảnh lá thư trước khi lấy link.'; $('photo-file').focus(); return; }
  if (!byPhoto && !window.draft.body.trim()) { $('t-text').click(); msg.textContent = 'Hãy viết vài dòng trước khi lấy link.'; $('f-body').focus(); return; }
  const login = user ? null : signIn();
  lock(true);
  try {
    if (login) {
      const problem = await login;
      if (problem !== '') { idle(); if (problem) msg.textContent = problem; return; }
    }
    msg.textContent = 'Đang tạo link…'; await window.voicesReady();
    const { to, from, body, color, ...rest } = window.draft;
    const style = Object.fromEntries(Object.keys(Paper.STYLE).map(k => [k, rest[k]]));
    const letter = { to, from, body: byPhoto ? '' : body, color, style, memories: rest.memories.map(m => ({ frame: m.frame, caption: m.talk && m.voice ? '' : m.caption, ...(m.talk && m.voice && { voice: m.voice.bars }) })) };
    const images = [...(byPhoto ? [[rest.photo.kind, rest.photo.img]] : []), ...(rest.own && rest.back ? [['paper', rest.back.img]] : [])];
    let data = letter;
    if (images.length || rest.memories.length || rest.music === 'rieng') {
      const parts = [], add = (kind, blob) => parts.push([kind, blob]);
      for (const [kind, img] of images) add(kind, await Photo.pack(img));
      if (rest.music === 'rieng') {
        if (!rest.clip.data) msg.textContent = 'Đang nén nhạc…';
        add('music', new Blob([await rest.clip.ready])); msg.textContent = 'Đang tạo link…';
      }
      for (const [i, m] of rest.memories.entries()) { add('memory' + i, await Photo.pack(m.img, 250 * 1024)); if (m.talk && m.voice) add('voice' + i, new Blob([m.voice.data])); }
      // cách đóng gói ghi ở src/letters.js
      const head = new TextEncoder().encode(JSON.stringify({ letter, parts: parts.map(([kind, b]) => [kind, b.size]) })), size = new Uint8Array(4); new DataView(size.buffer).setUint32(0, head.length, true);
      data = new Blob([size, head, ...parts.map(p => p[1])]);
    }
    const { link } = await api('', data);
    $('link').value = link;
    get.hidden = true; $('result').hidden = false; msg.textContent = NOTE;
    $('copy').focus(); $('result').scrollIntoView({ block: 'nearest' });
  } catch (e) {
    msg.textContent = e.message;
  } finally { lock(false); }
};
$('copy').onclick = async () => {
  if (await copy($('link').value, $('copy'))) return;
  $('link').focus(); $('link').select();
  msg.textContent = 'Trình duyệt không cho chép tự động. Hãy giữ vào link để chép.';
};
$('share').hidden = !navigator.share;
$('share').onclick = () => navigator.share({ title: 'Bạn có một lá thư', url: $('link').value }).catch(() => {});

// ---------- Thư đã gửi ----------
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const time = ms => new Date(ms).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

function item(l) {
  const li = el('li'), when = el('p', '', 'when'), row = el('div', '', 'row');
  li.append(el('p', 'Gửi ' + (l.to || 'bạn'), 'who'), when, row);
  // asking: '' là bình thường, 'revoke' hay 'delete' là đang hỏi lại
  const draw = (asking = '') => {
    const state = l.status === 'revoked' ? 'Đã thu hồi' : l.opened_at ? 'Đã mở ' + time(l.opened_at) : 'Chưa mở';
    when.textContent = asking === 'delete' ? 'Xóa hẳn thư này? Link sẽ không mở được nữa, chữ, ảnh và nhạc trong thư đều mất. Không thể lấy lại.' : asking ? 'Thu hồi thư này? Link sẽ không mở được nữa.' : `Tạo ${time(l.created_at)}. ${state}.`;
    row.replaceChildren();
    if (asking) {
      const yes = el('button', asking === 'delete' ? 'Xóa hẳn' : 'Thu hồi'), no = el('button', 'Giữ lại', 'line');
      no.onclick = () => { draw(); (asking === 'delete' ? row.lastChild : row.children[1]).focus(); };
      yes.onclick = async () => {
        yes.disabled = no.disabled = true;
        $('sent-msg').textContent = '';
        if (asking === 'delete') {
          try {
            await api(`/${l.id}/delete`, null); li.remove(); $('sent-msg').textContent = 'Đã xóa hẳn thư.'; $('sent-close').focus();
            if ($('link').value === l.link) { $('link').value = ''; idle(); }
          } catch (e) { draw(); $('sent-msg').textContent = e.message; }
          return;
        }
        try { await api(`/${l.id}/revoke`, null); l.status = 'revoked'; draw(); $('sent-close').focus(); }
        catch (e) { draw(); $('sent-msg').textContent = e.message; }
      };
      row.append(yes, no); no.focus();
    } else {
      const c = el('button', 'Sao chép'), r = el('button', 'Thu hồi', 'line'), d = el('button', 'Xóa hẳn', 'line');
      c.onclick = async () => { if (!await copy(l.link, c)) $('sent-msg').textContent = 'Trình duyệt không cho chép. Link: ' + l.link; };
      r.onclick = () => draw('revoke');
      d.onclick = () => draw('delete');
      row.append(...(l.status === 'revoked' ? [d] : [c, r, d]));
    }
  };
  draw();
  return li;
}
$('show-sent').onclick = async () => {
  $('sent-list').replaceChildren(); $('sent-msg').textContent = 'Đang tải…';
  $('sent').showModal();
  try {
    const { letters } = await api('');
    $('sent-msg').textContent = letters.length ? '' : 'Bạn chưa gửi lá thư nào.';
    $('sent-list').replaceChildren(...letters.map(item));
  } catch (e) { $('sent-msg').textContent = e.message; }
};
$('sent-close').onclick = () => $('sent').close();

onUser(u => {
  user = u;
  if (!u && $('sent').open) $('sent').close();
  if ($('result').hidden && !get.disabled) idle();
});
