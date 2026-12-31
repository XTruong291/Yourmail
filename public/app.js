(window.built ??= []).app = '2.14.2';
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
const state = { ...SAMPLE, memories: [] };
let lost = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k of ['to', 'from', 'body']) if (typeof saved[k] === 'string') state[k] = saved[k];
  for (const [k, all] of Object.entries({ color: Paper.COLORS, ...Paper.STYLE, mode: MODES, photoKind: KINDS, photoTint: TINTS })) if (Object.hasOwn(all, saved[k])) state[k] = saved[k];
  if (saved.photoStrength >= 0 && saved.photoStrength <= 100) state.photoStrength = +saved.photoStrength;
  lost = saved.had ?? {}; if (state.music === 'rieng') state.music = 'khong';
} catch {}
const save = () => {
  // Ảnh quá lớn để cất vào bản nháp, chỉ ghi là đã từng có
  const { photo, back, own, memories, clip, ...rest } = state;
  try { localStorage.setItem(KEY, JSON.stringify({ ...rest, had: { photo: !!photo, back: !!back, memories: memories.length > 0, music: !!clip } })); } catch {}
  dispatchEvent(new Event('draft'));
};

$('read').onclick = () => { fillSheet(state); $('sheet').showModal(); };
$('s-close').onclick = () => $('sheet').close();
$('sheet').addEventListener('close', () => Music.quiet());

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
const count = () => { $('count').textContent = `${state.body.length}/900`; };
count();
for (const k of ['to', 'from', 'body']) {
  const f = $('f-' + k);
  f.value = state[k];
  f.addEventListener('input', () => {
    state[k] = f.value.slice(0, f.maxLength); save(); count(); // bộ gõ tiếng Việt có thể vượt maxlength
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

// ---------- Ảnh kỷ niệm ----------
let Clip = null, Song = null;
const needSong = async () => { [Clip, Song] = await Promise.all([import('/clip.js'), import('/song.js')]); };
// Mỗi tấm: {id, src, look, frame, caption, img}; img là phần đã cắt theo khung
let held = 0;
const ratio = frame => { const [, , w, h] = Paper.FRAMES[frame].photo; return w / h; };
const recut = m => { m.img = Photo.cut(m.src, ratio(m.frame), m.look); m.id = ++serial; };
const frameButtons = Object.entries(Paper.FRAMES).map(([k, { name }]) => {
  const b = document.createElement('button'); b.type = 'button'; b.append(Paper.print({ frame: k }, state, .16), name);
  b.onclick = () => { const m = state.memories[held]; m.frame = k; recut(m); memories(); };
  $('mem-frames').append(b); return [k, b];
});
function shelf(focus) {
  const all = state.memories, m = all[held];
  $('mem-list').replaceChildren(...all.map((x, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', i === held);
    b.append(Paper.print(x, state, .16), `Ảnh ${i + 1}`); b.onclick = () => { stopRec(); Music.quiet(); held = i; shelf(i); scene3d?.display(i); };
    return b;
  }));
  $('mem-add').hidden = all.length >= 3; $('mem-tools').hidden = !m; $('mem-note').hidden = !!m;
  if (m) {
    if ($('f-cap').value !== m.caption) $('f-cap').value = m.caption;
    $('cap-count').textContent = `${m.caption.length}/60`;
    drawTalk();
    for (const [k, b] of frameButtons) b.setAttribute('aria-pressed', k === m.frame);
    $('mem-up').disabled = held === 0; $('mem-down').disabled = held === all.length - 1;
  }
  if (m) say('talk-msg', m.said ?? '');
  if (focus !== undefined) $('mem-list').children[focus]?.focus();
}

// ---------- Voice dưới ảnh ----------
// m.voice: {seconds, bars, load, data}; m.kept: voice cất tạm khi đang chọn "Chữ". m.sound: tiếng đã giải mã, giữ lại để chọn đoạn khác. m.pending: việc đang làm dở, gửi thư phải chờ.
let rec = null;
const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
function drawTalk() {
  const m = state.memories[held]; if (!m) return;
  const mode = !!m.talk, v = m.voice, on = v && Music.talking?.voice === v, long = m.sound && m.sound.length > (Song.VOICE + 1) * Song.RATE;
  $('under-text').setAttribute('aria-pressed', !mode); $('under-voice').setAttribute('aria-pressed', mode);
  $('talk-tools').hidden = !mode; $('cap-row').hidden = mode;
  $('rec').classList.toggle('on', !!rec); $('rec').textContent = rec ? (rec.live ? `Dừng ${Paper.time(rec.sec)}` : 'Đang xin phép…') : v ? 'Thu lại' : 'Thu âm'; $('rec').disabled = !!rec && !rec.live;
  $('talk-pick').hidden = !!rec; $('talk-hear').hidden = $('talk-drop').hidden = !v || !!rec; $('talk-hear').textContent = on ? 'Dừng nghe' : 'Nghe lại';
  $('talk-row').hidden = !long || !!rec;
  if (long) { const all = m.sound.length / Song.RATE; $('talk-start').max = Math.floor(all - Song.VOICE); $('talk-start').value = m.from ?? 0; $('talk-range').textContent = `Đoạn từ ${clock(m.from ?? 0)} đến ${clock((m.from ?? 0) + Song.VOICE)}`; $('talk-start').setAttribute('aria-valuetext', $('talk-range').textContent); }
}
const tellTalk = (m, text) => { m.said = text; if (state.memories[held] === m) say('talk-msg', text); };
const refreshTalk = m => { drawTalk(); if (state.memories.includes(m)) { save(); scene3d?.repaint(); } };
// Cắt lấy tối đa 60 giây rồi nén; làm lại thì bỏ kết quả của lần trước
async function makeVoice(m) {
  const me = m.job = {}, from = m.from ?? 0, [pcm] = Song.shape([m.sound], from, Song.VOICE);
  tellTalk(m, 'Đang xử lý voice…');
  const bars = Array.from({ length: 32 }, (_, i) => { let top = 0; for (let k = Math.floor(i * pcm.length / 32); k < (i + 1) * pcm.length / 32; k++) top = Math.max(top, Math.abs(pcm[k] ?? 0)); return top; }), high = Math.max(...bars, 1e-6);
  const job = Song.encode([pcm], Song.TALK); let r = job.next();
  while (!r.done) { await new Promise(f => setTimeout(f)); if (m.job !== me) return; r = job.next(); }
  if (r.value.length > Song.MAX_VOICE) throw new Error('Chưa nén được voice này. Hãy thử đoạn khác.');
  const data = r.value; Music.quiet();
  m[m.talk ? 'voice' : 'kept'] = { seconds: Math.max(1, Math.round(pcm.length / Song.RATE)), bars: bars.map(v => Math.min(9, Math.round(v / high * 9))).join(''), data, load: async () => data };
  tellTalk(m, m.sound.length > (Song.VOICE + 1) * Song.RATE ? 'Voice dài tối đa 60 giây. Kéo để chọn đoạn khác.' : 'Đã xong.'); refreshTalk(m);
}
const work = (m, f) => { const p = m.pending = (async () => { try { await f(); } catch (e) { tellTalk(m, e.message); refreshTalk(m); } })(); return p; };
async function takeSound(m, file) {
  const { b } = await decodeAudio(file, 1, 'Đoạn voice này ngắn quá. Hãy thử đoạn dài hơn 1 giây.');
  const pcm = new Float32Array(b.length); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) pcm[i] += d[i] / b.numberOfChannels; }
  if (!pcm.some(v => Math.abs(v) > .002)) throw new Error('Không nghe thấy tiếng nào. Hãy kiểm tra micro rồi thử lại.');
  m.sound = pcm; m.from = 0; await makeVoice(m);
}
// Micro tắt ngay khi dừng thu, khi rời mục này, đóng bảng hoặc trang bị ẩn. Phần đã thu vẫn được giữ.
const stopRec = () => { const r = rec; if (!r) return; if (r.live) r.stop(); else r.cancel = true; };
$('rec').onclick = () => {
  if (rec) return stopRec();
  const m = state.memories[held]; listen(false); Music.quiet();
  if (!canRecord) return tellTalk(m, 'Trình duyệt này không thu âm được. Hãy tải voice lên, hoặc mở trang bằng Safari hay Chrome.');
  const r = rec = { live: false, sec: 0, cancel: false }; tellTalk(m, 'Trình duyệt sẽ hỏi quyền dùng micro. Micro chỉ bật trong lúc thu.'); drawTalk();
  work(m, async () => {
    let stream;
    const over = () => { stream?.getTracks().forEach(t => t.stop()); clearInterval(r.timer); if (rec === r) rec = null; drawTalk(); };
    try {
      [stream] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: true }), needSong()]);
      if (r.cancel || document.hidden) { over(); tellTalk(m, ''); return; }
      const mr = new MediaRecorder(stream), got = []; mr.ondataavailable = e => { if (e.data.size) got.push(e.data); };
      const done = new Promise((ok, no) => { mr.onstop = ok; mr.onerror = () => no(new Error('Thu âm bị ngắt. Hãy thử lại.')); });
      r.stop = () => { if (mr.state !== 'inactive') mr.stop(); stream.getTracks().forEach(t => t.stop()); };
      mr.start(); r.live = true; const from = performance.now(); tellTalk(m, 'Đang thu, tối đa 60 giây.'); drawTalk();
      r.timer = setInterval(() => { r.sec = (performance.now() - from) / 1000; if (r.sec >= Song.VOICE) r.stop(); drawTalk(); }, 250);
      await done; over(); tellTalk(m, 'Đang xử lý voice…');
      await takeSound(m, new Blob(got, { type: mr.mimeType }));
    } catch (e) {
      over();
      throw e.name === 'NotAllowedError' || e.name === 'SecurityError' ? new Error('Trang chưa được phép dùng micro. Hãy cho phép micro trong cài đặt của trình duyệt, hoặc tải voice lên.')
        : e.name === 'NotFoundError' || e.name === 'NotReadableError' ? new Error('Không dùng được micro trên máy này. Hãy tải voice lên.') : e;
    }
  });
};
$('talk-file').onchange = () => {
  const file = $('talk-file').files[0], m = state.memories[held]; $('talk-file').value = ''; if (!file || !m) return;
  Music.quiet(); tellTalk(m, 'Đang đọc voice…'); work(m, async () => { await needSong(); await takeSound(m, file); });
};
let talkLater = 0;
$('talk-start').oninput = () => {
  const m = state.memories[held]; m.from = +$('talk-start').value; m.job = null; drawTalk(); clearTimeout(talkLater);
  work(m, () => new Promise((ok, no) => { talkLater = setTimeout(() => makeVoice(m).then(ok, no), 300); }));
};
$('talk-hear').onclick = () => { const v = state.memories[held].voice; Music.talking?.voice === v ? Music.quiet() : (listen(false), Music.speak(v, drawTalk)); };
$('talk-drop').onclick = () => { const m = state.memories[held]; Music.quiet(); m.job = null; m.voice = m.sound = null; tellTalk(m, ''); refreshTalk(m); $('rec').focus(); };
// Đổi sang chữ thì voice được cất tạm, đổi lại là có ngay
const under = talk => { const m = state.memories[held]; if (!!m.talk === talk) return; stopRec(); Music.quiet(); m.talk = talk; [m.voice, m.kept] = [m.kept, m.voice]; refreshTalk(m); say('talk-msg', m.said ?? ''); scene3d?.display(held); };
$('under-text').onclick = () => under(false); $('under-voice').onclick = () => under(true);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopRec(); }); addEventListener('pagehide', stopRec);
// Gửi thư thì chờ mọi voice làm xong
window.voicesReady = async () => { stopRec(); await Promise.all(state.memories.map(m => m.pending)); };

