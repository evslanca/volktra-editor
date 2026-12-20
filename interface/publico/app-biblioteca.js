/* ================= IMPORTAR BIBLIOTECA (vídeo de exemplo → estilo novo) ================= */
const B = (() => {
  const b = { lista: [], timer: null };
  const validar = () => {
    const f = !slug($('#b-titulo').value) ? 'Dê um nome para o estilo.' : !videos.itens.length ? 'Anexe pelo menos um vídeo de exemplo.' : null;
    $('#b-enviar').disabled = !!f; $('#b-enviar').title = f || ''; $('#b-erro').textContent = '';
    return f;
  };
  const videos = criarListaVideos($('#b-soltar'), $('#b-lista'), { semAvisos: true, aoMudar: validar });
  $('#b-titulo').addEventListener('input', () => { $('#b-pasta').innerHTML = `Pasta: ${esc(PROJ_TXT)}<b>estilo-${slug($('#b-titulo').value) || '…'}</b>`; validar(); });
  const subir = (id, item) => new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open('PUT', `/api/estilos/${id}/arquivo?nome=${encodeURIComponent(item.arquivo.name)}`);
    item.barra?.classList.remove('escondido');
    x.upload.onprogress = e => { if (e.lengthComputable && item.barra) item.barra.firstElementChild.style.width = (e.loaded / e.total * 100) + '%'; };
    x.onload = () => x.status < 300 ? ok() : falha(new Error(JSON.parse(x.responseText || '{}').erro || 'Falha no envio de ' + item.arquivo.name));
    x.onerror = () => falha(new Error('Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.'));
    x.send(item.arquivo);
  });
  $('#b-enviar').onclick = async () => {
    const f = validar(); if (f) return void ($('#b-erro').textContent = f);
    const btn = $('#b-enviar'), rot = $('#b-enviar span');
    btn.disabled = true; rot.textContent = 'Enviando…';
    try {
      const r = await fetch('/api/estilos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo: $('#b-titulo').value.trim(), observacoes: $('#b-obs').value }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.erro);
      for (const v of videos.itens) await subir(d.id, v);
      await fetch(`/api/estilos/${d.id}/concluir`, { method: 'POST' });
      videos.limpar(); $('#b-titulo').value = ''; $('#b-obs').value = ''; $('#b-titulo').dispatchEvent(new Event('input'));
      await b.carregar();
      editarAgora(d.id, null, '', 'estilo');
    } catch (e) { $('#b-erro').textContent = e.message; btn.disabled = false; }
    finally { rot.textContent = 'Enviar e criar estilo'; }
  };
  b.carregar = async () => {
    clearTimeout(b.timer);
    try { b.lista = await (await fetch('/api/estilos')).json(); } catch { return; }
    const visiveis = b.lista.filter(p => !p.embutido);
    trocarHtml($('#b-grade'), !visiveis.length ? vazioAcao('Nenhum estilo importado ainda.', 'Ver estilos do programa', 'estilos') : visiveis.map(p => {
      const ocupado = p.status === 'editando' || p.status === 'na-fila';
      const acoes = [];
      if (ocupado) acoes.push(`<button class="botao" onclick="abrirEdicao('${p.id}','estilo')">Acompanhar</button>`);
      else if (p.pronto) acoes.push(`<button class="botao" onclick="assistirUrl('/estilos-importados/${p.id}/exemplo.mp4?v=${p.versao}','vertical')">▶ Ver exemplo</button>`, `<button class="botao fantasma" onclick="abrirEdicao('${p.id}','estilo')">Editar / ajustar</button>`);
      else if (p.status === 'erro') acoes.push(`<button class="botao" onclick="abrirEdicao('${p.id}','estilo')">Ver o que houve</button>`);
      else if (!['enviando', 'baixando', 'erro-download'].includes(p.status)) acoes.push(`<button class="botao" onclick="editarAgora('${p.id}',null,'','estilo')">Criar estilo agora</button>`);
      acoes.push(`<button class="botao fantasma" onclick="fetch('/api/estilos/${p.id}/abrir',{method:'POST'})">Abrir pasta</button>`);
      const excluir = ocupado || p.status === 'baixando' ? '' : `<div class="cartao-rodape"><span></span><button class="excluir" onclick="excluirEstilo({ nome: ${esc(JSON.stringify(p.estilo?.nome || p.titulo))}, pasta: '${p.id}', estilo: ${p.estilo?.id ? `'${p.estilo.id}'` : 'null'} })" title="Apagar esta importação (vai para a Lixeira)${p.estilo?.id ? ' e tirar o estilo da biblioteca' : ''}">Excluir</button></div>`;
      const rotulo = p.status === 'na-fila' && p.posicaoFila ? `Na fila (${p.posicaoFila}º)` : p.status === 'pronto' ? 'Estilo criado' : p.status === 'editando' ? 'Criando…' : p.status === 'baixando' ? 'Baixando…' : p.status === 'erro-download' ? 'Não baixou' : NOME_STATUS[p.status] || p.status;
      return `<div class="cartao">
        <span class="status ${p.status === 'baixando' ? 'editando' : p.status === 'erro-download' ? 'erro' : p.status}">${rotulo}</span>
        <h3>${esc(p.estilo?.nome || p.titulo)}</h3>
        <div class="meta">${esc(p.pasta)}<br>${p.origem ? `🧬 Clonado do YouTube${p.origem.canal ? ' · ' + esc(p.origem.canal) : ''}` : p.baseDe ? `Variação de ${esc(p.baseDe)}` : p.doPrompt ? 'Criado por descrição' : p.videos.length + ' vídeo(s) de exemplo'} · ${new Date(p.criadoEm).toLocaleDateString('pt-BR')}${p.estilo?.id ? `<br>Estilo no Vídeo animado: <b>${esc(p.estilo.nome || p.estilo.id)}</b>` : ''}</div>
        ${p.estilo?.descricao ? `<div class="meta">${esc(p.estilo.descricao)}</div>` : ''}
        ${p.status === 'baixando' ? `<div class="andamento"><div class="girando"></div><span>Baixando o vídeo de referência… ${p.baixando?.pct || 0}% (depois o agente começa sozinho)</span></div>` : ''}
        ${p.status === 'erro-download' ? `<div class="meta" style="color:var(--vermelho)">${esc(p.baixando?.erro || 'O download não terminou (o programa foi fechado no meio?). Clone de novo pela área YouTube.')}</div>` : ''}
        ${ocupado ? `<div class="andamento"><div class="girando"></div><span>${esc(resumirEtapa(p.ultimaEtapa || 'Começando…'))}</span></div>` : ''}
        <div class="botoes">${acoes.join('')}</div>
        ${excluir}
      </div>`;
    }).join(''));
    if (b.lista.some(p => ['editando', 'na-fila', 'baixando'].includes(p.status)) && naBiblioteca()) b.timer = setTimeout(() => b.carregar().catch(() => {}), 3000);
  };
  return b;
})();

