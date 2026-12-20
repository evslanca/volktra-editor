// VolktraEditor — rotas do agente editor-chefe, uso da IA, perfis do Eliel e kit.
// Muse é o padrão (fila local); Claude Code, Codex, Antigravity e Gemini são
// opcionais pelos adaptadores de interface\ias.mjs. Os perfis de canal (upstream
// 2.0.0) vivem em interface\perfis.mjs e respondem em /api/perfis; os perfis
// fixos do Eliel (motor\perfis.mjs: LUFS/legenda/regras) em /api/perfis/eliel.
import { salvarAgente, escolhaAgente } from './agente.mjs';
import { escolha as escolhaIA, salvarEscolha as salvarEscolhaIA, usoIA } from './ias.mjs';
import { PERFIS } from '../motor/perfis.mjs';
import { catalogoKit } from '../motor/kit-eliel.mjs';

/** true = rota atendida aqui */
export async function rotasAgente(req, res, rota, { json, lerCorpo, editor }) {
  if (rota === '/api/perfis/eliel' && req.method === 'GET') { json(res, 200, { perfis: PERFIS }); return true; }
  if (rota === '/api/kit-eliel' && req.method === 'GET') { json(res, 200, catalogoKit()); return true; }
  // mostrador de uso/tokens do menu lateral (Muse não tem conta de CLI: vem zerado)
  if (rota === '/api/ia/uso' && req.method === 'GET') { json(res, 200, usoIA(escolhaAgente())); return true; }
  if ((rota === '/api/agente' || rota === '/api/claude') && req.method === 'GET') {
    json(res, 200, { ...editor.infoClaude(), escolha: escolhaIA() });
    return true;
  }
  // POST /api/agente/escolha { agente?|ia?, modelo?, esforco? } — vale para tudo que o app pede.
  // /api/claude/escolha é o nome antigo da rota (upstream usa esse nome).
  if ((rota === '/api/agente/escolha' || rota === '/api/claude/escolha') && req.method === 'POST') {
    let d = {}; try { d = JSON.parse((await lerCorpo(req, 10_000)) || '{}'); } catch {}
    const agente = salvarAgente(d.agente || d.ia);
    const escolha = salvarEscolhaIA({ ...d, agente });
    json(res, 200, { ...editor.infoClaude(), agente, escolha, modelo: escolha.modelo, esforco: escolha.esforco });
    return true;
  }
  return false;
}
