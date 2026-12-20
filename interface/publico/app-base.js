// VolktraEditor — aplicativo principal da interface (telas, formulários, edição)
let RAIZ_TXT = ''; // pasta principal (vem do servidor, termina com a barra)
let PROJ_TXT = ''; // onde ficam os vídeos e as narrações (pasta projetos da pasta principal)
const $ = (s, raiz = document) => raiz.querySelector(s);
const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];

function slug(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
const tamanho = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB';
const tempo = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '–';
// aviso próprio (sem alert do navegador): faixa curta no rodapé, some sozinha
window.aviso = (texto) => {
  document.querySelector('.aviso-flutuante')?.remove();
  const d = document.createElement('div');
  d.className = 'aviso-flutuante'; d.textContent = String(texto); d.setAttribute('role', 'status');
  document.body.appendChild(d);
  setTimeout(() => d.classList.add('sai'), 4200);
  setTimeout(() => d.remove(), 4600);
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ehVideo = f => f.type.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(f.name);
const ehAudio = f => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(f.name);
const ehFonte = f => /\.(ttf|otf)$/i.test(f.name);
const ehImagem = f => /\.(png|jpe?g|webp|svg|gif)$/i.test(f.name);

/* ---------- navegação ---------- */
$$('.menu-item[data-tela], .barra-inferior [data-tela]').forEach(b => b.onclick = () => { irPara(b.dataset.tela); document.body.classList.remove('menu-aberto'); });
$('#hamburguer')?.addEventListener('click', () => {
  const aberto = document.body.classList.toggle('menu-aberto');
  $('#hamburguer').setAttribute('aria-expanded', String(aberto));
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.body.classList.remove('menu-aberto');
  // fecha o modal aberto por cima (os com Esc próprio ficam de fora)
  const abertos = $$('.modal:not(.escondido)').filter(m => !['m-roteiro', 'm-perfil-roteiro', 'm-previa'].includes(m.id));
  const modal = abertos[abertos.length - 1];
  if (modal) (modal.querySelector('[id$="-fechar"], .fechar') || { click: () => modal.classList.add('escondido') }).click();
});
function irPara(tela) {
  $$('.menu-item[data-tela], .barra-inferior [data-tela]').forEach(b => {
    const ativo = b.dataset.tela === tela;
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $$('.tela').forEach(t => t.classList.toggle('ativa', t.id === 'tela-' + tela));
  if (tela === 'lista') { reiniciarEntrada($('#grade')); carregarLista(); }
  if (tela === 'voz') V.carregarVozes();
  if (tela === 'sons' && typeof SN !== 'undefined') SN.abrir(); else if (typeof SN !== 'undefined') SN.parar();
  if (tela === 'biblioteca') { reiniciarEntrada($('#b-grade')); B.carregar(); }
  if (tela === 'estilos') { reiniciarEntrada($('#eb-grade')); EB.carregar(); }
  if (tela === 'animado' && typeof AN !== 'undefined') AN.atualizarEstilos?.();
  if (tela === 'youtube') YT.abrir();
  if (tela === 'midia' && typeof BM !== 'undefined') BM.abrir();
  if (tela === 'cenasusuario' && typeof CU !== 'undefined') CU.abrir(); else if (typeof CU !== 'undefined') CU.parar();
  // telas de interface\publico\ferramentas.js
  if (tela === 'thumb' && typeof TH !== 'undefined') TH.abrir();
  if (tela === 'gravar' && typeof GR !== 'undefined') GR.abrir();
  if (tela === 'carrossel' && typeof KR !== 'undefined') KR.abrir();
  if (tela === 'cortesanim' && typeof CA !== 'undefined') CA.abrir();
  if (tela === 'marca' && typeof MK !== 'undefined') MK.abrir();
  if (tela === 'atualizacao' && typeof AT !== 'undefined') AT.abrir(); else if (typeof AT !== 'undefined') AT.parar();
  if (tela === 'perfis' && typeof PF !== 'undefined') PF.abrir();
  $('main').scrollTo(0, 0);
}

/* ---------- área de soltar arquivos ---------- */
function ligarSoltar(zona, aceita, multiplo, aoReceber) {
  const entrada = document.createElement('input');
  entrada.type = 'file'; entrada.hidden = true; entrada.multiple = multiplo;
  entrada.accept = aceita === ehVideo ? 'video/*,.mkv,.mov' : aceita === ehFonte ? '.ttf,.otf' : aceita === ehImagem ? 'image/*,.svg' : 'audio/*';
  zona.after(entrada);
  zona.onclick = () => entrada.click();
  entrada.onchange = () => { aoReceber([...entrada.files].filter(aceita)); entrada.value = ''; };
  zona.ondragover = e => { e.preventDefault(); zona.classList.add('por-cima'); };
  zona.ondragleave = () => zona.classList.remove('por-cima');
  zona.ondrop = e => { e.preventDefault(); zona.classList.remove('por-cima'); aoReceber([...e.dataTransfer.files].filter(aceita)); };
}

/* lista de vídeos anexados (com miniatura, avisos e ordem) */
function criarListaVideos(zona, alvo, { tutorial = false, semAvisos = false, aoMudar, orientacao = () => 'vertical' }) {
  const itens = [];
  const lista = { itens, desenhar, limpar() { itens.forEach(v => URL.revokeObjectURL(v.url)); itens.length = 0; desenhar(); } };
  ligarSoltar(zona, ehVideo, true, arqs => {
    for (const f of arqs) {
      if (itens.some(v => v.arquivo.name === f.name && v.arquivo.size === f.size)) continue;
      const item = { arquivo: f, url: URL.createObjectURL(f), meta: null };
      itens.push(item);
      const v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true; v.src = item.url;
      v.onloadedmetadata = () => { item.meta = { w: v.videoWidth, h: v.videoHeight, dur: v.duration }; desenhar(); aoMudar(); };
      v.onerror = () => { item.meta = { erro: true }; desenhar(); };
    }
    desenhar(); aoMudar();
  });
  function avisos(m) {
    if (!m) return [];
    if (m.erro) return ['O navegador não conseguiu ler este vídeo (o motor ainda pode conseguir).'];
    if (semAvisos) return [];
    const a = [];
    if (tutorial) {
      if (Math.max(m.w, m.h) < 1280) a.push(`Resolução baixa (${m.w}×${m.h}) — no zoom o texto da tela pode ficar borrado. Grave em 1080p se puder.`);
    } else {
      const deitada = orientacao() === 'horizontal';
      if (Math.min(m.w, m.h) < 720) a.push(`Baixa resolução (${m.w}×${m.h}) — pode ficar borrado em ${deitada ? '1920×1080' : '1080×1920'}.`);
      if (!deitada && m.w >= m.h) a.push('Vídeo horizontal/quadrado — vai inteiro no meio da tela 9:16, com fundo borrado (ou cortado, se você pedir no roteiro).');
      if (deitada && m.h >= m.w) a.push('Vídeo em pé/quadrado — vai inteiro no meio da tela 16:9, com fundo borrado nas laterais.');
    }
    return a;
  }
  function desenhar() {
    alvo.innerHTML = '';
    itens.forEach((it, i) => {
      const m = it.meta;
      const meta = !m ? 'lendo…' : m.erro ? tamanho(it.arquivo.size) : `${m.w}×${m.h} · ${tempo(m.dur)} · ${tamanho(it.arquivo.size)}`;
      const deitado = m && !m.erro && m.w > m.h;
      const el = document.createElement('div');
      el.className = 'arquivo';
      el.innerHTML = `
        ${itens.length > 1 ? `<span class="ordem">${i + 1}</span>` : ''}
        <div class="miniatura ${deitado ? 'deitada' : ''}"><video src="${it.url}#t=0.5" muted preload="metadata"></video></div>
        <div class="arq-info">
          <div class="arq-nome">${esc(it.arquivo.name)}</div>
          <div class="arq-meta">${meta}</div>
          ${avisos(m).map(a => `<div class="aviso">⚠ ${a}</div>`).join('')}
          <div class="barra escondido"><i></i></div>
        </div>
        ${itens.length > 1 ? `<button class="mover" title="Subir" ${i === 0 ? 'disabled' : ''} data-a="sobe">↑</button>
        <button class="mover" title="Descer" ${i === itens.length - 1 ? 'disabled' : ''} data-a="desce">↓</button>` : ''}
        <button class="remover" title="Remover" data-a="tira">✕</button>`;
      el.onclick = e => {
        const a = e.target.dataset?.a; if (!a) return;
        if (a === 'tira') { URL.revokeObjectURL(it.url); itens.splice(i, 1); }
        if (a === 'sobe') [itens[i - 1], itens[i]] = [itens[i], itens[i - 1]];
        if (a === 'desce') [itens[i + 1], itens[i]] = [itens[i], itens[i + 1]];
        desenhar(); aoMudar();
      };
      it.barra = $('.barra', el);
      alvo.append(el);
    });
  }
  return lista;
}

/* narração (um arquivo só) */
function criarNarracao(zona, alvo, aoMudar) {
  const n = { item: null, desenhar, limpar() { n.item = null; desenhar(); } };
  ligarSoltar(zona, ehAudio, false, arqs => {
    if (!arqs[0]) return;
    n.item = { arquivo: arqs[0], meta: null };
    const a = new Audio(URL.createObjectURL(arqs[0]));
    a.onloadedmetadata = () => { if (n.item) n.item.meta = { dur: a.duration }; desenhar(); };
    desenhar(); aoMudar();
  });
  function desenhar() {
    alvo.innerHTML = '';
    if (!n.item) return;
    const el = document.createElement('div');
    el.className = 'arquivo audio';
    el.innerHTML = `
      <div class="miniatura"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg></div>
      <div class="arq-info">
        <div class="arq-nome">${esc(n.item.arquivo.name)}</div>
        <div class="arq-meta">${n.item.meta ? tempo(n.item.meta.dur) + ' · ' : ''}${tamanho(n.item.arquivo.size)}</div>
        <div class="barra escondido"><i></i></div>
      </div>
      <button class="remover" title="Remover">✕</button>`;
    $('.remover', el).onclick = () => { n.item = null; desenhar(); aoMudar(); };
    n.item.barra = $('.barra', el);
    alvo.append(el);
  }
  return n;
}

/* webcam por cima (picture-in-picture): opções → pedido.webcam; o arquivo vai pela rota própria /api/projetos/<id>/webcam.
   A prévia imita o editar.mjs (filtroWebcam): mesmo tamanho, cantos, safe zones e borda. */
function criarWebcam(alvo, { orientacao = () => 'vertical', video = () => null } = {}) {
  const chips = (cls, ops) => `<div class="atalhos unico ${cls}" style="margin-top:0">${ops.map(([v, t], i) => `<button class="chip${i ? '' : ' sel'}" data-v="${v}">${t}</button>`).join('')}</div>`;
  alvo.innerHTML = `
    <div class="soltar wc-soltar">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>
      <div><b>Arraste o vídeo da webcam aqui</b> ou clique para escolher</div>
      <small>MP4, MOV, MKV, WEBM</small>
    </div>
    <div class="arquivos wc-lista"></div>
    <div class="wc-grade escondido">
      <div>
        <div class="rotulo">Como ela entra</div>
        ${chips('wc-modo', [['acompanhar', 'Acompanha o vídeo inteiro'], ['loop', 'Clipe curto em loop']])}
        <p class="dica wc-dica"></p>
        <div class="rotulo" style="margin-top:12px">Canto</div>
        ${chips('wc-pos', [['sup-dir', '↗ Em cima, direita'], ['sup-esq', '↖ Em cima, esquerda'], ['inf-dir', '↘ Embaixo, direita'], ['inf-esq', '↙ Embaixo, esquerda']])}
        <div class="rotulo" style="margin-top:12px">Formato</div>
        ${chips('wc-formato', [['retangulo', 'Retângulo'], ['quadrado', 'Quadrado'], ['circulo', 'Círculo']])}
        <div class="rotulo" style="margin-top:12px">Tamanho: <b class="wc-tam-v">36%</b> da largura</div>
        <input type="range" class="wc-tam" min="15" max="60" step="1" value="36" style="width:100%">
        <div class="rotulo" style="margin-top:12px">Borda</div>
        ${chips('wc-borda', [['#FFFFFF', 'Branca'], ['#22F23C', 'Verde'], ['#000000', 'Preta'], ['nenhuma', 'Sem borda']])}
        <div class="wc-so-acomp">
          <label class="ig-check"><input type="checkbox" class="wc-som"> Usar também o som da webcam (misturado ao do vídeo)</label>
          <div class="rotulo" style="margin-top:12px">Sincronia</div>
          <div class="wc-ajuste-linha"><input type="number" class="campo wc-ajuste" step="0.1" value="0"><small>segundos · positivo = a webcam começou a gravar <b>depois</b> do vídeo; negativo = antes. Gravou tudo junto (OBS)? Deixe 0.</small></div>
        </div>
      </div>
      <div class="wc-previa-col"><div class="rotulo">Prévia</div><canvas class="wc-previa" width="270" height="480"></canvas></div>
    </div>`;
  const q = (s) => alvo.querySelector(s), cv = q('.wc-previa'), pc = cv.getContext('2d');
  const cam = document.createElement('video'); cam.muted = true; cam.playsInline = true; cam.preload = 'auto';
  const fundo = document.createElement('video'); fundo.muted = true; fundo.preload = 'auto';
  const w = { item: null };
  alvo.querySelectorAll('.atalhos.unico').forEach(g => g.querySelectorAll('.chip').forEach(c => c.onclick = () => { escolherUnico(g, c.dataset.v); mudou(); }));
  q('.wc-tam').oninput = mudou;
  function mudou() {
    q('.wc-tam-v').textContent = q('.wc-tam').value + '%';
    q('.wc-so-acomp').classList.toggle('escondido', valorUnico(q('.wc-modo')) === 'loop');
    dica(); desenhar();
  }
  function dica() {
    const d = w.item?.meta?.dur, v = video()?.meta?.dur, loop = valorUnico(q('.wc-modo')) === 'loop';
    q('.wc-dica').textContent = !d ? '' : loop
      ? `O clipe de ${tempo(d)} repete do começo ao fim do vídeo.`
      : v && d + 3 < v ? `A webcam tem ${tempo(d)} e o vídeo ${tempo(v)}: ela some quando acabar. Para cobrir o vídeo todo, escolha "Clipe curto em loop".`
      : 'A webcam segue o vídeo no mesmo tempo (cortes de pausas e trechos acelerados também valem para ela).';
  }
  ligarSoltar(q('.wc-soltar'), ehVideo, false, arqs => {
    if (!arqs[0]) return;
    if (w.item) URL.revokeObjectURL(w.item.url);
    w.item = { arquivo: arqs[0], url: URL.createObjectURL(arqs[0]), meta: null };
    cam.src = w.item.url;
    cam.onloadedmetadata = () => {
      w.item.meta = { dur: cam.duration, w: cam.videoWidth, h: cam.videoHeight };
      // clipe curto (até 1,5 min) num vídeo mais longo, ou sem vídeo (animado): loop; senão acompanha
      const v = video()?.meta?.dur;
      escolherUnico(q('.wc-modo'), (v ? cam.duration + 3 < v : true) && cam.duration <= 90 ? 'loop' : 'acompanhar');
      cam.currentTime = Math.min(1, cam.duration / 2); lista(); mudou();
    };
    cam.onseeked = desenhar;
    lista(); q('.wc-grade').classList.remove('escondido');
  });
  function lista() {
    const el = q('.wc-lista'); el.innerHTML = '';
    if (!w.item) return;
    const d = document.createElement('div'); d.className = 'arquivo';
    d.innerHTML = `<div class="miniatura">🎥</div><div class="arq-info"><div class="arq-nome">${esc(w.item.arquivo.name)}</div>
      <div class="arq-meta">${w.item.meta ? tempo(w.item.meta.dur) + ' · ' + w.item.meta.w + 'x' + w.item.meta.h + ' · ' : ''}${tamanho(w.item.arquivo.size)}</div><div class="barra escondido"><i></i></div></div>
      <button class="remover" title="Remover">✕</button>`;
    d.querySelector('.remover').onclick = () => limpar();
    w.item.barra = d.querySelector('.barra');
    el.append(d);
  }
  function desenhar() {
    if (!w.item) return;
    const hz = orientacao() === 'horizontal', W = hz ? 1920 : 1080, H = hz ? 1080 : 1920;
    cv.width = hz ? 480 : 270; cv.height = hz ? 270 : 480;
    const k = cv.width / W;
    // fundo: o 1º vídeo (se tiver) ou um fundo escuro
    const v = video();
    if (v?.url && fundo.src !== v.url) { fundo.src = v.url; fundo.onloadeddata = () => { fundo.currentTime = Math.min(1, (fundo.duration || 2) / 2); }; fundo.onseeked = desenhar; }
    pc.fillStyle = '#101410'; pc.fillRect(0, 0, cv.width, cv.height);
    if (v?.url && fundo.readyState >= 2) {
      const s = Math.max(cv.width / fundo.videoWidth, cv.height / fundo.videoHeight);
      pc.drawImage(fundo, (cv.width - fundo.videoWidth * s) / 2, (cv.height - fundo.videoHeight * s) / 2, fundo.videoWidth * s, fundo.videoHeight * s);
    } else { pc.fillStyle = '#22F23C33'; pc.font = '600 13px system-ui'; pc.textAlign = 'center'; pc.fillText('seu vídeo', cv.width / 2, cv.height / 2); }
    // legenda (referência)
    pc.fillStyle = '#fff'; pc.font = `900 ${Math.round((hz ? 76 : 92) * k)}px "Arial Black", system-ui`; pc.textAlign = 'center'; pc.textBaseline = 'middle';
    pc.strokeStyle = '#000'; pc.lineWidth = 3; pc.strokeText('LEGENDA', cv.width / 2, (hz ? 870 : 1440) * k); pc.fillText('LEGENDA', cv.width / 2, (hz ? 870 : 1440) * k);
    // webcam: mesma conta do editar.mjs
    const formato = valorUnico(q('.wc-formato')), tam = +q('.wc-tam').value, par = (n) => Math.max(32, Math.round(n / 2) * 2);
    const m = w.item.meta || { w: 16, h: 9 }, bw = par(W * tam / 100), ar = formato === 'retangulo' ? (m.w >= m.h ? 4 / 3 : 3 / 4) : 1, bh = par(bw / ar);
    const corB = valorUnico(q('.wc-borda')), b = corB === 'nenhuma' ? 0 : Math.max(4, Math.round(bw * 0.016));
    const pos = valorUnico(q('.wc-pos')), mx = hz ? 40 : 48, baseInf = hz ? H - 40 : Math.min(H - 350, 1440 - 83 - 30);
    const x = pos.endsWith('esq') ? mx : W - mx - bw, y = pos.startsWith('inf') ? baseInf - bh : (hz ? 40 : 250);
    const forma = (X, Y, L, A) => { pc.beginPath(); if (formato === 'circulo') pc.arc(X + L / 2, Y + A / 2, Math.min(L, A) / 2, 0, 7); else pc.roundRect(X, Y, L, A, Math.min(L, A) * 0.09); };
    if (b) { pc.fillStyle = corB; forma(x * k, y * k, bw * k, bh * k); pc.fill(); }
    pc.save(); forma((x + b) * k, (y + b) * k, (bw - 2 * b) * k, (bh - 2 * b) * k); pc.clip();
    if (cam.readyState >= 2) {
      const L = (bw - 2 * b) * k, A = (bh - 2 * b) * k, s = Math.max(L / cam.videoWidth, A / cam.videoHeight);
      pc.drawImage(cam, (x + b) * k + (L - cam.videoWidth * s) / 2, (y + b) * k + (A - cam.videoHeight * s) / 2, cam.videoWidth * s, cam.videoHeight * s);
    } else { pc.fillStyle = '#333'; pc.fill(); }
    pc.restore();
  }
  function limpar() {
    if (w.item) URL.revokeObjectURL(w.item.url);
    w.item = null; cam.removeAttribute('src'); lista(); q('.wc-grade').classList.add('escondido');
    ['wc-modo', 'wc-pos', 'wc-formato', 'wc-borda'].forEach(c => { const g = q('.' + c); escolherUnico(g, g.querySelector('.chip').dataset.v); });
    q('.wc-tam').value = 36; q('.wc-som').checked = false; q('.wc-ajuste').value = 0; mudou();
  }
  return {
    get item() { return w.item; },
    desenhar,
    limpar,
    valor: () => (w.item ? {
      modo: valorUnico(q('.wc-modo')), posicao: valorUnico(q('.wc-pos')), formato: valorUnico(q('.wc-formato')), tamanho: +q('.wc-tam').value,
      borda: valorUnico(q('.wc-borda')) === 'nenhuma' ? false : valorUnico(q('.wc-borda')),
      som: valorUnico(q('.wc-modo')) !== 'loop' && q('.wc-som').checked, ajuste: valorUnico(q('.wc-modo')) === 'loop' ? 0 : +q('.wc-ajuste').value || 0,
    } : undefined),
  };
}

/* chips: escolha única (.unico) ou várias (.multi) */
function valorUnico(grupo) { return $('.chip.sel', grupo)?.dataset.v ?? ''; }
function escolherUnico(grupo, v) { $$('.chip', grupo).forEach(c => c.classList.toggle('sel', c.dataset.v === v)); }
function valoresMulti(grupo) { return $$('.chip.sel', grupo).map(c => c.dataset.v); }
$$('.atalhos.unico').forEach(g => $$('.chip', g).forEach(c => c.onclick = () => escolherUnico(g, c.dataset.v)));
$$('.atalhos.multi').forEach(g => $$('.chip', g).forEach(c => c.onclick = () => c.classList.toggle('sel')));
/* chips que escrevem no roteiro */
$$('.atalhos[data-roteiro]').forEach(g => $$('.chip', g).forEach(c => c.onclick = () => {
  const t = document.getElementById(g.dataset.roteiro);
  t.value = (t.value && !t.value.endsWith('\n') ? t.value + '\n' : t.value) + c.dataset.txt;
  t.focus(); t.dispatchEvent(new Event('input'));
}));
/* opções grandes (escolha única) */
function ligarOpcoes(grupo, aoEscolher) {
  $$('.opcao', grupo).forEach(b => b.onclick = () => {
    $$('.opcao', grupo).forEach(o => o.classList.toggle('sel', o === b));
    aoEscolher(b.dataset.v);
  });
}
/* proporção: vertical 9:16 (curto) ou horizontal 16:9 (YouTube longo); mostra só as plataformas que combinam */
function ligarOrientacao(grupo, plataformas, aoMudar) {
  const o = { valor: 'vertical' };
  o.escolher = v => {
    o.valor = v;
    $$('.opcao', grupo).forEach(b => b.classList.toggle('sel', b.dataset.v === v));
    $$('.chip', plataformas).forEach(c => {
      const combina = c.dataset.o === v;
      c.classList.toggle('escondido', !combina);
      if (!combina) c.classList.remove('sel');
    });
    if (v === 'horizontal') $('.chip[data-v="youtube-longo"]', plataformas).classList.add('sel');
    aoMudar();
  };
  ligarOpcoes(grupo, o.escolher);
  return o;
}
function previaPasta(input, alvo, aoMudar) {
  input.addEventListener('input', () => {
    alvo.innerHTML = `Pasta: ${esc(PROJ_TXT)}<b>video-${slug(input.value) || '…'}</b>`;
    aoMudar();
  });
}

/* ---------- envio (comum aos dois formulários) ---------- */
function enviarArquivo(id, item, tipo) {
  return new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    // webcam: rota própria (um servidor aberto antes dela existir responde 404 em vez de juntar a webcam no vídeo)
    x.open('PUT', tipo === 'webcam' ? `/api/projetos/${id}/webcam?nome=${encodeURIComponent(item.arquivo.name)}` : `/api/projetos/${id}/arquivo?tipo=${tipo}&nome=${encodeURIComponent(item.arquivo.name)}`);
    item.barra?.classList.remove('escondido');
    x.upload.onprogress = e => { if (e.lengthComputable && item.barra) item.barra.firstElementChild.style.width = (e.loaded / e.total * 100) + '%'; };
    x.onload = () => x.status < 300 ? ok() : falha(new Error(tipo === 'webcam' && x.status === 404 && !/Projeto/.test(x.responseText)
      ? 'A webcam é nova e o VolktraEditor foi aberto antes dela existir. Feche a janela, espere uns 30 segundos, abra de novo pelo atalho e envie outra vez.'
      : JSON.parse(x.responseText || '{}').erro || 'Falha no envio de ' + item.arquivo.name));
    x.onerror = () => falha(new Error('Sem conexão com o VolktraEditor. Feche esta janela, espere uns 30 segundos e abra de novo pelo atalho.'));
    x.send(item.arquivo);
  });
}
async function enviarPedido(form, dados, videos, narracao, materiais = [], poses = [], webcam = null) {
  const btn = $('.enviar', form), rot = $('.enviar span', form), erro = $('.erro-msg', form);
  btn.disabled = true; rot.textContent = 'Enviando…'; erro.textContent = '';
  try {
    const selMarca = form.querySelector('.sel-marca');
    if (selMarca && dados.marca === undefined) dados.marca = selMarca.value; // marca (Brand Kit): '' = nenhuma
    const selPerfil = form.querySelector('.pf-barra .sel-perfil'); // perfil de canal (perfis.js)
    if (selPerfil?.value && dados.perfilCanal === undefined) dados.perfilCanal = selPerfil.value;
    const r = await fetch('/api/projetos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.erro);
    for (const v of videos) await enviarArquivo(d.id, v, 'video');
    if (narracao) await enviarArquivo(d.id, narracao, 'narracao');
    for (const m of materiais) await enviarArquivo(d.id, m, 'material');
    for (const m of poses) await enviarArquivo(d.id, m, 'apresentador');
    if (webcam) await enviarArquivo(d.id, webcam, 'webcam');
    await fetch(`/api/projetos/${d.id}/concluir`, { method: 'POST' });
    $('#ok-pasta').textContent = d.pasta;
    $('#ok-editar').onclick = () => editarAgora(d.id, dados.titulo);
    mostrarPrevisto(d.id, $('#ok-previsto'));
    avisoClaude($('#ok-sem-claude'));
    $('#ok-abrir').onclick = () => fetch(`/api/projetos/${d.id}/abrir`, { method: 'POST' });
    $('#ok-novo').onclick = () => { limparTudo(); irPara(['tutorial', 'animado', 'cortes', 'carrossel'].includes(dados.formato) ? dados.formato : 'novo'); };
    irPara('sucesso');
    atualizarContador();
  } catch (e) {
    erro.textContent = e.message;
    btn.disabled = false;
  } finally {
    rot.textContent = ['animado', 'carrossel'].includes(dados.formato) ? 'Enviar para criação' : dados.formato === 'cortes' ? 'Enviar para cortar' : 'Enviar para edição';
  }
}
function prepararBotao(form, faltando) {
  const atualizar = () => { travarBotao($('.enviar', form), faltando()); $('.erro-msg', form).textContent = ''; };
  queueMicrotask(() => { try { atualizar(); } catch {} }); // já mostra o que falta quando a tela abre
  return atualizar;
}
// Botão que ainda não pode ser usado diz SEMPRE o que falta: texto visível ao lado dele (.falta-dica) e, no clique,
// o texto treme. Não usa "disabled" para isso: botão desabilitado não recebe clique e deixa o usuário sem saber o que fazer.
// (disabled continua valendo para "ocupado": enviando, gravando, processando.)
function travarBotao(b, falta) {
  if (!b) return;
  b.disabled = false;
  b.classList.toggle('travado', !!falta);
  if (falta) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  b.title = falta || '';
  if (!falta) { b._faltaDica?.remove(); b._faltaDica = null; return; }
  if (!b._faltaDica) {
    const d = document.createElement('span'); d.className = 'falta-dica'; d.setAttribute('role', 'status');
    const erro = b.parentElement?.querySelector(':scope > .erro-msg');
    if (erro) erro.after(d); else b.before(d);
    b._faltaDica = d;
  }
  b._faltaDica.textContent = '⚠ ' + falta;
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('.travado'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const d = b._faltaDica; if (!d) return;
  d.classList.remove('chamar'); void d.offsetWidth; d.classList.add('chamar');
}, true);

/* ================= BIBLIOTECA DE FONTES ================= */
// FONTES = [{ arquivo, completo, familia, escala, padrao, origem, licenca }]
// escala: px do navegador por 1 de tamanho da legenda (.ass). Toda fonte sai igualada ao "em" da Arial Black.
let FONTES = [];
const aoMudarFontes = [];
const familiaCss = arq => 'vf-' + slug(arq);
const nomeBonito = f => (f.completo || f.arquivo).replace(/ Regular$/, '');
const fontePadrao = () => FONTES.find(f => f.padrao) || FONTES[0];
// tamanho em px (no tamanho real da saída) que a legenda terá no vídeo
const pxLegenda = (base, tamanho = 100) => base * (fontePadrao()?.escala || 0.71) * tamanho / 100;
async function carregarFontes() {
  try { FONTES = (await (await fetch('/api/fontes')).json()).filter(f => !f.erro); } catch { FONTES = []; }
  let css = $('#fontes-css');
  if (!css) { css = document.createElement('style'); css.id = 'fontes-css'; document.head.append(css); }
  css.textContent = FONTES.map(f => `@font-face { font-family: "${familiaCss(f.arquivo)}"; src: url("/fontes/${encodeURIComponent(f.arquivo)}"); font-display: block; }`).join('\n');
  $('#contador-fontes').textContent = FONTES.length;
  aoMudarFontes.forEach(fn => fn());
}
/* ---------- temas da legenda (vêm do motor\temas.mjs, para a prévia sair igual ao vídeo) ---------- */
let TEMAS = { classico: { nome: 'Clássico', estilo: 'cor', cor: '#FFFFFF', destaque: '#FFE500', contorno: '#000000' } }, TEMA_PADRAO = 'classico';
const ESTILOS_LEG = [['cor', 'Cor'], ['caixa', 'Caixa'], ['revelar', 'Karaokê'], ['simples', 'Sem destaque']];
const contrasta = hex => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? '#000000' : '#FFFFFF'; };
async function carregarTemas() {
  try { const d = await (await fetch('/api/temas')).json(); TEMAS = d.temas; TEMA_PADRAO = d.padrao; } catch {}
  aoMudarFontes.forEach(fn => fn());
}
// t = { estilo, cor, destaque, contorno, caixaTexto, maiusculas } · idx = palavra que está sendo falada
function htmlLegenda(txt, t, idx = 0) {
  const normal = s => s.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()); // "Passou no primeiro"
  const palavras = esc(t.maiusculas === false ? normal(String(txt)) : String(txt).toUpperCase()).split(/\s+/).filter(Boolean);
  return palavras.map((w, i) => {
    if (t.estilo === 'caixa' && i === idx) return `<b class="cx" style="background:${t.destaque};color:${t.caixaTexto || contrasta(t.destaque)}">${w}</b>`;
    if (t.estilo === 'revelar' && i > idx) return `<span class="oculta">${w}</span>`;
    if ((t.estilo === 'cor' || t.estilo === 'revelar') && i === idx) return `<b style="color:${t.destaque}">${w}</b>`;
    return `<span>${w}</span>`;
  }).join(' ');
}
// aplica cor do texto, contorno e classe do estilo num .leg-texto
function vestirLegenda(el, t, txt, idx) {
  el.innerHTML = htmlLegenda(txt, t, idx);
  el.classList.toggle('caixa', t.estilo === 'caixa');
  el.style.color = t.cor; el.style.webkitTextStrokeColor = t.contorno;
  el.style.textTransform = t.maiusculas === false ? 'none' : '';
}

// "PASSOU NO PRIMEIRO" → primeira palavra em amarelo (é a que está sendo falada)
const amostraHtml = txt => { const p = esc(String(txt || 'TESTE DE LEGENDA').toUpperCase()).split(/\s+/).filter(Boolean); return p.map((w, i) => i === 0 ? `<b>${w}</b>` : w).join(' '); };

const F = (() => {
  function desenhar() {
    const txt = $('#f-amostra').value;
    $('#f-grade').innerHTML = FONTES.map(f => `
      <div class="fonte-cartao">
        <div class="fonte-amostra"><div class="escala">
          <div class="leg-texto" style="font-family:'${familiaCss(f.arquivo)}'; font-size:${pxLegenda(92).toFixed(1)}px">${amostraHtml(txt)}</div>
        </div></div>
        <div class="fonte-info">
          <div class="topo"><b>${esc(nomeBonito(f))}</b>${f.padrao ? '<span class="status pronto">Padrão</span>' : ''}</div>
          <div class="meta">${esc(f.arquivo)}${f.origem ? ' · ' + esc(f.origem) : ''}</div>
          ${f.licenca ? `<div class="meta">${esc(f.licenca)}</div>` : ''}
          ${f.semAcentos ? `<div class="meta" style="color:var(--vermelho)">⚠ Não tem estas letras: ${esc(f.semAcentos)} (sairiam como quadradinhos)</div>` : ''}
        </div>
      </div>`).join('') || vazioAcao('Nenhuma fonte na pasta ainda.', 'Importar biblioteca', 'biblioteca');
  }
  aoMudarFontes.push(desenhar);
  $('#f-amostra').oninput = desenhar;
  $('#f-abrir').onclick = () => fetch('/api/fontes/abrir', { method: 'POST' });
  const msg = (t, tipo = '') => { $('#f-msg').textContent = t; $('#f-msg').className = 'msg-fonte ' + tipo; };
  ligarSoltar($('#f-soltar'), ehFonte, true, async arqs => {
    if (!arqs.length) return msg('Só dá para enviar arquivos .ttf ou .otf.', 'erro');
    for (const f of arqs) {
      msg(`Enviando ${f.name}…`);
      const r = await fetch(`/api/fontes?nome=${encodeURIComponent(f.name)}`, { method: 'PUT', body: f });
      const d = await r.json();
      if (!r.ok) return msg(d.erro, 'erro');
    }
    await carregarFontes();
    msg(`Pronto! ${arqs.length > 1 ? arqs.length + ' fontes adicionadas' : 'Fonte adicionada'}. Confira se a licença permite usar em vídeo.`, 'ok');
  });
  $('#f-baixar').onclick = async () => {
    const familia = $('#f-google').value.trim();
    if (!familia) return msg('Escreva o nome da fonte.', 'erro');
    $('#f-baixar').disabled = true; msg(`Baixando ${familia}…`);
    try {
      const r = await fetch('/api/fontes/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ familia, peso: $('#f-peso').value }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      await carregarFontes();
      $('#f-google').value = '';
      msg(`Pronto! ${familia} está na biblioteca.`, 'ok');
    } catch (e) { msg(e.message, 'erro'); }
    finally { $('#f-baixar').disabled = false; }
  };
  return { desenhar };
})();

/* ---------- bloco "Legenda": fonte, posição (arrastando a prévia) e tamanho ---------- */
// valor() → { ativa, fonte, y (px da saída; null = padrão), tamanho (%) }
function criarLegenda(alvo, { orientacao, video, tutorial = false, aoMudar = () => {} }) {
  const PADRAO_Y = tutorial ? { vertical: 1500, horizontal: 1000 } : { vertical: 1440, horizontal: 870 };
  const CARIMBO_Y = tutorial ? { vertical: 1180, horizontal: 560 } : { vertical: 720, horizontal: 330 };
  const PRESETS = { vertical: [['Alto', 480], ['Meio', 960], ['Baixo (padrão)', null]], horizontal: [['Alto', 180], ['Meio', 540], ['Baixo (padrão)', null]] };
  // tema: nome do tema · mud: cores/estilo que o usuário mudou por cima do tema · maiusculas
  const st = { ativa: true, fonte: null, y: null, tamanho: 100, ori: null, url: null, tema: TEMA_PADRAO, mud: {}, maiusculas: true };
  const temaAtual = () => {
    const base = TEMAS[st.tema] || TEMAS[TEMA_PADRAO] || Object.values(TEMAS)[0], t = { ...base, ...st.mud, maiusculas: st.maiusculas };
    t.caixaTexto = st.mud.caixaTexto || (st.mud.destaque ? contrasta(t.destaque) : base.caixaTexto || contrasta(t.destaque));
    return t;
  };
  alvo.innerHTML = `
    <div class="leg-config">
      <div class="leg-previa-col">
        <div class="leg-moldura"><div class="leg-tela">
          <div class="leg-vazio"><span>seu vídeo aqui</span></div>
          <div class="leg-tutorial escondido"><div class="janela"><video class="v-tut" muted playsinline preload="auto"></video></div></div>
          <video class="v-fundo escondido" muted playsinline preload="auto"></video>
          <video class="v-frente escondido" muted playsinline preload="auto"></video>
          <div class="leg-zona topo"><span>barra do app</span></div>
          <div class="leg-zona base"><span>descrição e botões do app</span></div>
          <div class="leg-carimbo">TEXTO QUE PULA</div>
          <div class="leg-linha"></div>
          <div class="leg-texto"></div>
        </div></div>
        <small>Arraste para cima ou para baixo</small>
      </div>
      <div class="leg-controles">
        <div class="rotulo">Legenda no vídeo</div>
        <div class="atalhos leg-ativa" style="margin-top:0">
          <button class="chip sel" data-v="sim">Com legenda</button>
          <button class="chip" data-v="nao">Sem legenda</button>
        </div>
        <div class="leg-opcoes">
          <div class="rotulo">Fonte <a class="ver-bib">ver biblioteca</a></div>
          <div class="leg-fontes"></div>
          <div class="rotulo">Tema <a class="leg-reset escondido">voltar às cores do tema</a></div>
          <div class="leg-temas"></div>
          <div class="rotulo">Destaque da palavra falada</div>
          <div class="atalhos leg-estilo" style="margin-top:0"></div>
          <div class="rotulo">Cores</div>
          <div class="leg-cores"></div>
          <div class="rotulo">Letras</div>
          <div class="atalhos leg-letras" style="margin-top:0">
            <button class="chip sel" data-v="sim">MAIÚSCULAS</button>
            <button class="chip" data-v="nao">Normal (como foi falado)</button>
          </div>
          <div class="rotulo">Posição</div>
          <div class="atalhos leg-pos" style="margin-top:0"></div>
          <div class="faixa"><input type="range" class="leg-y" step="10"><output class="leg-y-txt"></output></div>
          <div class="rotulo">Tamanho</div>
          <div class="faixa"><input type="range" class="leg-tam" min="70" max="140" step="5" value="100"><output class="leg-tam-txt">100%</output></div>
          <div class="aviso leg-aviso"></div>
        </div>
      </div>
    </div>`;
  const q = s => $(s, alvo);
  const moldura = q('.leg-moldura'), tela = q('.leg-tela');
  const dims = () => orientacao() === 'horizontal' ? [1920, 1080] : [1080, 1920];
  const yAtual = () => st.y ?? PADRAO_Y[orientacao()];

  function desenharFontes() {
    if (!FONTES.some(f => f.arquivo === st.fonte)) st.fonte = fontePadrao()?.arquivo || null;
    q('.leg-fontes').innerHTML = FONTES.map(f => `
      <button class="fonte-op ${f.arquivo === st.fonte ? 'sel' : ''}" data-f="${esc(f.arquivo)}" title="${esc(nomeBonito(f))}">
        <span class="aa" style="font-family:'${familiaCss(f.arquivo)}'">PASSOU</span>
        <small>${esc(nomeBonito(f))}</small>
      </button>`).join('');
    $$('.fonte-op', alvo).forEach(b => b.onclick = () => { st.fonte = b.dataset.f; desenharFontes(); desenharTemas(); desenhar(); aoMudar(); });
  }

  // temas: cartões com a amostra de cada um (na fonte escolhida)
  function desenharTemas() {
    if (!TEMAS[st.tema]) st.tema = TEMA_PADRAO;
    const fam = `'${familiaCss(st.fonte || '')}'`;
    q('.leg-temas').innerHTML = Object.entries(TEMAS).map(([id, t]) => `
      <button class="tema-op ${id === st.tema ? 'sel' : ''}" data-t="${esc(id)}" title="${esc(t.nome)}">
        <div class="mini"><div class="leg-texto ${t.estilo === 'caixa' ? 'caixa' : ''}" style="font-family:${fam}; color:${t.cor}; -webkit-text-stroke-color:${t.contorno}; ${st.maiusculas ? '' : 'text-transform:none'}">${htmlLegenda('VAI LÁ', { ...t, maiusculas: st.maiusculas })}</div></div>
        <small>${esc(t.nome)}</small>
      </button>`).join('');
    $$('.tema-op', alvo).forEach(b => b.onclick = () => { st.tema = b.dataset.t; st.mud = {}; desenharTemas(); desenharCores(); desenhar(); aoMudar(); });
  }
  // jeito de destacar + campos de cor (só redesenha quando muda o tema/estilo, para não fechar o seletor de cor)
  function desenharCores() {
    const t = temaAtual();
    q('.leg-estilo').innerHTML = ESTILOS_LEG.map(([v, nome]) => `<button class="chip ${t.estilo === v ? 'sel' : ''}" data-v="${v}">${nome}</button>`).join('');
    $$('.leg-estilo .chip', alvo).forEach(c => c.onclick = () => { st.mud.estilo = c.dataset.v; desenharCores(); desenhar(); aoMudar(); });
    const campos = [['cor', 'Texto'], ...(t.estilo === 'simples' ? [] : [['destaque', t.estilo === 'caixa' ? 'Caixa' : 'Palavra falada']]),
      ...(t.estilo === 'caixa' ? [['caixaTexto', 'Letra na caixa']] : []), ['contorno', 'Contorno']];
    q('.leg-cores').innerHTML = campos.map(([k, nome]) => `
      <label class="cor-campo"><input type="color" data-k="${k}" value="${t[k].toLowerCase()}"><span>${nome}<br><code>${t[k]}</code></span></label>`).join('');
    $$('.leg-cores input', alvo).forEach(inp => {
      inp.oninput = () => { st.mud[inp.dataset.k] = inp.value.toUpperCase(); inp.parentElement.querySelector('code').textContent = inp.value.toUpperCase(); desenhar(); };
      inp.onchange = () => { desenharCores(); aoMudar(); };
    });
    q('.leg-reset').classList.toggle('escondido', !Object.keys(st.mud).length);
  }
  aoMudarFontes.push(() => { desenharFontes(); desenharTemas(); desenharCores(); desenhar(); });

  function desenhar() {
    const ori = orientacao(), [W, H] = dims();
    if (st.ori && st.ori !== ori) st.y = null; // trocou a proporção: volta para a altura padrão
    st.ori = ori;
    const larg = ori === 'horizontal' ? 400 : 240, s = larg / W;
    moldura.style.width = larg + 'px'; moldura.style.height = Math.round(H * s) + 'px';
    tela.style.width = W + 'px'; tela.style.height = H + 'px'; tela.style.transform = `scale(${s})`;
    moldura.style.opacity = st.ativa ? 1 : .45;
    q('.leg-opcoes').classList.toggle('escondido', !st.ativa);

    // fundo: o primeiro vídeo anexado (tutorial: dentro da "janela")
    const it = video(), url = it?.url || null;
    if (url !== st.url) {
      st.url = url;
      for (const v of $$('video', tela)) { if (url) { v.src = url + '#t=1'; } else v.removeAttribute('src'); }
    }
    q('.leg-vazio').classList.toggle('escondido', !!url || tutorial);
    q('.leg-tutorial').classList.toggle('escondido', !tutorial);
    q('.v-fundo').classList.toggle('escondido', !url || tutorial);
    q('.v-frente').classList.toggle('escondido', !url || tutorial);
    const m = it?.meta;
    const diferente = m && m.w && Math.abs(Math.log((m.w / m.h) / (W / H))) > 0.1;
    q('.v-frente').classList.toggle('inteiro', !!diferente);
    if (tutorial) { // janela da gravação como no tutorial.html
      const [cw, ch, cy] = ori === 'horizontal' ? [1640, 640, 593] : [1000, 820, 930];
      const tw = m?.w || 1920, th = m?.h || 1080, e = Math.min(cw / tw, ch / th);
      const jw = tw * e, jh = th * e + 46, j = q('.janela');
      Object.assign(j.style, { width: jw + 'px', height: jh + 'px', left: (W - jw) / 2 + 'px', top: (cy - jh / 2) + 'px', borderTopWidth: '46px', borderTopColor: '#1a1f1a' });
    }

    // zonas de segurança (só no vertical: interface do Instagram/TikTok por cima)
    q('.leg-zona.topo').classList.toggle('escondido', ori === 'horizontal');
    q('.leg-zona.base').classList.toggle('escondido', ori === 'horizontal');
    const car = q('.leg-carimbo');
    car.style.top = CARIMBO_Y[ori] + 'px'; car.style.fontFamily = `'${familiaCss(fontePadrao()?.arquivo || '')}'`;
    car.style.fontSize = pxLegenda(ori === 'horizontal' ? 110 : 118) + 'px';

    // legenda
    const y = yAtual(), base = ori === 'horizontal' ? 76 : 92, px = pxLegenda(base, st.tamanho);
    const leg = q('.leg-texto');
    const tema = temaAtual();
    Object.assign(leg.style, { top: y + 'px', fontSize: px + 'px', fontFamily: `'${familiaCss(st.fonte || '')}'`, webkitTextStrokeWidth: `${16 * st.tamanho / 100}px` });
    vestirLegenda(leg, tema, ori === 'horizontal' ? 'PASSOU NO PRIMEIRO TESTE' : 'PASSOU NO PRIMEIRO', tema.estilo === 'revelar' ? 1 : 0);
    leg.classList.toggle('escondido', !st.ativa);
    q('.leg-linha').style.top = y + 'px';
    q('.leg-linha').classList.toggle('escondido', !st.ativa);

    // controles
    const r = q('.leg-y'); r.min = 80; r.max = H - 80; r.value = y;
    q('.leg-y-txt').textContent = `y = ${y} px`;
    q('.leg-tam-txt').textContent = st.tamanho + '%';
    q('.leg-pos').innerHTML = PRESETS[ori].map(([nome, v]) => `<button class="chip ${(v ?? PADRAO_Y[ori]) === y ? 'sel' : ''}" data-y="${v ?? ''}">${nome}</button>`).join('');
    $$('.leg-pos .chip', alvo).forEach(c => c.onclick = () => { st.y = c.dataset.y ? +c.dataset.y : null; desenhar(); aoMudar(); });

    // avisos
    const meia = px * 0.6, av = [];
    if (ori === 'vertical') {
      if (y - meia < 250) av.push('Muito no alto: a barra do app (topo) pode cobrir a legenda.');
      if (y + meia > H - 350) av.push('Muito embaixo: a descrição e os botões do Instagram/TikTok cobrem a legenda.');
    } else if (y + meia > H - 90) av.push('Muito embaixo: a barra do player do YouTube pode cobrir a legenda.');
    if (Math.abs(y - CARIMBO_Y[ori]) < (ori === 'horizontal' ? 110 : 150)) av.push('Na mesma altura dos textos que pulam: nesses momentos um fica por cima do outro.');
    q('.leg-aviso').innerHTML = st.ativa ? av.map(a => '⚠ ' + a).join('<br>') : '';
  }

  // arrastar na prévia
  let arrastando = false;
  const moverPara = e => {
    const [, H] = dims(), ret = moldura.getBoundingClientRect();
    st.y = Math.round(Math.min(H - 80, Math.max(80, (e.clientY - ret.top) / ret.height * H)) / 10) * 10;
    desenhar();
  };
  moldura.onpointerdown = e => { if (!st.ativa) return; arrastando = true; moldura.setPointerCapture(e.pointerId); moverPara(e); };
  moldura.onpointermove = e => { if (arrastando) moverPara(e); };
  moldura.onpointerup = moldura.onpointercancel = () => { if (arrastando) { arrastando = false; aoMudar(); } };
  q('.leg-y').oninput = e => { st.y = +e.target.value; desenhar(); };
  q('.leg-tam').oninput = e => { st.tamanho = +e.target.value; desenhar(); };
  $$('.leg-ativa .chip', alvo).forEach(c => c.onclick = () => {
    st.ativa = c.dataset.v === 'sim';
    $$('.leg-ativa .chip', alvo).forEach(o => o.classList.toggle('sel', o === c));
    desenhar(); aoMudar();
  });
  q('.ver-bib').onclick = () => irPara('fontes');
  q('.leg-reset').onclick = () => { st.mud = {}; desenharCores(); desenhar(); aoMudar(); };
  $$('.leg-letras .chip', alvo).forEach(c => c.onclick = () => {
    st.maiusculas = c.dataset.v === 'sim';
    $$('.leg-letras .chip', alvo).forEach(o => o.classList.toggle('sel', o === c));
    desenharTemas(); desenhar(); aoMudar();
  });
  desenharFontes(); desenharTemas(); desenharCores(); desenhar();
  return {
    desenhar,
    valor: () => ({ ativa: st.ativa, fonte: st.fonte, y: st.y, tamanho: st.tamanho, tema: st.tema, ...st.mud, maiusculas: st.maiusculas }),
    limpar() {
      Object.assign(st, { ativa: true, fonte: fontePadrao()?.arquivo || null, y: null, tamanho: 100, tema: TEMA_PADRAO, mud: {}, maiusculas: true });
      q('.leg-tam').value = 100;
      $$('.leg-ativa .chip', alvo).forEach(o => o.classList.toggle('sel', o.dataset.v === 'sim'));
      $$('.leg-letras .chip', alvo).forEach(o => o.classList.toggle('sel', o.dataset.v === 'sim'));
      desenharFontes(); desenharTemas(); desenharCores(); desenhar();
    },
  };
}

