import { kind as clipType, MAX_CLIP } from '../public/clip.js';
import { info as songInfo, MAX_SONG, MAX_VOICE, RATE, VOICE } from '../public/song.js';
// Lưu, đọc và thu hồi thư. Không ghi nội dung hay id thư vào log.
// Khớp với các bảng trong public/paper.js, có test kiểm tra
export const COLORS = ['cham', 'sen', 'nga', 'do', 'luc', 'oai', 'kraft', 'den'];
// Thư không có kiểu, hoặc thiếu khóa nào, thì trang web dùng giao diện mặc định cho khóa đó
export const STYLE = {
  font: ['thanh', 'mem', 'but', 'tron', 'net', 'co', 'tho'],
  size: ['vua', 'nho', 'lon'],
  align: ['trai', 'giua'],
  paper: ['gach', 'tron', 'ke', 'oly', 'cu', 'hoa'],
  paperColor: ['kem', 'trang', 'hong', 'xanh', 'vang'],
  scene: ['tuong', 'dem', 'bien', 'kraft', 'dao', 'phan', 'troi', 'la', 'dem-tron'],
  ink: ['xanh', 'den', 'reu', 'man', 'tia', 'nau'],
  stamp: ['thuyen', 'sen', 'den', 'non', 'dao', 'tet', 'tim', 'banh', 'meo'],
  sealColor: ['do', 'vang', 'hong', 'luc', 'cham', 'den'],
  sealMark: ['hoa', 'tim', 'sao', 'trang', 'chu'],
  deco: ['khong', 'tim', 'sao', 'sen', 'tet', 'tiec'],
  fall: ['khong', 'hoa', 'tim', 'tet'],
  burst: ['khong', 'giay'],
  reveal: ['ngay', 'dan'],
  music: ['khong', 'piano', 'dan', 'hop', 'tet', 'sinh', 'rieng'],
};
const MAX_NAME = 28, MAX_BODY = 900, MAX_BYTES = 16 * 1024;
// Ảnh nằm trong D1 nên phải có trần: mỗi ảnh 700 KB, tất cả ảnh 300 MB (base64 trong D1 chiếm hơn khoảng một phần ba)
const IMAGES = ['photo', 'ink', 'paper'], MAX_IMAGE = 700 * 1024;
export const MAX_STORE = 300 * 1024 * 1024;
// Ảnh kỷ niệm: tối đa ba tấm, tên phần trong form là memory0, memory1, memory2
export const FRAMES = ['polaroid', 'tem', 'phim', 'bang', 'go', 'tim'];
const MAX_MEMORIES = 3, MAX_MEMORY = 300 * 1024, MAX_CAPTION = 60;
export const USED = '(SELECT coalesce(sum(size), 0) FROM letter_images) + (SELECT coalesce(sum(size), 0) FROM letter_memories) + (SELECT coalesce(sum(size), 0) FROM letter_music) + (SELECT coalesce(sum(size), 0) FROM letter_music_parts) + (SELECT coalesce(sum(size), 0) FROM letter_voices)';
// Mỗi dòng trong D1 tối đa 2 MB, nên nhạc được chia phần
const PART = 500 * 1024;
const PER_DAY = 20, DAY = 24 * 60 * 60 * 1000;

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}

