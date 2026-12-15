// api.sportswing.app: receives the "Want a coach for your sport?" form on the landing page.
// POST /contact { sports, name, email, message } keeps a copy in the KV namespace MESSAGES for 90 days and emails it
// to the address in the secret CONTACT_TO, with the writer as Reply-To. It works if either one does, so a message is
// not lost when the email fails.
const SPORTS = { tennis: 'Tennis', golf: 'Golf', baseball: 'Baseball', other: 'Another sport' };
const KEEP = 90 * 24 * 3600, MAX_BODY = 32_000;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin'), ours = origin === env.ALLOWED_ORIGIN;
    const cors = ours ? { 'access-control-allow-origin': origin, vary: 'Origin' } : { vary: 'Origin' };
    const answer = (status, body) => Response.json(body, { status, headers: cors });

    if (new URL(request.url).pathname !== '/contact') return answer(404, { error: 'not found' });
    if (!ours) return answer(403, { error: 'not allowed from here' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (request.method !== 'POST') return answer(405, { error: 'method not allowed' });
    if (Number(request.headers.get('content-length')) > MAX_BODY) return answer(413, { error: 'too long' });
    if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success) return answer(429, { error: 'too many messages' });

    let b;
    try { b = await request.json(); } catch { b = null; }
    if (!b || typeof b !== 'object') return answer(400, { error: 'bad request' });
    const [status, body] = await receive(b, env);
    return answer(status, body);
  },
};

async function receive(b, env) {
  const clean = (v, max) => (typeof v === 'string' ? v : '').replace(/\r/g, '').trim().slice(0, max);
  const name = clean(b.name, 120).replace(/[\n<>"]/g, ' '), email = clean(b.email, 254), message = clean(b.message, 5000);
  const sports = Object.keys(SPORTS).filter(s => Array.isArray(b.sports) && b.sports.includes(s));
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return [422, { error: 'invalid email' }];
  if (!sports.length && !message) return [422, { error: 'nothing asked' }];
  // the hidden field: a person never fills it. Answer as if it worked, keep nothing.
  if (clean(b.extra, 200)) return [200, { ok: true }];

  const at = new Date().toISOString();
  const [kept, sent] = await Promise.all([
    attempt('keep', () => env.MESSAGES.put(`contact:${at}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify({ at, sports, name, email, message }), { expirationTtl: KEEP })),
    env.CONTACT_TO ? attempt('email', () => env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: 'contact@sportswing.app', name: 'Sportswing contact form' },
      replyTo: name ? { email, name } : email,
      subject: `Sportswing: ${sports.map(s => SPORTS[s]).join(', ') || 'a message'} (${name || email})`,
      text: `From: ${name ? name + ' ' : ''}<${email}>\nSports: ${sports.map(s => SPORTS[s]).join(', ') || 'none picked'}\nSent: ${at}\n\n${message || '(no message)'}\n\n-- \nSent from https://sportswing.app/#sports. Reply to this email to answer.`,
    })) : false,
  ]);
  return kept || sent ? [200, { ok: true }] : [503, { error: 'could not send' }];
}

// true when it worked. The log names the step and the error, never what the person wrote.
async function attempt(step, fn) {
  try { await fn(); return true; } catch (e) { console.error(JSON.stringify({ event: 'contact_failed', step, code: e?.code, error: e?.message })); return false; }
}
