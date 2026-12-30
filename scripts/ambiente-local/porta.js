// Faz as vezes do Supabase para o ambiente local: login (qualquer senha, só pessoas fictícias) e repasse das leituras ao PostgREST.
const http = require('http'), crypto = require('crypto'), { execFileSync } = require('child_process');
const SEG = 'chave-local-so-desta-maquina-0123456789abcdef';
const b = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const jwt = (p) => { const h = b({ alg: 'HS256', typ: 'JWT' }) + '.' + b(p); return h + '.' + crypto.createHmac('sha256', SEG).update(h).digest('base64url'); };
const ler = (t) => { try { const [h, p, s] = t.split('.'); if (crypto.createHmac('sha256', SEG).update(h + '.' + p).digest('base64url') !== s) return null; return JSON.parse(Buffer.from(p, 'base64url')); } catch { return null; } };
const agora = () => Math.floor(Date.now() / 1000);
const pessoas = Object.fromEntries(execFileSync('psql', ['-h', '127.0.0.1', '-p', '5544', '-U', 'postgres', '-d', 'central', '-Atc', "select email||'|'||id from auth.users"]).toString().trim().split('\n').map((l) => l.split('|')));
const usuario = (id, email) => ({ id, aud: 'authenticated', role: 'authenticated', email, email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' });
const sessao = (email) => { const id = pessoas[email]; const exp = agora() + 36000; return { access_token: jwt({ sub: id, email, role: 'authenticated', aud: 'authenticated', session_id: crypto.randomUUID(), iat: agora() - 5, exp }), token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: email, user: usuario(id, email) }; };
if (process.argv[2] === 'chaves') { console.log(jwt({ role: 'anon', exp: agora() + 9e7 })); console.log(jwt({ role: 'service_role', exp: agora() + 9e7 })); process.exit(); }
http.createServer((q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  const partes = []; q.on('data', (d) => partes.push(d)); q.on('end', () => {
    const corpo = Buffer.concat(partes); const u = new URL(q.url, 'http://x');
    const j = (c, o) => { r.writeHead(c, { 'content-type': 'application/json', ...cors }); r.end(JSON.stringify(o)); };
    if (u.pathname.startsWith('/rest/v1/')) {
      const h = { ...q.headers }; delete h.host; delete h.apikey; delete h.connection;
      const p = http.request({ host: '127.0.0.1', port: 3901, path: q.url.replace('/rest/v1', ''), method: q.method, headers: h }, (x) => { r.writeHead(x.statusCode, { ...x.headers, ...cors }); x.pipe(r); });
      p.on('error', (e) => j(502, { message: String(e) })); return p.end(corpo);
    }
    if (u.pathname === '/auth/v1/token') { const d = JSON.parse(corpo || '{}'); const e = d.email || d.refresh_token; return pessoas[e] ? j(200, sessao(e)) : j(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
    if (u.pathname === '/auth/v1/user') { const c = ler((q.headers.authorization || '').slice(7)); return c?.sub ? j(200, usuario(c.sub, c.email)) : j(401, { code: 401, msg: 'invalid' }); }
    if (u.pathname.endsWith('jwks.json')) return j(200, { keys: [] });
    if (u.pathname === '/auth/v1/logout') return j(204, {});
    if (u.pathname === '/auth/v1/admin/users') return j(200, { users: Object.entries(pessoas).map(([e, i]) => usuario(i, e)), aud: 'authenticated' });
    j(404, { msg: 'sem rota local' });
  });
}).listen(3900, '127.0.0.1');