/* ================= KIT PREMIUM: modelos prontos, ganchos e status (só aparece com a pasta premium\ instalada) ================= */
const KIT = (() => {
  const k = { instalado: false, info: null };
  const chipsModelos = (grupo, lista, aoEscolher) => {
    for (const m of lista) {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.dataset.v = m.id;
      if (m.edicao?.musica) c.dataset.musica = m.edicao.musica;
      c.textContent = `${m.icone || '⭐'} ${m.nome}`; c.title = m.desc || '';
      c.onclick = () => { const ja = c.classList.contains('sel'); escolherUnico(grupo, ja ? '' : m.id); aoEscolher(ja ? null : m); };
      grupo.append(c);
    }
    $('.chip[data-v=""]', grupo)?.addEventListener('click', () => { escolherUnico(grupo, ''); aoEscolher(null); });
  };
  k.carregar = async () => {
    try { const d = await (await fetch('/api/premium')).json(); k.instalado = !!d.instalado; k.info = d.kit; } catch {}
    const st = $('#kit-status');
    if (st) st.innerHTML = k.instalado
      ? `<b>${esc(k.info?.nome || 'Kit Premium')} ${esc(k.info?.versao || '')}</b> instalado: estilos, transições, músicas, efeitos, temas de legenda, filtros, elementos, fontes, modelos por área e ganchos já estão nos menus.`
      : '<b>Kit Premium não instalado.</b> O programa funciona completo: crie seus estilos em Importar biblioteca, importe sons e músicas em Sons e músicas e baixe fontes em Fontes. O Kit Premium traz tudo isso pronto (estilos, transições, músicas, efeitos, temas de legenda, filtros de cor, elementos por cima do vídeo, fontes, modelos por área e ganchos). Para instalar: extraia o .zip do kit e dê dois cliques em "Instalar Kit Premium.bat".';
    if (!k.instalado) return;
    // Editar novo vídeo: modelo por área
    try {
      const { modelos } = await (await fetch('/api/modelos?tipo=edicao')).json();
      if (modelos.length) {
        $('#n-bloco-modelo').classList.remove('escondido');
        chipsModelos($('#n-modelo'), modelos, (m) => {
          const desc = $('#n-modelo-desc'); desc.classList.toggle('escondido', !m); desc.textContent = m ? m.desc + (m.formato ? ` Formato sugerido: ${m.formato === 'video-narracao' ? 'vídeo + narração' : 'somente vídeo'}.` : '') : '';
          const g = $('#n-musica'), mu = m?.edicao?.musica;
          if (mu && $(`.chip[data-v="${CSS.escape(mu)}"]`, g)) escolherUnico(g, mu); else if (m && m.edicao?.musica === false) escolherUnico(g, '');
        });
      }
    } catch {}
    // Roteiro: ganchos e chamadas
    try {
      const g = await (await fetch('/api/ganchos')).json();
      if (g.ganchos?.length) {
        $('#r-bloco-ganchos').classList.remove('escondido');
        $('#r-ganchos').innerHTML = g.ganchos.map((x) => `<button type="button" class="chip" data-txt="${esc(x.txt)}" title="${esc(x.cat)}">${esc(x.txt)}</button>`).join('');
        $$('#r-ganchos .chip').forEach((c) => { c.onclick = () => { const ja = c.classList.contains('sel'); $$('#r-ganchos .chip').forEach((x) => x.classList.remove('sel')); if (!ja) c.classList.add('sel'); }; });
        $('#r-chamadas').innerHTML = (g.chamadas || []).map((x) => `<button type="button" class="chip" data-txt="${esc(x.txt)}" title="${esc(x.cat)}">${esc(x.txt)}</button>`).join('');
        $$('#r-chamadas .chip').forEach((c) => { c.onclick = () => { $('#r-chamada').value = c.dataset.txt; }; });
      }
    } catch {}
    window.KIT_PRONTO = true; window.dispatchEvent(new Event('kit-premium'));
  };
  k.carregar();
  return k;
})();

