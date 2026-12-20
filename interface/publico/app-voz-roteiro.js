/* ================= APRIMORAR VOZ ================= */
const NOME_ESTILO = { natural: 'Natural', microfone: 'Microfone de estúdio', podcast: 'Podcast', cinema: 'Cinematográfico', radio: 'Locutor de rádio', telefone: 'Telefone' };
const NOME_RUIDO = { nenhum: 'sem limpeza', leve: 'limpeza leve', medio: 'limpeza média', forte: 'limpeza forte', auto: 'limpeza automática' };
const V = (() => {
  const st = { arquivo: null, meta: null, id: null, original: null, ruido: 'auto', estilo: 'microfone', ocupado: false, velocidade: 1 };
  const AMBIENTE_PADRAO = { cinema: 22 };
  const faixas = ['ambiente', 'graves', 'presenca', 'brilho'];
  const txtFaixa = (k, v) => k === 'ambiente' ? (+v ? v + '%' : 'seco') : (v > 0 ? '+' : '') + v + ' dB';
  faixas.forEach(k => $('#v-' + k).oninput = e => { $('#v-' + k + '-txt').textContent = txtFaixa(k, e.target.value); });
  function setFaixa(k, v) { $('#v-' + k).value = v; $('#v-' + k + '-txt').textContent = txtFaixa(k, v); }
  function padraoDoEstilo() {
    setFaixa('ambiente', AMBIENTE_PADRAO[st.estilo] || 0);
    ['graves', 'presenca', 'brilho'].forEach(k => setFaixa(k, 0));
  }
  const escolherOpcao = (grupo, v) => $$('.opcao', grupo).forEach(o => o.classList.toggle('sel', o.dataset.v === v));
  ligarOpcoes($('#v-ruido'), v => st.ruido = v);
  ligarOpcoes($('#v-estilo'), v => { st.estilo = v; padraoDoEstilo(); if (v === 'cinema' && valorUnico($('#v-tom')) === '0') escolherUnico($('#v-tom'), '-1'); });
  $('#v-zerar').onclick = () => { padraoDoEstilo(); escolherUnico($('#v-tom'), st.estilo === 'cinema' ? '-1' : '0'); };
  padraoDoEstilo();

  // coloca um conjunto de ajustes na tela (de uma voz já feita ou do "meu padrão")
  function aplicarAjustes(a) {
    if (!a) return;
    st.ruido = a.ruido || 'auto'; st.estilo = a.estilo || 'microfone';
    escolherOpcao($('#v-ruido'), st.ruido); escolherOpcao($('#v-estilo'), st.estilo);
    escolherUnico($('#v-tom'), String(a.tom || 0));
    escolherUnico($('#v-estalos'), a.estalos ? '1' : '0');
    escolherUnico($('#v-pausas'), a.pausas || 'manter');
    escolherUnico($('#v-aparar'), a.aparar === false ? '0' : '1');
    escolherUnico($('#v-velocidade'), String(a.velocidade || 1));
    faixas.forEach(k => setFaixa(k, a[k] || 0));
  }
  // "Salvar como meu padrão": fica neste navegador e já vem marcado na próxima narração
  try { aplicarAjustes(JSON.parse(localStorage.getItem('volktra-voz-padrao') || 'null')); } catch {}
  $('#v-salvar-padrao').onclick = () => {
    try { localStorage.setItem('volktra-voz-padrao', JSON.stringify(ajustes())); } catch {}
    const b = $('#v-salvar-padrao'); b.textContent = '✓ Salvo como seu padrão';
    setTimeout(() => { b.textContent = 'Salvar como meu padrão'; }, 2200);
  };

  // ----- arquivo -----
  function desenharArquivo() {
    const alvo = $('#v-arquivo'); alvo.innerHTML = '';
    const nome = st.arquivo?.name || st.original;
    if (!nome) return;
    const el = document.createElement('div');
    el.className = 'arquivo audio';
    el.innerHTML = `
      <div class="miniatura"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg></div>
      <div class="arq-info">
        <div class="arq-nome">${esc(nome)}</div>
        <div class="arq-meta">${st.meta ? tempo(st.meta.dur) + ' · ' : ''}${st.arquivo ? tamanho(st.arquivo.size) : 'já está na pasta voz-' + esc(st.id)}</div>
        ${st.meta && st.meta.dur > 900 ? '<div class="aviso">⚠ Áudio longo (mais de 15 min): pode levar um minutinho.</div>' : ''}
        <div class="barra escondido"><i></i></div>
      </div>
      <button class="remover" title="Trocar áudio">✕</button>`;
    $('.remover', el).onclick = () => { Object.assign(st, { arquivo: null, meta: null, id: null, original: null }); desenharArquivo(); botao(); $('#v-resultado').classList.add('escondido'); parar(); };
    st.barra = $('.barra', el);
    alvo.append(el);
  }
  ligarSoltar($('#v-soltar'), ehAudio, false, arqs => {
    if (!arqs[0]) return;
    Object.assign(st, { arquivo: arqs[0], meta: null, id: null, original: null });
    const a = new Audio(URL.createObjectURL(arqs[0]));
    a.onloadedmetadata = () => { st.meta = { dur: a.duration }; desenharArquivo(); URL.revokeObjectURL(a.src); };
    $('#v-resultado').classList.add('escondido'); parar();
    desenharArquivo(); botao();
  });
  const botao = () => { travarBotao($('#v-aprimorar'), st.ocupado || st.arquivo || st.id ? null : 'Escolha o áudio da narração (passo 1).'); $('#v-erro').textContent = ''; };

  // ----- aprimorar -----
  function ajustes() {
    return {
      ruido: st.ruido, estalos: valorUnico($('#v-estalos')) === '1', estilo: st.estilo, tom: +valorUnico($('#v-tom')),
      pausas: valorUnico($('#v-pausas')) || 'manter', aparar: valorUnico($('#v-aparar')) !== '0', velocidade: +valorUnico($('#v-velocidade')) || 1,
      ambiente: +$('#v-ambiente').value, graves: +$('#v-graves').value, presenca: +$('#v-presenca').value, brilho: +$('#v-brilho').value,
    };
  }
  $('#v-aprimorar').onclick = async () => {
    const rot = $('#v-aprimorar span'), icone = $('#v-aprimorar svg');
    st.ocupado = true; botao();
    icone.style.display = 'none'; const roda = document.createElement('i'); roda.className = 'carregando'; icone.after(roda);
    try {
      if (!st.id) {
        rot.textContent = 'Enviando…';
        const r = await fetch('/api/vozes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo: st.arquivo.name.replace(/\.[^.]+$/, '') }) });
        const d = await r.json(); if (!r.ok) throw new Error(d.erro);
        await new Promise((ok, falha) => {
          const x = new XMLHttpRequest();
          x.open('PUT', `/api/vozes/${d.id}/arquivo?nome=${encodeURIComponent(st.arquivo.name)}`);
          st.barra?.classList.remove('escondido');
          x.upload.onprogress = e => { if (e.lengthComputable && st.barra) st.barra.firstElementChild.style.width = (e.loaded / e.total * 100) + '%'; };
          x.onload = () => x.status < 300 ? ok() : falha(new Error(JSON.parse(x.responseText || '{}').erro || 'Falha no envio'));
          x.onerror = () => falha(new Error('Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.'));
          x.send(st.arquivo);
        });
        st.id = d.id; st.original = st.arquivo.name;
      }
      rot.textContent = 'Aprimorando…';
      const r = await fetch(`/api/vozes/${st.id}/aprimorar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ajustes()) });
      const d = await r.json(); if (!r.ok) throw new Error(d.erro);
      await mostrar(st.id, st.original, d, true);
      carregarVozes();
    } catch (e) { $('#v-erro').textContent = e.message; }
    finally {
      st.ocupado = false; rot.textContent = 'Aprimorar voz'; roda.remove(); icone.style.display = ''; botao();
      $('#v-aprimorar span').textContent = st.id ? 'Aprimorar de novo' : 'Aprimorar voz';
    }
  };

  // ----- comparador A/B -----
  const audio = { orig: new Audio(), novo: new Audio() };
  let lado = 'novo', laco = null;
  const atual = () => audio[lado];
  function parar() { Object.values(audio).forEach(a => a.pause()); iconeTocar(); }
  function iconeTocar() {
    $('#v-tocar').innerHTML = atual().paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>';
  }
  function trocar(para, t) {
    if (para === lado && t === undefined) return;
    // com velocidade mudada, o mesmo trecho da fala fica em tempos diferentes nos dois áudios
    const conv = (x) => para === lado ? x : lado === 'orig' ? x / st.velocidade : x * st.velocidade;
    const tocando = !atual().paused, tempoAgora = t ?? conv(atual().currentTime);
    atual().pause();
    lado = para;
    const a = atual();
    a.currentTime = Math.min(tempoAgora, (a.duration || tempoAgora) - 0.01);
    if (tocando) a.play();
    $$('#v-chave button').forEach(b => b.classList.toggle('sel', b.dataset.v === lado));
    $('#v-onda-orig').classList.toggle('ativa', lado === 'orig'); $('#v-onda-orig').classList.toggle('apagada', lado !== 'orig');
    $('#v-onda-novo').classList.toggle('ativa', lado === 'novo'); $('#v-onda-novo').classList.toggle('apagada', lado !== 'novo');
    iconeTocar();
  }
  $$('#v-chave button').forEach(b => b.onclick = () => trocar(b.dataset.v));
  $('#v-tocar').onclick = () => { const a = atual(); a.paused ? a.play() : a.pause(); };
  Object.values(audio).forEach(a => { a.onplay = a.onpause = a.onended = iconeTocar; });
  for (const [k, sel] of [['orig', '#v-onda-orig'], ['novo', '#v-onda-novo']]) {
    $(sel).onclick = e => {
      const r = $(sel).getBoundingClientRect(), d = audio[k].duration || 0;
      trocar(k, Math.max(0, (e.clientX - r.left) / r.width) * d);
    };
  }
  function animar() {
    const a = atual(), d = a.duration || 0, p = d ? a.currentTime / d * 100 : 0;
    $$('#v-resultado .cursor').forEach(c => c.style.left = p + '%');
    $('#v-tempo').textContent = `${tempo(a.currentTime)} / ${tempo(d)}`;
    laco = requestAnimationFrame(animar);
  }
  document.addEventListener('keydown', e => {
    if (!$('#tela-voz').classList.contains('ativa') || $('#v-resultado').classList.contains('escondido')) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); $('#v-tocar').click(); }
    if (e.key === 'a' || e.key === 'A') trocar(lado === 'novo' ? 'orig' : 'novo');
  });

  // onda: mesma escala nas duas (dá para ver o volume que subiu)
  let ctxAudio = null;
  async function desenharOnda(canvas, url, cor) {
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    try {
      ctxAudio ||= new (window.AudioContext || window.webkitAudioContext)();
      const buf = await ctxAudio.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const dados = buf.getChannelData(0), W = canvas.width, H = canvas.height, passo = Math.max(1, Math.floor(dados.length / W));
      ctx.fillStyle = cor;
      const larg = Math.max(1, Math.round(dpr));
      for (let x = 0; x < W; x += larg + Math.round(dpr)) {
        let pico = 0; const i0 = Math.floor(x / W * dados.length);
        for (let i = i0; i < i0 + passo * larg && i < dados.length; i += 4) { const v = Math.abs(dados[i]); if (v > pico) pico = v; }
        const h = Math.max(1, pico * (H - 24 * dpr));
        ctx.fillRect(x, H / 2 + 6 * dpr - h / 2, larg, h);
      }
    } catch { ctx.fillStyle = '#636b64'; ctx.font = `${12 * dpr}px sans-serif`; ctx.fillText('não deu para desenhar a onda (o áudio toca normalmente)', 10 * dpr, canvas.height / 2 + 10 * dpr); }
  }

  async function mostrar(id, original, r, tocarJa = false) {
    parar();
    const v = Date.now();
    // pausas cortadas: o "Original" é o original com os mesmos cortes (assim os dois ficam no mesmo tempo)
    audio.orig.src = `/vozes/${id}/${encodeURIComponent(r?.comparar || original)}?v=${v}`;
    audio.novo.src = `/vozes/${id}/voz_aprimorada.mp3?v=${v}`;
    st.velocidade = r?.ajustes?.velocidade || 1;
    $('#v-onda-orig .nome').textContent = r?.comparar ? 'Original (com os mesmos cortes)' : 'Original';
    $('#v-resultado').classList.remove('escondido');
    trocar('novo', 0);
    $('#v-pasta').textContent = `${PROJ_TXT}voz-${id}\\voz_aprimorada.mp3`;
    $('#v-baixar-mp3').href = `/vozes/${id}/voz_aprimorada.mp3?baixar`;
    $('#v-baixar-wav').href = `/vozes/${id}/voz_aprimorada.wav?baixar`;
    $('#v-abrir').onclick = () => fetch(`/api/vozes/${id}/abrir`, { method: 'POST' });
    const a = r?.ajustes || {}, dg = r?.diagnostico;
    const limpeza = a.ruido === 'auto' && r?.ruidoUsado ? `limpeza automática (${(NOME_RUIDO[r.ruidoUsado] || '').replace('limpeza ', '')})` : NOME_RUIDO[a.ruido] || '';
    // qualidade da gravação pela distância voz × ruído de fundo
    const qualidade = !dg ? '' : dg.distancia >= 55 ? 'muito limpa' : dg.distancia >= 40 ? 'boa' : dg.distancia >= 28 ? 'com ruído' : 'muito ruidosa';
    const fim = r?.duracaoFinal ?? r?.duracao;
    $('#v-numeros').innerHTML = r ? [
      `Volume: <b>${r.antes.lufs}</b> → <b>${r.depois.lufs} LUFS</b>`,
      `Pico: <b>${r.antes.pico}</b> → <b>${r.depois.pico} dB</b>`,
      fim && r.duracao && Math.abs(fim - r.duracao) > 0.3 ? `Duração: <b>${tempo(r.duracao)}</b> → <b>${tempo(fim)}</b>` : `Duração: <b>${tempo(r.duracao)}</b>`,
      dg ? `Gravação: <b>${qualidade}</b> (voz ${Math.round(dg.distancia)} dB acima do fundo)` : '',
      dg?.estourou ? '<b style="color:#ffb547">Gravação estourada: consertada</b>' : '',
      r.pausas ? `Pausas: <b>${r.pausas.removido.toFixed(1).replace('.', ',')} s</b> cortados` : '',
      `${esc(NOME_ESTILO[a.estilo] || '')} · ${limpeza}${a.estalos ? ' · sem estalos' : ''}${a.ambiente ? ` · ambiente ${a.ambiente}%` : ''}${a.tom ? ` · tom ${a.tom > 0 ? '+' : ''}${a.tom}` : ''}${a.velocidade && a.velocidade !== 1 ? ` · ${String(a.velocidade).replace('.', ',')}×` : ''}`,
      r.segundos != null ? `Feito em <b>${r.segundos} s</b>` : '',
    ].filter(Boolean).map(t => `<span>${t}</span>`).join('') : '';
    if (!laco) animar();
    $('#v-resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await Promise.all([
      desenharOnda($('#v-onda-orig canvas'), audio.orig.src, '#9aa39b'),
      desenharOnda($('#v-onda-novo canvas'), audio.novo.src, '#22F23C'),
    ]);
    if (tocarJa) audio.novo.play().catch(() => {});
  }

  // ----- lista -----
  async function carregarVozes() {
    let lista = [];
    try { lista = await (await fetch('/api/vozes')).json(); } catch {}
    $('#v-lista').innerHTML = !lista.length
      ? vazioAcao('Nenhuma voz aprimorada ainda.', 'Gravar narração', 'gravar')
      : lista.map(p => `<div class="voz-item">
          <div class="arq-info">
            <div class="arq-nome">${esc(p.titulo)}</div>
            <div class="arq-meta">${p.pasta} · ${p.ultimo ? esc(NOME_ESTILO[p.ultimo.ajustes?.estilo] || '') + ' · ' : ''}${new Date(p.criadoEm).toLocaleDateString('pt-BR')}</div>
          </div>
          ${p.pronto ? `<audio controls preload="none" src="/vozes/${p.id}/voz_aprimorada.mp3?v=${encodeURIComponent(p.ultimo?.feitoEm || '')}"></audio>` : '<span class="status aguardando">Não aprimorada</span>'}
          ${p.original ? `<button class="botao" data-abrir="${p.id}">Comparar / ajustar</button>` : ''}
          <button class="botao fantasma" onclick="fetch('/api/vozes/${p.id}/abrir',{method:'POST'})">Abrir pasta</button>
        </div>`).join('');
    $$('#v-lista [data-abrir]').forEach(b => b.onclick = () => {
      const p = lista.find(x => x.id === b.dataset.abrir);
      Object.assign(st, { arquivo: null, meta: p.ultimo?.duracao ? { dur: p.ultimo.duracao } : null, id: p.id, original: p.original });
      aplicarAjustes(p.ultimo?.ajustes);
      desenharArquivo(); botao();
      $('#v-aprimorar span').textContent = 'Aprimorar de novo';
      if (p.pronto) mostrar(p.id, p.original, p.ultimo); else { $('#v-resultado').classList.add('escondido'); $('main').scrollTo(0, 0); }
    });
  }
  // gravação feita no "Gravar narração": entra como se tivesse sido arrastada
  // dur = duração medida na gravação (o .webm do MediaRecorder não traz a duração: o navegador lê "Infinity")
  function receber(arquivo, dur = null) {
    Object.assign(st, { arquivo, meta: dur ? { dur } : null, id: null, original: null });
    const a = new Audio(URL.createObjectURL(arquivo));
    a.onloadedmetadata = () => { if (isFinite(a.duration)) st.meta = { dur: a.duration }; desenharArquivo(); URL.revokeObjectURL(a.src); };
    $('#v-resultado').classList.add('escondido'); parar();
    $('#v-aprimorar span').textContent = 'Aprimorar voz';
    desenharArquivo(); botao();
  }
  return { carregarVozes, receber };
})();

/* ================= ROTEIRO (gerador: o texto só fica na tela; os PERFIS ficam guardados no servidor) ================= */
const R = (() => {
  let pedindo = null, relogio = null, inicio = 0;
  const btn = $('#r-gerar'), rot = $('#r-gerar span');
  const m = { janela: $('#m-roteiro'), status: $('#pr-status'), tempo: $('#pr-tempo'), barra: $('#pr-barra'), etapas: $('#pr-etapas'),
    texto: $('#pr-texto'), erro: $('#pr-erro'), cancelar: $('#pr-cancelar'), ver: $('#pr-ver'), fechar: $('#pr-fechar') };
  const seg = () => Math.round((Date.now() - inicio) / 1000);
  const relogioTxt = () => { const s = seg(); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };
  function etapa(txt, classe = 'sistema') {
    const s = seg(), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    m.etapas.insertAdjacentHTML('beforeend', `<div class="pe-etapa ${classe}"><time>${t}</time><i>${classe === 'erro' ? '✕' : classe === 'ok' ? '✓' : '•'}</i><p>${esc(txt)}</p></div>`);
    m.etapas.scrollTop = m.etapas.scrollHeight;
  }
  function abrir() {
    inicio = Date.now();
    m.etapas.innerHTML = ''; m.texto.textContent = ''; m.erro.textContent = '';
    m.texto.classList.add('escondido'); m.erro.classList.add('escondido');
    m.status.className = 'status editando'; m.status.textContent = 'Escrevendo';
    m.barra.className = 'pe-barra'; m.tempo.textContent = '0 s';
    m.cancelar.classList.remove('escondido'); m.ver.classList.add('escondido'); m.fechar.classList.add('escondido');
    m.janela.classList.remove('escondido');
    clearInterval(relogio); relogio = setInterval(() => { m.tempo.textContent = relogioTxt(); }, 1000);
  }
  function terminar(ok, msg) {
    clearInterval(relogio); m.tempo.textContent = `Levou ${relogioTxt()}`;
    m.texto.classList.remove('escrevendo');
    m.status.className = 'status ' + (ok ? 'pronto' : 'erro'); m.status.textContent = ok ? 'Pronto' : 'Não deu certo';
    m.barra.className = 'pe-barra ' + (ok ? 'parada' : 'falhou');
    m.cancelar.classList.add('escondido'); m.fechar.classList.remove('escondido');
    if (ok) { etapa('Roteiro pronto', 'ok'); m.ver.classList.remove('escondido'); m.ver.focus(); }
    else { etapa(msg, 'erro'); m.erro.textContent = msg; m.erro.classList.remove('escondido'); }
  }
  const fecharJanela = () => { if (pedindo) return; m.janela.classList.add('escondido'); };
  m.cancelar.onclick = () => pedindo?.abort();
  m.fechar.onclick = fecharJanela;
  m.ver.onclick = () => { fecharJanela(); $('#r-bloco-saida').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  m.janela.addEventListener('click', (e) => { if (e.target === m.janela) fecharJanela(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#m-perfil-roteiro').classList.contains('escondido')) $('#m-perfil-roteiro').classList.add('escondido'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.janela.classList.contains('escondido')) { if (pedindo) pedindo.abort(); else fecharJanela(); } });

  async function gerar() {
    const ideia = $('#r-ideia').value.trim();
    $('#r-erro').textContent = '';
    if (pedindo) { m.janela.classList.remove('escondido'); return; } // já está escrevendo: mostra a janela de novo
    if (!ideia) { $('#r-erro').textContent = 'Escreva a ideia do vídeo.'; $('#r-ideia').focus(); return; }
    pedindo = new AbortController();
    rot.textContent = 'Escrevendo…'; $('#r-outra').disabled = true;
    abrir();
    let texto = null, erro = null;
    try {
      const r = await fetch('/api/roteiro', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: pedindo.signal,
        body: JSON.stringify({ ideia, tipo: valorUnico($('#r-tipo')), duracao: valorUnico($('#r-duracao')), tom: valorUnico($('#r-tom')),
          publico: $('#r-publico').value.trim(), chamada: $('#r-chamada').value.trim(), modelo: MODELO, perfil: $('#r-perfil').value || undefined,
          gancho: $('#r-ganchos .chip.sel')?.dataset.txt || undefined }),
      });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => ({}))).erro || 'Não consegui gerar o roteiro.');
      // lê o andamento ao vivo (uma linha JSON por evento)
      const leitor = r.body.getReader(), dec = new TextDecoder();
      let resto = '';
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        resto += dec.decode(value, { stream: true });
        const linhas = resto.split('\n'); resto = linhas.pop();
        for (const l of linhas) {
          let ev; try { ev = JSON.parse(l); } catch { continue; }
          if (ev.tipo === 'etapa') etapa(ev.txt);
          if (ev.tipo === 'texto') {
            m.texto.classList.remove('escondido'); m.texto.classList.add('escrevendo');
            const noFim = m.texto.scrollHeight - m.texto.scrollTop - m.texto.clientHeight < 40;
            m.texto.textContent += ev.delta;
            if (noFim) m.texto.scrollTop = m.texto.scrollHeight; // acompanha, a não ser que o usuário tenha rolado para cima
          }
          if (ev.tipo === 'fim') texto = ev.texto;
          if (ev.tipo === 'erro') erro = ev.erro;
        }
      }
      if (erro) throw new Error(erro);
      if (!texto) throw new Error('A conexão com o motor caiu antes de o roteiro terminar. Tente de novo.');
      m.texto.textContent = texto;
      $('#r-saida').value = texto;
      $('#r-bloco-saida').classList.remove('escondido');
      $('#r-guardar').classList.toggle('escondido', !$('#r-perfil').value); $('#r-guardar').disabled = false; $('#r-guardar').textContent = 'Guardar no perfil';
      pedindo = null; terminar(true);
    } catch (e) {
      const msg = e.name === 'AbortError' ? 'Cancelado.' : /fetch|network/i.test(e.message) ? 'Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.' : e.message;
      $('#r-erro').textContent = msg;
      pedindo = null; terminar(false, msg);
    } finally {
      pedindo = null; rot.textContent = 'Gerar roteiro'; $('#r-outra').disabled = false;
    }
  }
  /* ---------- PERFIS DE ROTEIRO ---------- */
  let perfis = [], editando = null; // editando = { id?, modelos: [{ nome, texto }] }
  const PADROES = () => ({ tipo: valorUnico($('#r-tipo')), duracao: valorUnico($('#r-duracao')), tom: valorUnico($('#r-tom')),
    publico: $('#r-publico').value.trim(), chamada: $('#r-chamada').value.trim() });
  const pj = async (url, op = {}) => { const r = await fetch(url, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Não consegui falar com o VolktraEditor.'); return j; };
  function resumo() {
    const p = perfis.find((x) => x.id === $('#r-perfil').value), el = $('#r-perfil-resumo');
    $('#r-perfil-editar').disabled = !p;
    el.classList.toggle('escondido', !p);
    if (p) el.innerHTML = `<b>${esc(p.nome)}</b>${p.canal ? ' · ' + esc(p.canal) : ''}<br>${p.modelos.length} roteiro${p.modelos.length === 1 ? '' : 's'}-modelo: ${esc(p.modelos.map((m) => m.nome).join(' · ') || 'nenhum (só regras)')}`;
  }
  async function carregarPerfis(escolher) {
    try { perfis = await pj('/api/roteiro/perfis'); } catch { perfis = []; }
    const atual = escolher ?? $('#r-perfil').value;
    $('#r-perfil').innerHTML = '<option value="">Sem perfil (roteiro livre)</option>' + perfis.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
    $('#r-perfil').value = perfis.some((p) => p.id === atual) ? atual : '';
    try { localStorage.setItem('volktra-perfil-roteiro', $('#r-perfil').value); } catch {}
    resumo();
  }
  function aplicarPadroes(p) {
    const d = p?.padroes || {};
    if (d.tipo) escolherUnico($('#r-tipo'), d.tipo);
    if (d.duracao) escolherUnico($('#r-duracao'), d.duracao);
    if (d.tom) escolherUnico($('#r-tom'), d.tom);
    if (p) { $('#r-publico').value = d.publico || ''; $('#r-chamada').value = d.chamada || ''; }
  }
  $('#r-perfil').onchange = () => {
    try { localStorage.setItem('volktra-perfil-roteiro', $('#r-perfil').value); } catch {}
    aplicarPadroes(perfis.find((x) => x.id === $('#r-perfil').value)); resumo();
    $('#r-guardar').classList.add('escondido');
  };
  // janela de criar/editar
  const jp = $('#m-perfil-roteiro');
  function desenharModelos() {
    const n = editando.modelos.length;
    $('#rp-conta').textContent = n ? `${n} de 12` : 'nenhum ainda';
    $('#rp-modelos').innerHTML = editando.modelos.map((m, i) => `<div class="rp-modelo" data-i="${i}">
      <div class="rp-modelo-topo"><input class="campo rp-mnome" maxlength="80" value="${esc(m.nome)}"><small>${m.texto.length.toLocaleString('pt-BR')} letras</small>
        <button class="botao fantasma rp-mtirar" title="Tirar este modelo do perfil">✕</button></div>
      <textarea class="campo rp-mtexto" maxlength="40000" placeholder="Cole aqui o roteiro-modelo">${esc(m.texto)}</textarea></div>`).join('');
    $$('.rp-modelo', $('#rp-modelos')).forEach((el) => {
      const i = +el.dataset.i;
      $('.rp-mnome', el).oninput = (e) => { editando.modelos[i].nome = e.target.value; };
      $('.rp-mtexto', el).oninput = (e) => { editando.modelos[i].texto = e.target.value; $('small', el).textContent = e.target.value.length.toLocaleString('pt-BR') + ' letras'; };
      $('.rp-mtirar', el).onclick = () => { editando.modelos.splice(i, 1); desenharModelos(); };
    });
  }
  async function abrirPerfil(id) {
    $('#rp-erro').textContent = '';
    if (id) {
      try { const p = await pj('/api/roteiro/perfis/' + id); editando = { id: p.id, modelos: p.modelos.map((m) => ({ nome: m.nome, texto: m.texto, em: m.em })) };
        $('#rp-nome').value = p.nome; $('#rp-canal').value = p.canal || ''; $('#rp-regras').value = p.regras || ''; editando.padroes = p.padroes; }
      catch (e) { $('#r-erro').textContent = e.message; return; }
    } else {
      editando = { modelos: [] };
      $('#rp-nome').value = ''; $('#rp-canal').value = ''; $('#rp-regras').value = '';
    }
    $('#rp-titulo').textContent = id ? 'Editar perfil de roteiro' : 'Novo perfil de roteiro';
    $('#rp-apagar').classList.toggle('escondido', !id);
    desenharModelos(); jp.classList.remove('escondido'); $('#rp-nome').focus();
  }
  const fecharPerfil = () => jp.classList.add('escondido');
  $('#r-perfil-novo').onclick = () => abrirPerfil(null);
  $('#r-perfil-editar').onclick = () => $('#r-perfil').value && abrirPerfil($('#r-perfil').value);
  $('#rp-cancelar').onclick = fecharPerfil;
  jp.addEventListener('click', (e) => { if (e.target === jp) fecharPerfil(); });
  $('#rp-colar').onclick = () => {
    if (editando.modelos.length >= 12) { $('#rp-erro').textContent = 'Já tem 12 modelos. Tire um para pôr outro.'; return; }
    editando.modelos.push({ nome: 'Modelo ' + (editando.modelos.length + 1), texto: '' }); desenharModelos();
    $$('.rp-mtexto', $('#rp-modelos')).at(-1)?.focus();
  };
  // .srt/.vtt: tira números e tempos, fica só a fala
  const soFala = (t, nome) => /\.(srt|vtt)$/i.test(nome)
    ? t.replace(/^WEBVTT.*$/m, '').split(/\r?\n/).filter((l) => l.trim() && !/^\d+$/.test(l.trim()) && !/-->/.test(l)).join(' ').replace(/\s+/g, ' ').trim()
    : t.replace(/^\uFEFF/, '').trim();
  $('#rp-arquivo').onchange = async (e) => {
    $('#rp-erro').textContent = '';
    for (const arq of e.target.files) {
      if (editando.modelos.length >= 12) { $('#rp-erro').textContent = 'Chegou a 12 modelos: o resto ficou de fora.'; break; }
      if (!/\.(txt|md|srt|vtt)$/i.test(arq.name)) { $('#rp-erro').textContent = `"${arq.name}" não é texto. Para Word/PDF, abra o arquivo, copie o texto e use "+ Colar texto".`; continue; }
      const texto = soFala(await arq.text(), arq.name).slice(0, 40000);
      if (texto) editando.modelos.push({ nome: arq.name.replace(/\.[^.]+$/, '').slice(0, 80), texto });
    }
    e.target.value = ''; desenharModelos();
  };
  $('#rp-salvar').onclick = async () => {
    $('#rp-erro').textContent = '';
    const corpo = { id: editando.id, nome: $('#rp-nome').value.trim(), canal: $('#rp-canal').value.trim(), regras: $('#rp-regras').value.trim(),
      modelos: editando.modelos.filter((m) => m.texto.trim()), padroes: PADROES() };
    if (!corpo.nome) { $('#rp-erro').textContent = 'Dê um nome para o perfil (ex.: o nome do canal).'; $('#rp-nome').focus(); return; }
    $('#rp-salvar').disabled = true;
    try { const p = await pj('/api/roteiro/perfis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      fecharPerfil(); await carregarPerfis(p.id); }
    catch (e) { $('#rp-erro').textContent = e.message; }
    finally { $('#rp-salvar').disabled = false; }
  };
  $('#rp-apagar').onclick = async () => {
    if (!editando?.id || !confirm(`Apagar o perfil "${$('#rp-nome').value}" e os roteiros-modelo dele?`)) return;
    try { await pj('/api/roteiro/perfis/' + editando.id + '/apagar', { method: 'DELETE' }); fecharPerfil(); await carregarPerfis(''); }
    catch (e) { $('#rp-erro').textContent = e.message; }
  };
  // guarda o roteiro que está na tela como mais um modelo do perfil (o perfil vai ficando mais fiel com o uso)
  $('#r-guardar').onclick = async () => {
    const id = $('#r-perfil').value, texto = $('#r-saida').value.trim();
    if (!id || !texto) return;
    const titulo = (/^\s*T[ÍI]TULO:\s*(.+)$/mi.exec(texto)?.[1] || 'Roteiro gerado').trim().slice(0, 80);
    $('#r-guardar').disabled = true;
    try { await pj(`/api/roteiro/perfis/${id}/modelo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: titulo, texto }) });
      $('#r-guardar').textContent = 'Guardado no perfil ✓'; await carregarPerfis(id); }
    catch (e) { $('#r-erro').textContent = e.message; $('#r-guardar').disabled = false; }
  };
  let guardado = ''; try { guardado = localStorage.getItem('volktra-perfil-roteiro') || ''; } catch {}
  carregarPerfis(guardado).then(() => aplicarPadroes(perfis.find((x) => x.id === $('#r-perfil').value)));

  btn.onclick = gerar;
  $('#r-outra').onclick = gerar;
  $('#r-copiar').onclick = async () => {
    const txt = $('#r-saida').value;
    try { await navigator.clipboard.writeText(txt); } catch { $('#r-saida').select(); document.execCommand('copy'); }
    $('#r-copiar').textContent = 'Copiado ✓'; setTimeout(() => { $('#r-copiar').textContent = 'Copiar texto'; }, 1600);
  };
  return {};
})();

