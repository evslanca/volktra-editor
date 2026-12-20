# Melhorias do Eliel — VolktraEditor (branch `melhorias-eliel`)

Base: original `o-dev-oculto/volktra-editor` v1.1.1, rodando local em
`~/workspace/video/volktra-editor` (fork no GitHub migra depois; o app do Muse
não cria fork, só trabalha em repo existente).

## Feito

- **1.14.1 — botão Continuar cortado no celular (20/12/2026):** o seletor
  de marca (227px) entra na linha de ações do formulário e espremia os
  botões (Continuar 103px p/ texto de 117px; 52px na etapa 2). No celular
  a linha quebra, marca/modelo ocupam a largura inteira e botão nunca
  encolhe abaixo do nome. Provado clicando sob CSP do shell: Continuar
  131=131px, 21 telas overflow 0 desktop e 390px.

- **1.1.2 — roda fora do Windows sem quebrar na fonte:** sem Arial Black
  (fonte só do Windows), a legenda padrão usa Montserrat 900 (OFL, já na
  biblioteca). Instalador vira aviso, não erro.
- **1.1.2 — `npm test` consertado:** o script apontava para a pasta e falhava
  no Node 24; com glob roda a suíte (57 testes: 56 passam, 1 pulado).
- **1.2.0 — agente editor-chefe trocável (pedido do Eliel):** **Muse é o
  padrão** (fila local `projetos/fila-muse`, sem CLI nem assinatura), com
  **Claude Code, Gemini e Codex** opcionais no menu lateral (CLI do usuário;
  Gemini `--approval-mode yolo`/`plan`, Codex `exec` workspace-write/read-only).
  Vale para edição, roteiro e área YouTube. `AGENTS.md`/`GEMINI.md` novos com
  as regras do Eliel; modelo/esforço continuam sendo do Claude Code.

## Auditoria (18/12/2026, verificado rodando)

- Interface sobe em `http://127.0.0.1:4600` (só localhost, com trava de Host).
- Dependências: Node ≥20, ffmpeg, Whisper local, three.js, Playwright.
- Sem host de telemetria na varredura: externos são GitHub (atualização),
  Google/YouTube, Pexels/Pixabay/Openverse/Wikimedia (banco de mídia).
- Voz aprimorada sai em **-14 LUFS** (`motor/voz.mjs`); música em -18 LUFS.
- Legenda tem estilo `caixa` (palavra falada com caixa atrás) e linha
  centralizada em `W/2`.
- Edição automática depende do **Claude Code** (assinatura à parte).
- Interface é um `index.html` grande; sem `PRODUCT.md`/`DESIGN.md`
  (impeccable: correções pontuais ok, redesign pede `init` antes).

## Fila de melhorias (ordem sugerida)

1. **Perfis do Eliel:** LaColmeia, @eliellanca e canal novo 3D/IA com marca,
   voz, CTA e destino já preenchidos (sem preço em DM/comentário).
2. **Regras de legenda:** padrão sem caixa/borda/linha, só texto com
   sombra/contorno forte, sempre centralizada no centro do quadro.
3. **Áudio por plataforma:** Instagram ~-18 LUFS (pico ≤-2 dBTP),
   YouTube -14 LUFS; medir e mostrar antes de entregar.
4. **Kit próprio dentro:** estilos/transições/paletas/músicas/SFX/fontes do
   `kit-efeitos-video` v2.0.1 como biblioteca local (material original).
5. ~~Editor-chefe sem Claude Code~~ **feito na 1.2.0** (Muse padrão + Claude Code/Gemini/Codex): fila que o Muse executa e
   devolve pronto para aprovação da versão exata (nada publica sozinho).
6. **Impeccable na interface:** `init` (PRODUCT.md) → critique/audit →
   tela densa e escaneável, ícones, títulos em 1 linha, paginação,
   mobile com barra inferior + hambúrguer, texto explicativo só em `?`.
7. **Multiplataforma:** navegador via Playwright bundled (sem depender de
   Edge/Chrome do Windows), atalhos .bat viram opcionais.
8. **Testes e versão:** suíte cobrindo motor/legenda/áudio; versão semântica
   em fonte única (`package.json`), incrementada a cada melhoria.

## Auditoria 18/12/2026 (pedido do Eliel: o que faltou / melhorar / genérico / impeccable)

