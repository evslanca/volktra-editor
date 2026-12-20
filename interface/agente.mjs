// =====================================================================================
// VolktraEditor — AGENTE EDITOR-CHEFE (Muse padrão; Claude Code, Gemini e Codex opcionais)
//
// O original chamava só o Claude Code (claude -p). Agora quem monta a edição é o agente
// escolhido na tela (menu lateral), guardado em projetos\agente-escolha.json:
//
// - muse   (padrão) — sem CLI: o pedido entra na FILA LOCAL (projetos\fila-muse\<id>.json)
//          e o Muse (na máquina dele) processa e grava <id>.resultado.json. A interface
//          acompanha pelo arquivo, igual acompanha o processo dos outros agentes.
// - claude / codex / antigravity / gemini — CLIs do usuário, pelos adaptadores de
//   interface\ias.mjs (upstream 2.0.0): stream-json, tokens e uso da conta.
//   Permissões: Claude ferramentas limitadas; Codex sandbox workspace-write;
//   Antigravity --dangerously-skip-permissions e Gemini --approval-mode yolo no modo
//   agente (declarado na tela e nos docs — por isso o padrão continua o Muse).
//
// Modelo/esforço da tela valem para o CLI escolhido (cada um tem os seus, em ias.mjs).
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adaptador, versaoIA, traduzirErroIA } from './ias.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PASTA_FILA_MUSE = path.join(RAIZ, 'projetos', 'fila-muse');
const ARQ_ESCOLHA = path.join(RAIZ, 'projetos', 'agente-escolha.json');

export const AGENTES = {
  muse: { nome: 'Muse', comando: null, modo: 'fila', dica: 'Padrão: o pedido entra na fila local e o Muse monta a edição' },
  claude: { nome: 'Claude Code', comando: 'claude', modo: 'cli', dica: 'Usa a sua conta Claude (assinatura Pro/Max); ferramentas limitadas' },
  codex: { nome: 'Codex', comando: 'codex', modo: 'cli', dica: 'Usa o Muse instalado neste computador; sandbox na pasta do programa' },
  antigravity: { nome: 'Antigravity', comando: 'agy', modo: 'cli', dica: 'Usa o Antigravity CLI (Google); no modo agente roda sem pedir aprovação (skip-permissions)' },
  gemini: { nome: 'Gemini', comando: 'gemini', modo: 'cli', dica: 'Usa o Gemini CLI instalado neste computador; no modo agente roda sem pedir aprovação (yolo)' },
};
export const AGENTE_PADRAO = 'muse';
export const agenteValido = (a) => Object.hasOwn(AGENTES, String(a || ''));

let escolhaAtual = null;
export function escolhaAgente() {
  if (!escolhaAtual) {
    try { const d = JSON.parse(fs.readFileSync(ARQ_ESCOLHA, 'utf8')); escolhaAtual = agenteValido(d.agente) ? d.agente : AGENTE_PADRAO; }
    catch { escolhaAtual = AGENTE_PADRAO; }
  }
  return escolhaAtual;
}
export function salvarAgente(agente) {
  if (agenteValido(agente)) {
    escolhaAtual = agente;
    try { fs.mkdirSync(path.dirname(ARQ_ESCOLHA), { recursive: true }); fs.writeFileSync(ARQ_ESCOLHA, JSON.stringify({ agente }, null, 1), 'utf8'); } catch {}
  }
  return escolhaAgente();
}

// instalado? (o Muse é a fila local, sempre "instalado"; CLI confere em ias.mjs, com cache)
export function detectarAgente(agente = escolhaAgente()) {
  const def = AGENTES[agente] || AGENTES[AGENTE_PADRAO];
  if (!def.comando) return { instalado: true, versao: 'fila local' };
  const v = versaoIA(agente);
  return { instalado: v.ok, versao: v.versao };
}
export function infoAgentes() {
  const agentes = {};
  for (const [id, def] of Object.entries(AGENTES)) agentes[id] = { nome: def.nome, modo: def.modo, dica: def.dica, ...detectarAgente(id) };
  return { agente: escolhaAgente(), agentes };
}
export const nomeAgente = (agente = escolhaAgente()) => (AGENTES[agente] || AGENTES[AGENTE_PADRAO]).nome;

