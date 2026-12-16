// Phrasé — petit serveur sans dépendance (Node 18+)
// Sert le site (dossier public/) et, si ANTHROPIC_API_KEY est défini, le tuteur IA sur /api/ai.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
const LIMIT = +process.env.AI_LIMIT_PER_HOUR || 60; // demandes par heure et par visiteur
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const cache = new Map();
function file(p) {
  if (cache.has(p)) return cache.get(p);
  const raw = fs.readFileSync(p), ext = path.extname(p);
  const o = { raw, gz: zlib.gzipSync(raw), br: zlib.brotliCompressSync(raw), type: TYPES[ext] || 'application/octet-stream', etag: '"' + require('crypto').createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
  cache.set(p, o); return o;
}
const hits = new Map();
function allowed(ip) {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (h.length >= LIMIT) { hits.set(ip, h); return false; }
  h.push(now); hits.set(ip, h); return true;
}
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('x-content-type-options', 'nosniff');
  if (url.pathname === '/api/ai/status') return send(res, 200, { enabled: !!KEY });
  if (url.pathname === '/api/ai' && req.method === 'POST') {
    if (!KEY) return send(res, 503, { error: 'disabled' });
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (!allowed(ip)) return send(res, 429, { error: 'rate_limited' });
    let body = '';
    req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
    req.on('end', async () => {
      try {
        const { prompt } = JSON.parse(body || '{}');
        if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 12000) return send(res, 400, { error: 'bad_request' });
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({ model: MODEL, max_tokens: 1500, messages: [{ role: 'user', content: prompt + '\n\nRespond with the JSON object only, no other text.' }] })
        });
        if (r.status === 429) return send(res, 429, { error: 'rate_limited' });
        if (!r.ok) { console.error('API', r.status, (await r.text()).slice(0, 300)); return send(res, 502, { error: 'upstream' }); }
        const j = await r.json(), text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
        const a = text.indexOf('{'), b = text.lastIndexOf('}');
        send(res, 200, { data: JSON.parse(text.slice(a, b + 1)) });
      } catch (e) { console.error(e.message); send(res, 500, { error: 'failed' }); }
    });
    return;
  }
  // fichiers statiques
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const full = path.normalize(path.join(PUB, p));
  if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(302, { location: '/' }); return res.end(); }
  const f = file(full);
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304); return res.end(); }
  const ae = req.headers['accept-encoding'] || '';
  const enc = /\bbr\b/.test(ae) ? 'br' : /gzip/.test(ae) ? 'gzip' : null;
  res.writeHead(200, { 'content-type': f.type, etag: f.etag, 'cache-control': p.endsWith('.html') ? 'no-cache' : 'public, max-age=86400', ...(enc ? { 'content-encoding': enc, vary: 'accept-encoding' } : {}) });
  res.end(enc === 'br' ? f.br : enc === 'gzip' ? f.gz : f.raw);
}).listen(PORT, () => console.log('Phrasé en ligne sur le port ' + PORT + (KEY ? ' · tuteur IA activé' : ' · tuteur IA désactivé')));
