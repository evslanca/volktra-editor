// =====================================================================================
// VolktraEditor — EDITAR PELA INTERFACE (botão "Editar agora")
// O servidor chama o agente escolhido na tela (Muse padrão, pela fila local; ou Claude Code,
// Codex, Antigravity e Gemini CLI do próprio usuário, via interface\ias.mjs), na pasta
// principal, pedindo para editar video-<id>
// seguindo o AGENTS.md/CLAUDE.md. O andamento é guardado em video-<id>\trabalho\claude.json
// (a tela consulta por /api/projetos/<id>/edicao).
//
// - Um vídeo por vez (fila). Cancelar mata o processo.
// - Permissões: Muse fila local; Claude ferramentas limitadas; Codex sandbox workspace-write;
//   Antigravity (--dangerously-skip-permissions) e Gemini (--approval-mode yolo) rodam sem pedir
//   aprovação no modo agente — declarado na tela/docs, por isso o padrão é o Muse.
// - O Claude não pode fazer perguntas (ninguém responde): decide e lista as dúvidas no resumo final.
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const MAX_ETAPAS = 300;
// modelo e esforço que o usuário escolhe na tela: adaptadores e escolha em interface\ias.mjs
import { resolver, infoIA, rodarIA, pararIA, nomeModelo, nomeEsforco } from './ias.mjs';
import { escolhaAgente, detectarAgente, infoAgentes, nomeAgente, traduzirErroAgente, enfileirarMuse, aguardarMuse, cancelarMuse } from './agente.mjs';
import { PASTA_PREMIUM } from '../motor/premium.mjs';
import { blocoPerfil } from '../motor/perfis.mjs';
import { lerPerfil as lerPerfilCanal, blocoVideoDoPerfil } from './perfis.mjs';
import { blocoKit } from '../motor/kit-eliel.mjs';