const memories = focus => { shelf(focus); save(); scene3d?.repaint(); scene3d?.display(state.memories.length ? held : -1); };
$('mem-file').onchange = async () => {
  const file = $('mem-file').files[0]; $('mem-file').value = '';
  if (!file) return;
  say('mem-msg', 'Đang đọc ảnh…');
  try {
    const got = await Photo.trim(await Photo.open(file), ratio('polaroid'));
    say('mem-msg', ''); if (!got || state.memories.length >= 3) return;
    const m = { ...got, frame: 'polaroid', caption: '' }; recut(m);
    held = state.memories.push(m) - 1; memories(held);
  } catch (e) { say('mem-msg', e.message); }
};
$('mem-crop').onclick = async () => { const m = state.memories[held], got = await Photo.trim(m.src, ratio(m.frame), m.look); if (got) { Object.assign(m, got); recut(m); memories(); } };
const swapWith = d => { stopRec(); const a = state.memories; [a[held], a[held + d]] = [a[held + d], a[held]]; held += d; memories(); };
$('mem-up').onclick = () => swapWith(-1); $('mem-down').onclick = () => swapWith(1);
$('mem-drop').onclick = () => { stopRec(); Music.quiet(); state.memories.splice(held, 1); held = Math.max(0, held - 1); memories(); (state.memories.length ? $('mem-list').children[held] : $('mem-file')).focus(); };
$('f-cap').addEventListener('focus', () => scene3d?.display(held));
$('f-cap').addEventListener('input', () => { const m = state.memories[held]; m.caption = $('f-cap').value.slice(0, 60); $('cap-count').textContent = `${m.caption.length}/60`; save(); scene3d?.repaint(); });
$('f-cap').addEventListener('change', () => shelf());
if (lost.memories) say('mem-msg', 'Tải lại trang làm mất ảnh kỷ niệm. Hãy chọn lại ảnh.');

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
choices('falls', 'fall', Paper.STYLE.fall, 0, () => '');
choices('bursts', 'burst', Paper.STYLE.burst, 1, () => '');
choices('reveals', 'reveal', Paper.STYLE.reveal, 5, () => '');
choices('musics', 'music', Paper.STYLE.music, 0, () => '');
// Nghe thử ngay khi chọn; đóng bảng, đổi mục hay bấm dừng thì im
let hearing = false;
const listen = on => { hearing = on && state.music !== 'khong'; hearing ? Music.play(state.music) : Music.stop(); $('music-hush').hidden = state.music === 'khong'; $('music-hush').textContent = hearing ? 'Dừng nghe thử' : 'Nghe thử'; };
$('musics').addEventListener('click', e => { if (e.target.closest('button')) listen(true); });
$('music-hush').onclick = () => listen(!hearing);

