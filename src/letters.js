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
};
const MAX_NAME = 28, MAX_BODY = 900, MAX_BYTES = 16 * 1024;
const PER_DAY = 20, DAY = 24 * 60 * 60 * 1000;

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}

const newId = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function readJson(request) {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') ?? '')) throw new HttpError(415, 'json_only');
  const chunks = [];
  let size = 0;
  // Đếm khi đọc, vì Content-Length có thể thiếu hoặc sai
  for await (const c of request.body ?? []) {
    if ((size += c.byteLength) > MAX_BYTES) throw new HttpError(413, 'too_large');
    chunks.push(c);
  }
  try {
    return JSON.parse(await new Blob(chunks).text());
  } catch { throw new HttpError(400, 'invalid_letter'); }
}

function check(input) {
  const bad = () => { throw new HttpError(400, 'invalid_letter'); };
  if (!input || typeof input !== 'object') bad();
  const name = v => {
    if (typeof v !== 'string') bad();
    const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    return s.length <= MAX_NAME ? s : bad();
  };
  if (typeof input.body !== 'string') bad();
  const body = input.body.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  if (!body.trim() || body.length > MAX_BODY || !COLORS.includes(input.color)) bad();
  let style = null;
  if (input.style != null) {
    if (typeof input.style !== 'object' || Array.isArray(input.style)) bad();
    style = {};
    for (const [k, v] of Object.entries(input.style)) {
      if (!Object.hasOwn(STYLE, k) || !STYLE[k].includes(v)) bad();
      style[k] = v;
    }
  }
  return { to: name(input.to), from: name(input.from), body, color: input.color, style: style && JSON.stringify(style) };
}

const link = (request, id) => new URL('/t/' + id, request.url).href;

export async function create(env, request, user) {
  const l = check(await readJson(request)), id = newId(), now = Date.now();
  // Giới hạn nằm ngay trong câu INSERT nên nhiều yêu cầu cùng lúc cũng không vượt được
  const row = await env.DB.prepare(
    `INSERT INTO letters (id, user_id, sender_name, recipient_name, body, envelope_color, created_at, style)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?10
     WHERE (SELECT count(*) FROM letters WHERE user_id = ?2 AND created_at > ?8) < ?9
     RETURNING id`
  ).bind(id, user.id, l.from, l.to, l.body, l.color, now, now - DAY, PER_DAY, l.style).first();
  if (!row) throw new HttpError(429, 'daily_limit');
  return { id, link: link(request, id) };
}

export async function list(env, request, user) {
  const { results } = await env.DB.prepare(
    `SELECT id, recipient_name AS "to", created_at, opened_at, status FROM letters
     WHERE user_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT 50`
  ).bind(user.id).all();
  return { letters: results.map(l => ({ ...l, link: link(request, l.id) })) };
}

export async function revoke(env, id, user) {
  const row = await env.DB.prepare(
    `UPDATE letters SET status = 'revoked' WHERE id = ?1 AND user_id = ?2 RETURNING status`
  ).bind(id, user.id).first();
  if (!row) throw new HttpError(404, 'not_found');
  return row;
}

export async function envelope(env, id) {
  const row = await env.DB.prepare(
    `SELECT sender_name AS "from", recipient_name AS "to", envelope_color AS color, style
     FROM letters WHERE id = ?1 AND status = 'sent'`
  ).bind(id).first();
  if (!row) throw new HttpError(404, 'not_found');
  return { ...row, style: JSON.parse(row.style) };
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
  return row;
}
