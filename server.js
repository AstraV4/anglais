// Tournure — serveur sans dépendance (Node 18+)
// - sert le site (dossier public/)
// - comptes : inscription, connexion, sauvegarde de la progression (dossier DATA_DIR)
// - tuteur IA sur /api/ai si ANTHROPIC_API_KEY est défini
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
const AI_LIMIT = +process.env.AI_LIMIT_PER_HOUR || 60;
const MAX_STATE = 3 * 1024 * 1024;

fs.mkdirSync(path.join(DATA, 'states'), { recursive: true });

// ---------- secret de session (variable SESSION_SECRET, sinon généré une fois et gardé dans DATA_DIR) ----------
let SECRET = process.env.SESSION_SECRET || '';
if (!SECRET) {
  const f = path.join(DATA, 'secret.key');
  try { SECRET = fs.readFileSync(f, 'utf8').trim(); } catch { SECRET = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, SECRET, { mode: 0o600 }); }
}

// ---------- stockage ----------
const USERS_FILE = path.join(DATA, 'users.json');
let users = {};
try { users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); } catch { users = {}; }
function writeAtomic(file, text) { const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }
const saveUsers = () => writeAtomic(USERS_FILE, JSON.stringify(users));
const stateFile = id => path.join(DATA, 'states', id.replace(/[^a-f0-9]/g, '') + '.json');
function readState(id) { try { return JSON.parse(fs.readFileSync(stateFile(id), 'utf8')); } catch { return null; } }

// ---------- mots de passe ----------
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
function checkPw(pw, u) { const h = Buffer.from(hashPw(pw, u.salt), 'hex'), ref = Buffer.from(u.hash, 'hex'); return h.length === ref.length && crypto.timingSafeEqual(h, ref); }

// ---------- sessions (cookie signé) ----------
const b64 = s => Buffer.from(s).toString('base64url');
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function makeCookie(u, secure) {
  const payload = b64(JSON.stringify({ id: u.id, v: u.v || 0, exp: Date.now() + 180 * 864e5 }));
  return `ph_s=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${180 * 86400}${secure ? '; Secure' : ''}`;
}
function session(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)ph_s=([^;]+)/); if (!m) return null;
  const [payload, sig] = m[1].split('.'); if (!payload || !sig) return null;
  const good = sign(payload); if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try { const p = JSON.parse(Buffer.from(payload, 'base64url').toString()); if (p.exp < Date.now()) return null;
    const u = Object.values(users).find(x => x.id === p.id); return u && (u.v || 0) === p.v ? u : null; } catch { return null; }
}

// ---------- limites ----------
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), h = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (h.length >= max) { buckets.set(key, h); return true; }
  h.push(now); buckets.set(key, h); return false;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of buckets) if (!v.some(t => now - t < 3600e3)) buckets.delete(k); }, 600e3).unref();