// ---------- Nhạc của bạn ----------
// clip: {total, peaks, parts, mp3, whole, start, sec, data, ready}. data là tệp sẽ gửi đi, cũng chính là tiếng nghe thử.
const mine = $('musics').lastChild, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let later = 0, worker = null, turn = 0;
const span = c => c.whole ? c.total : Math.min(c.sec, c.total);
function drawClip() {
  const c = state.clip; mine.hidden = $('clip-tools').hidden = $('clip-drop').hidden = !c; $('clip-pick').textContent = c ? 'Đổi bài khác' : 'Tải nhạc lên';
  if (!c) return;
  const fits = c.total <= Song.LONGEST;
  $('clip-mode').hidden = !fits || c.total < 15; $('clip-row').hidden = $('clip-long').hidden = c.whole;
  $('clip-whole').setAttribute('aria-pressed', c.whole); $('clip-some').setAttribute('aria-pressed', !c.whole);
  $('clip-start').max = Math.max(0, Math.floor(c.total - span(c))); $('clip-start').value = c.start; $('clip-sec').max = Math.floor(Math.min(Song.LONGEST, c.total) / 5) * 5; $('clip-sec').value = c.sec;
  $('clip-range').textContent = `Đoạn từ ${clock(c.start)} đến ${clock(c.start + span(c))}`; $('clip-start').setAttribute('aria-valuetext', $('clip-range').textContent);
  $('clip-length').textContent = `Dài ${clock(span(c))}`; $('clip-sec').setAttribute('aria-valuetext', $('clip-length').textContent);
  const v = $('clip-wave'), W = v.width = 640, H = v.height = 112, g = v.getContext('2d'), n = c.peaks.length, a = c.start / c.total, z = (c.start + span(c)) / c.total;
  g.fillStyle = '#f2b43055'; g.fillRect(a * W, 0, (z - a) * W, H);
  c.peaks.forEach((p, i) => { const t = (i + .5) / n, h = Math.max(3, p * (H - 12)); g.fillStyle = t >= a && t <= z ? '#14303d' : '#14303d59'; g.fillRect(i * W / n, (H - h) / 2, W / n * .65, h); });
}
const halt = () => { turn++; worker?.terminate(); worker = null; clearTimeout(later); };
// Nén ở luồng riêng. Trình duyệt không chạy được luồng riêng thì nén ngay trong trang, nghỉ giữa chừng.
function squeeze(c, tell) {
  const me = turn, make = () => Song.shape(c.parts, c.start, span(c));
  const here = async () => {
    const job = Song.encode(make());
    for (let r = job.next(); me === turn; r = job.next()) { if (r.done) return r.value; tell(r.value); await new Promise(f => setTimeout(f)); }
    return new Promise(() => {});
  };
  return new Promise((done, fail) => {
    const plan = () => { worker = null; here().then(done, fail); };
    try {
      const w = worker = new Worker('/song-worker.js', { type: 'module' }), parts = make();
      w.onmessage = e => { if (e.data.data) { w.terminate(); if (worker === w) worker = null; done(e.data.data); } else tell(e.data.part); };
      w.onerror = e => { e.preventDefault(); w.terminate(); if (me === turn) plan(); };
      w.postMessage(parts, parts.map(p => p.buffer));
    } catch { plan(); }
  });
}
function cutClip() {
  halt(); const c = state.clip, me = turn, weigh = d => say('clip-msg', `Đã xong. Nhạc dài ${clock(span(c))}, nặng ${(d.length / 1048576).toFixed(1).replace('.', ',')} MB.`); c.data = null;
  // MP3 ngắn thì cắt thẳng từ tệp gốc, không nén lại
  if (c.mp3 && span(c) <= Clip.SECONDS + 1) { const d = Clip.cutMp3(c.mp3.bytes, c.mp3.all, c.start, span(c)); if (d.length <= Clip.MAX_CLIP && Clip.kind(d)) c.data = d; }
  if (c.data) { c.ready = Promise.resolve(c.data); weigh(c.data); } else {
    const tell = p => { if (me === turn) say('clip-msg', `Đang nén nhạc… ${Math.round(p * 100)}%`); };
    tell(0); c.ready = squeeze(c, tell).then(d => { if (me === turn) { c.data = d; weigh(d); } return d; });
    c.ready.catch(() => { if (me === turn) say('clip-msg', 'Chưa nén được bài này. Hãy thử chọn một đoạn ngắn hơn.'); });
  }
  Music.own(async () => ({ parts: [await c.ready] })); save();
}
// Biết độ dài trước khi giải mã, vì giải mã cả bài rất dài sẽ làm điện thoại hết bộ nhớ
const lengthOf = file => new Promise(done => {
  const a = new Audio(), u = URL.createObjectURL(file), end = v => { URL.revokeObjectURL(u); done(v); };
  a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(NaN); setTimeout(() => end(NaN), 6000); a.src = u;
});
async function decodeAudio(file, least, short) {
  if (file.size > 30 * 1024 * 1024) throw new Error('Tệp này nặng quá 30 MB. Hãy chọn tệp nhẹ hơn.');
  await needSong();
  const bytes = new Uint8Array(await file.arrayBuffer()), all = Clip.frames(bytes), long = all ? all.length * all[0].sec : await lengthOf(file);
  if ((long > 600 && long < Infinity) || (!(long < Infinity) && file.size > 10 * 1024 * 1024)) throw new Error('Tệp này dài quá 10 phút. Hãy chọn tệp ngắn hơn.');
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let b;
  try { b = await new Off(1, 1, Clip.RATE).decodeAudioData(bytes.slice().buffer); } catch { throw new Error('Không đọc được tệp này. Hãy chọn tệp MP3, M4A hoặc WAV.'); }
  if (b.duration < least) throw new Error(short);
  return { b, bytes, all, long };
}
async function readMusic(file) {
  const { b, bytes, all, long } = await decodeAudio(file, 3, 'Đoạn nhạc này ngắn quá. Hãy chọn bài dài hơn 3 giây.');
  const rest = () => new Promise(r => setTimeout(r)), n = Math.min(2, b.numberOfChannels), parts = [], many = 160, peaks = new Array(many).fill(0);
  for (let c = 0; c < n; c++) { const d = b.getChannelData(c); parts.push(d); for (let i = 0; i < d.length; i++) { const k = Math.floor(i / d.length * many), v = Math.abs(d[i]); if (v > peaks[k]) peaks[k] = v; } await rest(); }
  const top = Math.max(...peaks); if (top < .001) throw new Error('Tệp này không có tiếng. Hãy chọn bài khác.');
  return { total: b.duration, peaks: peaks.map(p => p / top), parts, start: 0, sec: Math.min(90, Math.floor(b.duration / 5) * 5 || 5), whole: b.duration <= Song.LONGEST, mp3: all && Math.abs(long - b.duration) < 1 ? { bytes, all } : null };
}
$('clip-file').onchange = async () => {
  const file = $('clip-file').files[0]; $('clip-file').value = '';
  if (!file) return;
  listen(false); halt(); say('clip-msg', 'Đang đọc bài nhạc…');
  await new Promise(r => setTimeout(r, 30));
  try {
    state.clip = await readMusic(file); state.music = 'rieng'; cutClip(); drawClip(); mark(); listen(false);
    $('clip-tools').scrollIntoView({ block: 'nearest' });
  } catch (e) { say('clip-msg', e.message); if (state.clip && !state.clip.data) { cutClip(); say('clip-msg', e.message); } }
};
const moveClip = (s, set = {}) => {
  const c = Object.assign(state.clip, set); halt(); c.data = null; c.start = Math.max(0, Math.min(Math.floor(c.total - span(c)), Math.round(s))); drawClip();
  // chưa nén xong mà đã bấm lấy link thì chờ lần nén sắp tới
  c.ready = new Promise((done, fail) => { later = setTimeout(() => { cutClip(); c.ready.then(done, fail); if (hearing) listen(true); }, 350); }); c.ready.catch(() => {});
};
$('clip-start').oninput = () => moveClip(+$('clip-start').value);
$('clip-sec').oninput = () => moveClip(state.clip.start, { sec: +$('clip-sec').value });
$('clip-whole').onclick = () => moveClip(0, { whole: true });
$('clip-some').onclick = () => { if (state.clip.whole) moveClip(state.clip.start, { whole: false }); };
$('clip-wave').onpointerdown = $('clip-wave').onpointermove = e => {
  if (e.type === 'pointerdown') { try { e.target.setPointerCapture(e.pointerId); } catch {} } else if (!e.buttons) return;
  const r = e.target.getBoundingClientRect(), c = state.clip; if (!c.whole) moveClip((e.clientX - r.left) / r.width * c.total - span(c) / 2);
};
$('clip-drop').onclick = () => { halt(); delete state.clip; state.music = 'khong'; Music.own(null); drawClip(); mark(); listen(false); save(); say('clip-msg', ''); $('clip-file').focus(); };
drawClip(); listen(false);
if (lost.music) say('clip-msg', 'Tải lại trang làm mất bài nhạc của bạn. Hãy chọn lại bài.');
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
  if (t.id !== 't-wow') listen(false);
  if (t.id !== 't-mem') stopRec();
  Music.quiet();
  if (t.id === 't-mem') { shelf(); if (state.memories.length) scene3d?.display(held); }
  $('fields').scrollTop = 0; t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // Hàng nào cuộn ngang thì đưa lựa chọn đang dùng ra giữa
  for (const b of $(t.getAttribute('aria-controls')).querySelectorAll('[aria-pressed=true]')) {
    const row = b.parentNode; if (row.scrollWidth > row.clientWidth) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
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
  listen(false); stopRec(); Music.quiet();
  if (!open) { scene3d?.go(0); $('edit').focus(); }
};
$('edit').onclick = () => { panel(true); $('edit').textContent = 'Viết thư'; };
$('close').onclick = () => { if (skip) { skip = false; return; } panel(false); };
$('try').hidden = !scene3d;
$('try').onclick = () => { panel(false); $('edit').textContent = 'Quay lại viết thư'; scene3d.play(); if (state.music !== 'khong') Music.play(state.music); $('next').focus(); };

