// Đăng nhập Google qua Firebase. Phong bì 3D không phụ thuộc vào tệp này.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const CONFIG = {
  apiKey: 'AIzaSyAE4twf0HE6Sj1t9Wl_mMJUdRPVwRVFlb8',
  authDomain: 'yourmail-9bba6.firebaseapp.com',
  projectId: 'yourmail-9bba6',
  storageBucket: 'yourmail-9bba6.firebasestorage.app',
  messagingSenderId: '647430527595',
  appId: '1:647430527595:web:3c17855d64b67378792f2e',
};
const OFFLINE = 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.';
const ERRORS = {
  'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.',
  'auth/unauthorized-domain': 'Địa chỉ web này chưa được phép đăng nhập.',
  'auth/network-request-failed': OFFLINE,
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/user-cancelled': '',
};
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

const render = user => {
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

if (/Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|TikTok|musical_ly|Bytedance|\bLine\//i.test(navigator.userAgent)) {
  // Google không cho đăng nhập trong trình duyệt nhúng của các ứng dụng này
  signin.disabled = false;
  signin.onclick = () => say('Hãy mở trang này bằng Safari hoặc Chrome để đăng nhập.');
} else {
  try {
    const [{ initializeApp }, A] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
    const auth = A.getAuth(initializeApp(CONFIG)), google = new A.GoogleAuthProvider();
    auth.languageCode = 'vi';
    google.setCustomParameters({ prompt: 'select_account' });

    // Gọi popup ngay trong lúc bấm, nếu không Safari trên iPhone sẽ chặn
    signin.onclick = () => {
      say('');
      A.signInWithPopup(auth, google).catch(e => {
        if (!Object.hasOwn(ERRORS, e.code)) console.error(e);
        say(ERRORS[e.code] ?? 'Chưa đăng nhập được. Hãy thử lại.');
      });
    };
    $('signout').onclick = () => A.signOut(auth).catch(e => { console.error(e); say('Chưa đăng xuất được. Hãy thử lại.'); });
    A.onAuthStateChanged(auth, user => {
      signin.disabled = false;
      render(user);
      if (user) register(user);
    });
  } catch (e) {
    console.error(e);
    signin.disabled = false;
    signin.onclick = () => say('Không tải được phần đăng nhập. Hãy kiểm tra mạng rồi tải lại trang.');
  }
}
