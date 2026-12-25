// Catálogo Explainer (132 estilos doorlessai/explainer-video, MIT) — rotas locais.
// GET /api/explainer/catalogo · GET /explainer/<id> (demo) · /explainer/runtime/* · /explainer/vendor/three/*
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const BASE = path.join(RAIZ, 'motor', 'explainer');
const ID_OK = /^[a-z0-9][a-z0-9-]{1,60}$/;
const ARQ_OK = /^[a-z0-9][a-z0-9._-]{1,80}\.js$/i;

function dentro(base, alvo) { const p = path.resolve(base, alvo); return p.startsWith(path.resolve(base) + path.sep) ? p : null; }

export async function rotasExplainer(req, res, rota, { json, enviarArquivo }) {
  if (req.method !== 'GET') return false;
  if (rota === '/api/explainer/catalogo') {
    try { return json(res, 200, JSON.parse(await fsp.readFile(path.join(BASE, 'catalogo.json'), 'utf8'))), true; }
    catch { return json(res, 500, { erro: 'Catálogo Explainer não gerado. Rode: node motor/explainer/gerar-catalogo.mjs' }), true; }
  }
  let m = rota.match(/^\/explainer\/runtime\/([^/]+)$/);
  if (m && ARQ_OK.test(m[1])) {
    const p = dentro(path.join(BASE, 'runtime'), m[1]);
    if (p && fs.existsSync(p)) { enviarArquivo(req, res, p); return true; }
    res.writeHead(404); res.end(); return true;
  }
  m = rota.match(/^\/explainer\/vendor\/three\/(.+)$/);
  if (m) {
    const rel = decodeURIComponent(m[1]);
    if (!/^(build|examples\/jsm)\/[a-z0-9._/-]+\.js$/i.test(rel) || rel.includes('..')) { res.writeHead(403); res.end(); return true; }
    const p = dentro(path.join(RAIZ, 'node_modules', 'three'), rel);
    if (p && fs.existsSync(p)) { enviarArquivo(req, res, p); return true; }
    res.writeHead(404); res.end(); return true;
  }
  m = rota.match(/^\/explainer\/([^/]+)$/);
  if (m && ID_OK.test(m[1])) {
    const p = dentro(path.join(BASE, 'estilos'), path.join(m[1], 'demo', 'index.html'));
    if (!p || !fs.existsSync(p)) { res.writeHead(404); res.end(); return true; }
    let html = await fsp.readFile(p, 'utf8');
    html = html
      .replaceAll('/core/runtime/', '/explainer/runtime/')
      .replaceAll('/node_modules/three/', '/explainer/vendor/three/');
    if (!html.includes('type="importmap"')) html = html.replace(/<head([^>]*)>/i, `<head$1><script type="importmap">{"imports":{"three":"/explainer/vendor/three/build/three.module.js","three/addons/":"/explainer/vendor/three/examples/jsm/"}}</script>`);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; frame-ancestors 'self'" });
    res.end(html); return true;
  }
  return false;
}