// ---------- utilitaires HTTP ----------
const ipOf = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const isSecure = req => req.headers['x-forwarded-proto'] === 'https';
function send(res, code, obj, headers = {}) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }); res.end(JSON.stringify(obj)); }
function readJSON(req, max) {
  return new Promise((ok, ko) => {
    if (!/application\/json/.test(req.headers['content-type'] || '')) return ko(new Error('type'));
    let body = '', size = 0;
    req.on('data', c => { size += c.length; if (size > max) { ko(new Error('size')); req.destroy(); } else body += c; });
    req.on('end', () => { try { ok(JSON.parse(body || '{}')); } catch (e) { ko(e); } });
  });
}
const NAME_RE = /^[a-zA-Z0-9_.-]{3,20}$/;

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  try {
    if (p === '/api/ai/status') return send(res, 200, { enabled: !!KEY });

    if (p === '/api/me' && m === 'GET') {
      const u = session(req); if (!u) return send(res, 200, { user: null });
      const st = readState(u.id);
      return send(res, 200, { user: { name: u.name }, state: st ? st.state : null, upd: st ? st.upd : 0 });
    }

    if (p === '/api/auth/signup' && m === 'POST') {
      if (limited('signup:' + ipOf(req), 10, 3600e3)) return send(res, 429, { error: 'Trop de comptes créés. Réessaie plus tard.' });
      const { name, password } = await readJSON(req, 4096);
      if (typeof name !== 'string' || !NAME_RE.test(name)) return send(res, 400, { error: 'Le pseudo doit faire 3 à 20 caractères : lettres, chiffres, point, tiret ou _.' });
      if (typeof password !== 'string' || password.length < 8 || password.length > 200) return send(res, 400, { error: 'Le mot de passe doit faire au moins 8 caractères.' });
      const key = name.toLowerCase();
      if (users[key]) return send(res, 409, { error: 'Ce pseudo est déjà pris.' });
      const salt = crypto.randomBytes(16).toString('hex');
      const u = { id: crypto.randomBytes(12).toString('hex'), name, salt, hash: hashPw(password, salt), created: Date.now(), v: 0 };
      users[key] = u; saveUsers();
      return send(res, 201, { user: { name } }, { 'set-cookie': makeCookie(u, isSecure(req)) });
    }

    if (p === '/api/auth/login' && m === 'POST') {
      const ip = ipOf(req);
      if (limited('login:' + ip, 20, 900e3)) return send(res, 429, { error: 'Trop de tentatives. Réessaie dans 15 minutes.' });
      const { name, password } = await readJSON(req, 4096);
      const u = typeof name === 'string' && users[name.toLowerCase()];
      if (!u || typeof password !== 'string' || !checkPw(password, u)) return send(res, 401, { error: 'Pseudo ou mot de passe incorrect.' });
      return send(res, 200, { user: { name: u.name } }, { 'set-cookie': makeCookie(u, isSecure(req)) });
    }

    if (p === '/api/auth/logout' && m === 'POST') {
      return send(res, 200, { ok: true }, { 'set-cookie': 'ph_s=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
    }

    if (p === '/api/auth/password' && m === 'POST') {
      const u = session(req); if (!u) return send(res, 401, { error: 'not_logged_in' });
      if (limited('pw:' + u.id, 10, 3600e3)) return send(res, 429, { error: 'Trop de tentatives.' });
      const { current, password } = await readJSON(req, 4096);
      if (typeof current !== 'string' || !checkPw(current, u)) return send(res, 401, { error: 'Mot de passe actuel incorrect.' });
      if (typeof password !== 'string' || password.length < 8) return send(res, 400, { error: 'Le nouveau mot de passe doit faire au moins 8 caractères.' });
      u.salt = crypto.randomBytes(16).toString('hex'); u.hash = hashPw(password, u.salt); u.v = (u.v || 0) + 1; saveUsers();
      return send(res, 200, { ok: true }, { 'set-cookie': makeCookie(u, isSecure(req)) });
    }

    if (p === '/api/state' && m === 'PUT') {
      const u = session(req); if (!u) return send(res, 401, { error: 'not_logged_in' });
      if (limited('state:' + u.id, 240, 3600e3)) return send(res, 429, { error: 'rate_limited' });
      const { state } = await readJSON(req, MAX_STATE);
      if (!state || typeof state !== 'object' || Array.isArray(state)) return send(res, 400, { error: 'bad_state' });
      const upd = Math.min(+state.upd || Date.now(), Date.now() + 60e3);
      const cur = readState(u.id);
      if (cur && cur.upd > upd) return send(res, 409, { state: cur.state, upd: cur.upd });
      writeAtomic(stateFile(u.id), JSON.stringify({ upd, state }));
      return send(res, 200, { upd });
    }

    if (p === '/api/account' && m === 'DELETE') {
      const u = session(req); if (!u) return send(res, 401, { error: 'not_logged_in' });
      const { password } = await readJSON(req, 4096);
      if (typeof password !== 'string' || !checkPw(password, u)) return send(res, 401, { error: 'Mot de passe incorrect.' });
      delete users[u.name.toLowerCase()]; saveUsers(); try { fs.unlinkSync(stateFile(u.id)); } catch {}
      return send(res, 200, { ok: true }, { 'set-cookie': 'ph_s=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
    }

    if (p === '/api/ai' && m === 'POST') {
      if (!KEY) return send(res, 503, { error: 'disabled' });
      if (limited('ai:' + ipOf(req), AI_LIMIT, 3600e3)) return send(res, 429, { error: 'rate_limited' });
      const { prompt } = await readJSON(req, 20000);
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 12000) return send(res, 400, { error: 'bad_request' });
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: 1500, messages: [{ role: 'user', content: prompt + '\n\nRespond with the JSON object only, no other text.' }] })
      });
      if (r.status === 429) return send(res, 429, { error: 'rate_limited' });
      if (!r.ok) { console.error('API', r.status, (await r.text()).slice(0, 300)); return send(res, 502, { error: 'upstream' }); }
      const j = await r.json(), text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      return send(res, 200, { data: JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) });
    }

    return send(res, 404, { error: 'not_found' });
  } catch (e) {
    if (e.message === 'type') return send(res, 415, { error: 'json_required' });
    if (e.message === 'size') return send(res, 413, { error: 'too_large' });
    console.error(e.message); return send(res, 400, { error: 'bad_request' });
  }
}

// ---------- fichiers statiques ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const cache = new Map();
function file(p) {
  if (cache.has(p)) return cache.get(p);
  const raw = fs.readFileSync(p);
  const o = { raw, gz: zlib.gzipSync(raw), br: zlib.brotliCompressSync(raw), type: TYPES[path.extname(p)] || 'application/octet-stream', etag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
  cache.set(p, o); return o;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'same-origin');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
  const full = path.normalize(path.join(PUB, p));
  if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(302, { location: '/' }); return res.end(); }
  const f = file(full);
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304); return res.end(); }
  const ae = req.headers['accept-encoding'] || '', enc = /\bbr\b/.test(ae) ? 'br' : /gzip/.test(ae) ? 'gzip' : null;
  res.writeHead(200, { 'content-type': f.type, etag: f.etag, 'cache-control': p.endsWith('.html') ? 'no-cache' : 'public, max-age=3600', ...(enc ? { 'content-encoding': enc, vary: 'accept-encoding' } : {}) });
  res.end(enc === 'br' ? f.br : enc === 'gzip' ? f.gz : f.raw);
}).listen(PORT, () => console.log(`Tournure en ligne sur le port ${PORT} · données dans ${DATA} · tuteur IA ${KEY ? 'activé' : 'désactivé'}`));