/* ================= MÚSICAS DE FUNDO — as do programa (Kit Premium / motor\musica.mjs) e as do usuário, com botão para ouvir ================= */
// [id, nome, desc] das músicas geradas pelo programa (vêm da /api/sons ao abrir; sem o Kit Premium, a lista fica vazia)
let MUSICAS = [];
// as músicas importadas pelo usuário (biblioteca sons\musicas) entram nos mesmos seletores: atualizarMusicas() (a tela Sons e músicas chama
// depois de importar/apagar); o id delas vai para o pedido.json igual ao das do programa
const URL_MUSICA = {};
let atualizarMusicas = async () => {};
(() => {
  const player = new Audio(); let tocando = null; // { grupo, botao }
  const parar = () => { player.pause(); if (tocando) tocando.botao.textContent = '▶ Ouvir'; tocando = null; };
  player.onended = parar;
  const tocar = (grupo, botao) => {
    const v = valorUnico(grupo);
    if (!v) { parar(); botao.textContent = 'Escolha uma'; setTimeout(() => { if (!tocando) botao.textContent = '▶ Ouvir'; }, 1200); return; }
    if (tocando) tocando.botao.textContent = '▶ Ouvir';
    player.src = URL_MUSICA[v] || `/musicas/${v}.mp3`; player.currentTime = 0; player.play().catch(() => {});
    tocando = { grupo, botao }; botao.textContent = '■ Parar';
  };
  const grupos = $$('.atalhos[id$="-musica"]');
  const ligarChip = (g, c) => c.addEventListener('click', () => { escolherUnico(g, c.dataset.v); if (tocando?.grupo === g) tocar(g, tocando.botao); });
  for (const g of grupos) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ouvir-musica'; b.textContent = '▶ Ouvir';
    b.title = 'Ouvir um pedaço da música escolhida (cada vídeo sai numa versão um pouco diferente: tom, andamento e melodia)';
    b.onclick = () => (tocando?.botao === b ? parar() : tocar(g, b));
    g.after(b);
    $$('.chip', g).forEach(c => c.addEventListener('click', () => { if (!c.dataset.v && tocando?.grupo === g) parar(); }));
  }
  atualizarMusicas = async (dados) => {
    try { dados = dados || await (await fetch('/api/sons')).json(); } catch { return; }
    // músicas do programa: um chip para cada (na ordem da lista), antes das do usuário
    MUSICAS = (dados.musicas || []).filter(m => m.programa).map(m => [m.id, m.nome, m.desc]);
    for (const g of grupos) {
      for (const [id, nome, desc] of MUSICAS) {
        let c = $(`.chip.prog[data-v="${CSS.escape(id)}"]`, g);
        if (!c) { c = document.createElement('button'); c.type = 'button'; c.className = 'chip prog'; c.dataset.v = id; c.textContent = nome; const prim = $('.chip.minha', g); prim ? g.insertBefore(c, prim) : g.append(c); ligarChip(g, c); }
        c.title = desc;
      }
      $$('.chip.prog', g).forEach(c => { if (!MUSICAS.some(([id]) => id === c.dataset.v)) { if (c.classList.contains('sel')) escolherUnico(g, ''); c.remove(); } });
      // a música que vem marcada (data-padrao, ou a do estilo escolhido antes de a lista chegar), se ela existir
      const quer = g.dataset.quer ?? g.dataset.padrao;
      if (quer && !valorUnico(g) && $(`.chip[data-v="${CSS.escape(quer)}"]`, g)) escolherUnico(g, quer);
      delete g.dataset.quer;
    }
    const minhas = (dados.musicas || []).filter(m => !m.programa);
    for (const m of minhas) URL_MUSICA[m.id] = m.url;
    for (const g of grupos) {
      $$('.chip.minha', g).forEach(c => { if (!minhas.some(m => m.id === c.dataset.v)) { if (c.classList.contains('sel')) escolherUnico(g, ''); c.remove(); } });
      for (const m of minhas) {
        let c = $(`.chip.minha[data-v="${CSS.escape(m.id)}"]`, g);
        if (!c) { c = document.createElement('button'); c.type = 'button'; c.className = 'chip minha'; c.dataset.v = m.id; g.append(c); ligarChip(g, c); }
        c.textContent = '♪ ' + m.nome; c.title = `Sua música (${Math.round(m.duracao || 0)} s) — biblioteca Sons e músicas`;
      }
    }
    const n = $('#contador-sons'); if (n) n.textContent = (dados.musicas || []).length + (dados.efeitos || []).length;
  };
  atualizarMusicas();
})();

