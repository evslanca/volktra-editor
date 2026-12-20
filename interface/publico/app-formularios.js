/* ================= formulário: EDITAR NOVO VÍDEO ================= */
const N = (() => {
  const form = $('#tela-novo .formulario');
  let formato = null, leg = null;
  const validar = () => { botao(); leg?.desenhar(); };
  let rc = null; // recorte de área (logo abaixo)
  let wc = null; // webcam por cima (criada logo abaixo)
  const ori = ligarOrientacao($('#n-orientacao'), $('#n-plataformas'), () => { videos?.desenhar(); rc?.aoMudarOrientacao(); wc?.desenhar(); validar(); });
  const videos = criarListaVideos($('#n-soltar-video'), $('#n-lista-videos'), { aoMudar: () => { validar(); rc?.carregar(); wc?.desenhar(); }, orientacao: () => ori.valor });
  wc = criarWebcam($('#n-webcam'), { orientacao: () => ori.valor, video: () => videos.itens[0] });
  leg = criarLegenda($('#n-legenda'), { orientacao: () => ori.valor, video: () => videos.itens[0] });

  // ---------- recortar uma área do vídeo (pedido.recorte → edicao.json "recorte" + "encaixe"; o editar.mjs corta antes de tudo) ----------
  rc = (() => {
    const quadro = $('#n-quadro'), marcar = $('#n-marcar'), el = $('#n-ret'), cv = $('#n-previa'), pc = cv.getContext('2d');
    const r = { x: 0.3, y: 0.1, w: 0.4, h: 0.8 };
    const usar = () => $('#n-recorte-usar').checked;
    const saida = () => (ori.valor === 'horizontal' ? 16 / 9 : 9 / 16);
    const prop = () => { const v = valorUnico($('#n-recorte-prop')); return v === 'livre' ? null : v === 'saida' ? saida() : +v; };
    const VW = () => quadro.videoWidth || 16, VH = () => quadro.videoHeight || 9;
    // ajusta a altura à proporção escolhida (em pixels do vídeo), mantendo o centro e dentro do quadro
    function travar(manterCentro = true) {
      const p = prop(); if (!p) return;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      r.h = (r.w * VW()) / (VH() * p);
      if (r.h > 1) { r.h = 1; r.w = (r.h * VH() * p) / VW(); }
      if (r.w > 1) { r.w = 1; r.h = (r.w * VW()) / (VH() * p); }
      if (manterCentro) { r.x = cx - r.w / 2; r.y = cy - r.h / 2; }
      r.x = Math.min(1 - r.w, Math.max(0, r.x)); r.y = Math.min(1 - r.h, Math.max(0, r.y));
    }
    function posicionar() {
      Object.assign(el.style, { left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
      desenhar();
    }
    function desenhar() {
      const h = ori.valor === 'horizontal'; cv.width = h ? 480 : 270; cv.height = h ? 270 : 480;
      const W = cv.width, H = cv.height;
      pc.fillStyle = '#050605'; pc.fillRect(0, 0, W, H);
      if (!quadro.videoWidth) { pc.fillStyle = '#5c675d'; pc.font = '600 13px Segoe UI'; pc.textAlign = 'center'; pc.fillText('Anexe o vídeo', W / 2, H / 2); return; }
      const sx = r.x * VW(), sy = r.y * VH(), sw = r.w * VW(), sh = r.h * VH();
      if (valorUnico($('#n-recorte-encaixe')) === 'fundo-borrado') {
        const k = Math.max(W / sw, H / sh); pc.filter = 'blur(8px) brightness(.85)';
        pc.drawImage(quadro, sx, sy, sw, sh, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); pc.filter = 'none';
        const k2 = Math.min(W / sw, H / sh); pc.drawImage(quadro, sx, sy, sw, sh, (W - sw * k2) / 2, (H - sh * k2) / 2, sw * k2, sh * k2);
      } else {
        const k = Math.max(W / sw, H / sh), cw = W / k, ch = H / k;
        pc.drawImage(quadro, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, W, H);
      }
      // legenda de mentira, só para ter noção de onde ela fica
      pc.font = `900 ${Math.round(H * 0.045)}px "Arial Black", sans-serif`; pc.textAlign = 'center'; pc.lineWidth = 4; pc.strokeStyle = '#000';
      const ly = H * (h ? 0.8 : 0.75); pc.strokeText('LEGENDA AQUI', W / 2, ly); pc.fillStyle = '#fff'; pc.fillText('LEGENDA AQUI', W / 2, ly);
    }
    function carregar() {
      const src = videos.itens[0]?.url || null;
      $('#n-sem-video').classList.toggle('escondido', !!src);
      if (!src) { quadro.removeAttribute('src'); delete quadro.dataset.src; desenhar(); return; }
      if (quadro.dataset.src === src) return;
      quadro.dataset.src = src; quadro.src = src;
    }
    quadro.addEventListener('loadedmetadata', () => {
      marcar.style.aspectRatio = `${VW()} / ${VH()}`;
      // vídeo em pé: limita pela altura (senão a área de marcar fica maior que a tela)
      Object.assign(marcar.style, VH() > VW() ? { height: 'min(68vh, 640px)', width: 'auto', maxWidth: '100%', margin: '0 auto' } : { height: '', width: '', maxWidth: '', margin: '' });
      $('#n-quadro-t').max = quadro.duration || 1;
      quadro.currentTime = Math.min((quadro.duration || 1) * 0.2, 600);
      travar(); posicionar();
    });
    quadro.addEventListener('seeked', desenhar);
    $('#n-quadro-t').addEventListener('input', () => { quadro.currentTime = +$('#n-quadro-t').value; });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const caixa = marcar.getBoundingClientRect(), ini = { ...r }, x0 = e.clientX, y0 = e.clientY, canto = e.target.tagName === 'I';
      const mover = (ev) => {
        const dx = (ev.clientX - x0) / caixa.width, dy = (ev.clientY - y0) / caixa.height;
        if (canto) {
          r.w = Math.min(1 - r.x, Math.max(0.05, ini.w + dx)); r.h = Math.min(1 - r.y, Math.max(0.05, ini.h + dy));
          const p = prop(); if (p) { r.h = (r.w * VW()) / (VH() * p); if (r.y + r.h > 1) { r.h = 1 - r.y; r.w = (r.h * VH() * p) / VW(); } }
        } else { r.x = Math.min(1 - r.w, Math.max(0, ini.x + dx)); r.y = Math.min(1 - r.h, Math.max(0, ini.y + dy)); }
        posicionar();
      };
      const soltar = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', soltar); };
      el.addEventListener('pointermove', mover); el.addEventListener('pointerup', soltar);
    });
    $('#n-recorte-usar').addEventListener('change', () => { $('#n-recorte-editor').classList.toggle('escondido', !usar()); carregar(); posicionar(); });
    $$('#n-recorte-prop .chip').forEach((c) => c.addEventListener('click', () => setTimeout(() => { travar(); posicionar(); })));
    $$('#n-recorte-encaixe .chip').forEach((c) => c.addEventListener('click', () => setTimeout(desenhar)));
    return {
      carregar, aoMudarOrientacao() { travar(); posicionar(); },
      valor: () => (usar() && quadro.videoWidth ? { x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4), encaixe: valorUnico($('#n-recorte-encaixe')) || 'cortar' } : null),
      limpar() { $('#n-recorte-usar').checked = false; $('#n-recorte-editor').classList.add('escondido'); escolherUnico($('#n-recorte-prop'), 'saida'); escolherUnico($('#n-recorte-encaixe'), 'cortar'); Object.assign(r, { x: 0.3, y: 0.1, w: 0.4, h: 0.8 }); carregar(); },
    };
  })();
  const narr = criarNarracao($('#n-soltar-audio'), $('#n-lista-audio'), validar);
  previaPasta($('#n-titulo'), $('#n-pasta'), validar);
  $('#n-roteiro').oninput = validar;
  ligarOpcoes($('#n-formato'), v => {
    formato = v;
    const comNarr = v === 'video-narracao';
    $('#n-bloco-narracao').classList.toggle('escondido', !comNarr);
    $('#n-bloco-enxugar').classList.toggle('escondido', v !== 'somente-video');
    $('#n-num-legenda').textContent = comNarr ? '6' : '5';
    $('#n-num-roteiro').textContent = comNarr ? '7' : '6';
    { const g = $('#n-musica'), m = $('#n-modelo .chip.sel')?.dataset.musica; escolherUnico(g, m && $(`.chip[data-v="${CSS.escape(m)}"]`, g) ? m : comNarr && $('.chip[data-v="tensao"]', g) ? 'tensao' : ''); } // padrão aprovado (ou a do modelo)
    validar();
  });
  function faltando() {
    if (!slug($('#n-titulo').value)) return 'Dê um nome para o vídeo.';
    if (!formato) return 'Escolha o formato da edição.';
    if (!videos.itens.length) return 'Anexe pelo menos um vídeo.';
    if (formato === 'video-narracao' && !narr.item) return 'Anexe a narração.';
    if (!$('#n-roteiro').value.trim()) return 'Escreva o roteiro.';
    return null;
  }
  const botao = prepararBotao(form, faltando);
  $('.enviar', form).onclick = () => {
    const f = faltando(); if (f) return void ($('.erro-msg', form).textContent = f);
    enviarPedido(form, {
      titulo: $('#n-titulo').value.trim(), formato, orientacao: ori.valor, roteiro: $('#n-roteiro').value,
      musica: valorUnico($('#n-musica')) || null, plataformas: valoresMulti($('#n-plataformas')), perfil: $('#n-perfil')?.value || 'livre', modelo: valorUnico($('#n-modelo')) || undefined,
      legenda: leg.valor(),
      enxugar: formato === 'somente-video' ? valorUnico($('#n-enxugar')) || 'nao' : undefined,
      recorte: rc.valor() || undefined,
      fundoNovo: valorUnico($('#n-fundo')) || valorUnico($('#n-rosto')) ? { tipo: valorUnico($('#n-fundo')) || false, rosto: valorUnico($('#n-rosto')) || false } : undefined,
      webcam: wc.valor(),
    }, videos.itens, formato === 'video-narracao' ? narr.item : null, [], [], wc.item);
  };
  return {
    limpar() {
      formato = null; videos.limpar(); narr.limpar();
      $('#n-titulo').value = ''; $('#n-roteiro').value = ''; $('#n-titulo').dispatchEvent(new Event('input'));
      $$('#n-formato .opcao, #n-plataformas .chip').forEach(o => o.classList.remove('sel'));
      $('#n-bloco-narracao').classList.add('escondido'); $('#n-num-legenda').textContent = '5'; $('#n-num-roteiro').textContent = '6';
      ori.escolher('vertical'); leg.limpar(); rc.limpar(); wc.limpar(); escolherUnico($('#n-fundo'), ''); escolherUnico($('#n-rosto'), '');
      escolherUnico($('#n-musica'), ''); escolherUnico($('#n-modelo'), ''); $('#n-modelo-desc').classList.add('escondido'); escolherUnico($('#n-enxugar'), 'nao'); $('#n-bloco-enxugar').classList.add('escondido'); validar();
    },
  };
})();