/** comando de EDIÇÃO (o agente mexe nos arquivos do projeto e roda o motor) — argumentos do adaptador em ias.mjs */
export function comandoEdicao(agente, { modelo = '', esforco = '' } = {}) {
  if (!AGENTES[agente]?.comando) return null; // muse = fila local
  const A = adaptador(agente);
  return { cmd: A.comando, formato: 'ia-stream', args: A.args('agente', { modelo, esforco }) };
}

/** comando de PERGUNTA sem ferramentas (roteiro, ideias, SEO): só devolve texto */
export function comandoPergunta(agente, { modelo = '', esforco = '' } = {}) {
  if (!AGENTES[agente]?.comando) return null; // muse = fila local
  const A = adaptador(agente);
  return { cmd: A.comando, formato: 'ia-stream', args: A.args('pergunta', { modelo, esforco }) };
}

/** erro do CLI em frase amigável, com o nome do agente certo */
export function traduzirErroAgente(agente, texto) {
  if (agente === 'muse') return String(texto || '').trim().slice(0, 400);
  return traduzirErroIA(agente, texto);
}

// ------------------------------------------------------------------ fila local do Muse
const arqPedido = (id) => path.join(PASTA_FILA_MUSE, `${id}.json`);
const arqResultado = (id) => path.join(PASTA_FILA_MUSE, `${id}.resultado.json`);
const arqProgresso = (id) => path.join(PASTA_FILA_MUSE, `${id}.progresso.json`);

/** pedidos ainda sem resultado (aguardando/processando) — para retomada e diagnóstico */
export function pedidosPendentesMuse() {
  try {
    return fs.readdirSync(PASTA_FILA_MUSE)
      .filter((n) => n.endsWith('.json') && !n.endsWith('.resultado.json') && !n.endsWith('.progresso.json'))
      .map((n) => { try { return JSON.parse(fs.readFileSync(path.join(PASTA_FILA_MUSE, n), 'utf8')); } catch { return null; } })
      .filter((p) => p && ['aguardando', 'processando'].includes(p.status) && !fs.existsSync(arqResultado(p.id)));
  } catch { return []; }
}

/** grava o pedido na fila do Muse e devolve o id (o Muse processa e grava o resultado) */
export function enfileirarMuse(dados) {
  fs.mkdirSync(PASTA_FILA_MUSE, { recursive: true });
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const pedido = { id, status: 'aguardando', criadoEm: new Date().toISOString(), ...dados };
  fs.writeFileSync(arqPedido(id), JSON.stringify(pedido, null, 1), 'utf8');
  return id;
}
export function cancelarMuse(id) {
  try {
    const p = JSON.parse(fs.readFileSync(arqPedido(id), 'utf8'));
    if (p.status === 'aguardando') { p.status = 'cancelado'; fs.writeFileSync(arqPedido(id), JSON.stringify(p, null, 1), 'utf8'); }
  } catch {}
}
/** espera o <id>.resultado.json que o Muse grava: { status: 'pronto'|'erro', texto }.
 *  Enquanto isso, <id>.progresso.json ({ etapas: ['frase curta', ...] }) vira etapa na tela. */
export function aguardarMuse(id, { intervaloMs = 2000, timeoutMs = 0, cancelado = () => false, aoProgresso = null } = {}) {
  return new Promise((ok, falha) => {
    const inicio = Date.now();
    let etapasVistas = 0;
    const timer = setInterval(() => {
      if (cancelado()) { clearInterval(timer); return falha(new Error('cancelado')); }
      if (aoProgresso) {
        try {
          const etapas = JSON.parse(fs.readFileSync(arqProgresso(id), 'utf8')).etapas || [];
          for (const texto of etapas.slice(etapasVistas)) if (String(texto).trim()) aoProgresso(String(texto).trim());
          etapasVistas = Math.max(etapasVistas, etapas.length);
        } catch {}
      }
      try {
        const r = JSON.parse(fs.readFileSync(arqResultado(id), 'utf8'));
        clearInterval(timer);
        return r.status === 'pronto' ? ok(r) : falha(new Error(r.texto || 'O Muse não conseguiu concluir o pedido.'));
      } catch {}
      if (timeoutMs && Date.now() - inicio > timeoutMs) {
        clearInterval(timer);
        falha(new Error('O pedido continua na fila do Muse. Quando ele processar, o resultado aparece aqui; ou troque o agente no menu lateral.'));
      }
    }, intervaloMs);
  });
}
