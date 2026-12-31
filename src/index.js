import { createVerifier, BadToken } from './token.js';
import * as letters from './letters.js';
import * as admin from './admin.js';

const { HttpError } = letters;
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

const text = v => (typeof v === 'string' && v ? v : null);
const ID = '([A-Za-z0-9_-]{22})';

export function createApp(verify = createVerifier()) {
  const claims = async (env, request) => {
    const token = /^Bearer (\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
    if (!token) throw new BadToken('Thiếu token');
    return verify(token, env.FIREBASE_PROJECT_ID);
  };
  const signedIn = async (env, request) => {
    const c = await claims(env, request);
    return env.DB.prepare(
      `INSERT INTO users (id, firebase_uid, email, name, photo_url, created_at, last_login_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
       ON CONFLICT (firebase_uid) DO UPDATE SET
         email = excluded.email, name = excluded.name,
         photo_url = excluded.photo_url, last_login_at = excluded.last_login_at
       RETURNING id, name, email, photo_url AS photo`
    ).bind(crypto.randomUUID(), c.sub, text(c.email), text(c.name), text(c.picture), Date.now()).first();
  };

  // Màn quản trị chỉ dành cho một tài khoản, ghi trong secret ADMIN_UID. Ai khác, hay khi chưa đặt secret, thì như gõ nhầm địa chỉ.
  const boss = run => async (env, request) => {
    const uid = await claims(env, request).then(c => c.sub, () => null);
    if (!env.ADMIN_UID || !uid || uid !== env.ADMIN_UID) return json({ error: 'not_found' }, 404);
    return json(await run(env, request));
  };
  const ADMIN = /^\/api\/admin\//;

  const health = async env => {
    try {
      await env.DB.prepare('SELECT 1').first();
      return json({ ok: true, database: true });
    } catch (e) {
      console.error('Database không trả lời', e);
      return json({ ok: false, database: false }, 503);
    }
  };

  // Trang đọc thư. Không đưa tên hay nội dung vào HTML, vì ứng dụng chat tự tải trang để xem trước.
  const page = async (env, request) => {
    const r = await env.ASSETS.fetch(new Request(new URL('/letter', request.url), { method: request.method }));
    const out = new Response(r.body, r);
    out.headers.set('X-Robots-Tag', 'noindex');
    out.headers.set('Referrer-Policy', 'no-referrer');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('X-Frame-Options', 'DENY');
    out.headers.set('Permissions-Policy', 'microphone=(), camera=(), geolocation=()');
    return out;
  };

  const routes = [
    ['/api/health', { GET: health }],
    ['/api/me', { GET: async (env, rq) => json(await signedIn(env, rq)) }],
    ['/api/letters', {
      GET: async (env, rq) => json(await letters.list(env, rq, await signedIn(env, rq))),
      POST: async (env, rq) => json(await letters.create(env, rq, await signedIn(env, rq)), 201),
    }],
    [`/api/letters/${ID}`, { GET: async (env, rq, id) => json(await letters.envelope(env, id)) }],
    [`/api/letters/${ID}/revoke`, { POST: async (env, rq, id) => json(await letters.revoke(env, id, await signedIn(env, rq))) }],
    [`/api/letters/${ID}/delete`, { POST: async (env, rq, id) => json(await letters.remove(env, id, await signedIn(env, rq))) }],
    [`/api/letters/${ID}/open`, {
      POST: async (env, rq, id) => {
        // Token hỏng hay thiếu thì coi như khách, người nhận vẫn phải đọc được thư
        const uid = await claims(env, rq).then(c => c.sub, () => null);
        return json(await letters.open(env, id, uid));
      },
    }],
    [`/api/letters/${ID}/(?:images/(photo|ink|paper|memory[0-2])|(music(?:/[0-9])?|voice/[0-2]))`, {
      GET: async (env, rq, id, kind, music) => letters.image(env, id, kind ?? music, await claims(env, rq).then(c => c.sub, () => null)),
    }],
    ['/api/admin/letters', { GET: boss(admin.list) }],
    ['/api/admin/delete', { POST: boss(admin.remove) }],
    ['/t/[^/]*', { GET: page, HEAD: page }],
  ].map(([path, methods]) => [new RegExp(`^${path}$`), methods]);

  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      for (const [re, methods] of routes) {
        const m = re.exec(pathname);
        if (!m) continue;
        if (!Object.hasOwn(methods, request.method)) return ADMIN.test(pathname) ? json({ error: 'not_found' }, 404) : json({ error: 'method_not_allowed' }, 405);
        try {
          return await methods[request.method](env, request, ...m.slice(1));
        } catch (e) {
          if (e instanceof BadToken) return json({ error: 'unauthorized' }, 401);
          if (e instanceof HttpError) return json({ error: e.message }, e.status);
          console.error('Lỗi máy chủ', e);
          return json({ error: 'unavailable' }, 503);
        }
      }
      return json({ error: 'not_found' }, 404);
    },
  };
}

export default createApp();