Impeccable até aqui: só `context` (sem PRODUCT.md) + craft-floor na troca do
seletor. Detect rodado na auditoria: 266 achados (122 dark-glow, 87 contraste
baixo, 24 texto em gradiente, 11 texto pequeno demais...). Prints desktop e
mobile conferidos: no mobile o menu vira lista gigante e empurra o conteúdo
(sem barra inferior/hambúrguer); no desktop o bloco do agente corta o menu
("Minha marca" fica escondida atrás).

Faltou (não provado ainda):
- Edição real de ponta a ponta aqui (Whisper + render + conferir saída).
- Claude Code/Gemini rodando de verdade (não instalados nesta máquina).
- Fork no GitHub (migração) e licença do código original definida.
- Fila do Muse com progresso ao vivo (hoje só resultado final), retomada
  após reiniciar o servidor e reprocessar se o vigia falhar no meio.

Genérico / contra as regras do Eliel:
- 75 menções a "Claude" ainda na tela (63 frases "o/do/ao Claude").
- 128 blocos de texto explicativo solto (.sub/.dica) em vez de `?` helptip.
- Emoji como ícone (✨🎬⭐👀💬), título em gradiente, glow em tudo,
  contraste baixo nos textos de apoio, caminho da máquina exposto na tela.
- index.html com 5.225 linhas e servidor com 1.417: arquivo gigante misto.
- Voz em -14 LUFS fixo (Instagram pede -18), sem perfil por canal
  (LaColmeia/@eliellanca/canal novo) e sem o kit-efeitos dentro.
- Testes cobrem YouTube+agente; os 36 arquivos do motor quase sem teste.

Ordem sugerida: 1) prova real de edição pelo Muse; 2) perfis + legenda +
áudio por plataforma; 3) impeccable init → critique/audit/polish (mobile
com barra inferior + hambúrguer, contraste, helptips, ícones SVG);
4) varredura de copy "Claude"→agente; 5) kit-efeitos dentro;
6) fila com progresso/retomada; 7) testes do motor; 8) fork + licença.

## Aplicado em 18/12/2026 — v1.3.0 ("aplicar tudo nessa ordem")

1. **Prova real de edição pelo Muse:** projeto `video-teste-muse` (12s do
   Short do Pedro), Whisper reconheceu a fala aqui e o pedido entrou na fila;
   o vigia acordou o Muse para montar. Resultado conferido na entrega.
2. **Perfis + legenda + áudio:** `motor/perfis.mjs` (LaColmeia -18 LUFS,
   @eliellanca/canal 3D-IA -14), seletor de perfil no formulário, bloco do
   perfil no prompt do agente, temas de legenda sem caixa (`eliel`,
   `lacolmeia`, `gospel`), loudnorm final por destino e voz com `--destino`.
3. **Impeccable:** `PRODUCT.md` criado (init), contraste dos textos de apoio,
   título sem gradiente, mobile com barra inferior fixa + hambúrguer/gaveta,
   explicação vira helptip `?`, emoji fora dos títulos, foco visível.
4. **Copy:** varredura "o/do/ao Claude" → "agente" na interface (restam só
   "Claude Code" e nomes internos).
5. **Kit do Eliel dentro:** catálogos em `kit-eliel/` (17 estilos, 25 paletas,
   32 ganchos, 16 chamadas, 110 modelos), rota `/api/kit-eliel` e bloco do
   kit no prompt do agente.
6. **Fila com progresso e retomada:** `<id>.progresso.json` vira etapa na
   tela; servidor que reinicia no meio volta a acompanhar (`retomar()`).
7. **Testes do motor:** perfis, temas, kit e progresso da fila — 67 testes.
8. **Fork + licença:** `MIGRACAO-GIT.md` com o passo a passo; falta o toque
   do Eliel no Fork e a licença do original segue indefinida.

## Refinamento 18/12/2026 — v1.4.0 ("continue refinando")

- Lateral: modelo/esforço só aparecem com Claude Code (menu parou de cortar).
- Caminho da máquina fora da tela (`projetos/video-…`), emoji fora dos
  títulos, `alert()` do navegador virou aviso próprio.
- Glow quieto: detector da impeccable 154 → 42 (dark-glow 122 → 10).
- Perfil do canal também em Cortes, Tutorial e Animado; tema da legenda
  padrão segue o perfil no servidor.
- Vigia da fila re-acorda pedido preso em "processando" há 30+ min.
- README (badge 1.4.0) e LEIA-ME com agente/perfis.

## Refinamento 18/12/2026 — v1.5.0 ("continue resolvendo os problemas")

