import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/index.js';
import { createVerifier } from '../src/token.js';

const PROJECT = 'yourmail-9bba6';
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const pair = () => crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
export const [good, other] = await Promise.all([pair(), pair()]);
const jwk = async (k, kid) => ({ ...(await crypto.subtle.exportKey('jwk', k.publicKey)), kid });
export const K1 = await jwk(good, 'k1'), K2 = await jwk(other, 'k2');

export const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
export const sec = () => Math.floor(Date.now() / 1000);
export const claims = o => ({
  aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT, sub: 'uid-1',
  iat: sec() - 10, auth_time: sec() - 10, exp: sec() + 3600,
  email: 'an@example.com', name: 'Minh Ân', picture: 'https://example.com/a.png', ...o,
});
export const sign = async (o = {}, head = {}, k = good) => {
  const body = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...head }) + '.' + b64(claims(o));
  return body + '.' + Buffer.from(await crypto.subtle.sign(ALG, k.privateKey, Buffer.from(body))).toString('base64url');
};

// Database thật (SQLite) chạy đúng các tệp migration, bọc theo cách gọi của D1
const makeDb = () => {
  const db = new DatabaseSync(':memory:');
  for (const f of ['0001_users', '0002_letters', '0003_letter_style', '0004_letter_images', '0005_letter_memories', '0006_letter_music', '0007_letter_music_parts', '0008_letter_deleted', '0009_letter_voices', '0010_admin_log']) db.exec(readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), 'utf8'));
  const DB = { batch: async list => {
    db.exec('BEGIN');
    try { const out = []; for (const s of list) out.push(await s.all()); db.exec('COMMIT'); return out; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  }, prepare: sql => ({ bind: (...a) => {
    const all = () => db.prepare(sql).all(Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))).map(r => ({ ...r }));
    return { first: async () => all()[0] ?? null, all: async () => ({ results: all() }) };
  } }) };
  return { DB, db, rows: (table = 'users') => db.prepare('SELECT * FROM ' + table).all() };
};
export const setup = (opts = {}) => {
  const s = { keys: [K1], fetches: 0, fail: false, time: null, ...opts, ...makeDb() };
  const verify = createVerifier({
    now: () => s.time ?? Date.now(),
    fetch: async () => {
      s.fetches++;
      if (s.fail) throw new Error('mất mạng');
      return Response.json({ keys: s.keys }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
    },
  });
  const app = createApp(verify);
  s.call = (method, path, { token, body, headers } = {}) => app.fetch(new Request('https://x.test' + path, {
    method, body: body === undefined || typeof body === 'string' || body instanceof FormData || body instanceof Uint8Array ? body : JSON.stringify(body),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(body !== undefined && !(body instanceof FormData || body instanceof Uint8Array) && { 'Content-Type': 'application/json' }), ...headers },
  }), { DB: s.DB, FIREBASE_PROJECT_ID: PROJECT, ASSETS: s.ASSETS, IMAGE_STORE: s.store, ADMIN_UID: s.admin });
  s.me = token => s.call('GET', '/api/me', { token });
  return s;
};
