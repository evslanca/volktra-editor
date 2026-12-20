#!/usr/bin/env node
// MCP inteligente do VolktraEditor — servidor stdio sem dependências.
// Qualquer agente (Muse, Claude Code, Gemini, Codex) conecta e usa as
// ferramentas do programa: status, perfis, kit, fila do Muse, projetos.
// Regras: nada publica sozinho; pedido criado vai pra fila e o resultado
// volta pra aprovação do Eliel.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { infoAgentes, escolhaAgente, salvarAgente, agenteValido, enfileirarMuse, cancelarMuse, pedidosPendentesMuse, PASTA_FILA_MUSE } from '../interface/agente.mjs';
import { TEMAS } from '../motor/temas.mjs';
import { PASTA_FONTES, FONTE_PADRAO } from '../motor/fontes.mjs';
import { PERFIS, perfilValido, lufsAlvo, picoAlvo } from '../motor/perfis.mjs';
import { catalogoKit } from '../motor/kit-eliel.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));

const lerJson = (arq) => { try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { return null; } };

function projetos() {
  const pasta = path.join(RAIZ, 'projetos');
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'fila-muse')
    .map((d) => {
      const dir = path.join(pasta, d.name);
      const pedido = lerJson(path.join(dir, 'pedido.json'));
      const arquivos = fs.readdirSync(dir);
      return {
        nome: d.name,
        perfil: pedido?.perfil || null,
        formato: pedido?.formato || null,
        pronto: arquivos.includes('video_editado.mp4'),
        arquivos: arquivos.filter((a) => /\.(mp4|mov|srt|mp3|wav|png|jpg)$/i.test(a)),
      };
    });
}

function pedido(id) {
  if (!/^[a-z0-9-]+$/i.test(String(id || ''))) throw new Error('id de pedido inválido');
  const base = path.join(PASTA_FILA_MUSE, id);
  const dados = lerJson(`${base}.json`);
  if (!dados) throw new Error(`pedido não encontrado: ${id}`);
  return {
    id,
    tipo: dados.tipo,
    status: dados.status,
    criadoEm: dados.criadoEm || null,
    progresso: lerJson(`${base}.progresso.json`)?.etapas || [],
    resultado: lerJson(`${base}.resultado.json`),
  };
}