- index.html 5.277 → 2.450 linhas: estilo em `publico/estilo.css`, código em
  `publico/app.js` (arquivos dedicados, mesma ordem de carga).
- Rotas do agente/perfis/kit saíram do servidor para `interface/rotas-agente.mjs`.
- Detector 42 → 34: img de prévia com src válido, glow da tela fora,
  texto funcional 11 → 12px, ponto de status parado, grade de fundo fora.
  O resto é prévia de modelo de vídeo (miniatura de notícia, neon) — é o
  conteúdo que sai no vídeo, não a tela do programa.

## UX/UI profissional 18/12/2026 — v1.6.0 (impeccable critique em todas as janelas)

- Prints das 21 telas desktop + 4 mobile conferidos um a um.
- Um ? por título (antes até 4 enfileirados), menu em uma linha
  ("Cortes de animados"), título de Atualizações no padrão.
- Largura de leitura consistente, grades que preenchem, controles com
  altura/toque profissionais (44px), ação principal fixa no rodapé do
  formulário, estado vazio padrão, scrollbar/seleção/foco na cor do
  projeto, números tabulares, movimento reduzido respeitado.

## v1.7.0 — MCP inteligente (2026-12-18, pedido do Eliel)

- Servidor MCP local em `mcp/volktra-mcp.mjs` (stdio, sem dependências):
  8 ferramentas — status, perfis, kit, projetos, fila, pedido,
  criar_pedido, cancelar_pedido — para Muse, Claude Code, Gemini e Codex.
- Pedido criado pelo MCP entra na fila do Muse; nada publica sozinho,
  resultado volta pra aprovação. Guia de conexão em `mcp/README.md`.
- Testado ao vivo: initialize, tools/list (8), status, perfis, kit,
  criar_pedido + cancelar_pedido + pedido (status cancelado).

## v1.8.0 — MCP na tela (2026-12-18, "continue")

- Bloco "MCP inteligente" na tela Atualizações: 8 ferramentas e botão
  para copiar o comando do servidor MCP.

## v1.9.0 — MCP completo: recursos e conexões (2026-12-18, "continue refinando o MCP")

- MCP de 8 para 16 ferramentas: agentes, escolher_agente, fontes, temas,
  saude (servidor/fila/projetos), historico, conexoes (config pronta para
  Claude Code, Gemini, Codex e genérico) e regras.
- Recursos MCP: volktra://status, volktra://perfis, volktra://regras.
- Prompts MCP: editar-video e roteiro, já com as regras do Eliel.
- Testado ao vivo: initialize com tools/resources/prompts, 16 ferramentas,
  saude, conexoes, fontes, resources/list e prompts/get.

## v1.9.1 — Sidebar mobile corrigida (2026-12-18, apontado pelo Eliel)

- Menu lateral no celular abria em linha com itens cortados, sem rolagem
  e sem bloco do agente (CSS antigo não desfeito pelo tema). Agora abre
  em coluna com rolagem própria, itens inteiros, agente e rodapé
  visíveis e página travada com o menu aberto.

## v1.9.2 — Tela do MCP em dia (2026-12-18)

- Bloco MCP na tela Atualizações mostrava 8 ferramentas (v1.8.0) com o
  MCP já em 16 (v1.9.0): texto corrigido com as 16, recursos e prompts.
- Badge de versão do README atualizado (estava 1.4.0).
- Fila: pedido com resultado gravado não conta mais como pendente no
  MCP (status/saude/fila mostravam 1 fantasma do vídeo de teste).

## v1.10.0 — Novo vídeo em etapas (2026-12-18, "aplicar tudo nessa ordem" item 2)

- Tela Novo vídeo em Material → Estilo → Publicação, navegação clicável
  no topo, Voltar/Continuar e resumo curto antes de enviar.
- Blocos agrupados sem mudar ids: Material (nome/perfil, proporção,
  formato, vídeos, recorte, pessoa, webcam, narração), Estilo (legenda,
  modelo, roteiro), Publicação (música, plataformas, enxugar, enviar).
- Prints: ~/workspace/video/auditoria-volktra/etapas/novo-material.png e
  novo-publicacao.png. Testes 66 passando, 0 falhas.

## v1.10.1 — Servidor religando sozinho (item 3)

- `motor/vigia-servidor.mjs`: confere a porta 4600 a cada 15s e sobe
  `interface/servidor.mjs --sem-navegador` se cair. Uso:
  `node motor/vigia-servidor.mjs` (fica rodando; nesta máquina já está
  no ar em segundo plano, log em /tmp/vigia-volktra.log).
