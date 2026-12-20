// Agente editor-chefe: Muse padrão (fila), Claude Code, Codex, Antigravity e Gemini opcionais (upstream 2.0.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AGENTES, AGENTE_PADRAO, agenteValido, comandoEdicao, comandoPergunta,
  traduzirErroAgente, enfileirarMuse, aguardarMuse, cancelarMuse, pedidosPendentesMuse, PASTA_FILA_MUSE } from '../agente.mjs';

test('Muse é o padrão e os cinco agentes existem', () => {
  assert.equal(AGENTE_PADRAO, 'muse');
  assert.deepEqual(Object.keys(AGENTES), ['muse', 'claude', 'codex', 'antigravity', 'gemini']);
  assert.equal(agenteValido('muse'), true);
  assert.equal(agenteValido('outro'), false);
});

test('comando de edição por agente (Muse = fila, sem comando)', () => {
  assert.equal(comandoEdicao('muse'), null);
  const claude = comandoEdicao('claude', { ferramentas: ['Read'] });
  assert.equal(claude.cmd, 'claude');
  assert.ok(claude.args.includes('--permission-mode'));
  const gemini = comandoEdicao('gemini');
  assert.equal(gemini.cmd, 'gemini');
  assert.ok(gemini.args.join(' ').includes('--approval-mode'));
  const codex = comandoEdicao('codex');
  assert.equal(codex.cmd, 'codex');
  assert.ok(codex.args.includes('workspace-write'));
  const agy = comandoEdicao('antigravity');
  assert.ok(agy.args.join(' ').includes('--dangerously-skip-permissions'), 'skip-permissions declarado');
  assert.match(AGENTES.antigravity.dica, /skip-permissions/);
  assert.match(AGENTES.gemini.dica, /yolo/);
  assert.equal(AGENTES.muse.modo, 'fila');
});

test('pergunta sem ferramentas: Gemini default, Codex read-only', () => {
  assert.ok(comandoPergunta('gemini').args.includes('default'));
  assert.ok(comandoPergunta('codex').args.includes('read-only'));
  assert.equal(comandoPergunta('muse'), null);
});

test('erro traduzido com o nome do agente certo', () => {
  assert.match(traduzirErroAgente('gemini', 'ENOENT'), /Gemini/);
  assert.match(traduzirErroAgente('codex', 'rate limit'), /Codex/);
  assert.match(traduzirErroAgente('antigravity', 'ENOENT'), /Antigravity/);
});

test('ias: resolver valida modelo da IA e uso do Muse é zerado (sem conta)', async () => {
  const { resolver, usoIA, IAS } = await import('../ias.mjs');
  assert.deepEqual(IAS, ['claude', 'codex', 'antigravity', 'gemini']);
  assert.equal(resolver('modelo-inventado', 'max', 'claude').modelo, '');
  assert.equal(resolver('', '', 'antigravity').ia, 'antigravity');
  const u = await usoIA('muse');
  assert.equal(u.ia, 'muse');
  assert.deepEqual(u.hoje, { tokens: 0, tarefas: 0 });
  assert.equal(u.conta, null);
});

test('perfis: teto de upload e bloco do vídeo com LUFS/legenda do Eliel', async () => {
  const { MAX_ARQUIVO_PERFIL, blocoVideoDoPerfil } = await import('../perfis.mjs');
  assert.equal(MAX_ARQUIVO_PERFIL, 500_000_000);
  const bloco = blocoVideoDoPerfil({ id: 'lacolmeia', nome: 'LaColmeia', video: { perfilEliel: 'lacolmeia', lufs: -18, pico: -2, legendaTema: 'lacolmeia', regras: [], musicaVolume: null, volumeEfeitos: null } }, {}).join('\n');
  assert.match(bloco, /-18 LUFS/);
  assert.match(bloco, /sem caixa.*centralizada/);
});

test('agentes.mjs: gerador preserva o bloco do Eliel do AGENTS.md', async () => {
  const { gerarAgentes } = await import('../../motor/agentes.mjs');
  const txt = gerarAgentes();
  assert.match(txt, /eliel:inicio/);
  assert.match(txt, /Muse.*padrão|agente editor-chefe padrão/);
  assert.match(txt, /-18 LUFS/);
});

test('fila do Muse: enfileira, resultado resolve, cancelar marca o pedido', async () => {
  const id = enfileirarMuse({ tipo: 'pergunta', prompt: 'teste' });
  const arq = path.join(PASTA_FILA_MUSE, `${id}.json`);
  assert.equal(JSON.parse(fs.readFileSync(arq, 'utf8')).status, 'aguardando');
  fs.writeFileSync(path.join(PASTA_FILA_MUSE, `${id}.resultado.json`),
    JSON.stringify({ status: 'pronto', texto: 'resposta' }));
  const r = await aguardarMuse(id, { intervaloMs: 10 });
  assert.equal(r.texto, 'resposta');
  assert.equal(pedidosPendentesMuse().some((p) => p.id === id), false, 'pedido com resultado não é pendente');

  const id2 = enfileirarMuse({ tipo: 'pergunta', prompt: 'cancelar' });
  cancelarMuse(id2);
  assert.equal(JSON.parse(fs.readFileSync(path.join(PASTA_FILA_MUSE, `${id2}.json`), 'utf8')).status, 'cancelado');
  for (const f of [arq, path.join(PASTA_FILA_MUSE, `${id}.resultado.json`), path.join(PASTA_FILA_MUSE, `${id2}.json`)])
    fs.rmSync(f, { force: true });
});

test('fila do Muse: progresso ao vivo chega como etapa', async () => {
  const id = enfileirarMuse({ tipo: 'edicao', prompt: 'teste progresso' });
  fs.writeFileSync(path.join(PASTA_FILA_MUSE, `${id}.progresso.json`),
    JSON.stringify({ etapas: ['Montando a legenda...', 'Renderizando...'] }));
  fs.writeFileSync(path.join(PASTA_FILA_MUSE, `${id}.resultado.json`),
    JSON.stringify({ status: 'pronto', texto: 'ok' }));
  const vistas = [];
  const r = await aguardarMuse(id, { intervaloMs: 10, aoProgresso: (t) => vistas.push(t) });
  assert.equal(r.texto, 'ok');
  assert.deepEqual(vistas, ['Montando a legenda...', 'Renderizando...']);
  for (const sufixo of ['.json', '.resultado.json', '.progresso.json'])
    fs.rmSync(path.join(PASTA_FILA_MUSE, `${id}${sufixo}`), { force: true });
});
