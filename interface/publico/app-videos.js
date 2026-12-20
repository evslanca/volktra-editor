/* ================= MEUS VÍDEOS ================= */
// listas que se atualizam sozinhas (a cada 3 s): só troca o HTML se mudou, e a animação de entrada dos cartões só roda na 1ª vez
// (senão os cartões "piscam" a cada atualização). Entrar de novo na tela (irPara) mostra a animação outra vez.
function trocarHtml(el, html) {
  if (el._html === html) return;
  el.innerHTML = html; el._html = html;
  clearTimeout(el._tEntrada); el._tEntrada = setTimeout(() => el.classList.add('sem-entrada'), 700);
}
function reiniciarEntrada(el) { if (!el) return; el._html = null; clearTimeout(el._tEntrada); el.classList.remove('sem-entrada'); }
const NOME_FORMATO = { 'somente-video': 'Somente vídeo', 'video-narracao': 'Vídeo + narração', tutorial: 'Tutorial', animado: 'Vídeo animado', cortes: 'Cortes para Shorts', carrossel: 'Carrossel' };
const temPecas = p => p.tipo === 'cortes' || p.tipo === 'carrossel';
const NOME_STATUS = { revisar: 'Revisar cortes', pronto: 'Pronto', aguardando: 'Aguardando edição', enviando: 'Envio incompleto', editando: 'Editando…', 'na-fila': 'Na fila', erro: 'Parou' };
let timerLista = null, PROJETOS = [];
async function carregarLista() {
  clearTimeout(timerLista);
  const lista = PROJETOS = await (await fetch('/api/projetos')).json();
  $('#contador').textContent = lista.length;
  trocarHtml($('#grade'), !lista.length
    ? vazioAcao('Nenhum vídeo ainda.', 'Editar novo vídeo', 'novo')
    : lista.map(p => {
      const ocupado = p.status === 'editando' || p.status === 'na-fila';
      const acoes = [];
      const av = p.aovivo, gravandoLive = av && ['gravando', 'encerrando'].includes(av.status);
      if (av) acoes.push(`<button class="botao${gravandoLive ? '' : ' fantasma'}" onclick="AV.abrir('${p.id}')">${gravandoLive ? '🔴 Live' : 'Live'}</button>`);
      if (ocupado) acoes.push(`<button class="botao" onclick="abrirEdicao('${p.id}')">Acompanhar</button>`);
      else if (p.status === 'revisar') acoes.push(`<button class="botao" onclick="RV.abrir('${p.id}')">Revisar cortes (${p.revisao.sugeridos - p.revisao.gerados})</button>`);
      if (ocupado) {}
      else if (p.editado && temPecas(p)) acoes.push(`<button class="botao" onclick="abrirPecas('${p.id}')">${p.tipo === 'cortes' ? '▶ Ver cortes' : '🖼 Ver slides'} (${p.pecas.length})</button>`,
        ...(p.tipo === 'cortes' && p.revisao && p.status !== 'revisar' ? [`<button class="botao fantasma" onclick="RV.abrir('${p.id}')" title="Ajustar começo e fim dos cortes e gerar de novo (sem o Claude)">Revisar</button>`] : []),
        `<button class="botao fantasma" onclick="abrirEdicao('${p.id}')" title="Pedir um ajuste ou só conferir se está ok">Editar / ajustar</button>`);
      else if (p.editado) acoes.push(`<button class="botao" onclick="assistir('${p.id}', '${p.orientacao}')">▶ Assistir</button>`, ...(p.formato === 'animado' || p.tipo === 'animado' ? [`<button class="botao fantasma" onclick="CE.abrir('${p.id}')" title="Linha do tempo das cenas: mudar textos, tempos e ordem, ver antes de gerar; só o que mudou é desenhado de novo">Editor de cenas</button>`] : []), ...(['somente-video', 'video-narracao'].includes(p.formato) ? [`<button class="botao fantasma" onclick="ED.abrir('${p.id}')" title="Cortar, mover textos, trocar palavra da legenda, zoom: prévia na hora, sem o Claude">Editor</button>`] : []), `<button class="botao fantasma" onclick="abrirEdicao('${p.id}')" title="Pedir um ajuste ou só conferir se está ok">Editar / ajustar</button>`, `<button class="botao fantasma" onclick="irPara('thumb'); TH.abrir('${p.id}')" title="Fazer a thumbnail com um quadro deste vídeo">🖼 ${p.thumb ? 'Thumb ✔' : 'Thumbnail'}</button>`);
      else if (p.status === 'erro') acoes.push(`<button class="botao" onclick="abrirEdicao('${p.id}')">Ver o que houve</button>`);
      else if (p.temPedido && !['enviando', 'revisar'].includes(p.status)) acoes.push(`<button class="botao" onclick="editarAgora('${p.id}')">Editar agora</button>`);
      // grade de 2 colunas: botão principal (verde) ocupa a linha toda; sobrou um secundário sozinho = ele também
      const sec = acoes.filter(a => a.includes('botao fantasma'));
      if (sec.length % 2) { const i = acoes.lastIndexOf(sec.at(-1)); acoes[i] = acoes[i].replace('botao fantasma', 'botao fantasma largo'); }
      const rodape = [`<button onclick="fetch('/api/projetos/${p.id}/abrir',{method:'POST'})" title="Abrir a pasta deste vídeo no Explorer">📁 Abrir pasta</button>`];
      if (!ocupado) rodape.push(`<button class="excluir" onclick="excluirProjeto('${p.id}')" title="${p.tipo === 'cortes' ? 'Excluir só os cortes (mantém o vídeo longo) ou tudo' : 'Apagar este vídeo e a pasta dele (vai para a Lixeira)'}">Excluir</button>`);
      return `<div class="cartao">
        <span class="status ${p.status}">${p.status === 'na-fila' && p.posicaoFila ? `Na fila (${p.posicaoFila}º)` : NOME_STATUS[p.status] || p.status}</span>
        <h3>${esc(p.titulo)}</h3>
        <div class="meta">${p.pasta}<br>${p.formato ? NOME_FORMATO[p.formato] + ' · ' : ''}${p.tipo === 'carrossel' ? '' : p.orientacao === 'horizontal' ? 'Horizontal 16:9 · ' : 'Vertical 9:16 · '}${p.tipo === 'cortes' ? (p.pecas.length ? p.pecas.length + ' corte(s)' : p.videos.length + ' vídeo(s) longo(s)') : p.tipo === 'carrossel' ? (p.pecas.length ? p.pecas.length + ' slide(s)' : 'post em imagens') : p.formato === 'animado' ? (p.materiais ? p.materiais + ' material(is)' : 'feito do zero') : p.videos.length + ' vídeo(s)'} · ${new Date(p.criadoEm).toLocaleDateString('pt-BR')}</div>
        ${p.aovivo ? `<div class="av-linha ${p.aovivo.status}"><span class="ponto-vivo"></span>${AV.resumo(p.aovivo)}</div>` : ''}
        ${ocupado ? `<div class="andamento"><div class="girando"></div><span>${esc(resumirEtapa(p.ultimaEtapa || 'Começando…'))}</span></div>` : ''}
        <div class="cartao-fim"><div class="botoes">${acoes.join('')}</div><div class="cartao-rodape">${rodape.join('')}</div></div>
      </div>`;
    }).join(''));
  // enquanto algum vídeo estiver sendo editado, atualiza a lista sozinha
  if (lista.some(p => p.status === 'editando' || p.status === 'na-fila' || ['gravando', 'encerrando'].includes(p.aovivo?.status)) && naLista())
    timerLista = setTimeout(() => carregarLista().catch(() => {}), 3000);
}
// excluir um vídeo: a pasta inteira (original, editado, cortes, slides) vai para a Lixeira do Windows
// projeto de cortes: escolher entre excluir SÓ os cortes (mantém o vídeo longo e a fala, para gerar cortes novos) ou tudo
function excluirProjeto(id) {
  const p = PROJETOS.find(x => x.id === id); if (!p) return;
  const m = $('#m-excluir');
  const temCortes = p.tipo === 'cortes' && (p.pecas.length || p.revisao);
  const extra = p.tipo === 'cortes' && p.pecas.length ? `, os ${p.pecas.length} cortes` : p.tipo === 'carrossel' && p.pecas.length ? ', os slides' : p.editado ? ', o vídeo editado' : '';
  $('#ex-titulo').textContent = p.titulo;
  $('#ex-opcoes').innerHTML = (temCortes ? `
    <label class="ex-opcao"><input type="radio" name="ex-modo" value="cortes" checked><div><b>Só os cortes</b>
      <small>Apaga ${p.pecas.length ? `os ${p.pecas.length} cortes` : 'os cortes'} e a escolha dos trechos. <b>O vídeo longo e a fala reconhecida ficam</b>: depois é só clicar em
      <b>Editar agora</b> neste cartão para gerar cortes novos, sem baixar nem transcrever de novo (se veio de um link, ele também aparece em
      Cortes para Shorts → Já baixados).</small></div></label>` : '') + `
    <label class="ex-opcao"><input type="radio" name="ex-modo" value="tudo" ${temCortes ? '' : 'checked'}><div><b>${temCortes ? 'Tudo' : 'Excluir o vídeo'}</b>
      <small>Apaga a pasta <code>${esc(p.pasta)}</code> inteira: o vídeo original${extra} e tudo o que foi feito nele.</small></div></label>
    <p class="dica" style="margin:4px 0 0">Vai para a <b>Lixeira do Windows</b>: dá para recuperar de lá.</p>`;
  $('#ex-erro').textContent = '';
  const btn = $('#ex-confirmar');
  btn.disabled = false; btn.textContent = 'Excluir';
  m.classList.remove('escondido');
  const fechar = () => { m.classList.add('escondido'); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape' && !btn.disabled) fechar(); };
  document.addEventListener('keydown', esc_);
  $('#ex-cancelar').onclick = fechar;
  m.onclick = e => { if (e.target === m && !btn.disabled) fechar(); };
  btn.onclick = async () => {
    const so = $('input[name="ex-modo"]:checked', m)?.value === 'cortes';
    btn.disabled = true; btn.textContent = 'Excluindo…'; $('#ex-erro').textContent = '';
    // solta qualquer vídeo deste projeto que esteja tocando (arquivo aberto não pode ir para a Lixeira)
    $$('video').forEach(v => { if (v.src.includes('/' + id + '/') || v.src.includes('video-' + id)) { v.pause(); v.removeAttribute('src'); v.load(); } });
    try {
      const r = await fetch('/api/projetos/' + id + (so ? '/cortes' : ''), { method: 'DELETE' });
      const d = await r.json().catch(() => ({}));
      if (r.status === 404 && so && !d.erro?.includes('não existe')) throw new Error('O programa aberto é de uma versão anterior. Feche a janela, espere uns 30 segundos e abra de novo pelo atalho; depois tente de novo.');
      if (!r.ok) throw new Error(d.erro || 'Não consegui excluir.');
      fechar();
      if (!d.lixeira) alert((so ? 'Cortes excluídos.' : 'Vídeo excluído.') + ' Era grande demais para a Lixeira (ou o disco não tem Lixeira), então foi apagado de vez.');
    } catch (e) {
      $('#ex-erro').textContent = /fetch|network/i.test(e.message) ? 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.' : e.message;
      btn.disabled = false; btn.textContent = 'Excluir';
    }
    carregarLista().catch(() => {});
  };
}
// excluir um estilo (Estilos de vídeo / Importar biblioteca): some das listas e do Vídeo animado; a pasta projetos\estilo-* dele vai para a Lixeira.
// Os vídeos já feitos com ele não mudam (o código do estilo fica no programa) e dá para trazer de volta no fim de Estilos de vídeo.
function excluirEstilo({ nome, estilo, pasta, fabrica }) {
  const m = $('#m-excluir'), btn = $('#ex-confirmar');
  $('#ex-titulo').textContent = nome || estilo || pasta;
  $('#ex-opcoes').innerHTML = estilo ? `
    <p style="margin:0">O estilo some de <b>Estilos de vídeo</b> e da escolha de estilo do <b>Vídeo animado</b>.
      Os vídeos que você já fez com ele <b>não mudam</b>.</p>
    ${pasta ? `<p class="dica" style="margin:4px 0 0">A pasta <code>projetos\\estilo-${esc(pasta)}</code> (vídeos de exemplo e a análise do agente) vai para a <b>Lixeira do Windows</b>.</p>` : ''}
    <p class="dica" style="margin:4px 0 0">Mudou de ideia? No fim de <b>Estilos de vídeo</b> aparece o botão para trazer ${fabrica ? 'ele' : 'o estilo'} de volta.</p>`
    : `<p style="margin:0">Apaga a pasta <code>projetos\\estilo-${esc(pasta)}</code>: os vídeos enviados e o que o agente já fez com eles.</p>
    <p class="dica" style="margin:4px 0 0">Vai para a <b>Lixeira do Windows</b>: dá para recuperar de lá.</p>`;
  $('#ex-erro').textContent = '';
  btn.disabled = false; btn.textContent = 'Excluir';
  m.classList.remove('escondido');
  const fechar = () => { m.classList.add('escondido'); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape' && !btn.disabled) fechar(); };
  document.addEventListener('keydown', esc_);
  $('#ex-cancelar').onclick = fechar;
  m.onclick = e => { if (e.target === m && !btn.disabled) fechar(); };
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Excluindo…'; $('#ex-erro').textContent = '';
    // solta o vídeo de exemplo se estiver tocando (arquivo aberto não pode ir para a Lixeira)
    $$('video').forEach(v => { if (/estilos-(exemplo|importados)\//.test(v.src)) { v.pause(); v.removeAttribute('src'); v.load(); } });
    try {
      const r = await fetch(pasta ? `/api/estilos/${encodeURIComponent(pasta)}/excluir` : `/api/estilos/biblioteca/${encodeURIComponent(estilo)}`, { method: 'DELETE' });
      const d = await r.json().catch(() => ({}));
      if (r.status === 404 && !d.erro) throw new Error('O programa aberto é de uma versão anterior. Feche a janela, espere uns 30 segundos e abra de novo pelo atalho; depois tente de novo.');
      if (!r.ok) throw new Error(d.erro || 'Não consegui excluir.');
      fechar();
      if (!d.lixeira) alert('Estilo excluído. A pasta dele era grande demais para a Lixeira (ou o disco não tem Lixeira), então foi apagada de vez.');
    } catch (e) {
      $('#ex-erro').textContent = /fetch|network/i.test(e.message) ? 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.' : e.message;
      btn.disabled = false; btn.textContent = 'Excluir';
    }
    EB.carregar().catch(() => {}); B.carregar().catch(() => {}); AN.atualizarEstilos?.();
  };
}
// Meus vídeos → Limpar arquivos temporários: mostra quanto libera (GET /api/limpeza) e só apaga no "Limpar"
async function abrirLimpeza() {
  const m = $('#m-limpeza'), btn = $('#lp-confirmar'), corpo = $('#lp-corpo'), erro = $('#lp-erro');
  const sem = 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.';
  const versaoAntiga = 'O programa aberto é de uma versão anterior. Feche a janela, espere uns 30 segundos e abra de novo pelo atalho; depois tente de novo.';
  erro.textContent = ''; btn.disabled = true; btn.textContent = 'Limpar';
  corpo.innerHTML = '<p class="dica" style="margin:0">Medindo quanto espaço dá para liberar…</p>';
  m.classList.remove('escondido');
  let ocupada = false;
  const fechar = () => { m.classList.add('escondido'); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape' && !ocupada) fechar(); };
  document.addEventListener('keydown', esc_);
  $('#lp-cancelar').onclick = () => { if (!ocupada) fechar(); };
  m.onclick = e => { if (e.target === m && !ocupada) fechar(); };
  const pulados = p => p.length ? `<p class="dica" style="margin:6px 0 0">Ficam para depois (em uso agora): ${p.map(x => `<b>${esc(x.nome)}</b> — ${esc(x.motivo)}`).join(' · ')}</p>` : '';
  let plano;
  try {
    const r = await fetch('/api/limpeza');
    if (r.status === 404) throw new Error(versaoAntiga);
    plano = await r.json();
    if (!r.ok) throw new Error(plano.erro || 'Não consegui medir.');
  } catch (e) { corpo.innerHTML = ''; erro.textContent = /fetch|network/i.test(e.message) ? sem : e.message; return; }
  if (!plano.bytes) {
    corpo.innerHTML = `<p style="margin:0">Nada para limpar: os arquivos temporários já estão limpos. ✨</p>${pulados(plano.pulados)}`;
    return;
  }
  const lista = plano.projetos.slice(0, 8).map(p => `<li><b>${esc(p.nome)}</b>${p.origem === 'exemplos' ? ' <small>(exemplo)</small>' : ''} — ${tamanho(p.bytes)}</li>`).join('')
    + (plano.projetos.length > 8 ? `<li>…e mais ${plano.projetos.length - 8}</li>` : '');
  corpo.innerHTML = `
    <p style="margin:0;font-size:1.15em">Dá para liberar <b>${tamanho(plano.bytes)}</b> em ${plano.projetos.length} ${plano.projetos.length === 1 ? 'pasta' : 'pastas'}.</p>
    <ul style="margin:8px 0 0;padding-left:20px">${lista}</ul>
    <p class="dica" style="margin:8px 0 0">Apaga só o que o programa <b>refaz sozinho</b> (pasta <code>trabalho</code>: quadros da gravação, prévias, folhas de conferência, áudios e vídeos intermediários).
      <b>Não apaga</b> os vídeos prontos, os originais, as narrações, os cortes, as legendas nem as configurações.</p>
    <p class="dica" style="margin:4px 0 0">Se depois você pedir um ajuste num vídeo animado já limpo, ele é gravado do zero (demora mais uma vez). Os arquivos são apagados de vez (não vão para a Lixeira).</p>
    ${pulados(plano.pulados)}`;
  btn.disabled = false;
  btn.onclick = async () => {
    ocupada = true; btn.disabled = true; btn.textContent = 'Limpando…'; erro.textContent = '';
    try {
      const r = await fetch('/api/limpeza/limpar', { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (r.status === 404 && !d.erro) throw new Error(versaoAntiga);
      if (!r.ok) throw new Error(d.erro || 'Não consegui limpar.');
      btn.textContent = 'Pronto';
      corpo.innerHTML = `<p style="margin:0;font-size:1.15em">✅ Liberou <b>${tamanho(d.liberados)}</b>.</p>`
        + (d.falhas.length ? `<p class="dica" style="margin:6px 0 0">${d.falhas.length} ${d.falhas.length === 1 ? 'arquivo estava aberto' : 'arquivos estavam abertos'} em outro programa e ${d.falhas.length === 1 ? 'ficou' : 'ficaram'}: ${d.falhas.slice(0, 5).map(esc).join(', ')}${d.falhas.length > 5 ? '…' : ''}</p>` : '')
        + pulados(d.pulados);
      $('#lp-cancelar').textContent = 'Fechar';
    } catch (e) {
      erro.textContent = /fetch|network/i.test(e.message) ? sem : e.message;
      btn.disabled = false; btn.textContent = 'Limpar';
    }
    ocupada = false;
  };
}
$('#btn-limpeza').onclick = () => { $('#lp-cancelar').textContent = 'Cancelar'; abrirLimpeza(); };
const naLista = () => !!$('#tela-lista')?.classList.contains('ativa');
const resumirEtapa = t => String(t).split('\n')[0].slice(0, 120);

/* ================= EDITAR AGORA (o agente edita e a tela acompanha) ================= */
let INFO_CLAUDE = null;
async function avisoClaude(el) {
  try { INFO_CLAUDE = INFO_CLAUDE || await (await fetch('/api/agente')).json(); } catch { INFO_CLAUDE = { instalado: false }; }
  el.style.display = INFO_CLAUDE.instalado ? 'none' : '';
  const nome = INFO_CLAUDE.agentes?.[INFO_CLAUDE.agente]?.nome || 'agente';
  el.textContent = INFO_CLAUDE.instalado ? '' : `⚠ Não encontrei o ${nome} neste computador. Instale ele ou troque o agente no menu lateral.`;
}
// modelo e esforço do agente: a mesma escolha em todos os seletores (.sel-modelo / .sel-esforco), lembrada neste navegador
// e mandada ao servidor (/api/claude/escolha), que usa os dois em TUDO que pede ao agente (inclusive o que roda sozinho)
let MODELO = '', ESFORCO = '', AGENTE = 'muse';
try { MODELO = localStorage.getItem('volktra-modelo') || ''; ESFORCO = localStorage.getItem('volktra-esforco') || '';
  AGENTE = localStorage.getItem('volktra-agente') || 'muse'; } catch {}
const avisarEscolhaClaude = () => fetch('/api/agente/escolha', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ agente: AGENTE, modelo: MODELO, esforco: ESFORCO }) }).catch(() => {});
async function montarModelos() {
  let lista = { '': 'Padrão da conta', fable: 'Fable', opus: 'Opus — mais caprichado', sonnet: 'Sonnet — equilíbrio', haiku: 'Haiku — mais rápido, gasta menos' };
  let esforcos = { '': 'Padrão do modelo', low: 'Baixo — mais rápido, gasta menos', medium: 'Médio', high: 'Alto', xhigh: 'Muito alto', max: 'Máximo — pensa mais, demora e gasta mais' };
  try {
    INFO_CLAUDE = INFO_CLAUDE || await (await fetch('/api/agente')).json();
    if (INFO_CLAUDE.modelos) lista = INFO_CLAUDE.modelos;
    if (INFO_CLAUDE.esforcos) esforcos = INFO_CLAUDE.esforcos;
    // neste programa ainda não escolheu nada: vale o que o servidor guardou
    let salvo = null; try { salvo = localStorage.getItem('volktra-esforco'); } catch {}
    if (salvo === null && INFO_CLAUDE.escolha) { MODELO = INFO_CLAUDE.escolha.modelo || MODELO; ESFORCO = INFO_CLAUDE.escolha.esforco || ''; }
  } catch {}
  if (!(MODELO in lista)) MODELO = '';
  if (!(ESFORCO in esforcos)) ESFORCO = '';
  const semEsforco = INFO_CLAUDE && INFO_CLAUDE.instalado && INFO_CLAUDE.esforcoSuportado === false;
  // cada seletor de modelo ganha o de esforço do lado (o do menu lateral já está no HTML)
  $$('.sel-modelo').forEach(s => {
    if (s.closest('.lateral-modelo') || s.nextElementSibling?.classList.contains('sel-esforco')) return;
    const e = document.createElement('select');
    e.className = s.className.replace('sel-modelo', 'sel-esforco');
    e.title = 'Esforço do agente: mais esforço = mais caprichado, mais demorado e gasta mais';
    s.after(document.createTextNode(' Esforço: '), e);
  });
  const opcoes = (o) => Object.entries(o).map(([v, nome]) => `<option value="${esc(v)}">${esc(nome)}</option>`).join('');
  const agentes = INFO_CLAUDE?.agentes || { muse: { nome: 'Muse', instalado: true } };
  if (!(AGENTE in agentes)) AGENTE = INFO_CLAUDE?.agente || 'muse';
  const aplicarAgente = () => {
    const info = agentes[AGENTE] || {};
    const st = $('#agente-status');
    if (st) st.textContent = info.modo === 'fila' ? '● fila local ligada' : info.instalado ? `● ${info.versao || 'instalado'}` : '○ não instalado neste computador';
    const semModelo = AGENTE === 'muse'; // Muse: fila local, sem modelo/esforço de CLI
    const bloco = $('#bloco-modelo-lateral'); if (bloco) bloco.hidden = semModelo;
    const curto = INFO_CLAUDE?.curto || info.nome || 'agente';
    $$('.tit-modelo').forEach(x => { x.textContent = `Modelo do ${curto}`; });
    $$('.tit-esforco').forEach(x => { x.textContent = `Esforço do ${curto}`; });
    $$('.sel-modelo, .sel-esforco').forEach(o => { o.disabled = semModelo || (o.classList.contains('sel-esforco') && semEsforco);
      if (semModelo) o.title = 'O Muse monta pela fila local; modelo e esforço são dos agentes de CLI'; });
    // permissão declarada (Antigravity skip-permissions / Gemini yolo) + conta não conectada
    const avisoIA = AGENTE === 'muse' ? ''
      : !info.instalado ? `⚠ O ${info.nome} não está instalado neste computador. Rode o "Instalar VolktraEditor.bat" e escolha ele (ou volte para o Muse).`
      : INFO_CLAUDE?.conectado === false ? `⚠ O ${INFO_CLAUDE.nome} não está conectado à sua conta. Abra um terminal, digite  ${INFO_CLAUDE.entrar}  e entre.`
      : INFO_CLAUDE?.permissao ? `Permissão: ${INFO_CLAUDE.permissao}.` : '';
    $$('.aviso-ia').forEach(a => { a.style.display = avisoIA ? '' : 'none'; a.textContent = avisoIA; });
  };
  $$('.sel-agente').forEach(sel => {
    sel.innerHTML = Object.entries(agentes).map(([v, a]) =>
      `<option value="${esc(v)}" title="${esc(a.dica || '')}">${esc(a.nome)}${a.instalado ? '' : ' (não instalado)'}</option>`).join('');
    sel.value = AGENTE;
    sel.onchange = async () => {
      AGENTE = sel.value; MODELO = ''; ESFORCO = '';
      $$('.uso-ia').forEach(c => { c.innerHTML = '<div class="menu-titulo" style="padding:4px 0 0">Uso da conta</div><small>Carregando…</small>'; });
      guardar();
      // modelos/esforços são de cada IA: o servidor devolve os do agente novo e a tela remonta
      try { INFO_CLAUDE = await (await fetch('/api/agente')).json(); } catch { INFO_CLAUDE = null; }
      montarModelos();
    };
  });
  const guardar = () => {
    try { localStorage.setItem('volktra-modelo', MODELO); localStorage.setItem('volktra-esforco', ESFORCO);
      localStorage.setItem('volktra-agente', AGENTE); } catch {}
    $$('.sel-modelo').forEach(o => { o.value = MODELO; });
    $$('.sel-esforco').forEach(o => { o.value = ESFORCO; });
    $$('.sel-agente').forEach(o => { o.value = AGENTE; });
    aplicarAgente();
    avisarEscolhaClaude();
  };
  $$('.sel-modelo').forEach(s => {
    s.innerHTML = opcoes(lista);
    s.value = MODELO;
    s.onchange = () => { MODELO = s.value; guardar(); };
  });
  $$('.sel-esforco').forEach(s => {
    s.innerHTML = opcoes(esforcos);
    s.value = ESFORCO;
    s.disabled = semEsforco;
    if (semEsforco) s.title = Object.keys(esforcos).length > 1
      ? `A versão do ${INFO_CLAUDE?.nome || 'agente'} deste computador é antiga e não escolhe esforço. Atualize ele para liberar.`
      : `O ${INFO_CLAUDE?.nome || 'agente'} não deixa escolher o esforço: ele decide sozinho.`;
    s.onchange = () => { ESFORCO = s.value; guardar(); };
  });
  aplicarAgente();
  avisarEscolhaClaude(); // o servidor fica com a escolha deste programa (rodadas automáticas da live também usam)
  montarUso();
}
montarModelos();

/* ================= MOSTRADOR DE USO DA IA (menu lateral) =================
   Quanto já foi usado da conta (Claude: janela de 5 horas e semana, medido na última tarefa; Antigravity: semana)
   e os tokens que o VolktraEditor gastou hoje e em 7 dias. GET /api/ia/uso (interface\ias.mjs → usoIA). */
const fmtTokens = (n) => { n = +n || 0; if (n < 1000) return String(n); if (n < 1e6) return (n / 1000).toFixed(n < 10000 ? 1 : 0).replace('.', ',').replace(/,0$/, '') + ' mil'; return (n / 1e6).toFixed(1).replace('.', ',').replace(/,0$/, '') + ' mi'; };
const quandoRenova = (t) => {
  if (!t) return '';
  const d = new Date(t), hoje = new Date(), hh = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoje.toDateString()) return `renova hoje às ${hh}`;
  if (d.toDateString() === new Date(Date.now() + 86_400_000).toDateString()) return `renova amanhã às ${hh}`;
  return `renova ${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${hh}`;
};
async function montarUso() {
  const caixa = $('.uso-ia'); if (!caixa) return;
  let u; try { u = await (await fetch('/api/ia/uso')).json(); } catch { return; }
  const partes = ['<div class="menu-titulo" style="padding:4px 0 0">Uso da conta</div>'];
  const janelas = u.conta?.janelas || [];
  for (const j of janelas) {
    if (j.usado == null) { partes.push(`<div class="uso-linha"><span>${esc(j.nome)}</span><b>renovou</b></div><small>aparece de novo na próxima tarefa</small>`); continue; }
    const pct = Math.round(j.usado * 100), cls = pct >= 90 ? 'cheio' : pct >= 70 ? 'alto' : '';
    partes.push(`<div class="uso-linha"><span>${esc(j.nome)}</span><b>${pct}% usado</b></div>`
      + `<div class="uso-barra"><i class="${cls}" style="width:${Math.max(2, pct)}%"></i></div><small>${esc(quandoRenova(j.renova))}${j.bloqueado ? ' · limite atingido' : ''}</small>`);
  }
  if (janelas.length && u.conta && !u.conta.agora) partes.push(`<small>medido na última tarefa, às ${new Date(u.conta.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>`);
  if (!janelas.length) partes.push(`<small>${u.ia === 'muse' ? 'O Muse monta pela fila local, sem conta de CLI.' : u.informa ? `Aparece depois da primeira tarefa com o ${esc(u.nome)}.` : `O ${esc(u.nome)} não informa quanto sobra da conta: veja no site dele.`}</small>`);
  const tk = (x) => `${fmtTokens(x.tokens)} tokens${x.tarefas ? ` · ${x.tarefas} ${x.tarefas > 1 ? 'tarefas' : 'tarefa'}` : ''}`;
  partes.push(`<div class="uso-linha"><span>Hoje</span><b>${tk(u.hoje)}</b></div>`, `<div class="uso-linha"><span>7 dias</span><b>${tk(u.semana)}</b></div>`);
  caixa.innerHTML = partes.join('');
  caixa.title = `Tokens = tudo que o ${u.nome} leu e escreveu nas tarefas do VolktraEditor (inclui a releitura do que já estava no cache, que pesa pouco na cota).`;
}
setInterval(() => { if (!document.hidden) montarUso(); }, 60_000);
// explicação fora da tela: cada .sub/.dica vira um ? no título anterior (regra do Eliel)
$$('p.sub, p.dica').forEach((p) => {
  const texto = p.textContent.trim();
  if (!texto) return;
  let alvo = p.previousElementSibling;
  while (alvo && !/^H[12]$/.test(alvo.tagName)) alvo = alvo.previousElementSibling;
  if (!alvo) alvo = p.closest('.bloco, section')?.querySelector('h1, h2');
  if (!alvo) return;
  // um ? por título: várias explicações do mesmo bloco entram juntas na mesma dica
  let q = alvo.querySelector(':scope > .helptip');
  if (!q) {
    q = document.createElement('span');
    q.className = 'helptip'; q.textContent = '?'; q.tabIndex = 0;
    alvo.appendChild(q);
  }
  q.title = q.title ? q.title + '\n\n' + texto : texto;
  q.setAttribute('aria-label', q.title);
  p.remove();
});
(async () => { try {
  const { perfis } = await (await fetch('/api/perfis/eliel')).json();
  const opcoes = Object.entries(perfis).map(([v, p]) =>
    `<option value="${esc(v)}">${esc(p.nome)} · ${p.lufs} LUFS</option>`).join('');
  $$('.sel-perfil-eliel').forEach((sel) => { sel.innerHTML = opcoes; });

} catch {} })();
// tipo: 'video' (Editar agora / ajustar / conferir), 'estilo' (Importar biblioteca) ou
// 'perfil' (o agente criando um perfil de canal; extra = { guardarNoPerfil })
// vídeo que já está pronto + sem ajuste = o agente só confere se está ok (não refaz)
async function editarAgora(id, _titulo, ajuste = '', tipo = 'video', extra = {}) {
  const url = tipo === 'estilo' ? `/api/estilos/${id}/criar` : tipo === 'perfil' ? `/api/perfis/${id}/gerar` : `/api/projetos/${id}/editar`;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ajuste, modelo: MODELO, ...extra }) });
  const d = await r.json();
  if (!r.ok) { aviso(d.erro || 'Não consegui começar.'); return; }
  abrirEdicao(id, tipo);
  if (naLista()) carregarLista();
  if (naBiblioteca()) B.carregar();
  if (tipo === 'perfil' && typeof PF !== 'undefined') PF.carregar();
}
const PE = { id: null, tipo: 'video', timer: null, visto: 0 };
const naBiblioteca = () => !!$('#tela-biblioteca')?.classList.contains('ativa');
const ICONE = { claude: '💬', agente: '💬', acao: '›', sistema: '•' };
const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const duracao = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };
function abrirEdicao(id, tipo = 'video') {
  PE.id = id; PE.tipo = tipo; PE.visto = 0;
  $('#pe-etapas').innerHTML = ''; $('#pe-ajuste-txt').value = ''; const g = $('#pe-guardar-perfil-check'); if (g) g.checked = false;
  $('#m-edicao').classList.remove('escondido');
  atualizarEdicao();
}
function fecharEdicao() {
  clearTimeout(PE.timer); PE.id = null;
  $('#m-edicao').classList.add('escondido');
  if (naLista()) carregarLista();
  if (naBiblioteca()) B.carregar();
  if ($('#tela-estilos')?.classList.contains('ativa')) EB.carregar();
  if (PE.tipo === 'perfil' && typeof PF !== 'undefined') PF.carregar();
}
$('#pe-fechar').onclick = fecharEdicao;
async function atualizarEdicao() {
  clearTimeout(PE.timer);
  const id = PE.id; if (!id) return;
  const ehEstilo = PE.tipo === 'estilo', ehPerfil = PE.tipo === 'perfil';
  const base = ehEstilo ? `/api/estilos/${id}` : ehPerfil ? `/api/perfis/${id}` : `/api/projetos/${id}`;
  let e; try { e = await (await fetch(`${base}/edicao`)).json(); } catch { PE.timer = setTimeout(atualizarEdicao, 3000); return; }
  if (PE.id !== id) return;
  const proj = ehEstilo ? B.lista.find(p => p.id === id) : ehPerfil ? (typeof PF !== 'undefined' ? PF.lista.find(p => p.id === id) : null) : PROJETOS.find(p => p.id === id);
  const temVideo = (ehEstilo || ehPerfil ? proj?.pronto : proj?.editado) || e.status === 'pronto';
  const status = e.status || (temVideo ? 'pronto' : 'aguardando');
  const ocupado = status === 'editando' || status === 'na-fila';
  $('#pe-titulo').textContent = (ehEstilo ? 'Estilo: ' : ehPerfil ? 'Perfil do canal: ' : '') + (proj?.titulo || proj?.nome || id);
  $('#pe-ajuste .rotulo').textContent = ehEstilo ? 'Quer mudar alguma coisa no estilo?' : ehPerfil ? 'Quer mudar alguma coisa no perfil?' : 'Quer mudar alguma coisa?';
  // vídeo de perfil de canal: o ajuste pode virar regra do perfil + modelo aprovado
  $('#pe-guardar-perfil')?.classList.toggle('escondido', !(proj?.perfilCanal && !ehPerfil));
  const st = $('#pe-status'); st.className = 'status ' + status;
  st.textContent = status === 'na-fila' && e.posicaoFila > 1 ? `Na fila (${e.posicaoFila}º) — espera o vídeo da frente` : NOME_STATUS[status] || status;
  $('#pe-tempo').textContent = (e.inicio ? `Começou às ${hora(e.inicio)} · ${duracao((e.fim || Date.now()) - e.inicio)}${e.fim ? '' : ' até agora'}` : '')
    + (ocupado && e.previsto?.segundos ? ` · costuma levar ~${minutos(e.previsto.segundos)}` : '');
  $('.pe-barra').className = 'pe-barra' + (ocupado ? '' : status === 'erro' ? ' falhou' : ' parada');
  $('.pe-barra').style.display = e.status ? '' : 'none';

  // etapas novas (só acrescenta, para não pular a rolagem)
  const caixa = $('#pe-etapas'), etapas = e.etapas || [];
  if (etapas.length < PE.visto) { caixa.innerHTML = ''; PE.visto = 0; }
  const noFim = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 40;
  for (const et of etapas.slice(PE.visto)) {
    const div = document.createElement('div');
    div.className = 'pe-etapa ' + et.tipo;
    div.innerHTML = `<time>${hora(et.t)}</time><i>${ICONE[et.tipo] || '•'}</i><p>${esc(et.texto)}</p>`;
    caixa.append(div);
  }
  PE.visto = etapas.length;
  if (noFim) caixa.scrollTop = caixa.scrollHeight;
  caixa.classList.toggle('escondido', !etapas.length);

  // resultado
  const resumo = !ocupado && e.resumo ? e.resumo : '';
  $('#pe-resumo').textContent = resumo; $('#pe-resumo').classList.toggle('escondido', !resumo);
  const erro = status === 'erro' ? (e.erro || 'A edição parou.') + (e.negados?.length ? `\n\nComandos bloqueados por segurança:\n- ${e.negados.join('\n- ')}` : '') : '';
  $('#pe-erro').textContent = erro; $('#pe-erro').classList.toggle('escondido', !erro);
  $('#pe-ajuste').classList.toggle('escondido', ocupado || !temVideo);
  $('#pe-modelo').classList.toggle('escondido', ocupado);

  const acoes = [];
  if (ocupado) acoes.push('<button class="botao fantasma" id="pe-cancelar">Cancelar edição</button>');
  else {
    if (temVideo && ehPerfil) acoes.push('<button class="botao fantasma" id="pe-piloto" title="Edita um vídeo de verdade seguindo o perfil, para conferir se ele aprendeu mesmo">▶ Editar vídeo piloto</button>', '<button class="botao fantasma" id="pe-conferir" title="O agente confere se o perfil está completo (não refaz)">✔ Conferir se está ok</button>', '<button class="botao" id="pe-enviar-ajuste">Fazer o ajuste</button>');
    else if (temVideo && ehEstilo) acoes.push(`<a class="botao fantasma" href="/estilos-importados/${id}/exemplo.mp4?baixar">Baixar exemplo</a>`, `<button class="botao fantasma" id="pe-assistir">▶ Ver exemplo</button>`, '<button class="botao fantasma" id="pe-conferir" title="O agente confere se o estilo está completo e funcionando (não refaz)">✔ Conferir se está ok</button>', '<button class="botao" id="pe-enviar-ajuste">Fazer o ajuste</button>');
    else if (temVideo && proj && temPecas(proj)) acoes.push(`<button class="botao fantasma" onclick="abrirPecas('${id}')">${proj.tipo === 'cortes' ? '▶ Ver cortes' : '🖼 Ver slides'}</button>`, '<button class="botao fantasma" id="pe-conferir" title="O agente confere o resultado e o pedido. Só refaz se achar problema.">✔ Conferir se está ok</button>', '<button class="botao" id="pe-enviar-ajuste">Fazer o ajuste</button>');
    else if (temVideo) acoes.push(`<a class="botao fantasma" href="/projetos/${id}/legenda.srt?baixar">Baixar legenda .srt</a>`, `<a class="botao fantasma" href="/projetos/${id}/video_editado.mp4?baixar">Baixar vídeo</a>`, `<button class="botao fantasma" id="pe-assistir">▶ Assistir</button>`, '<button class="botao fantasma" id="pe-conferir" title="O agente confere formato, volume, legenda e o pedido. Só refaz se achar problema.">✔ Conferir se está ok</button>', '<button class="botao" id="pe-enviar-ajuste">Fazer o ajuste</button>');
    if (status === 'erro' || (!temVideo && status === 'aguardando')) acoes.push(`<button class="botao" id="pe-de-novo">${status === 'erro' ? 'Tentar de novo' : ehPerfil ? 'Criar perfil agora' : ehEstilo ? 'Criar estilo agora' : 'Editar agora'}</button>`);
  }
  $('#pe-acoes').innerHTML = acoes.join('');
  $('#pe-cancelar') && ($('#pe-cancelar').onclick = async () => { if (confirm(ehPerfil ? 'Cancelar a criação deste perfil?' : ehEstilo ? 'Cancelar a criação deste estilo?' : 'Cancelar a edição deste vídeo?')) { await fetch(`${base}/cancelar`, { method: 'POST' }); atualizarEdicao(); } });
  $('#pe-piloto') && ($('#pe-piloto').onclick = () => { fecharEdicao(); if (typeof PF !== 'undefined') PF.piloto(id); });
  $('#pe-assistir') && ($('#pe-assistir').onclick = () => {
    if (ehEstilo) return assistirUrl(`/estilos-importados/${id}/exemplo.mp4?v=${proj?.versao || Date.now()}`, 'vertical');
    const p = PROJETOS.find(x => x.id === id); assistir(id, p?.orientacao || 'vertical');
  });
  $('#pe-conferir') && ($('#pe-conferir').onclick = () => editarAgora(id, null, '', PE.tipo));
  $('#pe-de-novo') && ($('#pe-de-novo').onclick = () => editarAgora(id, null, e.ajuste || '', PE.tipo));
  $('#pe-enviar-ajuste') && ($('#pe-enviar-ajuste').onclick = () => {
    const txt = $('#pe-ajuste-txt').value.trim();
    if (!txt) { $('#pe-ajuste-txt').focus(); $('#pe-ajuste-txt').placeholder = 'Escreva aqui o que você quer mudar…'; return; }
    editarAgora(id, null, txt, PE.tipo, { guardarNoPerfil: !!$('#pe-guardar-perfil-check')?.checked });
  });
  if (ocupado) PE.timer = setTimeout(atualizarEdicao, 1500);
  else if (e.status === 'pronto' && ehPerfil && !proj?.pronto && typeof PF !== 'undefined') PF.carregar();
  else if (e.status === 'pronto' && ehEstilo && !proj?.pronto) B.carregar().catch(() => {});
  else if (e.status === 'pronto' && !ehEstilo && !ehPerfil && !proj?.editado) carregarLista().catch(() => {}); // atualiza o "Assistir"
}
async function atualizarContador() {
  try { $('#contador').textContent = (await (await fetch('/api/projetos')).json()).length; } catch {}
}
// previsão da edição do agente: mediana das últimas edições do mesmo tipo neste PC (projetos/historico-claude.json)
const minutos = (s) => s >= 90 ? `${Math.round(s / 60)} min` : `${Math.max(10, Math.round(s / 10) * 10)} s`;
async function mostrarPrevisto(id, el, ajuste = false) {
  if (!el) return; el.textContent = '';
  try {
    const p = await (await fetch(`/api/projetos/${id}/previsto${ajuste ? '?ajuste=1' : ''}`)).json();
    if (!p.n || !p.segundos) return;
    el.innerHTML = `⏱ Pelas suas últimas ${p.n > 1 ? p.n + ' edições' : 'edição'} deste tipo, leva <b>~${minutos(p.segundos)}</b>`
      + (p.turnos ? ` · ~${p.turnos} passos do agente` : '')
      + (p.custo ? ` · custo equivalente na API ~US$ ${p.custo.toFixed(2)} <span title="Num plano Pro/Max isso não é cobrado à parte: sai da cota de uso da sua conta.">(no plano Pro/Max, sai da sua cota)</span>` : '');
  } catch { }
}
function assistir(id, orientacao) {
  const v = PROJETOS.find(p => p.id === id)?.versao || Date.now(); // muda depois de um ajuste (não pega o vídeo velho do cache)
  assistirUrl(`/projetos/${id}/video_editado.mp4?v=${v}`, orientacao);
}
function assistirUrl(src, orientacao) {
  $('#player').classList.toggle('deitado', orientacao === 'horizontal');
  $('#player').src = src;
  $('#modal').classList.remove('escondido'); $('#player').play();
}
$('#fechar-modal').onclick = () => { $('#player').pause(); $('#player').removeAttribute('src'); $('#modal').classList.add('escondido'); };

