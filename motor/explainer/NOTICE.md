# Explainer — aviso de origem e licença

Estilos em `estilos/` e runtime em `runtime/` vêm de
**doorlessai/explainer-video** (https://github.com/doorlessai/explainer-video),
licença **MIT** — texto completo em `LICENSE-MIT.txt`
(Copyright (c) 2026 Crazy Mei). Incorporado em 23/12/2026 a pedido do Eliel.

O que entrou: 132 demos (`estilos/<id>/demo/index.html`), `style.json` de cada
estilo, `runtime/*.js` e o índice original. O que **não** entrou, por auditoria:
TTS externo com link de afiliado, ingestão/clone de repositório, scripts Python
de áudio e o servidor/MCP deles — o Volktra serve as demos localmente, sem rede
(CSP `connect-src 'none'` na prévia).

Uso: tela **Estilos de vídeo → Explainer** (busca, categoria, prévia ao vivo,
"Usar no vídeo" injeta a instrução no roteiro do Vídeo animado).
Regenerar catálogo: `node motor/explainer/gerar-catalogo.mjs`.

Cuidado de marca: vários estilos são inspirados em canais nomeados
(Vox, Kurzgesagt, Fern, 3Blue1Brown…). Estilo visual não é marca: ao usar,
adaptar textos/cores e nunca copiar logo, personagem ou identidade do canal
de referência.