/* ================= formulário: VÍDEO TUTORIAL ================= */
const T = (() => {
  const form = $('#tela-tutorial .formulario');
  let fala = null, leg = null;
  const validar = () => { botao(); leg?.desenhar(); };
  const ori = ligarOrientacao($('#t-orientacao'), $('#t-plataformas'), () => validar());
  const videos = criarListaVideos($('#t-soltar-video'), $('#t-lista-videos'), { tutorial: true, aoMudar: () => { validar(); wc?.desenhar(); } });
  const wc = criarWebcam($('#t-webcam'), { orientacao: () => ori.valor, video: () => videos.itens[0] });
  leg = criarLegenda($('#t-legenda'), { orientacao: () => ori.valor, video: () => videos.itens[0], tutorial: true });
  const narr = criarNarracao($('#t-soltar-audio'), $('#t-lista-audio'), validar);
  previaPasta($('#t-titulo'), $('#t-pasta'), validar);
  $('#t-roteiro').oninput = validar;
  ligarOpcoes($('#t-fala'), v => {
    fala = v;
    $('#t-bloco-narracao').classList.toggle('escondido', v !== 'narracao');
    $('#t-bloco-legenda').classList.toggle('escondido', v === 'nenhuma');
    validar();
  });

  // lista de passos
  const passos = $('#t-passos');
  function addPasso(txt = '', foco = false, depois = null) {
    const el = document.createElement('div');
    el.className = 'passo';
    el.innerHTML = `<span class="num"></span><input class="campo" maxlength="70" placeholder="Ex.: Clique em “Clonar voz”"><button class="remover" title="Remover passo">✕</button>`;
    const inp = $('input', el);
    inp.value = txt;
    inp.oninput = validar;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addPasso('', true, el); } };
    $('.remover', el).onclick = () => { el.remove(); if (!passos.children.length) addPasso(); numerar(); validar(); };
    if (depois) depois.after(el); else passos.append(el);
    numerar();
    if (foco) inp.focus();
  }
  function numerar() { $$('.passo .num', passos).forEach((n, i) => n.textContent = i + 1); }
  $('#t-add-passo').onclick = () => addPasso('', true);
  for (let i = 0; i < 3; i++) addPasso();
  const listaPassos = () => $$('input', passos).map(i => i.value.trim()).filter(Boolean);

  function faltando() {
    if (!slug($('#t-titulo').value)) return 'Dê um título para o tutorial.';
    if (!videos.itens.length) return 'Anexe pelo menos uma gravação de tela.';
    if (!fala) return 'Diga de onde sai a fala do tutorial.';
    if (fala === 'narracao' && !narr.item) return 'Anexe a narração.';
    if (!listaPassos().length && !$('#t-roteiro').value.trim()) return 'Escreva os passos ou o roteiro.';
    return null;
  }
  const botao = prepararBotao(form, faltando);
  $('.enviar', form).onclick = () => {
    const f = faltando(); if (f) return void ($('.erro-msg', form).textContent = f);
    enviarPedido(form, {
      titulo: $('#t-titulo').value.trim(), formato: 'tutorial', orientacao: ori.valor, roteiro: $('#t-roteiro').value,
      passos: listaPassos(), fala, efeitos: valoresMulti($('#t-efeitos')), chamadaFinal: $('#t-chamada').value.trim(),
      musica: valorUnico($('#t-musica')) || null, plataformas: valoresMulti($('#t-plataformas')), perfil: $('#t-perfil')?.value || 'livre',
      legenda: fala === 'nenhuma' ? { ativa: false } : leg.valor(),
      webcam: wc.valor(),
    }, videos.itens, fala === 'narracao' ? narr.item : null, [], [], wc.item);
  };
  return {
    limpar() {
      fala = null; videos.limpar(); narr.limpar(); wc.limpar();
      $('#t-titulo').value = ''; $('#t-roteiro').value = ''; $('#t-titulo').dispatchEvent(new Event('input'));
      $('#t-chamada').value = '';
      passos.innerHTML = ''; for (let i = 0; i < 3; i++) addPasso();
      $$('#t-fala .opcao, #t-plataformas .chip').forEach(o => o.classList.remove('sel'));
      $$('#t-efeitos .chip').forEach(c => c.classList.add('sel'));
      $('#t-bloco-narracao').classList.add('escondido'); $('#t-bloco-legenda').classList.add('escondido');
      ori.escolher('vertical'); leg.limpar();
      escolherUnico($('#t-musica'), 'alegre'); validar();
    },
  };
})();
/* ================= aba TRANSIÇÕES: galeria com prévia de cada uma (motor\amostras-transicoes.mjs gera os .mp4) ================= */
const TR = (() => {
  let escolhida = '';
  const grade = () => $('#tr-grade');
  function desenhar(lista) {
    const itens = [['', { nome: 'Do estilo', desc: 'Usa a transição que combina com o estilo de edição escolhido (recomendado).' }], ...Object.entries(lista)];
    grade().innerHTML = itens.map(([id, x]) => `
      <div class="tr-card ${id === escolhida ? 'sel' : ''}" data-t="${esc(id)}">
        <div class="tela-tr">${id && id !== 'misturar' ? `<video src="/transicoes/${esc(id)}.mp4" muted loop playsinline autoplay preload="metadata"></video>` : `<span>${id === 'misturar' ? 'uma diferente<br>a cada troca' : 'a do estilo<br>escolhido'}</span>`}</div>
        <b>${esc(x.nome)}</b><p>${esc(x.desc)}</p>
        <button class="botao ${id === escolhida ? '' : 'fantasma'}">${id === escolhida ? '✓ Escolhida' : 'Usar'}</button>
      </div>`).join('');
    $$('.tr-card', grade()).forEach(c => $('.botao', c).onclick = () => { escolhida = c.dataset.t; desenhar(lista); AN.usarTransicao(escolhida); irPara('animado'); });
    TR.lista = lista;
  }
  return { desenhar, marcar(id) { escolhida = id; if (TR.lista) desenhar(TR.lista); } };
})();

