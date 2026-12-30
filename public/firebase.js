// Tải Firebase từ CDN và nối với dự án. Các giá trị này công khai theo thiết kế của Firebase.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const CONFIG = {
  apiKey: 'AIzaSyAE4twf0HE6Sj1t9Wl_mMJUdRPVwRVFlb8',
  authDomain: 'yourmail-9bba6.firebaseapp.com',
  projectId: 'yourmail-9bba6',
  storageBucket: 'yourmail-9bba6.firebasestorage.app',
  messagingSenderId: '647430527595',
  appId: '1:647430527595:web:3c17855d64b67378792f2e',
};
export const FLAG = 'yourmail-signed-in';

export async function connect() {
  const [{ initializeApp }, A] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
  return { A, auth: A.getAuth(initializeApp(CONFIG)) };
}
