// VolktraEditor — rotas do aprimorador de voz (narrações voz-*).
// Extraído de servidor.mjs sem mudar comportamento; dependências injetadas
// (vozesOcupadas é o mesmo Set do servidor: limpeza/exclusão consultam ele).
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
import { aprimorarVoz } from '../motor/voz.mjs';
import { EXT_AUDIO, slug, nomeSeguro } from './servidor-ajudantes.mjs';

/** Atende a rota se for de voz; quem chama confere res.writableEnded. */
export async function rotasVoz(req, res, rota, url, { json, lerCorpo, enviarArquivo, listarVozes, pastaDaVoz, lerInfoVoz, vozesOcupadas }) {
  // ---------- API: aprimorador de voz ----------
  if (rota === '/api/vozes' && req.method === 'GET') return json(res, 200, await listarVozes());
  // cria voz-<nome> (se o nome já existe, vira voz-<nome>-2, -3…)
  if (rota === '/api/vozes' && req.method === 'POST') {
    const d = JSON.parse(await lerCorpo(req));
    const titulo = String(d.titulo || '').trim();
    const base = slug(titulo);
    if (!base) return json(res, 400, { erro: 'Dê um nome para a narração.' });
    let id = base, n = 2;
    while (fs.existsSync(pastaDaVoz(id))) id = `${base}-${n++}`;
    const pasta = pastaDaVoz(id);
    await fsp.mkdir(path.join(pasta, 'trabalho'), { recursive: true });
    await fsp.writeFile(path.join(pasta, 'voz.json'), JSON.stringify({ titulo, id, original: null, status: 'enviando', criadoEm: new Date().toISOString() }, null, 1), 'utf8');
    return json(res, 201, { id, pasta: `projetos\\voz-${id}` });
  }
  // envio da narração original: PUT /api/vozes/<id>/arquivo?nome=minha-voz.mp3
  let mv = rota.match(/^\/api\/vozes\/([a-z0-9-]+)\/arquivo$/);
  if (mv && req.method === 'PUT') {
    const pasta = pastaDaVoz(mv[1]);
    if (!pasta || !fs.existsSync(pasta)) return json(res, 404, { erro: 'Narração não encontrada.' });
    const nome = nomeSeguro(url.searchParams.get('nome'));
    if (!nome || !EXT_AUDIO.includes(path.extname(nome).toLowerCase())) return json(res, 400, { erro: 'Envie um áudio (MP3, WAV, M4A, OGG, FLAC).' });
    if (/^(voz_aprimorada|original_cortado)\./i.test(nome)) return json(res, 400, { erro: 'Renomeie o arquivo (esse nome é o do resultado).' });
    const destino = path.join(pasta, nome);
    await new Promise((ok, falha) => {
      const out = fs.createWriteStream(destino + '.parcial');
      req.pipe(out);
      out.on('finish', ok); out.on('error', falha); req.on('error', falha);
    });
    await fsp.rename(destino + '.parcial', destino);
    const info = await lerInfoVoz(pasta);
    Object.assign(info, { original: nome, status: 'aguardando' });
    await fsp.writeFile(path.join(pasta, 'voz.json'), JSON.stringify(info, null, 1), 'utf8');
    return json(res, 200, { ok: true, nome });
  }
  // aprimorar (pode repetir com outros ajustes sem reenviar): POST /api/vozes/<id>/aprimorar { ruido, estilo, ambiente, tom, ... }
  mv = rota.match(/^\/api\/vozes\/([a-z0-9-]+)\/aprimorar$/);
  if (mv && req.method === 'POST') {
    const pasta = pastaDaVoz(mv[1]);
    if (!pasta || !fs.existsSync(pasta)) return json(res, 404, { erro: 'Narração não encontrada.' });
    const info = await lerInfoVoz(pasta);
    if (!info.original) return json(res, 400, { erro: 'Envie o áudio primeiro.' });
    if (vozesOcupadas.has(pasta)) return json(res, 409, { erro: 'Essa narração já está sendo aprimorada. Espere terminar.' });
    vozesOcupadas.add(pasta);
    try { return json(res, 200, await aprimorarVoz(pasta, info.original, JSON.parse(await lerCorpo(req) || '{}'))); }
    catch (e) { return json(res, 500, { erro: e.message }); }
    finally { vozesOcupadas.delete(pasta); }
  }
  mv = rota.match(/^\/api\/vozes\/([a-z0-9-]+)\/abrir$/);
  if (mv && req.method === 'POST') {
    const pasta = pastaDaVoz(mv[1]);
    if (!pasta || !fs.existsSync(pasta)) return json(res, 404, { erro: 'Narração não encontrada.' });
    exec(`explorer "${pasta}"`, { windowsHide: true });
    return json(res, 200, { ok: true });
  }
  // ouvir/baixar: GET /vozes/<id>/<arquivo de áudio>
  mv = rota.match(/^\/vozes\/([a-z0-9-]+)\/([^/]+)$/);
  if (mv && req.method === 'GET') {
    const nome = nomeSeguro(decodeURIComponent(mv[2]));
    if (!nome || !EXT_AUDIO.includes(path.extname(nome).toLowerCase())) { res.writeHead(404); return res.end(); }
    const baixar = url.searchParams.has('baixar') ? (nome.startsWith('voz_aprimorada') ? `${mv[1]}-aprimorada${path.extname(nome)}` : nome) : null;
    return enviarArquivo(req, res, path.join(pastaDaVoz(mv[1]), nome), baixar);
  }

}