/* ================= ESTILOS DE VÍDEO (biblioteca de todos os estilos) ================= */
const EB = (() => {
  const eb = { lista: [], timer: null, alvo: null, temPrevia: {} };
  const naTela = () => !!$('#tela-estilos')?.classList.contains('ativa');
  const ORIGEM = { fabrica: 'Do programa', importado: 'Importado', clonado: '🧬 Clonado', variacao: 'Variação', descricao: 'Criado por descrição' };
  // miniatura: a mesma do cartão do Vídeo animado (desenhada em CSS ou a foto); sem nenhuma = nome do estilo
  function mini(x) {
    const doAnimado = x.id && $(`#a-estilo .estilo-op[data-e="${CSS.escape(x.id)}"] .mini`);
    if (doAnimado) return doAnimado.outerHTML;
    if (x.miniatura) return `<div class="mini m-foto"><img src="/estilos/${encodeURIComponent(x.id)}.jpg" alt=""></div>`;
    return `<div class="mini m-padrao"><b>${esc((x.nome || '').toUpperCase().slice(0, 14))}</b></div>`;
  }
  const verExemplo = (id, v) => assistirUrl(`/estilos-exemplo/${encodeURIComponent(id)}.mp4?v=${v}`, 'vertical');
  eb.carregar = async () => {
    clearTimeout(eb.timer);
    try { eb.lista = await (await fetch('/api/estilos/biblioteca')).json(); } catch { return; }
    // servidor aberto antes das prévias existirem não manda "previa": a tela confere os arquivos ela mesma
    if (eb.lista.some(x => x.id && !x.previa)) await Promise.all(eb.lista.filter(x => x.id && !x.previa).map(async x => {
      const tem = async (o) => {
        const ch = `${x.id}-${o}`;
        if (!(ch in eb.temPrevia)) eb.temPrevia[ch] = await fetch(`/estilos/previas/${encodeURIComponent(x.id)}-${o}.mp4`, { headers: { Range: 'bytes=0-0' }, cache: 'no-store' }).then(r => r.ok ? 1 : 0).catch(() => 0);
        return eb.temPrevia[ch];
      };
      x.previa = { vertical: await tem('vertical'), horizontal: await tem('horizontal') };
    }));
    fetch('/api/estilos').then(r => r.json()).then(l => { if (Array.isArray(l)) B.lista = l; }).catch(() => {}); // o painel de ajuste usa a lista do B
    const filtro = valorUnico($('#eb-filtro'));
    const excluidos = eb.lista.filter(x => x.excluido);
    const itens = eb.lista.filter(x => !x.excluido && (!filtro || (filtro === 'fabrica' ? x.origem === 'fabrica' : x.origem !== 'fabrica')));
    // estilos excluídos: só uma linha no fim para trazer de volta
    trocarHtml($('#eb-excluidos'), !excluidos.length ? '' : `<span>Excluído${excluidos.length > 1 ? 's' : ''}:</span>` +
      excluidos.map(x => `<button class="chip" data-restaurar="${esc(x.id)}" title="Trazer este estilo de volta para a biblioteca e para o Vídeo animado">↺ ${esc(x.nome)}</button>`).join(''));
    trocarHtml($('#eb-grade'), !itens.length ? vazioAcao('Nenhum estilo aqui ainda.', 'Importar biblioteca', 'biblioteca') : itens.map(x => {
      const ocupado = x.status === 'editando' || x.status === 'na-fila';
      const st = ocupado ? (x.status === 'na-fila' && x.posicaoFila ? `Na fila (${x.posicaoFila}º)` : x.id ? 'Ajustando…' : 'Criando…') : x.status === 'erro' ? 'Parou' : ORIGEM[x.origem] || '';
      const acoes = [];
      if (x.id) acoes.push(`<button class="botao" data-usar="${esc(x.id)}">Fazer vídeo</button>`);
      if (ocupado) acoes.push(`<button class="botao fantasma" data-acompanhar="${esc(x.pasta)}">Acompanhar</button>`);
      else {
        if (x.id) acoes.push(`<button class="botao fantasma" data-ajustar="${esc(x.id)}">✎ Pedir ajuste</button>`);
        if (x.status === 'erro' || x.status === 'pronto') acoes.push(`<button class="botao fantasma" data-acompanhar="${esc(x.pasta)}">${x.status === 'erro' ? 'Ver o que houve' : 'Último ajuste'}</button>`);
      }
      const temPrevia = !!(x.id && (x.previa?.vertical || x.previa?.horizontal));
      if (temPrevia) acoes.splice(x.id ? 1 : 0, 0, `<button class="botao fantasma" data-previa="${esc(x.id)}" title="Prévia curta em pé e deitada, lado a lado">▶ Prévia</button>`);
      if (x.exemplo) acoes.push(`<button class="botao fantasma" data-exemplo="${esc(x.id)}">${temPrevia ? '▶ Exemplo completo' : '▶ Exemplo'}</button>`);
      const podeExcluir = !ocupado && x.id !== 'padrao';
      const clique = temPrevia ? `data-previa="${esc(x.id)}" title="Ver a prévia (em pé e deitada)"` : x.exemplo ? `data-exemplo="${esc(x.id)}" title="Ver o vídeo de exemplo"` : '';
      return `<div class="cartao eb-cartao">
        <div class="estilo-op eb-mini ${temPrevia || x.exemplo ? 'tem-exemplo' : ''}" ${clique}>${mini(x)}</div>
        <span class="status ${ocupado ? 'editando' : x.status === 'erro' ? 'erro' : x.origem === 'fabrica' ? 'aguardando' : 'pronto'}">${esc(st)}</span>
        <h3>${esc(x.nome)}</h3>
        <div class="eb-desc">${esc(x.desc)}</div>
        ${x.baseDe && x.id ? `<div class="meta">Variação de ${esc(eb.lista.find(o => o.id === x.baseDe)?.nome || x.baseDe)}</div>` : ''}
        ${x.ajustes?.length ? `<ul class="eb-ajustes">${x.ajustes.slice(0, 3).map(a => `<li><b>${new Date(a.em).toLocaleDateString('pt-BR')}</b> ${esc(a.texto.slice(0, 110))}${a.texto.length > 110 ? '…' : ''}</li>`).join('')}</ul>` : ''}
        ${!x.exemplo && !temPrevia && !ocupado ? '<div class="meta">Sem vídeo de exemplo ainda (o próximo ajuste gera um).</div>' : ''}
        ${ocupado ? `<div class="andamento"><div class="girando"></div><span>${esc(resumirEtapa(x.ultimaEtapa || 'Começando…'))}</span></div>` : ''}
        <div class="botoes">${acoes.join('')}</div>
        ${podeExcluir ? `<div class="cartao-rodape"><span></span><button class="excluir" data-excluir="${esc(x.id || x.pasta)}" title="Tirar este estilo da biblioteca">Excluir</button></div>` : ''}
      </div>`;
    }).join(''));
    if (eb.lista.some(x => ['editando', 'na-fila'].includes(x.status)) && naTela()) eb.timer = setTimeout(() => eb.carregar().catch(() => {}), 3000);
  };
  $('#eb-grade').addEventListener('click', ev => {
    const b = ev.target.closest('[data-usar],[data-ajustar],[data-acompanhar],[data-exemplo],[data-previa],[data-excluir]'); if (!b) return;
    const x = eb.lista.find(o => o.id === (b.dataset.previa || b.dataset.exemplo || b.dataset.ajustar || b.dataset.usar));
    if (b.dataset.previa) return x && abrirPrevia(x);
    if (b.dataset.excluir) {
      const e = eb.lista.find(o => (o.id || o.pasta) === b.dataset.excluir); if (!e) return;
      excluirEstilo({ nome: e.nome, estilo: e.id, pasta: e.pasta, fabrica: e.origem === 'fabrica' });
    }
    else if (b.dataset.usar) { irPara('animado'); AN.usarEstilo(b.dataset.usar); }
    else if (b.dataset.ajustar) abrirAjuste(x);
    else if (b.dataset.acompanhar) abrirEdicao(b.dataset.acompanhar, 'estilo');
    else if (b.dataset.exemplo) verExemplo(b.dataset.exemplo, x?.exemplo || Date.now());
  });
  // passar o mouse na miniatura toca a prévia deitada (sem som); sair volta para a miniatura
  const urlPrevia = (x, o) => `/estilos/previas/${encodeURIComponent(x.id)}-${o}.mp4?v=${x.previa?.[o] || 0}`;
  $('#eb-grade').addEventListener('mouseover', ev => {
    const m = ev.target.closest('.eb-mini[data-previa]'); if (!m || m.classList.contains('tocando')) return;
    const x = eb.lista.find(o => o.id === m.dataset.previa); if (!x) return;
    const o = x.previa.horizontal ? 'horizontal' : 'vertical'; // o cartão é deitado
    let v = m.querySelector('video.eb-previa-mini');
    if (!v) { v = document.createElement('video'); v.className = 'eb-previa-mini'; v.muted = true; v.loop = true; v.playsInline = true; v.src = urlPrevia(x, o); (m.querySelector('.mini') || m).appendChild(v); }
    m.classList.add('tocando'); v.play().catch(() => {});
  });
  $('#eb-grade').addEventListener('mouseout', ev => {
    const m = ev.target.closest('.eb-mini.tocando'); if (!m || m.contains(ev.relatedTarget)) return;
    m.classList.remove('tocando'); m.querySelector('video.eb-previa-mini')?.pause();
  });
  // janela de prévia: em pé e deitado lado a lado, tocando juntos; o som vem de um por vez
  const pv = { x: null };
  const videoPv = (o) => $(`#pv-video-${o}`);
  function somPv(o) {
    for (const k of ['vertical', 'horizontal']) {
      const v = videoPv(k), ligado = k === o && !!pv.x?.previa?.[k];
      v.muted = !ligado;
      const b = $(`#m-previa .pv-som[data-o="${k}"]`); b.classList.toggle('sel', ligado); b.textContent = ligado ? '🔊' : '🔇';
    }
  }
  function recomecarPv() {
    for (const o of ['vertical', 'horizontal']) { const v = videoPv(o); if (!v.getAttribute('src')) continue; v.currentTime = 0; v.play().catch(() => {}); }
  }
  function abrirPrevia(x) {
    pv.x = x;
    $('#pv-titulo').textContent = 'Prévia: ' + x.nome;
    $('#pv-desc').textContent = x.desc || '';
    for (const o of ['vertical', 'horizontal']) {
      const v = videoPv(o), tem = !!x.previa?.[o];
      v.closest('.pv-tela').classList.toggle('sem', !tem);
      v.pause();
      if (tem) v.src = urlPrevia(x, o); else v.removeAttribute('src');
      v.load();
    }
    somPv(x.previa?.vertical ? 'vertical' : 'horizontal');
    $('#m-previa').classList.remove('escondido');
    // espera os dois carregarem para começarem juntos
    const prontos = ['vertical', 'horizontal'].filter(o => x.previa?.[o]).map(o => new Promise(r => { const v = videoPv(o); if (v.readyState >= 3) r(); else { v.addEventListener('canplay', r, { once: true }); setTimeout(r, 4000); } }));
    Promise.all(prontos).then(() => { if (pv.x === x) recomecarPv(); });
  }
  function fecharPrevia() {
    for (const o of ['vertical', 'horizontal']) { const v = videoPv(o); v.pause(); v.removeAttribute('src'); v.load(); }
    pv.x = null; $('#m-previa').classList.add('escondido');
  }
  $$('#m-previa .pv-som').forEach(b => b.onclick = () => somPv(b.dataset.o));
  for (const o of ['vertical', 'horizontal']) videoPv(o).onclick = () => { const v = videoPv(o); if (v.paused) recomecarPv(); else ['vertical', 'horizontal'].forEach(k => videoPv(k).pause()); };
  $('#pv-recomecar').onclick = recomecarPv;
  $('#pv-fechar').onclick = fecharPrevia;
  $('#m-previa').addEventListener('click', ev => { if (ev.target.id === 'm-previa') fecharPrevia(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#m-previa').classList.contains('escondido')) fecharPrevia(); });
  $('#pv-usar').onclick = () => { const id = pv.x?.id; fecharPrevia(); if (id) { irPara('animado'); AN.usarEstilo(id); } };
  $('#eb-excluidos').addEventListener('click', async ev => {
    const c = ev.target.closest('[data-restaurar]'); if (!c) return;
    c.disabled = true;
    const r = await fetch(`/api/estilos/biblioteca/${encodeURIComponent(c.dataset.restaurar)}/restaurar`, { method: 'POST' }).catch(() => null);
    if (!r?.ok) { c.disabled = false; alert(r?.status === 404 ? 'O programa aberto é de uma versão anterior. Feche a janela, espere uns 30 segundos e abra de novo pelo atalho.' : 'Não consegui trazer o estilo de volta.'); return; }
    eb.carregar(); AN.atualizarEstilos?.();
  });
  $$('#eb-filtro .chip').forEach(c => c.onclick = () => { escolherUnico($('#eb-filtro'), c.dataset.v); reiniciarEntrada($('#eb-grade')); eb.carregar(); });
  $('#eb-importar').onclick = () => irPara('biblioteca');
  // janela "Criar estilo novo" (só pela descrição)
  $('#eb-novo').onclick = () => {
    $('#en-erro').textContent = '';
    $('#m-estilo-novo').classList.remove('escondido');
    setTimeout(() => $(($('#en-nome').value ? '#en-txt' : '#en-nome')).focus(), 50);
  };
  $$('#en-ideias .chip').forEach(c => c.onclick = () => {
    const t = $('#en-txt'); t.value = (t.value.trim() ? t.value.trimEnd() + ' ' : '') + c.dataset.txt; t.focus();
  });
  $('#en-cancelar').onclick = () => $('#m-estilo-novo').classList.add('escondido');
  $('#en-enviar').onclick = async () => {
    const nome = $('#en-nome').value.trim(), descricao = $('#en-txt').value.trim();
    if (!nome) { $('#en-erro').textContent = 'Dê um nome para o estilo.'; $('#en-nome').focus(); return; }
    if (descricao.length < 15) { $('#en-erro').textContent = 'Descreva o estilo com um pouco mais de detalhe (cores, letras, ritmo, cenas…).'; $('#en-txt').focus(); return; }
    const btn = $('#en-enviar'); btn.disabled = true; $('#en-erro').textContent = '';
    try {
      const r = await fetch('/api/estilos/biblioteca/novo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome, descricao, modelo: MODELO }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { $('#en-erro').textContent = r.status === 404 && !d.erro ? 'Este programa foi aberto antes desta opção existir. Feche a janela do VolktraEditor, espere uns 30 segundos e abra de novo pelo atalho.' : d.erro || 'Não consegui começar.'; return; }
      $('#m-estilo-novo').classList.add('escondido'); $('#en-nome').value = ''; $('#en-txt').value = '';
      abrirEdicao(d.pasta, 'estilo'); eb.carregar();
    } catch { $('#en-erro').textContent = 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.'; }
    finally { btn.disabled = false; }
  };

  // janela "Ajustar estilo"
  function abrirAjuste(x) {
    if (!x) return;
    eb.alvo = x;
    $('#ea-titulo').textContent = `${x.nome}${x.origem === 'fabrica' ? ' · estilo do programa' : ''}`;
    $('#ea-txt').value = ''; $('#ea-nome').value = ''; $('#ea-erro').textContent = '';
    escolherUnico($('#ea-modo'), 'mudar'); modo();
    $('#m-estilo-ajuste').classList.remove('escondido');
    setTimeout(() => $('#ea-txt').focus(), 50);
  }
  function modo() {
    const copia = valorUnico($('#ea-modo')) === 'copia';
    $('#ea-nome').classList.toggle('escondido', !copia);
    $('#ea-enviar').textContent = copia ? 'Criar variação' : 'Pedir ajuste';
  }
  $$('#ea-modo .chip').forEach(c => c.onclick = () => { escolherUnico($('#ea-modo'), c.dataset.v); modo(); if (c.dataset.v === 'copia') $('#ea-nome').focus(); });
  const fechar = () => $('#m-estilo-ajuste').classList.add('escondido');
  $('#ea-cancelar').onclick = fechar;
  $('#ea-enviar').onclick = async () => {
    const x = eb.alvo, ajuste = $('#ea-txt').value.trim(), m = valorUnico($('#ea-modo'));
    if (!ajuste) { $('#ea-erro').textContent = 'Escreva o que você quer mudar no estilo.'; $('#ea-txt').focus(); return; }
    const btn = $('#ea-enviar'); btn.disabled = true;
    try {
      const r = await fetch(`/api/estilos/biblioteca/${encodeURIComponent(x.id)}/ajustar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ajuste, modo: m, nome: $('#ea-nome').value.trim(), modelo: MODELO }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        $('#ea-erro').textContent = r.status === 404 && !d.erro ? 'Este programa foi aberto antes desta tela existir. Feche a janela do VolktraEditor, espere uns 30 segundos e abra de novo pelo atalho.' : d.erro || 'Não consegui começar.';
        return;
      }
      fechar(); abrirEdicao(d.pasta, 'estilo'); eb.carregar();
    } catch (e) { $('#ea-erro').textContent = 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.'; }
    finally { btn.disabled = false; }
  };
  return eb;
})();

