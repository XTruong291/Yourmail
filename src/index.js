import { createVerifier, BadToken } from './token.js';

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

const text = v => (typeof v === 'string' && v ? v : null);

export function createApp(verify = createVerifier()) {
  const health = async env => {
    try {
      await env.DB.prepare('SELECT 1').first();
      return json({ ok: true, database: true });
    } catch (e) {
      console.error('Database không trả lời', e);
      return json({ ok: false, database: false }, 503);
    }
  };

  const me = async (env, request) => {
    const token = /^Bearer (\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
    if (!token) return json({ error: 'unauthorized' }, 401);
    try {
      const c = await verify(token, env.FIREBASE_PROJECT_ID);
      const now = Date.now();
      const user = await env.DB.prepare(
        `INSERT INTO users (id, firebase_uid, email, name, photo_url, created_at, last_login_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT (firebase_uid) DO UPDATE SET
           email = excluded.email, name = excluded.name,
           photo_url = excluded.photo_url, last_login_at = excluded.last_login_at
         RETURNING id, name, email, photo_url AS photo`
      ).bind(crypto.randomUUID(), c.sub, text(c.email), text(c.name), text(c.picture), now).first();
      return json(user);
    } catch (e) {
      if (e instanceof BadToken) return json({ error: 'unauthorized' }, 401);
      console.error('Không xử lý được /api/me', e);
      return json({ error: 'unavailable' }, 503);
    }
  };

  const routes = { '/api/health': health, '/api/me': me };

  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      if (!Object.hasOwn(routes, pathname)) return json({ error: 'not_found' }, 404);
      if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
      return routes[pathname](env, request);
    },
  };
}

export default createApp();