// ---------- Bảng trên điện thoại: kéo để đổi chiều cao, và chế độ gõ khi bàn phím mở ----------
const sheet = $('panel'), SIZES = [.36, .56, .9], narrow = matchMedia('(max-width:720px)'), vv = window.visualViewport;
let size = 1, pull = null, skip = false;
const fit = () => { scene3d?.layout(); };
const resize = n => {
  size = n; sheet.classList.add('glide'); sheet.style.setProperty('--sheet', SIZES[n] * 100 + 'dvh');
  setTimeout(() => { sheet.classList.remove('glide'); fit(); }, 240);
};
$('bar').addEventListener('pointerdown', e => {
  if (!narrow.matches || document.body.classList.contains('typing') || e.target.closest('button:not(#grip)')) return;
  pull = { id: e.pointerId, y: e.clientY, h: sheet.offsetHeight, moved: false };
  try { $('bar').setPointerCapture(e.pointerId); } catch {}
});
$('bar').addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return;
  const d = pull.y - e.clientY; if (Math.abs(d) > 6) pull.moved = true;
  if (pull.moved) sheet.style.setProperty('--sheet', Math.min(innerHeight * .92, Math.max(150, pull.h + d)) + 'px');
});
const release = e => {
  if (!pull || e.pointerId !== pull.id) return;
  const p = pull, part = sheet.offsetHeight / innerHeight; pull = null;
  if (!p.moved) { if (e.type === 'pointerup' && e.target.closest('#bar')) resize((size + 1) % 3); return; }
  const near = SIZES.reduce((a, v, i) => Math.abs(v - part) < Math.abs(SIZES[a] - part) ? i : a, 0);
  const d = p.y - e.clientY; // kéo một đoạn rõ ràng thì luôn sang nấc kế
  resize(near === size && Math.abs(d) > 45 ? Math.min(2, Math.max(0, size + Math.sign(d))) : near);
};
$('bar').addEventListener('pointerup', release); $('bar').addEventListener('pointercancel', release);
$('grip').onkeydown = e => {
  const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (d) { e.preventDefault(); resize(Math.min(2, Math.max(0, size + d))); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resize((size + 1) % 3); }
};
// Bàn phím ảo chỉ thu nhỏ vùng nhìn thấy, nên bảng phải tự ôm theo vùng đó
const typing = () => {
  const f = document.activeElement, on = !!vv && narrow.matches && !sheet.hidden && ['f-to', 'f-from', 'f-body', 'f-cap'].includes(f?.id) && vv.height * vv.scale < innerHeight - 120;
  const was = document.body.classList.contains('typing');
  document.body.classList.toggle('typing', on);
  sheet.style.top = on ? vv.offsetTop + 'px' : ''; sheet.style.height = on ? vv.height + 'px' : '';
  if (on && f.id === 'f-cap') f.scrollIntoView({ block: 'center' });
  if (was && !on) fit();
};
vv?.addEventListener('resize', typing); vv?.addEventListener('scroll', typing);
sheet.addEventListener('focusin', typing); sheet.addEventListener('focusout', () => setTimeout(typing));
// Đang gõ thì "Xong" chỉ cất bàn phím, chưa đóng bảng
$('close').addEventListener('pointerdown', e => {
  if (!document.body.classList.contains('typing')) return;
  e.preventDefault(); skip = true; document.activeElement.blur(); setTimeout(() => { skip = false; }, 600);
});

window.phongBi = scene3d;
window.draft = state;
}
