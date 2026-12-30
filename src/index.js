const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/health') {
      if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
      try {
        await env.DB.prepare('SELECT 1').first();
        return json({ ok: true, database: true });
      } catch (e) {
        console.error('Database không trả lời', e);
        return json({ ok: false, database: false }, 503);
      }
    }

    return json({ error: 'not_found' }, 404);
  },
};
