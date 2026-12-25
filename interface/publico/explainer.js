// Catálogo Explainer (132 estilos MIT) na tela Estilos de vídeo: busca, categoria, paginação, prévia e uso.
(() => {
  const grade = document.querySelector('#ex-grade');
  if (!grade) return;
  const POR_PAGINA = 24;
  let todos = [], cat = '', busca = '', pagina = 1;
  const filtrados = () => todos.filter((e) =>
    (!cat || e.categoria === cat) &&
    (!busca || `${e.nome} ${e.id} ${e.descricao} ${e.uso.join(' ')} ${e.tech.join(' ')}`.toLowerCase().includes(busca)));
  function desenhar() {
    const lista = filtrados();
    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    pagina = Math.min(pagina, paginas);
    const itens = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
    grade.innerHTML = itens.length ? itens.map((e) => `
      <div class="cartao ex-cartao">
        <div class="ex-paleta">${e.paleta.map((c) => `<span style="background:${esc(c)}"></span>`).join('')}</div>
        <span class="status pronto">${esc(e.categoria)}</span>
        <h3>${esc(e.nome)}</h3>
        <div class="eb-desc">${esc(e.descricao)}</div>
        <div class="meta">${e.duracao ? `${e.duracao}s · ` : ''}${esc(e.formatos.join(' + '))}${e.referencia ? ` · ref. ${esc(e.referencia)}` : ''}</div>
        <div class="botoes">
          <button class="botao" data-ex-usar="${esc(e.id)}">Usar no vídeo</button>
          <button class="botao fantasma" data-ex-previa="${esc(e.id)}">▶ Prévia</button>
        </div>
      </div>`).join('') : '<p class="sub">Nenhum estilo nessa busca.</p>';
    document.querySelector('#ex-pag').innerHTML =
      `<button class="chip" data-ex-pag="-1" ${pagina <= 1 ? 'disabled' : ''}>← Anterior</button>
       <span>${lista.length} estilos · página ${pagina}/${paginas}</span>
       <button class="chip" data-ex-pag="1" ${pagina >= paginas ? 'disabled' : ''}>Próxima →</button>`;
  }
  async function carregar() {
    if (todos.length) return desenhar();
    try {
      const d = await (await fetch('/api/explainer/catalogo')).json();
      todos = d.estilos || [];
      document.querySelector('#ex-total').textContent = `${d.total} estilos`;
      document.querySelector('#ex-cats').innerHTML =
        `<button class="chip sel" data-ex-cat="">Todas</button>` +
        d.categorias.map((c) => `<button class="chip" data-ex-cat="${esc(c)}">${esc(c)}</button>`).join('');
    } catch { grade.innerHTML = '<p class="sub">Catálogo Explainer indisponível neste servidor.</p>'; return; }
    desenhar();
  }
  document.querySelector('#ex-busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); pagina = 1; desenhar(); });
  document.querySelector('#ex-cats').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ex-cat]'); if (!b) return;
    cat = b.dataset.exCat; pagina = 1;
    document.querySelectorAll('#ex-cats .chip').forEach((c) => c.classList.toggle('sel', c === b));
    desenhar();
  });
  document.querySelector('#ex-pag').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ex-pag]'); if (!b || b.disabled) return;
    pagina += Number(b.dataset.exPag); desenhar();
  });
  grade.addEventListener('click', (ev) => {
    const prev = ev.target.closest('[data-ex-previa]');
    const usar = ev.target.closest('[data-ex-usar]');
    if (prev) {
      const e = todos.find((x) => x.id === prev.dataset.exPrevia);
      let modal = document.querySelector('#ex-modal');
      if (!modal) {
        modal = document.createElement('div'); modal.id = 'ex-modal'; modal.className = 'ex-modal';
        modal.innerHTML = `<div class="ex-modal-caixa"><div class="ex-modal-topo"><b id="ex-modal-nome"></b><button class="chip" id="ex-modal-fechar">✕ Fechar</button></div><iframe id="ex-modal-frame" sandbox="allow-scripts" title="Prévia do estilo"></iframe></div>`;
        document.body.appendChild(modal);
        modal.addEventListener('click', (e2) => { if (e2.target === modal || e2.target.id === 'ex-modal-fechar') { modal.classList.remove('aberto'); document.querySelector('#ex-modal-frame').src = 'about:blank'; } });
      }
      document.querySelector('#ex-modal-nome').textContent = e ? `${e.nome} · ${e.categoria}` : prev.dataset.exPrevia;
      document.querySelector('#ex-modal-frame').src = `/explainer/${encodeURIComponent(prev.dataset.exPrevia)}`;
      modal.classList.add('aberto');
    }
    if (usar) {
      const e = todos.find((x) => x.id === usar.dataset.exUsar);
      const roteiro = document.querySelector('#a-roteiro');
      const instrucao = `[Estilo Explainer: ${e.nome} (${e.id}) — usar a cena de motor/explainer/estilos/${e.id}/demo/index.html como base visual, adaptando textos/cores ao tema, sem copiar marca de canal de referência.]\n`;
      if (roteiro && !roteiro.value.includes(e.id)) roteiro.value = instrucao + roteiro.value;
      irPara('animado');
    }
  });
  new MutationObserver(() => { if (document.querySelector('#tela-estilos')?.classList.contains('ativa')) carregar(); })
    .observe(document.querySelector('#tela-estilos'), { attributes: true, attributeFilter: ['class'] });
  carregar();
})();