- Provado ao vivo: servidor morto na mão, fora do ar, religado pelo
  vigia em ~15s (HTTP 200 de volta).
- Banner honesto na tela quando /api/info não responde: "Motor local
  fora do ar…". No espaço o shim responde, então o banner não aparece.

## v1.10.2 — Estado vazio com ação (item 4)

- Helper `vazioAcao(texto, rotulo, tela)`: texto curto + botão direto
  pro próximo passo. Aplicado em Fontes, Voz, Estilos, Importar
  biblioteca, Meus vídeos, Cenas, Sons/músicas e vídeos baixados.
- Print: ~/workspace/video/auditoria-volktra/etapas/sons-vazio.png.

## v1.11.0 — Arquivos quebrados por tela/área (item 5)

- `app.js` (2.411 linhas) virou 5 arquivos na mesma ordem de carga:
  app-base.js (680), app-formularios.js (399), app-voz-roteiro.js (471),
  app-biblioteca.js (373), app-videos.js (488). Comportamento idêntico:
  print novo-depois-split.png igual ao novo-material.png, 0 erros de
  página, testes 66/0.
- Servidor: ajudantes puros (TIPOS, EXT_*, slug, nomeSeguro, json,
  lerCorpo) extraídos para `interface/servidor-ajudantes.mjs`;
  servidor.mjs 1.415 → 1.386 linhas. O restante do handler é um
  roteador único com closures do editor/projetos — quebrar mais exige
  refatorar as rotas por área com injeção, fatia própria.
- Correção no vigia: servidor morto por sinal (exitCode null) travava
  a religação; agora confere signalCode também.

## Roteiro do teste real LaColmeia (item 6 — pronto, aguardando Eliel)

Não executar sem material e aprovação do Eliel. Quando ele mandar:

1. Eliel envia 1 vídeo real de boneco (celular, vertical) e diz o gancho
   ou deixa o agente propor 3 ganchos honestos (personalização, acabamento
   conferido na mão, direto da oficina — sem preço, sem exclusividade falsa).
2. No espaço VolktraEditor ou no programa local: Novo vídeo → etapa
   Material (perfil LaColmeia @lacolmeia3d, vertical 9:16, anexar vídeo)
   → Estilo (legenda tema lacolmeia sem caixa, roteiro com gancho)
   → Publicação (Instagram, resumo conferido) → Enviar para edição.
3. Fila do Muse monta no motor local; acompanhar progresso no pedido.
4. Conferir o resultado: 1080x1920, legenda centralizada sem caixa/borda,
   áudio ~-18 LUFS pico ≤-2 dBTP medido, capa padrão Adapta, música de
   banda completa diferente dos últimos criativos, sem criança identificável.
5. Entregar pra aprovação do Eliel com quadro do vídeo e números medidos.
   Nada agenda nem publica sem aprovação da versão exata; agendamento,
   se aprovado, pelo Painel dos Instagrams conferindo duplicados.

## v1.12.0 — Rotas do servidor por área (2026-12-18, "continue refinando")

- `interface/rotas-biblioteca.mjs` (131 linhas): fontes, sons/músicas,
  Kit Premium, modelos, ganchos, temas e visuais saíram do servidor.
- `interface/rotas-voz.mjs` (77 linhas): aprimorador de voz inteiro.
- Servidor 1.386 → 1.215 linhas, comportamento idêntico (dependências
  injetadas; quem chama confere `res.writableEnded`).
- Prova ao vivo: /api/fontes, /api/temas, /api/sons, /api/vozes,
  /api/premium, /api/modelos, /api/ganchos, /api/visuais, /api/projetos,
  /api/perfis e /api/agente todos 200; testes 67 (66 ok, 1 pulado).
- Pendente com motivo: rotas de projetos/edição e estilos seguem no
  servidor — são o roteador central amarrado a editor, downloads,
  criadorEstilos e limpeza; extrair exige injeção maior, fatia própria.
  YouTube e Atualizações já eram módulos próprios.

## v1.12.1 — Correção da extração de rotas (2026-12-18)

- Arquivo em streaming (fonte/áudio) ainda não tinha terminado quando o
  servidor conferia `writableEnded`, caía na rota seguinte e derrubava o
  processo com ERR_HTTP_HEADERS_SENT. Conferência agora é
  `headersSent || writableEnded`, com trava igual em `enviarArquivo`.

## v1.13.0 — Prévias de estilo fiéis, sem genérico (2026-12-18)