/* ================= formulário: VÍDEO ANIMADO (feito do zero) ================= */
const AN = (() => {
  const form = $('#tela-animado .formulario');
  let fala = 'nenhuma', visual = 'volktra', estilo = 'padrao', transicao = '', TRANSICOES = {}, PALETAS = {}, leg = null;
  const validar = () => { botao(); leg?.desenhar(); };
  let wc = null; // webcam por cima
  const ori = ligarOrientacao($('#a-orientacao'), $('#a-plataformas'), () => { validar(); wc?.desenhar(); });
  wc = criarWebcam($('#a-webcam'), { orientacao: () => ori.valor });
  const narr = criarNarracao($('#a-soltar-audio'), $('#a-lista-audio'), validar);
  leg = criarLegenda($('#a-legenda'), { orientacao: () => ori.valor, video: () => null });
  previaPasta($('#a-titulo'), $('#a-pasta'), validar);
  $('#a-roteiro').oninput = validar;
  ligarOpcoes($('#a-fala'), v => { fala = v; $('#a-bloco-narracao').classList.toggle('escondido', v !== 'narracao'); validar(); });

  // paletas (vêm do motor\visuais.mjs)
  async function carregarPaletas() {
    let estilosMotor = {}, excluidos = [];
    try { const d = await (await fetch('/api/visuais')).json(); PALETAS = d.paletas; visual = d.padrao; TRANSICOES = d.transicoes || {}; estilosMotor = d.estilos || {}; excluidos = d.excluidos || []; } catch { PALETAS = {}; }
    desenharPaletas(); desenharTransicoes(); TR.desenhar(TRANSICOES);
    adicionarEstilos(estilosMotor, excluidos);
    marcarMusica($('#a-musica'), MUSICA_DO_ESTILO[estilo] || ''); // a música do estilo marcado (padrão: Explicativo)
  }
  // estilos novos do motor (ex.: criados no "Importar biblioteca" ou clonados da área YouTube) que ainda não têm cartão nesta tela.
  // Roda ao abrir o programa e toda vez que a tela do Vídeo animado é aberta (o estilo pode ter sido criado com o programa aberto).
  async function atualizarEstilos() {
    try { const d = await (await fetch('/api/visuais')).json(); adicionarEstilos(d.estilos || {}, d.excluidos || []); } catch {}
  }
  // excluidos = estilos que o usuário excluiu em Estilos de vídeo: o cartão fica escondido (não é apagado: a biblioteca usa a miniatura dele)
  function adicionarEstilos(estilosMotor, excluidos = []) {
    for (const [id, x] of Object.entries(estilosMotor)) {
      MUSICA_DO_ESTILO[id] = x.musica || ''; // a música padrão de cada estilo vem do motor\visuais.mjs
      if (id === 'padrao') MUSICA_DO_ESTILO.livre = x.musica || '';
      if ($(`#a-estilo .estilo-op[data-e="${CSS.escape(id)}"]`)) continue;
      const b = document.createElement('button');
      b.className = 'estilo-op'; b.dataset.e = id;
      b.innerHTML = `<div class="mini m-foto"><img src="/estilos/${encodeURIComponent(id)}.jpg" alt="" onerror="this.remove()"></div><b>${esc(x.nome || id)}</b><span>${esc(x.desc || '')}</span>`;
      b.onclick = () => clicarEstilo(id);
      $('#a-estilo').append(b);
    }
    $$('#a-estilo .estilo-op').forEach(b => b.classList.toggle('escondido', excluidos.includes(b.dataset.e) || (b.dataset.e !== 'livre' && !estilosMotor[b.dataset.e])));
    if (excluidos.includes(estilo)) escolherEstilo('padrao');
  }
  function desenharPaletas() {
    $('#a-visual').innerHTML = Object.entries(PALETAS).map(([id, p]) => `
      <button class="paleta ${id === visual ? 'sel' : ''}" data-p="${esc(id)}">
        <div class="amostra" style="background:linear-gradient(${p.fundo[0]}, ${p.fundo[1]}); --a2:${p.acento}">
          <b style="color:${p.texto}">TEXTO <span style="color:${p.acento}">DESTAQUE</span></b>
          <i style="background:${p.card}"></i>
        </div>
        <small>${esc(p.nome)}</small>
      </button>`).join('');
    $$('#a-visual .paleta').forEach(b => b.onclick = () => { visual = b.dataset.p; desenharPaletas(); });
  }
  carregarPaletas();
  // estilo de edição: o Explicativo usa as cores escolhidas; Cinético e Pixel Pop trazem cores próprias
  // música padrão de cada estilo (vem do motor\visuais.mjs em adicionarEstilos; 'livre' usa a do Explicativo)
  const MUSICA_DO_ESTILO = {};
  const marcarMusica = (g, v) => { if (!v || $(`.chip[data-v="${CSS.escape(v)}"]`, g)) { escolherUnico(g, v); delete g.dataset.quer; } else { escolherUnico(g, ''); g.dataset.quer = v; } };
  // 'livre' = sem estilo fixo: o vídeo segue o que o usuário descreve no roteiro (usa as cores escolhidas)
  function escolherEstilo(e) {
    estilo = e;
    $$('#a-estilo .estilo-op').forEach(b => b.classList.toggle('sel', b.dataset.e === e));
    $('#a-bloco-cores').classList.toggle('escondido', e !== 'padrao' && e !== 'livre');
    $('#a-livre-aviso').classList.toggle('escondido', e !== 'livre');
    marcarMusica($('#a-musica'), MUSICA_DO_ESTILO[e] || '');
    desenharTransicoes();
  }
  // clicar de novo no estilo marcado = tira a escolha (fica Livre)
  const clicarEstilo = (id) => escolherEstilo(id === estilo && id !== 'livre' ? 'livre' : id);
  $$('#a-estilo .estilo-op').forEach(b => b.onclick = () => clicarEstilo(b.dataset.e));
  // transição: '' = a do estilo
  function desenharTransicoes() {
    const g = $('#a-transicao');
    g.innerHTML = `<button class="chip ${!transicao ? 'sel' : ''}" data-v="" title="${estilo === 'livre' ? 'O agente escolhe (ou usa as que você pedir no roteiro)' : 'A transição que combina com o estilo'}">${estilo === 'livre' ? 'Automática' : 'Do estilo'}</button>` +
      Object.entries(TRANSICOES).map(([id, x]) => `<button class="chip ${transicao === id ? 'sel' : ''}" data-v="${esc(id)}" title="${esc(x.desc)}">${esc(x.nome)}</button>`).join('');
    $$('.chip', g).forEach(c => c.onclick = () => { transicao = c.dataset.v; desenharTransicoes(); TR.marcar(transicao); });
  }
  $('#a-ver-tr').onclick = () => irPara('transicoes');
  // fontes das prévias (da biblioteca)
  const varFonte = (v, arq) => document.documentElement.style.setProperty(v, `'${familiaCss(arq)}'`);
  varFonte('--fonte-anton', 'anton-400.ttf'); varFonte('--fonte-poppins', 'poppins-500.ttf');
  varFonte('--fonte-oswald', 'oswald-700.ttf'); varFonte('--fonte-marker', 'permanent-marker-400.ttf'); varFonte('--fonte-russo', 'russo-one-400.ttf');
  varFonte('--fonte-pixel', 'press-start-2p-400.ttf'); varFonte('--fonte-pixel-texto', 'pixelify-sans-700.ttf');

  // personagem/apresentador: poses (PNG)
  const poses = [];
  ligarSoltar($('#a-soltar-ap'), ehImagem, true, arqs => {
    for (const f of arqs) { if (poses.some(m => m.arquivo.name === f.name)) continue; poses.push({ arquivo: f, url: URL.createObjectURL(f) }); }
    desenharPoses();
  });
  function desenharPoses() {
    const alvo = $('#a-lista-ap'); alvo.innerHTML = '';
    poses.forEach((it, i) => {
      const el = document.createElement('div'); el.className = 'arquivo imagem';
      el.innerHTML = `<div class="miniatura"><img src="${it.url}" alt=""></div><div class="arq-info"><div class="arq-nome">${esc(it.arquivo.name)}</div><div class="arq-meta">pose “${esc(it.arquivo.name.replace(/\.[^.]+$/, ''))}” · ${tamanho(it.arquivo.size)}</div><div class="barra escondido"><i></i></div></div><button class="remover" title="Remover">✕</button>`;
      $('.remover', el).onclick = () => { URL.revokeObjectURL(it.url); poses.splice(i, 1); desenharPoses(); };
      it.barra = $('.barra', el); alvo.append(el);
    });
  }

  // materiais de apoio (imagens)
  const materiais = [];
  ligarSoltar($('#a-soltar-material'), ehImagem, true, arqs => {
    for (const f of arqs) {
      if (materiais.some(m => m.arquivo.name === f.name)) continue;
      const item = { arquivo: f, url: URL.createObjectURL(f), meta: null };
      materiais.push(item);
      const im = new Image();
      im.onload = () => { item.meta = { w: im.naturalWidth, h: im.naturalHeight }; desenharMateriais(); };
      im.src = item.url;
    }
    desenharMateriais(); validar();
  });
  function desenharMateriais() {
    const alvo = $('#a-lista-material'); alvo.innerHTML = '';
    materiais.forEach((it, i) => {
      const m = it.meta, aviso = m && Math.max(m.w, m.h) < 500 && !/\.svg$/i.test(it.arquivo.name) ? `<div class="aviso">⚠ Imagem pequena (${m.w}×${m.h}) — pode ficar borrada se aparecer grande.</div>` : '';
      const el = document.createElement('div');
      el.className = 'arquivo imagem';
      el.innerHTML = `
        <div class="miniatura"><img src="${it.url}" alt=""></div>
        <div class="arq-info">
          <div class="arq-nome">${esc(it.arquivo.name)}</div>
          <div class="arq-meta">${m ? `${m.w}×${m.h} · ` : ''}${tamanho(it.arquivo.size)}</div>
          ${aviso}
          <div class="barra escondido"><i></i></div>
        </div>
        <button class="remover" title="Remover">✕</button>`;
      $('.remover', el).onclick = () => { URL.revokeObjectURL(it.url); materiais.splice(i, 1); desenharMateriais(); validar(); };
      it.barra = $('.barra', el);
      alvo.append(el);
    });
  }

  function faltando() {
    if (!slug($('#a-titulo').value)) return 'Dê um nome para o vídeo.';
    if (!$('#a-roteiro').value.trim()) return 'Escreva o roteiro (ou pelo menos o assunto).';
    if (fala === 'narracao' && !narr.item) return 'Anexe a narração (ou escolha "Sem voz").';
    return null;
  }
  const botao = prepararBotao(form, faltando);
  $('.enviar', form).onclick = () => {
    const f = faltando(); if (f) return void ($('.erro-msg', form).textContent = f);
    enviarPedido(form, {
      titulo: $('#a-titulo').value.trim(), formato: 'animado', orientacao: ori.valor, roteiro: $('#a-roteiro').value,
      fala, estilo, transicao: transicao || null, visual: estilo === 'padrao' || estilo === 'livre' ? visual : null, duracao: valorUnico($('#a-duracao')) || 'auto', chamadaFinal: $('#a-chamada').value.trim(),
      musica: valorUnico($('#a-musica')) || null, plataformas: valoresMulti($('#a-plataformas')), perfil: $('#a-perfil')?.value || 'livre', tresD: valorUnico($('#a-tres')) || 'auto',
      legenda: fala === 'narracao' ? leg.valor() : { ativa: false },
      webcam: wc.valor(),
    }, [], fala === 'narracao' ? narr.item : null, materiais, poses, wc.item);
  };
  return {
    atualizarEstilos,
    async usarEstilo(id) { await atualizarEstilos(); escolherEstilo(id); $('#a-estilo')?.closest('.bloco')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    usarTransicao(id) { transicao = id; desenharTransicoes(); },
    // perfil de canal (perfis.js): estilo/paleta/transição do canal; sem estilo no perfil = Livre
    aplicarPerfil(v) {
      if (!v) { escolherEstilo('padrao'); transicao = ''; desenharTransicoes(); return; }
      escolherEstilo(v.estilo || 'livre');
      if (v.visual && PALETAS[v.visual]) { visual = v.visual; desenharPaletas(); }
      transicao = v.transicao || ''; desenharTransicoes();
    },
    limpar() {
      transicao = ''; desenharTransicoes(); TR.marcar(''); wc.limpar();
      narr.limpar(); materiais.forEach(m => URL.revokeObjectURL(m.url)); materiais.length = 0; desenharMateriais();
      poses.forEach(m => URL.revokeObjectURL(m.url)); poses.length = 0; desenharPoses(); escolherEstilo('padrao');
      $('#a-titulo').value = ''; $('#a-roteiro').value = ''; $('#a-titulo').dispatchEvent(new Event('input'));
      $('#a-chamada').value = '';
      fala = 'nenhuma'; $$('#a-fala .opcao').forEach(o => o.classList.toggle('sel', o.dataset.v === 'nenhuma'));
      $('#a-bloco-narracao').classList.add('escondido');
      $$('#a-plataformas .chip').forEach(o => o.classList.remove('sel'));
      ori.escolher('vertical'); leg.limpar();
      escolherUnico($('#a-duracao'), 'auto'); validar();
    },
  };
})();
function limparTudo() { N.limpar(); T.limpar(); AN.limpar(); if (typeof CT !== 'undefined') CT.limpar(); if (typeof KR !== 'undefined') KR.limpar(); }

