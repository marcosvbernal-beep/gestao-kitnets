/* Servidor local do programa: o celular conversa com o PC por aqui. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.pdf': 'application/pdf'
};
const ICONES = require('./icones.js');
const ESTATICOS = /^\/(index\.html|estilo\.css|sw\.js|manifest\.json|js\/[A-Za-z0-9_.-]+\.js)$/;

function norm(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function iguais(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}
function json(res, status, obj) {
  const t = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(t) });
  res.end(t);
}
function lerCorpo(req, limite) {
  return new Promise((resolve, reject) => {
    const partes = []; let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total > limite) { const e = new Error('grande'); e.status = 413; reject(e); req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}

function iniciar(o) {
  const falhas = new Map(); // ip -> { n, desde }
  const bloqueado = ip => { const f = falhas.get(ip); return !!f && f.n >= 10 && Date.now() - f.desde < 60000; };
  const falhou = ip => {
    let f = falhas.get(ip);
    if (!f || Date.now() - f.desde > 60000) f = { n: 0, desde: Date.now() };
    f.n++; falhas.set(ip, f);
  };
  const autorizado = (req, url) => {
    let tok = '';
    const h = req.headers['authorization'] || '';
    if (/^Bearer /i.test(h)) tok = h.slice(7);
    else tok = url.searchParams.get('t') || '';
    return iguais(norm(tok), norm(o.getToken()));
  };

  const srv = http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress || '';
    try {
      const url = new URL(req.url, 'http://x');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Mid, X-Nome');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

      if (url.pathname.startsWith('/api/')) {
        if (url.pathname === '/api/ping') return json(res, 200, { ok: true, app: 'gestao-kitnets', versao: o.versao, auth: autorizado(req, url) });
        if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas. Aguarde um minuto.' });
        if (!autorizado(req, url)) { falhou(ip); return json(res, 401, { erro: 'codigo' }); }

        if (url.pathname === '/api/sync' && req.method === 'POST') {
          const corpo = JSON.parse((await lerCorpo(req, 60 * 1024 * 1024)).toString('utf8'));
          const db = o.sync(corpo.db);
          return json(res, 200, { db });
        }
        if (url.pathname === '/api/doc' && req.method === 'POST') {
          const mid = req.headers['x-mid'];
          const nome = decodeURIComponent(req.headers['x-nome'] || 'arquivo');
          const buf = await lerCorpo(req, 45 * 1024 * 1024);
          return json(res, 200, o.salvarDoc(mid, nome, buf));
        }
        if (url.pathname === '/api/doc' && req.method === 'GET') {
          const p = o.caminhoDoc(url.searchParams.get('arq'));
          if (!p || !fs.existsSync(p)) return json(res, 404, { erro: 'nao encontrado' });
          res.writeHead(200, {
            'Content-Type': TIPOS[path.extname(p).toLowerCase()] || 'application/octet-stream',
            'Content-Length': fs.statSync(p).size, 'Cache-Control': 'private, max-age=3600'
          });
          return fs.createReadStream(p).pipe(res);
        }
        if (url.pathname === '/api/doc/del' && req.method === 'POST') {
          const corpo = JSON.parse((await lerCorpo(req, 1024 * 1024)).toString('utf8'));
          return json(res, 200, { ok: !!o.apagarDoc(corpo.arq) });
        }
        return json(res, 404, { erro: 'rota' });
      }

      // arquivos do programa (página do celular). Não têm dados, só o código.
      if (req.method === 'GET') {
        const rel = url.pathname === '/' ? '/index.html' : url.pathname;
        const ic = ICONES[rel.slice(1)];
        if (ic) { res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': ic.length, 'Cache-Control': 'public, max-age=86400' }); return res.end(ic); }
        if (ESTATICOS.test(rel)) {
          const f = path.join(o.raiz, rel);
          return fs.readFile(f, (err, data) => {
            if (err) return json(res, 404, { erro: 'nao encontrado' });
            res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'text/plain', 'Cache-Control': 'no-cache' });
            res.end(data);
          });
        }
      }
      return json(res, 404, { erro: 'nao encontrado' });
    } catch (err) {
      if (!res.headersSent) json(res, err.status || 500, { erro: String(err.message || err) });
    }
  });
  srv.on('error', e => { if (o.onErro) o.onErro(e); });
  srv.listen(o.porta, '0.0.0.0');
  return srv;
}

module.exports = { iniciar };