- Prévia Notícia: saiu o selo "AO VIVO" e o "URGENTE" do letreiro;
  agora mostra o que o estilo faz (faixa NOVIDADE, título, letreiro
  AGORA), texto de 9px para 11px e vermelho com contraste AA.
- Prévia Neon: saiu o brilho (text-shadow) e as listras do sol;
  cores synthwave chapadas, título ciano claro legível.
- Prévia Caderno: margem vermelha sem borda lateral; Explicativo sem
  Arial Black (Exo 2 900, fonte do programa).
- Detector impeccable em interface/publico: 31 → 25 achados
  (advisory segue 4). Restante é sobretudo conteúdo que sai no vídeo
  (live, progresso) e kickers das telas — fatia própria.
- Print: ~/workspace/video/auditoria-volktra/refino/previas-estilos.png
  (Notícia/Neon só aparecem com Kit Premium instalado).

## v1.13.1 — Testes dos módulos puros (2026-12-18)

- Novo `interface/testes/puros.test.mjs` com 10 testes rápidos, sem
  render: slug/nomeSeguro/extensões, resolverTema/limparTema,
  textoQueContrasta/corAss, normalizarLayout/filtroLayout e slugSom.
- Suíte: 67 → 77 testes (76 ok, 1 pulado, 0 falhas).

## v1.14.0 — Acessibilidade e teclado (2026-12-18)

- Item ativo do menu (lateral e barra inferior) com `aria-current="page"`,
  removido dos demais a cada troca de tela.
- Esc fecha o modal aberto por cima (drawer já fechava; roteiro/prévia
  mantêm o Esc próprio, com cancelamento do pedido).
- Alvos de toque no celular ≥44px: botões, chips, atalhos e opções
  (menu 44, barra inferior 56, botão principal 48 medidos).
- Foco visível verde já existia global; provado com Tab headless
  (outline 2px no item focado), 0 erros de página.
- Print: ~/workspace/video/auditoria-volktra/refino/acessibilidade-mobile.png

## v2.1.0 — Mescla do upstream 2.0.0 (2026-12-20)

Upstream `o-dev-oculto/volktra-editor` 2.0.0 mesclado na base do Eliel
(cherry-pick por funcionalidade; index monolito/servidor/motor da base
preservados). Versão = upstream 2.0.0 + melhorias do Eliel.

Portado:
1. **Escolha de IA + Antigravity** (`interface/ias.mjs`): 5 agentes —
   **Muse padrão** (fila local, progresso, retomada) + Claude Code, Codex,
   Antigravity e Gemini opcionais. Modelo/esforço por IA no menu lateral.
   Permissões declaradas na tela/docs: Antigravity skip-permissions e
   Gemini yolo rodam sem pedir aprovação; Claude ferramentas limitadas;
   Codex sandbox workspace-write.
2. **Perfis de canal** (`interface/perfis.mjs` + `publico/perfis.js`,
   menu Canais): regras, modelos aprovados, fixos, padrão do canal e
   vídeo piloto. Estendido com LUFS/pico/tema de legenda/CTA; os 3 canais
   do Eliel semeados (LaColmeia -18, @eliellanca -14, canal 3D+IA -14,
   legenda sem caixa centralizada). Pedido guarda perfilCanal+perfil/LUFS.
   Upload de arquivo do perfil com teto de 500 MB.
3. **Mostrador de uso/tokens** (`GET /api/ia/uso`): conta + hoje/7 dias no
   menu lateral (Muse zerado, sem conta de CLI).
4. **Render sem placa de vídeo** (SwiftShader, `VOLKTRA_SEM_PLACA=1`) em
   animado/tutorial + x264 `veryfast` no fallback do editar.
5. **`travarBotao()/prepararBotao()`**: botão que não pode ser usado diz
   o que falta (aviso visível que treme no clique).
6. **Pedido salvo** (`#tela-sucesso` já existia): texto/modelo do agente.
7. `LICENSE` AGPL-3.0 do upstream; `motor/agentes.mjs` preserva o bloco
   do Eliel do AGENTS.md entre marcadores; instalador com menu de IA
   (opção 5 = fica o Muse); MCP segue com 16 ferramentas (enum inclui
   antigravity); badge do README corrigido para 2.1.0.

Mantido: temas eliel/lacolmeia/gospel, legenda sem caixa centralizada,
kit-eliel, impeccable/mobile/helptips/aria, aviso() sem alert(),
fallback Montserrat, exceções do .gitignore, script de testes da base.