const FERRAMENTAS = {
  status: {
    descricao: 'Status do VolktraEditor: versão, agente editor-chefe escolhido e disponíveis, pedidos aguardando na fila e projetos.',
    schema: { type: 'object', properties: {} },
    executar: () => ({
      programa: 'VolktraEditor',
      versao: pkg.version,
      agenteEscolhido: escolhaAgente(),
      agentes: infoAgentes(),
      pedidosPendentes: pedidosPendentesMuse().length,
      projetos: projetos().map((p) => ({ nome: p.nome, pronto: p.pronto })),
      regra: 'Nada publica sozinho: resultado volta pra aprovação do Eliel.',
    }),
  },
  perfis: {
    descricao: 'Perfis de canal do Eliel com destino, LUFS alvo, pico e tema de legenda (LaColmeia -18 LUFS, @eliellanca -14).',
    schema: { type: 'object', properties: {} },
    executar: () => Object.entries(PERFIS).map(([id, p]) => ({
      id, nome: p.nome, plataforma: p.plataforma,
      lufs: lufsAlvo({ perfil: id }), pico: picoAlvo({ perfil: id }), temaLegenda: p.tema,
    })),
  },
  kit: {
    descricao: 'Catálogo do kit de efeitos do Eliel: estilos, paletas, modelos, ganchos e chamadas (contagens e nomes).',
    schema: { type: 'object', properties: {} },
    executar: () => catalogoKit(),
  },
  projetos: {
    descricao: 'Projetos de vídeo do programa com perfil, formato, se já tem vídeo editado e arquivos de mídia.',
    schema: { type: 'object', properties: {} },
    executar: () => projetos(),
  },
  fila: {
    descricao: 'Pedidos aguardando ou processando na fila do Muse, com tipo e horário.',
    schema: { type: 'object', properties: {} },
    executar: () => pedidosPendentesMuse(),
  },
  pedido: {
    descricao: 'Detalhe de um pedido da fila: status, etapas de progresso ao vivo e resultado quando pronto.',
    schema: { type: 'object', properties: { id: { type: 'string', description: 'id do pedido' } }, required: ['id'] },
    executar: ({ id }) => pedido(id),
  },
  criar_pedido: {
    descricao: 'Cria pedido na fila do Muse (edicao de vídeo ou pergunta de roteiro/ideia). O agente monta no motor local e o resultado volta pra aprovação; nada publica sozinho.',
    schema: {
      type: 'object',
      properties: {
        tipo: { type: 'string', enum: ['edicao', 'pergunta'] },
        prompt: { type: 'string', description: 'instrução completa do que montar ou responder' },
        perfil: { type: 'string', description: 'lacolmeia, eliellanca, canal-3d-ia ou livre' },
        projeto: { type: 'string', description: 'nome da pasta do projeto (edicao)' },
      },
      required: ['tipo', 'prompt'],
    },
    executar: ({ tipo, prompt, perfil = 'livre', projeto = '' }) => {
      if (!['edicao', 'pergunta'].includes(tipo)) throw new Error('tipo deve ser edicao ou pergunta');
      if (!String(prompt || '').trim()) throw new Error('prompt vazio');
      const id = enfileirarMuse({
        tipo, prompt: String(prompt),
        perfil: perfilValido(perfil) ? perfil : 'livre',
        ...(projeto ? { projeto: String(projeto) } : {}),
        origem: 'mcp',
      });
      return { id, status: 'aguardando', aviso: 'Pedido na fila do Muse. Acompanhe com a ferramenta pedido.' };
    },
  },

  agentes: {
    descricao: 'Agentes editor-chefe disponíveis (Muse padrão, Claude Code, Gemini, Codex), instalados ou não, e o escolhido.',
    schema: { type: 'object', properties: {} },
    executar: () => ({ escolhido: escolhaAgente(), ...infoAgentes() }),
  },
  escolher_agente: {
    descricao: 'Troca o agente editor-chefe do programa (muse, claude, gemini ou codex).',
    schema: { type: 'object', properties: { agente: { type: 'string', enum: ['muse', 'claude', 'codex', 'antigravity', 'gemini'] } }, required: ['agente'] },
    executar: ({ agente }) => {
      if (!agenteValido(agente)) throw new Error('agente inválido');
      salvarAgente(agente);
      return { escolhido: escolhaAgente() };
    },
  },
  fontes: {
    descricao: 'Fontes instaladas no programa para legenda e título, e a fonte padrão.',
    schema: { type: 'object', properties: {} },
    executar: () => ({
      padrao: FONTE_PADRAO,
      fontes: fs.existsSync(PASTA_FONTES)
        ? fs.readdirSync(PASTA_FONTES).filter((a) => /\.(ttf|otf)$/i.test(a)).sort()
        : [],
    }),
  },
  temas: {
    descricao: 'Temas de legenda disponíveis (sem caixa: eliel, lacolmeia, gospel, classico) com cores.',
    schema: { type: 'object', properties: {} },
    executar: () => TEMAS,
  },
  saude: {
    descricao: 'Saúde do motor local: servidor da interface no ar, fila, projetos prontos e versão.',
    schema: { type: 'object', properties: {} },
    executar: async () => {
      let servidor = false;
      try {
        const r = await fetch('http://127.0.0.1:4600/api/info', { signal: AbortSignal.timeout(2000) });
        servidor = r.ok;
      } catch { servidor = false; }
      const lista = projetos();
      return {
        versao: pkg.version,
        servidorInterface: servidor ? 'no ar em 127.0.0.1:4600' : 'fora do ar',
        pedidosPendentes: pedidosPendentesMuse().length,
        projetos: lista.length,
        projetosProntos: lista.filter((p) => p.pronto).length,
      };
    },
  },
  historico: {
    descricao: 'Histórico de pedidos da fila já concluídos, com erro ou cancelados (mais recentes primeiro).',
    schema: { type: 'object', properties: { limite: { type: 'number' } } },
    executar: ({ limite = 20 } = {}) => {
      if (!fs.existsSync(PASTA_FILA_MUSE)) return [];
      return fs.readdirSync(PASTA_FILA_MUSE)
        .filter((a) => a.endsWith('.json') && !a.includes('.resultado.') && !a.includes('.progresso.'))
        .map((a) => lerJson(path.join(PASTA_FILA_MUSE, a)))
        .filter((d) => d && !['aguardando', 'processando'].includes(d.status))
        .sort((a, b) => String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')))
        .slice(0, Math.min(Number(limite) || 20, 100))
        .map((d) => ({ id: d.id, tipo: d.tipo, status: d.status, criadoEm: d.criadoEm || null }));
    },
  },
  conexoes: {
    descricao: 'Como conectar este MCP em cada cliente: Claude Code, Gemini CLI, Codex e Muse (comandos e blocos de configuração prontos).',
    schema: { type: 'object', properties: {} },
    executar: () => {
      const servidor = path.join(RAIZ, 'mcp', 'volktra-mcp.mjs');
      return {
        servidor,
        claudeCode: `claude mcp add volktraeditor -- node "${servidor}"`,
        gemini: { mcpServers: { volktraeditor: { command: 'node', args: [servidor] } } },
        codex: `[mcp_servers.volktraeditor]\ncommand = "node"\nargs = ["${servidor}"]`,
        generico: { mcpServers: { volktraeditor: { command: 'node', args: [servidor] } } },
      };
    },
  },
  regras: {
    descricao: 'Regras do Eliel que valem para qualquer edição (legenda sem caixa centralizada, LUFS por destino, sem preço, nada publica sozinho).',
    schema: { type: 'object', properties: {} },
    executar: () => {
      const arq = path.join(RAIZ, 'AGENTS.md');
      return { regras: fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : 'AGENTS.md não encontrado' };
    },
  },
  cancelar_pedido: {
    descricao: 'Cancela um pedido que ainda está aguardando na fila.',
    schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    executar: ({ id }) => { cancelarMuse(id); return { id, status: pedido(id).status }; },
  },
};

function responder(id, resultado) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result: resultado })}\n`);
}
function responderErro(id, codigo, mensagem) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code: codigo, message: mensagem } })}\n`);
}

