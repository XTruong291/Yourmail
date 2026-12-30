// Kiểm tra Firebase ID token bằng WebCrypto
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SKEW = 60; // giây, cho đồng hồ lệch nhau
const REFETCH_GAP = 10_000; // kid lạ không được ép tải lại khóa liên tục

export class BadToken extends Error {}
export class KeysUnavailable extends Error {}

const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const parse = s => JSON.parse(new TextDecoder().decode(bytes(s)));

export function createVerifier({ fetch = (...a) => globalThis.fetch(...a), now = Date.now } = {}) {
  let cache = { keys: [], fetched: -Infinity, expires: -Infinity };

  const load = async () => {
    try {
      const r = await fetch(KEYS_URL, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const { keys } = await r.json();
      if (!Array.isArray(keys) || !keys.length) throw new Error('Không có khóa');
      const age = Number(/max-age=(\d+)/.exec(r.headers.get('Cache-Control'))?.[1] ?? 0);
      cache = { keys, fetched: now(), expires: now() + age * 1000 };
    } catch (e) {
      throw new KeysUnavailable('Không tải được khóa của Google', { cause: e });
    }
  };
  const findKey = async kid => {
    const find = () => cache.keys.find(k => k.kid === kid);
    if (now() >= cache.expires) { await load(); return find(); }
    if (!find() && now() - cache.fetched >= REFETCH_GAP) await load();
    return find();
  };

  return async function verify(token, projectId) {
    const need = ok => { if (!ok) throw new BadToken('Token không hợp lệ'); };
    let head, claims, sig, signed;
    try {
      const parts = token.split('.');
      need(parts.length === 3);
      head = parse(parts[0]); claims = parse(parts[1]); sig = bytes(parts[2]);
      signed = new TextEncoder().encode(parts[0] + '.' + parts[1]);
    } catch { need(false); }

    need(projectId && head && claims);
    need(head.alg === 'RS256' && typeof head.kid === 'string');
    const t = now() / 1000;
    need(claims.aud === projectId && claims.iss === 'https://securetoken.google.com/' + projectId);
    need(Number.isFinite(claims.exp) && claims.exp > t);
    need(Number.isFinite(claims.iat) && claims.iat <= t + SKEW);
    need(Number.isFinite(claims.auth_time) && claims.auth_time <= t + SKEW);
    need(typeof claims.sub === 'string' && claims.sub);

    const jwk = await findKey(head.kid);
    need(jwk);
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ['verify']);
    need(await crypto.subtle.verify(alg, key, sig, signed));
    return claims;
  };
}