// opcoes (para usar o mesmo motor em outras tarefas, ex.: "Importar biblioteca" = criar um estilo novo):
//   prefixo  pasta de cada trabalho em projetos\ (video-<id>, estilo-<id>)
//   saida    arquivo que precisa existir no fim para dar "pronto" (video_editado.mp4, exemplo.mp4), ou função (id) => arquivo
//            (cortes = cortes/cortes.json, carrossel = carrossel/carrossel.json)
//   prompt   (id, ajuste, temSaida, estado) => texto do pedido para o agente
//   aoTerminar (id, estado, { etapa }) => chamado quando o agente termina (antes de gravar o estado final)
export function criarEditor(RAIZ, PROJETOS = path.join(RAIZ, 'projetos'), opcoes = {}) {
  const PREFIXO = opcoes.prefixo || 'video-';
  const SAIDA = (id) => (typeof opcoes.saida === 'function' ? opcoes.saida(id) : opcoes.saida) || 'video_editado.mp4';
  const fila = [];                 // ids esperando
  const trabalhos = new Map();     // id -> estado (em memória; também vai para o claude.json)
  let rodando = null;              // { id, proc }

  const pasta = (id) => path.join(PROJETOS, `${PREFIXO}${id}`);
  const arqEstado = (id) => path.join(pasta(id), 'trabalho', 'claude.json');
  // HISTÓRICO das edições (projetos/historico-claude.json): tempo, interações e custo equivalente de cada uma → previsão antes da próxima
  const ARQ_HIST = path.join(PROJETOS, 'historico-claude.json');
  const tipoDe = (id) => { if (opcoes.tipo) return opcoes.tipo; if (PREFIXO !== 'video-') return PREFIXO.replace(/[-/\\]$/, ''); try { const p = JSON.parse(fs.readFileSync(path.join(pasta(id), 'pedido.json'), 'utf8')); return p.tipo === 'cortes' || p.tipo === 'carrossel' ? p.tipo : p.formato || p.tipo || 'video'; } catch { return 'video'; } };
  function anotarHistorico(id, e) {
    if (!e.inicio || !e.fim || e.cancelado) return;
    let h = []; try { h = JSON.parse(fs.readFileSync(ARQ_HIST, 'utf8')); } catch { }
    h.push({ tipo: tipoDe(id), ajuste: !!e.ajuste, ok: e.status === 'pronto', segundos: Math.round((e.fim - e.inicio) / 1000), turnos: e.resultado?.turnos ?? null, custo: e.resultado?.custo ?? null, modelo: e.modelo || '', data: new Date(e.fim).toISOString().slice(0, 10) });
    try { fs.writeFileSync(ARQ_HIST, JSON.stringify(h.slice(-300))); } catch { }
  }
  // 1ª vez: começa com as edições que já estão nos claude.json dos projetos (a atual e o "historico" de cada um)
  if (!fs.existsSync(ARQ_HIST)) try {
    const h = [];
    for (const d of fs.readdirSync(PROJETOS, { withFileTypes: true })) {
      if (!d.isDirectory() || !d.name.startsWith(PREFIXO)) continue;
      const id = d.name.slice(PREFIXO.length);
      let e; try { e = JSON.parse(fs.readFileSync(arqEstado(id), 'utf8')); } catch { continue; }
      for (const x of [...(e.historico || []), e]) if (x?.inicio && x?.fim && x.fim > x.inicio)
        h.push({ tipo: tipoDe(id), ajuste: !!x.ajuste, ok: x.status === 'pronto', segundos: Math.round((x.fim - x.inicio) / 1000), turnos: x === e ? e.resultado?.turnos ?? null : null, custo: x === e ? e.resultado?.custo ?? null : null, modelo: x.modelo || '', data: new Date(x.fim).toISOString().slice(0, 10), _fim: x.fim });
    }
    h.sort((a, b) => a._fim - b._fim); h.forEach((x) => delete x._fim);
    if (h.length) fs.writeFileSync(ARQ_HIST, JSON.stringify(h.slice(-300)));
  } catch { }
  /** previsão pela MEDIANA das últimas 8 edições que deram certo do mesmo tipo (edição completa e ajuste separados) */
  function previsto(id, ajuste = false) {
    let h = []; try { h = JSON.parse(fs.readFileSync(ARQ_HIST, 'utf8')); } catch { }
    const tipo = tipoDe(id), mesmos = h.filter((x) => x.ok && x.tipo === tipo && !!x.ajuste === !!ajuste).slice(-8);
    if (!mesmos.length) return { tipo, n: 0 };
    const med = (k) => { const v = mesmos.map((x) => x[k]).filter((x) => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
    return { tipo, n: mesmos.length, segundos: med('segundos'), turnos: med('turnos'), custo: med('custo') };
  }
  const gravar = (id) => {
    const e = trabalhos.get(id); if (!e) return;
    try { fs.mkdirSync(path.dirname(arqEstado(id)), { recursive: true }); fs.writeFileSync(arqEstado(id), JSON.stringify(e, null, 1)); } catch {}
  };
  function ler(id) {
    if (trabalhos.has(id)) return trabalhos.get(id);
    try {
      const e = JSON.parse(fs.readFileSync(arqEstado(id), 'utf8'));
      // servidor foi fechado no meio da edição (pedido do Muse na fila é retomado, não é erro)
      if ((e.status === 'editando' || e.status === 'na-fila') && !e.filaMuse) Object.assign(e, { status: 'erro', erro: 'A edição foi interrompida (a interface foi fechada). Clique em "Tentar de novo".' });
      trabalhos.set(id, e);
      return e;
    } catch { return null; }
  }
  const etapa = (e, tipo, texto) => {
    if (!texto) return;
    e.etapas.push({ t: Date.now(), tipo, texto: String(texto).slice(0, 2000) });
    if (e.etapas.length > MAX_ETAPAS) e.etapas.splice(0, e.etapas.length - MAX_ETAPAS);
  };

  // o agente escolhido está disponível? (Muse = fila local, sempre; os outros, CLI instalado)
  const agenteDisponivel = (agente = escolhaAgente()) => detectarAgente(agente).instalado;
  const claudeInstalado = agenteDisponivel; // nome antigo, usado por outras telas

  function montarPrompt(id, ajuste, temSaida, est = {}) {
    const base = [
      'Você está rodando SOZINHO, chamado pelo botão "Editar agora" da interface do VolktraEditor.',
      'Não há ninguém para responder perguntas: nunca pergunte nada, decida da melhor forma e anote as dúvidas.',
      'Antes de cada etapa, escreva UMA frase curta dizendo o que vai fazer (ex.: "Reconhecendo a fala do vídeo...").',
      'A descrição (description) de cada comando também deve ser em português, curta (o usuário vê na tela).',
      'Para comandos, use só "node" (os scripts do motor, ou node -e para pequenas tarefas como converter um .bat para CRLF).',
      'Use as skills do projeto: editar-video (roteiro geral), escutar-fala, motion-graphics, audio, video-tutorial, video-animado (pedido com tipo \"animado\": vídeo feito do zero) e, no fim, conferir-video.',
      'Pedido com tipo "cortes" (vídeo longo → vários curtos) ou "carrossel" (post em imagens): siga a skill com esse nome (cortes / carrossel) e o referencia.md da pasta dela.',
      'Vídeo animado: siga a seção "Estilo x roteiro" da skill video-animado. Com estilo escolhido, ele guia o vídeo inteiro, mas TUDO o que o roteiro',
      'pedir a mais (cena 3D, giro, cards, tempos, textos, transições) também entra. Com "estilo": "livre", siga o roteiro momento a momento.',
      'No fim, confira item por item se cada pedido do roteiro aparece no vídeo; o que não deu para fazer vai na última mensagem.',
      'Nunca deixe comando rodando em segundo plano para esperar depois: rode e espere terminar. O fim de um script é o código de saída',
      '(nunca procure "erro" no texto da saída: a fala do vídeo pode ter "erro"/"errou").',
      'Vídeo longo (mais de 10 min): para olhar o enquadramento use  node motor\\folha.mjs --pasta video-X --de <vídeo> --quadros 8  (rápido).',
      ...(fs.existsSync(path.join(pasta(id), 'palavras.json')) ? [
        'A FALA JÁ FOI RECONHECIDA pelo app antes de te chamar: o palavras.json está pronto (trabalho\\transcricao.json diz de qual arquivo).',
        'NÃO rode transcrever.mjs de novo (a não ser que você troque o arquivo de onde sai a fala). Vá direto para conferir/corrigir o texto.',
      ] : []),
      ...(fs.existsSync(path.join(pasta(id), 'trabalho', 'fundo.mp4')) && fs.existsSync(path.join(pasta(id), 'trabalho', 'fundo', 'chave.json')) ? [
        'PESSOA NA CÂMERA JÁ PREPARADA pelo app (fundo trocado e/ou rosto escondido, com o recorte do pedido): trabalho\\fundo.mp4.',
        'No edicao.json use "video": "trabalho/fundo.mp4" e "recorte": false. NÃO rode o fundo.mjs de novo (só se mudar o fundo ou o rosto: aí ~1–2 s por segundo de vídeo).',
      ] : []),
      ...((() => { try { return JSON.parse(fs.readFileSync(path.join(pasta(id), 'pedido.json'), 'utf8')).webcam?.arquivo; } catch { return null; } })() ? [
        'WEBCAM POR CIMA anexada (pedido.webcam): o editar.mjs (e o tutorial/animado, que usam ele) já põe sozinho a partir do pedido.',
        'Só escreva "webcam" no edicao.json se o roteiro pedir outro canto/tamanho/formato (copie o do pedido e mude). Não junte a webcam na lista de vídeos.',
        'Confira na folha se ela não cobre algo importante do vídeo (placar, rosto, texto); se cobrir, troque o canto.',
      ] : []),
    ];
    const ped = (() => { try { return JSON.parse(fs.readFileSync(path.join(pasta(id), 'pedido.json'), 'utf8')); } catch { return {}; } })();
    const ehCortes = ped.tipo === 'cortes';
    // modelo pronto do Kit Premium escolhido no formulário (premium\\modelos\\<id>.json = edição por área; premium\\carrossel\\<id>.json = carrossel)
    const arqModelo = ped.modelo ? ['modelos', 'carrossel'].map((d) => path.join(PASTA_PREMIUM, d, ped.modelo + '.json')).find((f) => fs.existsSync(f)) : null;
    if (arqModelo && ped.tipo === 'carrossel') base.push(
      `MODELO PRONTO DO KIT PREMIUM (pedido.modelo = "${ped.modelo}"): leia ${path.relative(RAIZ, arqModelo)}. Use o "visual" e as fontes dele (a não ser que o pedido`,
      'tenha escolhido outros) e siga a "estrutura" (ordem e tipo dos slides), adaptando ao assunto do roteiro.');
    else if (arqModelo) base.push(
      `MODELO PRONTO DO KIT PREMIUM (pedido.modelo = "${ped.modelo}"): leia ${path.relative(RAIZ, arqModelo)} e use o "edicao" dele como base do edicao.json`,
      '(legenda, filtro, música, elementos, volumes). O que o pedido e o roteiro pedirem vale por cima: tema da legenda = o do modelo se o pedido estiver',
      'no padrão ("classico"); música = a do pedido se ele escolheu uma. Siga "sons" (qual efeito em cada momento) e "carimbos" (como usar os textos que pulam),',
      'escolha a chamada final em "chamadas" se o roteiro não disser, use as "hashtags" e respeite os "avisos". Troque os textos de exemplo dos elementos',
      '(NOME DO CONVIDADO, @sualoja, DR(A). NOME, CRECI...) pelos do roteiro; se o roteiro não trouxer o dado, tire esse elemento.');
    if (ped.animado) base.push(
      `CORTES EM PÉ DE UM VÍDEO ANIMADO (pedido.animado = ${ped.animado}): siga a seção "Cortes de vídeo animado" do referencia.md da skill cortes.`,
      'O app já ligou o vídeo pronto como longo.mp4 e escreveu o palavras.json (a narração do animado). Não transcreva nem rode enxugar.',
      `Para escolher trechos: node motor\\cortes-animado.mjs --pasta video-${id} --cenas (cenas com tempo) e node motor\\cortes.mjs --pasta video-${id} --texto.`,
      `No edicao.json: "animado": "${ped.animado}", "video": "longo.mp4", "zoomVertical": ${ped.zoomVertical ?? 2.2}; sem música, layout, recorte nem enxugar.`);
    if (ehCortes && ped.modo === 'melhores') base.push(
      `MELHORES MOMENTOS (pedido.modo = "melhores"): cada corte é UMA compilação de ~${ped.duracaoCorte || 60} s com vários trechos do vídeo INTEIRO.`,
      'Siga a seção "Melhores momentos" da skill cortes: no item do corte use "trechos": [{ "inicio", "fim" }, ...] (tempos do vídeo longo) no lugar de inicio/fim;',
      `4 a 10 trechos de 3–15 s cada, somando ${ped.duracaoCorte || 60} s (±10%), cada um começando e terminando numa frase ou ação completa. Quantidade = ${ped.quantidade || 1} vídeo(s)`,
      'de melhores momentos (com 2 ou 3, cada um com trechos DIFERENTES). O cortes.mjs --texto lista os ⚡ pedaços mais fortes; o motor junta, põe whoosh e punch-in nas emendas.');
    // revisão: só na 1ª escolha (sem cortes ainda). Rodadas de live e "gerar mais" continuam gerando direto
    const revisar = ehCortes && ped.revisar && !ajuste && !temSaida;
    const tarefa = ajuste && ehCortes && !temSaida
      ? [`Faça os cortes da pasta projetos\\video-${id} seguindo o CLAUDE.md e a skill cortes (leia o pedido.json e o roteiro.txt, monte o edicao.json,`,
        'gere a pasta cortes\\ com cortes.json e crie o atalho .bat da pasta). Instruções do app para esta rodada:', `«${ajuste}»`,
        'É a 1ª rodada: ainda não existe nenhum corte (comece a lista "cortes" do 1).']
      : ajuste && ehCortes
      ? [`Os cortes da pasta projetos\\video-${id} JÁ FORAM FEITOS (cortes\\cortes.json + edicao.json com a lista "cortes"). O usuário pediu:`, `«${ajuste}»`,
        'Siga a skill cortes. Mexa SÓ no que foi pedido: ajuste de um corte = mude só aquele item da lista "cortes" do edicao.json e refaça',
        'só ele com  node motor\\cortes.mjs --pasta video-' + id + ' --so N ; mais cortes = acrescente itens novos no fim da lista e gere só eles com --so N1,N2,N3.',
        'Nunca rode o cortes.mjs sem --so (refaria todos). Confira o(s) corte(s) refeito(s) com conferir.mjs e folha.mjs --de cortes\\NN-....mp4.',
        'Se o título mudar, o arquivo do corte muda de nome: o cortes.mjs cuida disso. Na última mensagem diga o que mudou em cada corte.']
      : ajuste
      ? [`O vídeo da pasta projetos\\video-${id} JÁ FOI EDITADO. O usuário pediu este ajuste:`, `«${ajuste}»`,
        'Leia o edicao.json atual. PRIMEIRO veja se esse ajuste já está feito (no edicao.json e no video_editado.mp4, olhando os quadros com folha.mjs --de final).',
        'Se JÁ estiver feito, não gere o vídeo de novo: só confira (skill conferir-video) e diga que já estava assim.',
        'Se não estiver, faça o ajuste (no edicao.json ou no que for preciso, sempre seguindo o CLAUDE.md) e gere o video_editado.mp4 de novo.']
      : temSaida
      ? [`O vídeo da pasta projetos\\video-${id} JÁ ESTÁ PRONTO (o resultado já existe: video_editado.mp4, ou a pasta cortes\\ ou carrossel\\). NÃO refaça a edição:`,
        'só VALIDE se está ok — siga a skill conferir-video (conferir.mjs + folha.mjs --de final) e compare com o pedido.json, o roteiro.txt e o CLAUDE.md.',
        'Só corrija e gere de novo se achar um problema de verdade (formato/resolução, volume fora de -14 LUFS, legenda errada ou fora da tela,',
        'texto que pula cortado, pedido do roteiro que ficou de fora). Se estiver tudo certo, não mexa em nada.',
        'Se faltar o atalho .bat da pasta, crie.']
      : [`Edite o vídeo da pasta projetos\\video-${id} seguindo o CLAUDE.md ("Ao montar o edicao.json" e o "Como fazer" do formato) e a skill do tipo:`,
        'leia o pedido.json e o roteiro.txt, monte o edicao.json (o formato já vem no pedido), transcreva, confira e corrija o texto,',
        'gere o resultado (video_editado.mp4; nos cortes, a pasta cortes\\ com cortes.json; no carrossel, a pasta carrossel\\) e crie o atalho .bat da pasta.',
        ...(revisar ? ['CORTES COM REVISÃO: escolha os trechos e monte o edicao.json completo (titulo, inicio, fim, carimbos, chamada, legendaPost, hashtags',
          'e também "nota" de 1 a 10 e "motivo" em 1 frase curta para cada corte) e PARE: NÃO rode o cortes.mjs para gerar os vídeos.',
          'O usuário vai revisar os trechos numa linha do tempo e gerar pela tela. Pode rodar o cortes.mjs --texto e o folha.mjs normalmente.',
          'Na última mensagem, diga quantos trechos sugeriu e que ele pode revisar e gerar em Meus vídeos → "Revisar cortes".'] : [])];
    const fim = [
      'Ao terminar, sua ÚLTIMA mensagem é para o usuário (português do Brasil, texto simples, curto, sem tabelas):',
      'o que foi feito, os trechos da legenda com dúvida (com o tempo) e os avisos (vídeo de baixa resolução, conteúdo de terceiros,',
      'dados pessoais na tela). Se não conseguir terminar, explique o motivo em uma frase simples.',
    ];
    let perfil = '', perfilCanal = [];
    try {
      const pedAtual = JSON.parse(fs.readFileSync(path.join(pasta(id), 'pedido.json'), 'utf8'));
      perfil = blocoPerfil(pedAtual.perfil);
      if (pedAtual.perfilCanal) perfilCanal = blocoVideoDoPerfil(lerPerfilCanal(pedAtual.perfilCanal), pedAtual);
    } catch {}
    const kit = blocoKit();
    const guardar = est.guardarNoPerfil && ajuste ? [
      'O usuário marcou "⭐ Guardar no perfil": este ajuste passa a valer para TODOS os próximos vídeos do canal.',
      'Depois de fazer o ajuste, escreva em trabalho\\regra-perfil.txt a REGRA GERAL em 1 ou 2 frases, no imperativo, sem citar o conteúdo deste vídeo',
      '(ex.: o pedido "abaixa a música, tá alta" vira "Música fixa em 3% o vídeo todo"). Se a regra contradiz uma regra antiga do canal, diga qual na',
      'última mensagem (a nova vale; o app troca o modelo aprovado do canal por este vídeo).',
    ] : [];
    return [...base, ...(perfilCanal.length ? ['', ...perfilCanal] : []), ...(perfil ? ['', perfil] : []),
      ...(kit ? ['', kit] : []), ...(guardar.length ? ['', ...guardar] : []), '', ...tarefa, '', ...fim].join('\n');
  }

  // frase amigável para cada ferramenta que o Claude usa
  function descreverFerramenta(nome, inp = {}) {
    const cmd = String(inp.command || '');
    const arq = inp.file_path ? path.basename(inp.file_path) : '';
    if (/transcrever\.mjs/.test(cmd)) return 'Reconhecendo a fala (Whisper)';
    if (/tutorial\.mjs/.test(cmd)) return /--ate\s+tela/.test(cmd) ? 'Juntando a gravação de tela' : 'Gerando o vídeo tutorial';
    if (/animado\.mjs/.test(cmd)) return /--previa/.test(cmd) ? 'Desenhando a prévia das cenas' : /--tempos/.test(cmd) ? 'Calculando o tempo das cenas' : /--t\s/.test(cmd) ? 'Olhando um quadro de perto' : 'Desenhando o vídeo animado';
    if (/fundo\.mjs/.test(cmd)) return /--previa/.test(cmd) ? 'Olhando a prévia do fundo novo' : 'Trocando o fundo / escondendo o rosto';
    if (/visuais\.mjs/.test(cmd)) return 'Conferindo ícones e cores';
    if (/visual\.mjs/.test(cmd)) return 'Procurando os momentos fortes na imagem do vídeo';
    if (/rosto\.mjs/.test(cmd)) return 'Testando o enquadramento no rosto de quem fala';
    if (/editar\.mjs/.test(cmd)) return 'Gerando o vídeo editado (legenda, efeitos, áudio)';
    if (/folha\.mjs/.test(cmd)) return 'Olhando os quadros do vídeo';
    if (/fontes\.mjs/.test(cmd)) return 'Conferindo as fontes';
    if (/conferir\.mjs/.test(cmd)) return /--palavras/.test(cmd) ? 'Conferindo a legenda palavra por palavra' : 'Conferindo formato e volume do vídeo';
    if (/juntar\.mjs/.test(cmd)) return 'Juntando os vídeos';
    if (/voz\.mjs/.test(cmd)) return 'Aprimorando a narração';
    if (/enxugar\.mjs/.test(cmd)) return 'Cortando pausas e "éé" da fala';
    if (/cortes\.mjs/.test(cmd)) return /--texto/.test(cmd) ? 'Lendo a transcrição para achar os melhores trechos' : /--so\s/.test(cmd) ? 'Refazendo um corte' : 'Gerando os cortes';
    if (/carrossel\.mjs/.test(cmd)) return /--so\s/.test(cmd) ? 'Refazendo um slide' : 'Desenhando os slides do carrossel';
    if (nome === 'Skill') return `Consultando o guia "${inp.skill || ''}"`;
    if (nome === 'Read') return /\.(png|jpe?g)$/i.test(arq) ? `Olhando ${arq}` : `Lendo ${arq}`;
    if (nome === 'Write') return `Escrevendo ${arq}`;
    if (nome === 'Edit') return `Ajustando ${arq}`;
    if (nome === 'Glob' || nome === 'Grep') return 'Procurando arquivos';
    if (cmd) return inp.description || 'Rodando um comando';
    return nome;
  }

  function traduzirErro(txt, agente = escolhaAgente()) {
    return traduzirErroAgente(agente, txt) || 'A edição parou sem explicar o motivo.';
  }

  function proximo() {
    if (rodando || !fila.length) return;
    const id = fila.shift();
    const e = trabalhos.get(id);
    if (!e || e.status !== 'na-fila') return proximo();
    Object.assign(e, { status: 'editando', inicio: Date.now() });
    gravar(id);
    rodando = { id, proc: null };
    // a parte pesada e sem IA (juntar vídeos + reconhecer a fala) roda ANTES, pelo próprio app:
    // o Claude não fica esperando (e gastando) enquanto o Whisper trabalha
    prepararFala(id, e).then((ok) => (ok && !e.cancelado ? prepararFundo(id, e) : ok)).then((ok) => {
      if (ok && !e.cancelado) return chamarAgente(id, e);
      rodando = null;
      e.fim = Date.now();
      if (e.cancelado) Object.assign(e, { status: 'erro', erro: 'Edição cancelada. O reconhecimento da fala continua de onde parou na próxima vez.' });
      else Object.assign(e, { status: 'erro', erro: e.erro || 'Não consegui reconhecer a fala do vídeo.' });
      etapa(e, 'sistema', 'A edição parou.');
      gravar(id); atualizarPedido(id, 'erro');
      proximo();
    });
  }

  // roda um script do motor (sem IA) com as linhas de saída lidas ao vivo; resolve com o código de saída
  function rodarMotor(id, e, script, args, aoLer) {
    return new Promise((ok) => {
      const proc = spawn(process.execPath, [path.join('motor', script), ...args], { cwd: RAIZ, windowsHide: true });
      rodando = { id, proc };
      let resto = '', ultimas = [];
      const linha = (l) => { if (!l.trim()) return; ultimas.push(l); if (ultimas.length > 8) ultimas.shift(); aoLer?.(l); };
      proc.stdout.on('data', (b) => { resto += b.toString('utf8'); const ls = resto.split(/\r?\n/); resto = ls.pop(); ls.forEach(linha); });
      proc.stderr.on('data', (b) => String(b).split(/\r?\n/).filter((l) => l.trim() && !/Warning|--trace-warnings/.test(l)).forEach((l) => { ultimas.push(l); if (ultimas.length > 8) ultimas.shift(); }));
      proc.on('close', (codigo) => { linha(resto); ok({ codigo, ultimas }); });
      proc.on('error', (err) => ok({ codigo: -1, ultimas: [err.message] }));
    });
  }

  /** juntar vídeos e reconhecer a fala (só nos formatos com fala de vídeo: cortes, somente vídeo, vídeo + narração) */
  async function prepararFala(id, e) {
    if (PREFIXO !== 'video-' || opcoes.prompt) return true;
    const P = pasta(id);
    let p; try { p = JSON.parse(fs.readFileSync(path.join(P, 'pedido.json'), 'utf8')); } catch { return true; }
    const formato = p.tipo === 'cortes' ? 'cortes' : p.formato;
    if (!['cortes', 'somente-video', 'video-narracao'].includes(formato)) return true;
    if (p.animado) { // cortes em pé de um vídeo ANIMADO: a fala vem da narração do próprio animado (motor\cortes-animado.mjs)
      etapa(e, 'acao', 'Preparando o vídeo animado (fala e vídeo pronto, sem reconhecer de novo)'); gravar(id);
      const r = await rodarMotor(id, e, 'cortes-animado.mjs', ['--pasta', P, '--preparar']);
      if (e.cancelado) return false;
      if (r.codigo !== 0) { e.erro = 'Não consegui preparar o vídeo animado: ' + r.ultimas.slice(-2).join(' '); return false; }
      return true;
    }
    if (p.aovivo) return true; // live: a fala é reconhecida em blocos pelo motoraovivo.mjs enquanto grava
    // chat da live (vídeo baixado por link): o que o público mais curtiu vira sinal para os cortes (motorchat.mjs)
    if (formato === 'cortes' && p.link && p.chat !== false && !fs.existsSync(path.join(P, 'trabalho', 'chat.json'))) {
      etapa(e, 'acao', 'Baixando o chat da live (para achar os momentos que o público mais curtiu)'); gravar(id);
      const r = await rodarMotor(id, e, 'chat.mjs', ['--pasta', P]);
      if (e.cancelado) return false;
      const l = r.ultimas.find((x) => /^Chat:|não tem chat/.test(x)); if (l) { etapa(e, 'sistema', l); gravar(id); }
    }
    const videos = Array.isArray(p.videos) ? p.videos : [];
    if (videos.length > 1 && !fs.existsSync(path.join(P, 'juntado.mp4'))) {
      etapa(e, 'acao', `Juntando os ${videos.length} vídeos`); gravar(id);
      const r = await rodarMotor(id, e, 'juntar.mjs', ['--pasta', P]);
      if (e.cancelado) return false;
      if (r.codigo !== 0) { e.erro = 'Não consegui juntar os vídeos: ' + r.ultimas.slice(-3).join(' '); return false; }
    }
    const fonte = p.narracao || (videos.length > 1 ? 'juntado.mp4' : videos[0]);
    if (!fonte || !fs.existsSync(path.join(P, fonte))) return true; // o Claude se vira (e explica)
    // já reconhecida (do mesmo arquivo)? não faz de novo
    const st = fs.statSync(path.join(P, fonte));
    // mesmo arquivo = mesmo nome, tamanho e data (o resto da chave é modelo e janela, que o transcrever escolhe)
    const doArquivo = [path.basename(fonte), st.size, Math.round(st.mtimeMs)].join('|') + '|';
    let feita = {}; try { feita = JSON.parse(fs.readFileSync(path.join(P, 'trabalho', 'transcricao.json'), 'utf8')); } catch {}
    if (fs.existsSync(path.join(P, 'palavras.json')) && (!feita.chave || String(feita.chave).startsWith(doArquivo))) {
      etapa(e, 'sistema', 'A fala já estava reconhecida (não precisa fazer de novo).'); gravar(id);
      return formato === 'cortes' ? prepararImagem(id, e, P, fonte) : true;
    }
    const retomando = fs.existsSync(path.join(P, 'trabalho', 'transcricao-parcial.json'));
    etapa(e, 'acao', retomando ? 'Reconhecendo a fala (Whisper) — continuando de onde parou' : 'Reconhecendo a fala (Whisper, no seu computador)'); gravar(id);
    let ultimoMarco = -1;
    const min = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.round(s % 3600 / 60)).padStart(2, '0')} min` : s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);
    const r = await rodarMotor(id, e, 'transcrever.mjs', ['--pasta', P, '--video', fonte, ...(opcoes.dispositivoFala ? ['--dispositivo', opcoes.dispositivoFala()] : [])], (l) => {
      const m = l.match(/^PROGRESSO (\{.*\})$/); if (!m) return;
      let d; try { d = JSON.parse(m[1]); } catch { return; }
      const pct = Math.floor(d.feitos / Math.max(1, d.total) * 100);
      e.progresso = { etapa: 'fala', pct, ...d };
      // uma linha a cada 10% (a barra da tela usa e.progresso)
      if (Math.floor(pct / 10) > ultimoMarco) {
        ultimoMarco = Math.floor(pct / 10);
        etapa(e, 'sistema', `Reconhecendo a fala: ${pct}% (${min(d.segundosVideo)} de ${min(d.duracao)})${d.restante ? ` · falta ~${min(d.restante)}` : ''}`);
      }
      gravar(id);
    });
    delete e.progresso;
    if (e.cancelado) return false;
    if (r.codigo !== 0) { e.erro = 'O reconhecimento da fala parou: ' + r.ultimas.slice(-3).join(' ').slice(0, 400); return false; }
    etapa(e, 'sistema', formato === 'cortes' ? 'Fala reconhecida.' : `Fala reconhecida. Agora o ${nomeAgente(e.agente || escolhaAgente())} escolhe e monta.`); gravar(id);
    return formato === 'cortes' ? prepararImagem(id, e, P, fonte) : true;
  }

  /** pessoa na câmera (pedido.fundoNovo: trocar o fundo / esconder o rosto) → trabalho\fundo.mp4 pelo motor\fundo.mjs, sem IA.
   *  Falhar aqui não para a edição (o Claude vê o erro e se vira). Se nada mudou, o fundo.mjs não refaz. */
  async function prepararFundo(id, e) {
    if (PREFIXO !== 'video-' || opcoes.prompt) return true;
    const P = pasta(id);
    let p; try { p = JSON.parse(fs.readFileSync(path.join(P, 'pedido.json'), 'utf8')); } catch { return true; }
    const f = p.fundoNovo;
    if (!f || (!f.tipo && !f.rosto) || !['somente-video', 'video-narracao'].includes(p.formato)) return true;
    const fonte = (p.videos || []).length > 1 ? 'juntado.mp4' : p.videos?.[0];
    if (!fonte || !fs.existsSync(path.join(P, fonte))) return true;
    etapa(e, 'acao', `${f.tipo ? 'Trocando o fundo' : ''}${f.tipo && f.rosto ? ' e ' : ''}${f.rosto ? 'escondendo o rosto' : ''} (no seu computador, sem IA)`); gravar(id);
    let ultimo = '';
    const r = await rodarMotor(id, e, 'fundo.mjs', ['--pasta', P, '--de', fonte], (l) => {
      const m = l.match(/^PROGRESSO ({.*})$/); if (!m) { if (/^Já pronto/.test(l)) etapa(e, 'sistema', 'O fundo já estava pronto (nada mudou).'); return; }
      let d; try { d = JSON.parse(m[1]); } catch { return; }
      e.progresso = { etapa: 'fundo', ...d };
      const marco = `${d.etapa}${Math.floor(d.pct / 25)}`;
      if (marco !== ultimo) { ultimo = marco; etapa(e, 'sistema', `${d.etapa === 'analise' ? 'Recortando a pessoa e achando o rosto' : 'Montando o vídeo'}: ${d.pct}%${d.restante ? ` · falta ~${d.restante} s` : ''}`); }
      gravar(id);
    });
    delete e.progresso;
    if (e.cancelado) return false;
    etapa(e, 'sistema', r.codigo === 0 ? `Fundo e rosto prontos. Agora o ${nomeAgente(e.agente || escolhaAgente())} monta a edição.` : 'Não consegui trocar o fundo/esconder o rosto: ' + r.ultimas.slice(-2).join(' ').slice(0, 300)); gravar(id);
    return true;
  }

  /** cortes: mede a imagem do vídeo longo (motor\visual.mjs: morte, vitória, susto na tela) antes do Claude. Falhar aqui não para a edição. */
  async function prepararImagem(id, e, P, fonte) {
    etapa(e, 'acao', 'Procurando os momentos fortes na imagem (mudanças bruscas na tela)'); gravar(id);
    let ultimoMarco = -1;
    const r = await rodarMotor(id, e, 'visual.mjs', ['--pasta', P, '--de', fonte], (l) => {
      const m = l.match(/^PROGRESSO (\{.*\})$/); if (!m) return;
      let d; try { d = JSON.parse(m[1]); } catch { return; }
      e.progresso = { etapa: 'imagem', ...d };
      if (Math.floor(d.pct / 25) > ultimoMarco) {
        ultimoMarco = Math.floor(d.pct / 25);
        etapa(e, 'sistema', `Olhando a imagem: ${d.pct}%${d.restante ? ` · falta ~${Math.max(1, Math.round(d.restante / 60))} min` : ''}`);
      }
      gravar(id);
    });
    delete e.progresso;
    if (e.cancelado) return false;
    etapa(e, 'sistema', r.codigo === 0 ? `Imagem medida. Agora o ${nomeAgente(e.agente || escolhaAgente())} escolhe e monta.` : 'Não consegui medir a imagem (segue só com a fala e o áudio).'); gravar(id);
    return true;
  }

  function chamarAgente(id, e) {
    const agente = e.agente || escolhaAgente();
    const nome = nomeAgente(agente);
    etapa(e, 'sistema', agente === 'muse' ? 'Pedido na fila do Muse...' : `Chamando o ${nome}...`);
    gravar(id);

    const saidaAntes = (() => { try { return fs.statSync(path.join(pasta(id), SAIDA(id))).mtimeMs; } catch { return 0; } })();
    let prompt = (opcoes.prompt || montarPrompt)(id, e.ajuste, saidaAntes > 0, e);
    if (agente === 'muse') prompt = [
      'Leia o AGENTS.md e o CLAUDE.md da raiz deste projeto e siga os guias em .claude/skills/ (arquivos SKILL.md) citados no pedido.',
      'Trabalhe só dentro da pasta do VolktraEditor. Para comandos, use só "node" (scripts do motor).', '', prompt,
    ].join('\n');

    const finalizar = (resultado, stderr = '') => {
      rodando = null;
      const agora = (() => { try { return fs.statSync(path.join(pasta(id), SAIDA(id))).mtimeMs; } catch { return 0; } })();
      const gerou = agora > saidaAntes;
      e.fim = Date.now();
      e.refeito = gerou;
      e.resultado = resultado;
      if (e.cancelado) Object.assign(e, { status: 'erro', erro: 'Edição cancelada.' });
      else if (resultado?.ok && agora > 0) { e.status = 'pronto'; e.resumo = resultado.texto; }
      else {
        e.status = 'erro';
        e.resumo = resultado?.texto || null;
        e.erro = traduzirErro(resultado?.ok ? (resultado.texto || `O ${nome} terminou, mas o ${SAIDA(id)} não foi gerado.`)
          : (resultado?.texto || stderr || 'sem resposta'), agente);
      }
      etapa(e, 'sistema', e.status !== 'pronto' ? 'A edição parou.' : gerou ? (opcoes.textoPronto || 'Vídeo pronto!') : 'Conferido: o vídeo já estava ok (não precisou refazer).');
      try { opcoes.aoTerminar?.(id, e, { etapa: (texto) => etapa(e, 'sistema', texto) }); } catch (err) { etapa(e, 'sistema', 'Aviso: ' + err.message); }
      gravar(id);
      anotarHistorico(id, e);
      atualizarPedido(id, e.status);
      proximo();
    };

    // Muse: fila local (projetos/fila-muse) — ele processa e grava o resultado
    if (agente === 'muse') {
      const filaId = enfileirarMuse({ tipo: 'edicao', projeto: pasta(id), saida: SAIDA(id), prompt });
      e.filaMuse = filaId;
      e.saidaAntes = saidaAntes;
      rodando = { id, proc: null, filaMuse: filaId };
      gravar(id);
      aguardarMuse(filaId, { cancelado: () => !!e.cancelado, aoProgresso: (texto) => { etapa(e, 'agente', texto); gravar(id); } })
        .then((r) => finalizar({ ok: true, texto: r.texto || 'Pronto.', custo: null, turnos: null }))
        .catch((err) => finalizar({ ok: false, texto: err.message === 'cancelado' ? '' : err.message, custo: null, turnos: null }));
      return;
    }

    // CLI (Claude/Codex/Antigravity/Gemini): adaptador de ias.mjs, andamento normalizado
    const { proc, fim } = rodarIA({ ia: agente, modo: 'agente', prompt, cwd: RAIZ,
      modelo: e.modelo || '', esforco: e.esforco || '',
      aoEvento(ev) {
        if (ev.tipo === 'init') etapa(e, 'sistema', `${nome} conectado${ev.modelo ? ` (${ev.modelo})` : ''}`);
        else if (ev.tipo === 'mensagem' && ev.texto?.trim()) etapa(e, 'agente', ev.texto.trim());
        else if (ev.tipo === 'ferramenta') etapa(e, 'acao', descreverFerramenta(ev.nome, ev.input));
        else if (ev.tipo === 'tokens') e.tokens = { entrada: ev.entrada, saida: ev.saida, cache: ev.cache, total: ev.total };
        else if (ev.tipo === 'limite') e.limiteConta = ev.janelas;
        else if (ev.tipo === 'erro' && ev.texto) etapa(e, 'sistema', ev.texto);
        gravar(id);
      } });
    rodando = { id, proc };
    fim.then((r) => {
      if (r.negados?.length) e.negados = r.negados;
      finalizar({ ok: r.ok, texto: r.texto || (r.erros || []).join('\n'), custo: r.custo, turnos: r.turnos, tokens: r.tokens },
        r.stderr || (r.erros || []).join('\n') || `código ${r.codigo}`);
    });
  }

  function atualizarPedido(id, status) {
    const arq = path.join(pasta(id), 'pedido.json');
    try { const p = JSON.parse(fs.readFileSync(arq, 'utf8')); p.status = status; fs.writeFileSync(arq, JSON.stringify(p, null, 1), 'utf8'); } catch {}
  }

  /** servidor reiniciou no meio de uma edição do Muse? volta a acompanhar a fila */
  function retomar() {
    let retomados = 0;
    try {
      for (const d of fs.readdirSync(PROJETOS, { withFileTypes: true })) {
        if (!d.isDirectory() || !d.name.startsWith(PREFIXO)) continue;
        const id = d.name.slice(PREFIXO.length);
        const e = ler(id);
        const retomavel = e && e.filaMuse && (e.status === 'editando' || (e.status === 'erro' && /interrompida/.test(e.erro || '')));
        if (!retomavel || rodando?.id === id || fila.includes(id)) continue;
        e.status = 'editando'; delete e.erro;
        rodando = { id, proc: null, filaMuse: e.filaMuse };
        etapa(e, 'sistema', 'Servidor reiniciou: retomando o acompanhamento do Muse.');
        gravar(id);
        const saidaAntes = e.saidaAntes || 0;
        aguardarMuse(e.filaMuse, { cancelado: () => !!e.cancelado, aoProgresso: (texto) => { etapa(e, 'agente', texto); gravar(id); } })
          .then((r) => finalizarRetomado(id, e, { ok: true, texto: r.texto || 'Pronto.' }, saidaAntes))
          .catch((err) => finalizarRetomado(id, e, { ok: false, texto: err.message === 'cancelado' ? '' : err.message }, saidaAntes));
        retomados++;
      }
    } catch {}
    return retomados;
  }
  function finalizarRetomado(id, e, resultado, saidaAntes) {
    rodando = null;
    const agora = (() => { try { return fs.statSync(path.join(pasta(id), SAIDA(id))).mtimeMs; } catch { return 0; } })();
    e.fim = Date.now(); e.refeito = agora > saidaAntes; e.resultado = resultado;
    if (e.cancelado) Object.assign(e, { status: 'erro', erro: 'Edição cancelada.' });
    else if (resultado?.ok && agora > 0) { e.status = 'pronto'; e.resumo = resultado.texto; }
    else { e.status = 'erro'; e.resumo = resultado?.texto || null; e.erro = traduzirErro(resultado?.texto || 'sem resposta', 'muse'); }
    etapa(e, 'sistema', e.status !== 'pronto' ? 'A edição parou.' : 'Vídeo pronto!');
    gravar(id); anotarHistorico(id, e); atualizarPedido(id, e.status); proximo();
  }

  return {
    claudeInstalado,
    retomar,
    /** tem edição rodando ou na fila? (o programa não fecha no meio dela) */
    ocupado: () => !!rodando || fila.length > 0,
    infoClaude: () => { const info = infoAgentes(); const atual = info.agentes[info.agente];
      const ia = infoIA(info.agente === 'muse' ? '' : info.agente);
      return { ...info, ...ia, agente: info.agente, agentes: info.agentes,
        instalado: atual.instalado, versao: atual.versao }; },
    // estado para a tela (com a posição na fila)
    estado(id) {
      const e = ler(id); if (!e) return null;
      return { ...e, posicaoFila: e.status === 'na-fila' ? fila.indexOf(id) + 1 + (rodando ? 1 : 0) : 0, previsto: ['editando', 'na-fila'].includes(e.status) ? previsto(id, !!e.ajuste) : null };
    },
    previsto,
    status(id) { const e = ler(id); return e?.status || null; },
    /** esquece o estado guardado em memória (projeto ou cortes excluídos); não mexe em edição rodando/na fila */
    esquecer(id) { if (rodando?.id === id || fila.includes(id)) return false; trabalhos.delete(id); return true; },
    // extra = { guardarNoPerfil } (ajuste que também vira regra do perfil do canal)
    iniciar(id, ajuste = '', modeloPedido = '', esforcoPedido = '', extra = {}) {
      const agentePedido = escolhaAgente();
      // vale o que o usuário escolheu na hora do pedido (vazio = a escolha guardada da tela)
      const { modelo, esforco } = resolver(modeloPedido, esforcoPedido, agentePedido);
      if (!fs.existsSync(path.join(pasta(id), 'pedido.json')) && !fs.existsSync(path.join(pasta(id), 'edicao.json'))) throw new Error('Essa pasta não tem pedido.json.');
      const atual = ler(id);
      if (atual && (atual.status === 'editando' || atual.status === 'na-fila')) throw new Error('Esse vídeo já está sendo editado.');
      const agente = escolhaAgente();
      if (!agenteDisponivel(agente)) throw new Error(`Não encontrei o ${nomeAgente(agente)} neste computador. Instale ele ou troque o agente no menu lateral.`);
      const historico = atual?.historico || [];
      if (atual?.fim) historico.push({ inicio: atual.inicio, fim: atual.fim, status: atual.status, ajuste: atual.ajuste || null });
      const e = { status: 'na-fila', pedidoEm: Date.now(), agente, ajuste: String(ajuste || '').trim().slice(0, 2000) || null,
        ...(extra.guardarNoPerfil && String(ajuste || '').trim() ? { guardarNoPerfil: true } : {}),
        modelo: modelo || null, esforco: esforco || null, etapas: [], historico: historico.slice(-20) };
      trabalhos.set(id, e);
      etapa(e, 'sistema', (e.ajuste ? `Ajuste pedido: ${e.ajuste}` : 'Edição pedida') + ` · agente: ${nomeAgente(agente)}`
        + (agente !== 'muse' ? ` · modelo: ${nomeModelo(agente, modelo)} · esforço: ${nomeEsforco(agente, esforco)}` : ''));
      gravar(id);
      atualizarPedido(id, 'na-fila');
      fila.push(id);
      proximo();
      return this.estado(id);
    },
    cancelar(id) {
      const e = ler(id); if (!e) return false;
      if (e.status === 'na-fila') { fila.splice(fila.indexOf(id), 1); Object.assign(e, { status: 'erro', erro: 'Edição cancelada.', fim: Date.now() }); gravar(id); atualizarPedido(id, 'erro'); return true; }
      if (rodando?.id === id) {
        e.cancelado = true;
        if (rodando.filaMuse) { cancelarMuse(rodando.filaMuse); return true; }
        // mata o agente e tudo que ele abriu (ffmpeg, navegador...)
        if (!rodando.proc) return true; // entre uma etapa e outra: para antes da próxima
        pararIA(rodando.proc);
        return true;
      }
      return false;
    },
  };
}
