// VolktraEditor — rotas da biblioteca: fontes, sons e músicas, Kit Premium,
// modelos, ganchos, temas de legenda e visuais (paletas/estilos/transições).
// Extraído de servidor.mjs sem mudar comportamento; dependências injetadas.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
import { listarFontes, lerNomes, registrar, baixarGoogle, PASTA_FONTES } from '../motor/fontes.mjs';
import { lerBiblioteca, importarSom, atualizarSom, tirarDoCatalogo, PASTA_SONS, EXT_AUDIO as EXT_SONS, LIMITES as LIMITES_SONS } from '../motor/sons.mjs';
import { EFEITOS } from '../motor/efeitos.mjs';
import { MUSICAS as MUSICAS_PROGRAMA } from '../motor/musica.mjs';
import { TEMAS, TEMA_PADRAO } from '../motor/temas.mjs';
import { temPremium, infoKit, listarJsonKit, lerJsonKit } from '../motor/premium.mjs';
import { nomeSeguro } from './servidor-ajudantes.mjs';

/** Atende a rota se for da biblioteca; quem chama confere res.writableEnded. */
export async function rotasBiblioteca(req, res, rota, url, { json, lerCorpo, enviarArquivo, visuais, estilosExcluidos, paraLixeira }) {
  // ---------- API: biblioteca de fontes ----------
  if (rota === '/api/fontes' && req.method === 'GET') return json(res, 200, listarFontes());
  // temas da legenda (cores + jeito de destacar a palavra falada) — motor\temas.mjs
  // Kit Premium: está instalado? (a tela mostra o selo e esconde o que depende dele)
  if (rota === '/api/premium' && req.method === 'GET') return json(res, 200, { instalado: temPremium(), kit: infoKit() });
  // modelos prontos do kit: ?tipo=edicao (premium\\modelos, por área) | carrossel | thumbnail (premium\\carrossel)
  if (rota === '/api/modelos' && req.method === 'GET') {
    const tipo = url.searchParams.get('tipo') || 'edicao';
    const lista = tipo === 'edicao' ? listarJsonKit('modelos') : listarJsonKit('carrossel').filter((m) => m.tipo === tipo);
    return json(res, 200, { modelos: lista });
  }
  // banco de ganchos e chamadas finais do kit (menu Roteiro)
  if (rota === '/api/ganchos' && req.method === 'GET') return json(res, 200, lerJsonKit('ganchos.json') || { ganchos: [], chamadas: [] });
  if (rota === '/api/temas' && req.method === 'GET') return json(res, 200, { temas: TEMAS, padrao: TEMA_PADRAO });
  // paletas do vídeo animado (motor\visuais.mjs)
  if (rota === '/api/visuais' && req.method === 'GET') {
    const v = await visuais();
    // estilos excluídos pelo usuário (Estilos de vídeo → 🗑) não vão para a tela; a lista deles vai junto para esconder os cartões fixos
    const excluidos = [...estilosExcluidos()].filter((id) => id !== v.ESTILO_PADRAO);
    const estilos = Object.fromEntries(Object.entries(v.ESTILOS).filter(([id]) => !excluidos.includes(id)));
    return json(res, 200, { paletas: v.PALETAS, padrao: v.PALETA_PADRAO, estilos, excluidos, estiloPadrao: v.ESTILO_PADRAO, transicoes: v.TRANSICOES });
  }

  // enviar uma fonte: PUT /api/fontes?nome=MinhaFonte.ttf (corpo = arquivo)
  if (rota === '/api/fontes' && req.method === 'PUT') {
    const nome = nomeSeguro(url.searchParams.get('nome'));
    if (!nome || !['.ttf', '.otf'].includes(path.extname(nome).toLowerCase())) return json(res, 400, { erro: 'Envie um arquivo .ttf ou .otf.' });
    const destino = path.join(PASTA_FONTES, nome);
    if (fs.existsSync(destino)) return json(res, 409, { erro: `Já existe ${nome} na biblioteca.` });
    const corpo = Buffer.from(await lerCorpo(req, 30_000_000, true));
    fs.mkdirSync(PASTA_FONTES, { recursive: true });
    const temp = destino + '.parcial';
    await fsp.writeFile(temp, corpo);
    try { lerNomes(temp); } catch (e) { await fsp.rm(temp, { force: true }); return json(res, 400, { erro: `Arquivo não é uma fonte válida (${e.message}).` }); }
    await fsp.rename(temp, destino);
    registrar(nome, { origem: 'Enviada por você', licenca: 'confira se a licença permite uso em vídeo', enviadaEm: new Date().toISOString() });
    return json(res, 200, { ok: true, arquivo: nome });
  }
  // baixar do Google Fonts: POST /api/fontes/google { familia, peso }
  if (rota === '/api/fontes/google' && req.method === 'POST') {
    const d = JSON.parse(await lerCorpo(req));
    try { return json(res, 200, { ok: true, arquivo: await baixarGoogle(d.familia, d.peso) }); }
    catch (e) { return json(res, 400, { erro: e.message }); }
  }
  if (rota === '/api/fontes/abrir' && req.method === 'POST') { exec(`explorer "${PASTA_FONTES}"`, { windowsHide: true }); return json(res, 200, { ok: true }); }
  let mf = rota.match(/^\/fontes\/([^/]+)$/);
  if (mf && req.method === 'GET') {
    const nome = nomeSeguro(decodeURIComponent(mf[1]));
    if (!nome || !['.ttf', '.otf'].includes(path.extname(nome).toLowerCase())) { res.writeHead(404); return res.end(); }
    return enviarArquivo(req, res, path.join(PASTA_FONTES, nome));
  }

  // ---------- API: biblioteca de sons (tela "Sons e músicas"; motor\sons.mjs + efeitos.mjs + musica.mjs) ----------
  if (rota === '/api/sons' && req.method === 'GET') {
    const url = (s) => `/biblioteca-sons/${s.arquivo.split('/').map(encodeURIComponent).join('/')}`;
    const meus = lerBiblioteca().map((s) => ({ ...s, url: url(s) }));
    return json(res, 200, {
      musicas: [
        ...Object.entries(MUSICAS_PROGRAMA).map(([id, m]) => ({ id, nome: m.nome, desc: m.desc, programa: true, url: `/musicas/${id}.mp3` })),
        ...meus.filter((s) => s.tipo === 'musica'),
      ],
      efeitos: [
        ...Object.entries(EFEITOS).map(([id, desc]) => ({ id, nome: id, desc, programa: true, url: `/efeitos/${id}.mp3` })),
        ...meus.filter((s) => s.tipo === 'efeito'),
      ],
      limites: LIMITES_SONS, extensoes: EXT_SONS,
    });
  }
  // importar: PUT /api/sons?nome=arquivo.mp3&tipo=auto|efeito|musica[&rotulo=Nome bonito] (corpo = arquivo)
  if (rota === '/api/sons' && req.method === 'PUT') {
    const nome = nomeSeguro(url.searchParams.get('nome'));
    if (!nome || !EXT_SONS.includes(path.extname(nome).toLowerCase())) return json(res, 400, { erro: `Envie um arquivo de áudio (${EXT_SONS.join(' ')}).` });
    const dir = path.join(PASTA_SONS, '.importando'); fs.mkdirSync(dir, { recursive: true });
    const temp = path.join(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${path.extname(nome).toLowerCase()}`);
    try {
      let tam = 0;
      await new Promise((ok, falha) => {
        const out = fs.createWriteStream(temp);
        req.on('data', (p) => { tam += p.length; if (tam > 300_000_000) { req.destroy(); falha(new Error('Arquivo grande demais (máximo 300 MB).')); } });
        req.pipe(out); out.on('finish', ok); out.on('error', falha); req.on('error', falha);
      });
      const s = await importarSom(temp, { nomeOriginal: nome, tipo: url.searchParams.get('tipo') || 'auto', nome: url.searchParams.get('rotulo') || undefined });
      console.log(`[sons] importado ${s.id} (${s.tipo})`);
      return json(res, 200, { ok: true, som: s });
    } catch (e) { return json(res, 400, { erro: e.message }); }
    finally { fsp.rm(temp, { force: true }).catch(() => {}); }
  }
  if (rota === '/api/sons/abrir' && req.method === 'POST') {
    fs.mkdirSync(PASTA_SONS, { recursive: true });
    exec(`explorer "${PASTA_SONS}"`, { windowsHide: true }); return json(res, 200, { ok: true });
  }
  let msom = rota.match(/^\/api\/sons\/([a-z0-9-]{1,60})$/);
  // POST /api/sons/<id> { nome, volume, licenca } — muda os dados de um som seu (o id não muda: os vídeos usam o id)
  if (msom && req.method === 'POST') {
    try { return json(res, 200, { ok: true, som: atualizarSom(msom[1], JSON.parse(await lerCorpo(req))) }); }
    catch (e) { return json(res, 400, { erro: e.message }); }
  }
  // DELETE /api/sons/<id> — o arquivo vai para a Lixeira do Windows
  if (msom && req.method === 'DELETE') {
    try {
      const arq = tirarDoCatalogo(msom[1]);
      const lixeira = await paraLixeira([arq]);
      console.log(`[sons] ${msom[1]} → ${lixeira ? 'Lixeira' : 'apagado'}`);
      return json(res, 200, { ok: true, lixeira });
    } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  msom = rota.match(/^\/biblioteca-sons\/(efeitos|musicas)\/([^/]+)$/);
  if (msom && req.method === 'GET') {
    const nome = nomeSeguro(decodeURIComponent(msom[2]));
    if (!nome || !EXT_SONS.includes(path.extname(nome).toLowerCase())) { res.writeHead(404); return res.end(); }
    return enviarArquivo(req, res, path.join(PASTA_SONS, msom[1], nome));
  }

}
