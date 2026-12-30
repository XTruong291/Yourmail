// Nút đăng nhập và bảng tài khoản. Phong bì 3D không phụ thuộc vào tệp này.
import { connect, FLAG } from './firebase.js';

const OFFLINE = 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.';
const ERRORS = {
  'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.',
  'auth/unauthorized-domain': 'Địa chỉ web này chưa được phép đăng nhập.',
  'auth/network-request-failed': OFFLINE,
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/user-cancelled': '',
};
let user = null, popup = async () => 'Phần đăng nhập đang tải. Hãy thử lại sau vài giây.';
const watchers = [];
export const onUser = f => { watchers.push(f); f(user); };
export const token = () => user.getIdToken();
// Trả về '' nếu đăng nhập xong, null nếu người dùng tự đóng, còn lại là câu báo lỗi.
// Phải gọi ngay trong lúc bấm, nếu không Safari trên iPhone sẽ chặn popup.
export const signIn = () => popup();

const $ = id => document.getElementById(id);
const signin = $('signin'), me = $('me'), card = $('account');

let timer = 0;
const say = text => {
  clearTimeout(timer);
  $('auth-msg').textContent = text; $('auth-msg').hidden = !text;
  if (text) timer = setTimeout(() => say(''), 8000);
};
const toggle = open => { card.hidden = !open; me.setAttribute('aria-expanded', open); };

me.onclick = () => toggle(card.hidden);
addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) { toggle(false); me.focus(); } });
addEventListener('pointerdown', e => { if (!card.hidden && !card.contains(e.target) && !me.contains(e.target)) toggle(false); });
card.addEventListener('focusout', e => { if (e.relatedTarget && !card.contains(e.relatedTarget) && e.relatedTarget !== me) toggle(false); });

const render = () => {
  const hadFocus = card.contains(document.activeElement) || document.activeElement === signin;
  toggle(false);
  signin.hidden = !!user; me.hidden = !user;
  if (user) {
    const name = user.displayName || user.email || 'Bạn';
    $('me-name').textContent = name;
    $('me-email').textContent = user.email || '';
    me.setAttribute('aria-label', 'Tài khoản của ' + name);
    const letter = [...name][0].toUpperCase();
    me.replaceChildren(letter);
    if (user.photoURL) {
      const img = new Image();
      img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onload = () => { if (me.textContent === letter) me.replaceChildren(img); };
      img.src = user.photoURL;
    }
  }
  if (hadFocus) (user ? me : signin).focus();
};

// Báo cho máy chủ biết ai vừa đăng nhập
const register = async user => {
  try {
    const r = await fetch('/api/me', { headers: { Authorization: 'Bearer ' + await user.getIdToken() } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  } catch (e) {
    console.error(e);
    say('Đã đăng nhập, nhưng chưa kết nối được tài khoản với máy chủ. Hãy tải lại trang sau ít phút.');
  }
};

signin.onclick = async () => { say(''); say(await signIn() || ''); };

async function start() {
  if (/Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|TikTok|musical_ly|Bytedance|\bLine\//i.test(navigator.userAgent)) {
    // Google không cho đăng nhập trong trình duyệt nhúng của các ứng dụng này
    popup = async () => 'Hãy mở trang này bằng Safari hoặc Chrome để đăng nhập.';
    signin.disabled = false;
    return;
  }
  try {
    const { A, auth } = await connect(), google = new A.GoogleAuthProvider();
    auth.languageCode = 'vi';
    google.setCustomParameters({ prompt: 'select_account' });
    popup = () => A.signInWithPopup(auth, google).then(r => { change(r.user); return ''; }, e => {
      if (Object.hasOwn(ERRORS, e.code)) return ERRORS[e.code] || null;
      console.error(e);
      return 'Chưa đăng nhập được. Hãy thử lại.';
    });
    $('signout').onclick = () => A.signOut(auth).catch(e => { console.error(e); say('Chưa đăng xuất được. Hãy thử lại.'); });
    let first = true;
    const change = u => {
      signin.disabled = false;
      if (!first && u?.uid === user?.uid) return;
      first = false; user = u;
      // Trang đọc thư xem cờ này để biết có cần tải Firebase hay không
      try { u ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch {}
      render();
      for (const f of watchers) f(u);
      if (u) register(u);
    };
    A.onAuthStateChanged(auth, change);
  } catch (e) {
    console.error(e);
    popup = async () => 'Không tải được phần đăng nhập. Hãy kiểm tra mạng rồi tải lại trang.';
    signin.disabled = false;
  }
}
start();