process.stdout.on('error', () => process.exit(0));
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (linha) => {
  if (!linha.trim()) return;
  let msg;
  try { msg = JSON.parse(linha); } catch { return; }
  const { id, method, params = {} } = msg;
  if (method === 'initialize') {
    responder(id, {
      protocolVersion: params.protocolVersion || '2024-11-05',
      capabilities: { tools: {}, resources: {}, prompts: {} },
      serverInfo: { name: 'volktraeditor', version: pkg.version },
    });
  } else if (method === 'notifications/initialized' || method === 'ping') {
    if (id !== undefined) responder(id, {});
  } else if (method === 'tools/list') {
    responder(id, {
      tools: Object.entries(FERRAMENTAS).map(([nome, f]) => ({
        name: nome, description: f.descricao, inputSchema: f.schema,
      })),
    });
  } else if (method === 'tools/call') {
    const ferramenta = FERRAMENTAS[params.name];
    if (!ferramenta) { responderErro(id, -32602, `ferramenta desconhecida: ${params.name}`); return; }
    try {
      Promise.resolve(ferramenta.executar(params.arguments || {})).then((saida) => {
      responder(id, { content: [{ type: 'text', text: JSON.stringify(saida, null, 2) }] });
      }).catch((e) => responder(id, { content: [{ type: 'text', text: `Erro: ${e.message}` }], isError: true }));
    } catch (e) {
      responder(id, { content: [{ type: 'text', text: `Erro: ${e.message}` }], isError: true });
    }

  } else if (method === 'resources/list') {
    responder(id, { resources: [
      { uri: 'volktra://status', name: 'Status do VolktraEditor', mimeType: 'application/json' },
      { uri: 'volktra://perfis', name: 'Perfis de canal e LUFS', mimeType: 'application/json' },
      { uri: 'volktra://regras', name: 'Regras do Eliel (AGENTS.md)', mimeType: 'text/markdown' },
    ] });
  } else if (method === 'resources/read') {
    const uri = params.uri;
    const mapa = {
      'volktra://status': () => JSON.stringify(FERRAMENTAS.status.executar(), null, 2),
      'volktra://perfis': () => JSON.stringify(FERRAMENTAS.perfis.executar(), null, 2),
      'volktra://regras': () => FERRAMENTAS.regras.executar().regras,
    };
    if (!mapa[uri]) { responderErro(id, -32602, `recurso desconhecido: ${uri}`); return; }
    responder(id, { contents: [{ uri, mimeType: uri.endsWith('regras') ? 'text/markdown' : 'application/json', text: mapa[uri]() }] });
  } else if (method === 'prompts/list') {
    responder(id, { prompts: [
      { name: 'editar-video', description: 'Pedido completo de edição seguindo as regras do Eliel', arguments: [
        { name: 'perfil', description: 'lacolmeia, eliellanca, canal-3d-ia ou livre', required: true },
        { name: 'descricao', description: 'o que o vídeo precisa', required: true } ] },
      { name: 'roteiro', description: 'Pedido de roteiro com gancho e retenção', arguments: [
        { name: 'perfil', description: 'perfil do canal', required: true },
        { name: 'tema', description: 'tema do vídeo', required: true } ] },
    ] });
  } else if (method === 'prompts/get') {
    const a = params.arguments || {};
    const textos = {
      'editar-video': `Use criar_pedido (tipo edicao, perfil ${a.perfil || 'livre'}): ${a.descricao || ''}. Legenda sem caixa/borda/linha, centralizada no centro do quadro; áudio no LUFS do perfil; nada publica sem aprovação do Eliel.`,
      'roteiro': `Use criar_pedido (tipo pergunta, perfil ${a.perfil || 'livre'}): roteiro sobre ${a.tema || ''} com gancho nos 3 primeiros segundos, retenção e chamada final do perfil. Sem preço, sem texto genérico.`,
    };
    if (!textos[params.name]) { responderErro(id, -32602, `prompt desconhecido: ${params.name}`); return; }
    responder(id, { messages: [{ role: 'user', content: { type: 'text', text: textos[params.name] } }] });
  } else if (id !== undefined) {
    responderErro(id, -32601, `método não suportado: ${method}`);
  }
});