const newId = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function readBytes(request, max) {
  // Có Content-Length thì Cloudflare bảo đảm phần thân dài đúng chừng đó: đọc một mạch, đỡ phải chép lại
  const said = request.headers.get('Content-Length');
  if (/^\d+$/.test(said ?? '')) {
    if (+said > max) throw new HttpError(413, 'too_large');
    const all = new Uint8Array(await request.arrayBuffer());
    if (all.length > max) throw new HttpError(413, 'too_large');
    return all;
  }
  const chunks = [];
  let size = 0;
  // Đếm khi đọc, vì Content-Length có thể thiếu hoặc sai
  for await (const c of request.body ?? []) {
    if ((size += c.byteLength) > max) throw new HttpError(413, 'too_large');
    chunks.push(c);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return all;
}
const parse = text => { try { return JSON.parse(text); } catch { throw new HttpError(400, 'invalid_letter'); } };

// Nhìn vài byte đầu để biết loại ảnh thật, không tin tên tệp hay kiểu do trình duyệt khai
function imageType(b) {
  const is = (at, ...v) => v.every((x, i) => b[at + i] === x);
  if (is(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (is(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  throw new HttpError(415, 'image_type');
}
const toBase64 = b => {
  if (b.toBase64) return b.toBase64();
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Thư chữ gửi bằng JSON. Thư có ảnh, nhạc hay voice gửi thành một gói: 4 byte độ dài phần đầu, phần đầu là JSON {letter, parts: [[tên, số byte], ...]},
// rồi các tệp nối liền nhau. Cắt gói này gần như không tốn CPU, còn tách form thì vượt mức miễn phí của Workers khi thư nặng.
// Form vẫn được nhận cho những trang mở từ trước bản 2.13.
function unpack(b) {
  const bad = () => { throw new HttpError(400, 'invalid_letter'); };
  if (b.length < 4) bad();
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true);
  if (n > MAX_BYTES + 1024) throw new HttpError(413, 'too_large');
  if (4 + n > b.length) bad();
  const head = parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  if (!head || !Array.isArray(head.parts) || head.parts.length > 9) bad();
  let at = 4 + n;
  const parts = head.parts.map(p => {
    if (!Array.isArray(p) || typeof p[0] !== 'string' || !Number.isInteger(p[1]) || p[1] < 0) bad();
    return [p[0], b.subarray(at, at += p[1])];
  });
  if (at !== b.length) bad();
  return { input: head.letter, parts };
}
async function unform(raw, type) {
  const bad = () => { throw new HttpError(400, 'invalid_letter'); };
  let form, input;
  const parts = [];
  try { form = await new Response(raw, { headers: { 'Content-Type': type } }).formData(); } catch { bad(); }
  for (const [kind, v] of form) {
    if (kind === 'letter') {
      if (input !== undefined || typeof v !== 'string') bad();
      if (v.length > MAX_BYTES) throw new HttpError(413, 'too_large');
      input = parse(v);
    } else if (typeof v === 'string') bad();
    else parts.push([kind, new Uint8Array(await v.arrayBuffer())]);
  }
  return { input, parts };
}
async function readLetter(request) {
  const type = request.headers.get('Content-Type') ?? '';
  if (/^application\/json\s*(;|$)/i.test(type)) return { input: parse(new TextDecoder().decode(await readBytes(request, MAX_BYTES))), images: [], prints: [], clips: [], voices: [] };
  const pack = /^application\/octet-stream\s*(;|$)/i.test(type);
  if (!pack && !/^multipart\/form-data\s*;/i.test(type)) throw new HttpError(415, 'json_only');
  const raw = await readBytes(request, 2 * MAX_IMAGE + MAX_MEMORIES * (MAX_MEMORY + MAX_VOICE) + MAX_SONG + 2 * MAX_BYTES);
  const bad = () => { throw new HttpError(400, 'invalid_letter'); };
  const { input, parts } = pack ? unpack(raw) : await unform(raw, type);
  const images = [], prints = [], clips = [], voices = [];
  for (const [kind, bytes] of parts) {
    if (kind === 'music') {
      if (clips.length) bad();
      if (bytes.length > MAX_SONG) throw new HttpError(413, 'too_large');
      const type = songInfo(bytes) ? 'application/octet-stream' : bytes.length <= MAX_CLIP ? clipType(bytes) : null;
      if (!type) throw new HttpError(415, 'music_type');
      for (let at = 0; at < bytes.length; at += PART) { const b = bytes.subarray(at, at + PART); clips.push({ part: clips.length, type, size: b.length, data: toBase64(b) }); }
      continue;
    }
    if (/^voice[0-2]$/.test(kind)) {
      const slot = +kind.at(-1);
      if (voices.some(v => v.slot === slot)) bad();
      if (bytes.length > MAX_VOICE) throw new HttpError(413, 'too_large');
      const about = songInfo(bytes);
      if (!about || about.channels !== 1 || about.samples > (VOICE + .5) * RATE) throw new HttpError(415, 'voice_type');
      voices.push({ slot, seconds: Math.max(1, Math.round(about.samples / RATE)), type: 'application/octet-stream', size: bytes.length, data: toBase64(bytes) });
      continue;
    }
    const slot = /^memory[0-2]$/.test(kind) ? +kind.at(-1) : -1;
    if (!(IMAGES.includes(kind) || slot >= 0) || [...images, ...prints].some(i => i.kind === kind)) bad();
    if (bytes.length > (slot < 0 ? MAX_IMAGE : MAX_MEMORY)) throw new HttpError(413, 'too_large');
    (slot < 0 ? images : prints).push({ kind, slot, type: imageType(bytes), size: bytes.length, data: toBase64(bytes) });
  }
  if (images.filter(i => i.kind !== 'paper').length > 1) bad();
  return { input, images, prints, clips, voices };
}

function check(input, images, prints, clips, voices) {
  const bad = () => { throw new HttpError(400, 'invalid_letter'); };
  if (!input || typeof input !== 'object') bad();
  const name = (v, max = MAX_NAME) => {
    if (typeof v !== 'string') bad();
    const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    return s.length <= max ? s : bad();
  };
  if (typeof input.body !== 'string') bad();
  const body = input.body.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  const drawn = images.some(i => i.kind !== 'paper'); // thư là ảnh thì không cần gõ chữ
  if (!(body.trim() || drawn) || body.length > MAX_BODY || !COLORS.includes(input.color)) bad();
  let style = null;
  if (input.style != null) {
    if (typeof input.style !== 'object' || Array.isArray(input.style)) bad();
    style = {};
    for (const [k, v] of Object.entries(input.style)) {
      if (!Object.hasOwn(STYLE, k) || !STYLE[k].includes(v)) bad();
      style[k] = v;
    }
  }
  // Chọn nhạc riêng thì phải kèm đoạn nhạc, và ngược lại
  if ((style?.music === 'rieng') !== (clips.length > 0)) bad();
  // Mỗi ảnh kỷ niệm phải có đúng một khung và lời ghi, theo cùng thứ tự
  const about = input.memories ?? [];
  if (!Array.isArray(about) || about.length !== prints.length || about.length > MAX_MEMORIES) bad();
  const memories = about.map((m, slot) => {
    const print = prints.find(p => p.slot === slot);
    if (!print || !m || typeof m !== 'object' || !FRAMES.includes(m.frame)) bad();
    // có voice thì phải có vạch sóng âm, và ngược lại
    const voice = voices.find(v => v.slot === slot);
    if (voice ? typeof m.voice !== 'string' || !/^\d{32}$/.test(m.voice) : m.voice != null) bad();
    if (voice) voice.bars = m.voice;
    return { ...print, frame: m.frame, caption: name(m.caption ?? '', MAX_CAPTION) };
  });
  if (voices.some(v => !v.bars)) bad();
  return { memories, to: name(input.to), from: name(input.from), body, color: input.color, style: style && JSON.stringify(style) };
}

const link = (request, id) => new URL('/t/' + id, request.url).href;

export async function create(env, request, user) {
  const { input, images, prints, clips, voices } = await readLetter(request);
  const l = check(input, images, prints, clips, voices), id = newId(), now = Date.now();
  // Giới hạn nằm ngay trong câu INSERT nên nhiều yêu cầu cùng lúc cũng không vượt được
  const size = [...images, ...l.memories, ...clips, ...voices].reduce((n, i) => n + i.size, 0), room = env.IMAGE_STORE ?? MAX_STORE;
  const letter = env.DB.prepare(
    `INSERT INTO letters (id, user_id, sender_name, recipient_name, body, envelope_color, created_at, style)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?10
     WHERE (SELECT count(*) FROM letters WHERE user_id = ?2 AND created_at > ?8) < ?9
       AND (?11 = 0 OR ${USED} + ?11 <= ?12)
     RETURNING id`
  ).bind(id, user.id, l.from, l.to, l.body, l.color, now, now - DAY, PER_DAY, l.style, size, room);
  // batch là một giao dịch: thư và ảnh cùng được lưu, hoặc không gì được lưu
  const [{ results: [row] }] = await env.DB.batch([letter, ...images.map(i => env.DB.prepare(
    `INSERT INTO letter_images (letter_id, kind, type, size, data)
     SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM letters WHERE id = ?1)`
  ).bind(id, i.kind, i.type, i.size, i.data)), ...l.memories.map(m => env.DB.prepare(
    `INSERT INTO letter_memories (letter_id, slot, frame, caption, type, size, data)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE EXISTS (SELECT 1 FROM letters WHERE id = ?1)`
  ).bind(id, m.slot, m.frame, m.caption, m.type, m.size, m.data)), ...clips.map(c => env.DB.prepare(
    `INSERT INTO letter_music_parts (letter_id, part, type, size, data) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM letters WHERE id = ?1)`
  ).bind(id, c.part, c.type, c.size, c.data)), ...voices.map(v => env.DB.prepare(
    `INSERT INTO letter_voices (letter_id, slot, seconds, bars, type, size, data)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE EXISTS (SELECT 1 FROM letters WHERE id = ?1)`
  ).bind(id, v.slot, v.seconds, v.bars, v.type, v.size, v.data))]);
  if (!row) {
    const { used } = await env.DB.prepare(`SELECT ${USED} AS used`).bind().first();
    throw size && used + size > room ? new HttpError(507, 'images_full') : new HttpError(429, 'daily_limit');
  }
  return { id, link: link(request, id) };
}

export async function list(env, request, user) {
  const { results } = await env.DB.prepare(
    `SELECT id, recipient_name AS "to", created_at, opened_at, status FROM letters
     WHERE user_id = ?1 AND deleted_at IS NULL ORDER BY created_at DESC, rowid DESC LIMIT 50`
  ).bind(user.id).all();
  return { letters: results.map(l => ({ ...l, link: link(request, l.id) })) };
}

export async function revoke(env, id, user) {
  const row = await env.DB.prepare(
    `UPDATE letters SET status = 'revoked' WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL RETURNING status`
  ).bind(id, user.id).first();
  if (!row) throw new HttpError(404, 'not_found');
  return row;
}

// Các câu xóa hẳn những thư thỏa điều kiện where, trong đó ?1 là lúc xóa còn args bắt đầu từ ?2. Câu đầu trả về một dòng cho mỗi thư bị xóa.
export const wipe = (env, where, now, args) => [
  env.DB.prepare(
    `UPDATE letters SET status = 'revoked', deleted_at = ?1, sender_name = '', recipient_name = '', body = '', envelope_color = '', style = NULL, opened_at = NULL
     WHERE ${where} AND deleted_at IS NULL RETURNING 1 AS done`
  ).bind(now, ...args),
  ...['letter_images', 'letter_memories', 'letter_music', 'letter_music_parts', 'letter_voices'].map(table => env.DB.prepare(
    `DELETE FROM ${table} WHERE letter_id IN (SELECT id FROM letters WHERE ${where} AND deleted_at = ?1)`
  ).bind(now, ...args)),
];
// Xóa hẳn: ảnh, nhạc và mọi chữ của thư mất ngay trong một giao dịch, nên chỗ chứa được trả lại.
// Giữ một dòng trống để giới hạn số thư mỗi ngày vẫn tính thư này.
export async function remove(env, id, user) {
  const [{ results: [row] }] = await env.DB.batch(wipe(env, 'id = ?2 AND user_id = ?3', Date.now(), [id, user.id]));
  if (!row) throw new HttpError(404, 'not_found');
  return { deleted: true };
}

// Nhạc riêng: {parts, size}, còn thư từ bản 2.10 thì là true
const songOf = (music, old) => (music[0].parts ? { music: music[0] } : old.length ? { music: true } : {});
const songQueries = (env, id) => [
  env.DB.prepare('SELECT count(*) AS parts, sum(size) AS size FROM letter_music_parts WHERE letter_id = ?1').bind(id),
  env.DB.prepare('SELECT 1 FROM letter_music WHERE letter_id = ?1').bind(id),
];
const song = async (env, id) => songOf(...(await env.DB.batch(songQueries(env, id))).map(r => r.results));

export async function envelope(env, id) {
  const row = await env.DB.prepare(
    `SELECT sender_name AS "from", recipient_name AS "to", envelope_color AS color, style
     FROM letters WHERE id = ?1 AND status = 'sent'`
  ).bind(id).first();
  if (!row) throw new HttpError(404, 'not_found');
  const style = JSON.parse(row.style);
  return { ...row, style, ...(style?.music === 'rieng' && await song(env, id)) };
}

// uid là Firebase uid nếu người mở có đăng nhập. Người viết tự xem lại thì không tính là đã mở.
export async function open(env, id, uid) {
  const row = await env.DB.prepare(
    `UPDATE letters SET opened_at = CASE
       WHEN user_id = (SELECT id FROM users WHERE firebase_uid = ?2) THEN opened_at
       ELSE COALESCE(opened_at, ?3) END
     WHERE id = ?1 AND status = 'sent' RETURNING body`
  ).bind(id, uid ?? null, Date.now()).first();
  if (!row) throw new HttpError(404, 'not_found');
  const [images, memories, music, old, voices] = await env.DB.batch([
    env.DB.prepare('SELECT kind FROM letter_images WHERE letter_id = ?1').bind(id),
    env.DB.prepare('SELECT frame, caption FROM letter_memories WHERE letter_id = ?1 ORDER BY slot').bind(id),
    ...songQueries(env, id),
    env.DB.prepare('SELECT slot, seconds, bars FROM letter_voices WHERE letter_id = ?1').bind(id),
  ]).then(all => all.map(r => r.results));
  for (const { slot, ...voice } of voices) if (memories[slot]) memories[slot].voice = voice;
  return { ...row, ...(images.length && { images: images.map(r => r.kind) }), ...(memories.length && { memories }), ...songOf(music, old) };
}

// Ảnh và voice theo đúng luật của nội dung: chỉ xem được khi thư đã bóc, hoặc là người viết, và thư chưa bị thu hồi.
// Nhạc thì có link là nghe được, vì nhạc vang lên từ lúc phong bì còn dán.
export async function image(env, id, kind, uid) {
  // music là đoạn nhạc của thư gửi từ bản 2.10, music/0, music/1... là các phần nhạc sau này
  const [table, where, key] = kind === 'music' ? ['letter_music', '?2 IS NULL', null] : kind.startsWith('music/') ? ['letter_music_parts', 'i.part = ?2', +kind.at(-1)]
    : kind.startsWith('voice/') ? ['letter_voices', 'i.slot = ?2', +kind.at(-1)] : kind.startsWith('memory') ? ['letter_memories', 'i.slot = ?2', +kind.at(-1)] : ['letter_images', 'i.kind = ?2', kind];
  const row = await env.DB.prepare(
    `SELECT i.type, i.data FROM ${table} i JOIN letters l ON l.id = i.letter_id
     WHERE l.id = ?1 AND ${where} AND l.status = 'sent'
       AND (${kind.startsWith('music') ? '1' : '0'} OR l.opened_at IS NOT NULL OR l.user_id = (SELECT id FROM users WHERE firebase_uid = ?3))`
  ).bind(id, key, uid ?? null).first();
  if (!row) throw new HttpError(404, 'not_found');
  return new Response(fromBase64(row.data), { headers: {
    'Content-Type': row.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin',
  } });
}