atualizarContador();
carregarFontes().then(carregarTemas);
fetch('/api/info').then(r => r.json()).then(d => {
  RAIZ_TXT = d.raiz;
  PROJ_TXT = 'projetos/'; // caminho completo da máquina não aparece na tela
  $$('.raiz').forEach(s => s.textContent = '');
  $$('.raiz-proj').forEach(s => s.textContent = PROJ_TXT);
}).catch(() => {});

/* etapas do Novo vídeo: Material → Estilo → Publicação (ids intactos) */
(() => {
  const tela = $('#tela-novo'); if (!tela) return;
  const ordem = ['material', 'estilo', 'publicacao'];
  let atual = 'material';
  const mostrar = (etapa) => {
    atual = etapa;
    $$('.bloco[data-etapa]', tela).forEach(b => {
      const fora = b.dataset.etapa !== etapa;
      b.classList.toggle('fora-etapa', fora);
      b.style.display = fora ? 'none' : '';
    });
    $$('.etapa', tela).forEach(b => {
      const sel = b.dataset.etapa === etapa;
      b.classList.toggle('sel', sel);
      if (sel) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    const i = ordem.indexOf(etapa);
    $('#n-voltar').classList.toggle('escondido', i === 0);
    $('#n-continuar').classList.toggle('escondido', i === ordem.length - 1);
    $('.enviar', tela).classList.toggle('escondido', i !== ordem.length - 1);
    const resumo = $('#n-resumo');
    if (etapa === 'publicacao') {
      const titulo = $('#n-titulo').value.trim() || 'sem nome ainda';
      const perfil = $('#n-perfil').selectedOptions[0]?.textContent || '';
      const videos = $$('#n-lista-videos .arquivo, #n-lista-videos > *').length;
      resumo.textContent = `Resumo: ${titulo} · ${perfil} · ${videos} vídeo(s) anexado(s)`;
      resumo.classList.remove('escondido');
    } else resumo.classList.add('escondido');
  };
  $$('.etapa', tela).forEach(b => b.onclick = () => mostrar(b.dataset.etapa));
  $('#n-voltar').onclick = () => mostrar(ordem[Math.max(0, ordem.indexOf(atual) - 1)]);
  $('#n-continuar').onclick = () => mostrar(ordem[Math.min(ordem.length - 1, ordem.indexOf(atual) + 1)]);
  mostrar('material');
})();

/* aviso honesto quando o motor local está fora do ar */
(() => {
  const banner = document.createElement('div');
  banner.className = 'banner-motor escondido';
  banner.setAttribute('role', 'alert');
  banner.textContent = 'Motor local fora do ar: a tela abre, mas enviar e montar só funciona com o programa ligado neste computador.';
  const main = document.querySelector('main');
  if (main) main.prepend(banner);
  const conferir = async () => {
    try {
      const r = await fetch('/api/info', { signal: AbortSignal.timeout(3000) });
      banner.classList.toggle('escondido', r.ok);
    } catch { banner.classList.remove('escondido'); }
  };
  conferir();
  setInterval(conferir, 30000);
})();

/* estado vazio com ação: texto curto + botão pro próximo passo */
function vazioAcao(texto, rotulo, tela) {
  return `<div class="vazio vazio-acao"><span>${texto}</span>`
    + `<button type="button" class="botao" onclick="irPara('${tela}')">${rotulo}</button></div>`;
}
