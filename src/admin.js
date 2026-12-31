import { HttpError, MAX_STORE, readBytes, USED, wipe } from './letters.js';
// Màn quản trị: chỉ trả về ngày tháng, trạng thái và dung lượng. Không bao giờ trả tên, nội dung, email, link hay id của thư.
// Thư được gọi bằng "số dòng-lúc tạo", không suy ra link được.
const PAGE = 50, MAX_PICK = 50, DAY = 24 * 60 * 60 * 1000;
const FILTERS = {
  all: ['1', 'l.created_at DESC'],
  revoked: ["l.status = 'revoked'", 'l.created_at DESC'],
  unopened: ["l.status = 'sent' AND l.opened_at IS NULL AND l.created_at < ?1", 'l.created_at'],
  large: ['1', 'size DESC, l.created_at DESC'],
};
const FILES = `SELECT letter_id, size, kind = 'paper' AS paper, kind <> 'paper' AS photo, 0 AS memory, 0 AS music, 0 AS voice FROM letter_images
  UNION ALL SELECT letter_id, size, 0, 0, 1, 0, 0 FROM letter_memories
  UNION ALL SELECT letter_id, size, 0, 0, 0, 1, 0 FROM letter_music
  UNION ALL SELECT letter_id, size, 0, 0, 0, 1, 0 FROM letter_music_parts
  UNION ALL SELECT letter_id, size, 0, 0, 0, 0, 1 FROM letter_voices`;
const KINDS = ['photo', 'paper', 'memory', 'music', 'voice'];

export async function list(env, request) {
  const q = new URL(request.url).searchParams, bad = () => { throw new HttpError(400, 'invalid_query'); };
  const number = (key, or, low, high) => { const v = q.get(key) ?? String(or); return /^\d{1,5}$/.test(v) && +v >= low && +v <= high ? +v : bad(); };
  const filter = q.get('filter') ?? 'all', days = number('days', 90, 1, 3650), page = number('page', 0, 0, 10000);
  if (!Object.hasOwn(FILTERS, filter)) bad();
  const [where, order] = FILTERS[filter];
  const [letters, totals, log] = (await env.DB.batch([
    env.DB.prepare(
      `SELECT l.rowid || '-' || l.created_at AS handle, l.created_at, l.status, l.opened_at IS NOT NULL AS opened, coalesce(sum(f.size), 0) AS size,
         ${KINDS.map(k => `coalesce(max(f.${k}), 0) AS ${k}`).join(', ')}
       FROM letters l LEFT JOIN (${FILES}) f ON f.letter_id = l.id
       WHERE l.deleted_at IS NULL AND ?1 IS NOT NULL AND ${where} GROUP BY l.rowid ORDER BY ${order}, l.rowid LIMIT ${PAGE + 1} OFFSET ?2`
    ).bind(Date.now() - days * DAY, page * PAGE),
    env.DB.prepare(`SELECT ${USED} AS used, (SELECT count(*) FROM letters WHERE deleted_at IS NULL) AS total`).bind(),
    env.DB.prepare('SELECT at, count FROM admin_log ORDER BY at DESC LIMIT 5').bind(),
  ])).map(r => r.results);
  return {
    ...totals[0], room: env.IMAGE_STORE ?? MAX_STORE, log, more: letters.length > PAGE,
    letters: letters.slice(0, PAGE).map(l => ({ handle: l.handle, created_at: l.created_at, status: l.status, opened: !!l.opened, size: l.size, kinds: KINDS.filter(k => l[k]) })),
  };
}

// Chỉ xóa đúng những thư được chọn, mỗi lần tối đa 50
export async function remove(env, request) {
  const bad = () => { throw new HttpError(400, 'invalid_query'); };
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') ?? '')) throw new HttpError(415, 'json_only');
  let input;
  try { input = JSON.parse(new TextDecoder().decode(await readBytes(request, 8192))); } catch (e) { if (e instanceof HttpError) throw e; bad(); }
  const picked = input?.letters;
  if (!Array.isArray(picked) || !picked.length || picked.length > MAX_PICK) bad();
  const list = JSON.stringify(picked.map(h => (typeof h === 'string' && /^\d{1,10}-\d{1,15}$/.test(h) ? h.split('-').map(Number) : bad())));
  const chosen = "(rowid, created_at) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?2))", now = Date.now();
  const [before, done, ...rest] = await env.DB.batch([
    env.DB.prepare(`SELECT ${USED} AS used`).bind(),
    ...wipe(env, chosen, now, [list]),
    env.DB.prepare(`INSERT INTO admin_log (at, count) SELECT ?1, count(*) FROM letters WHERE deleted_at = ?1 AND ${chosen} HAVING count(*) > 0`).bind(now, list),
    env.DB.prepare(`SELECT ${USED} AS used`).bind(),
  ]);
  return { deleted: done.results.length, freed: before.results[0].used - rest.at(-1).results[0].used };
}
