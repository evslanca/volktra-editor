# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Eliel, criador e vendedor (LaColmeia 3D, canal gospel @eliellanca e canal novo
de impressão 3D/tech/IA). Usa no computador e no celular para montar vídeos
curtos e longos sem editar na mão: anexa o material, escreve o roteiro do que
quer, aprova a versão exata e publica ele mesmo.

## Product Purpose

Editor local de vídeo vertical/horizontal com agente editor-chefe (Muse por
padrão; Claude Code, Gemini e Codex opcionais): legenda palavra por palavra,
textos que pulam, zoom, efeitos, música, cortes de vídeo longo, vídeo animado
do roteiro, carrossel, thumbnail, área YouTube e aprimorador de voz. Sucesso =
vídeo pronto para aprovação, com legenda e áudio nas regras do Eliel, sem
depender de assinatura de um único agente.

## Positioning

O agente é trocável e o motor é local: o mesmo pedido roda com Muse (fila
local), Claude Code, Gemini ou Codex, e nada é publicado sozinho.

## Operating Context

Programa local (servidor em 127.0.0.1), projetos em pastas, Whisper local para
a fala, ffmpeg para render. Perfis por canal mandam em destino, LUFS, legenda
e regras: LaColmeia (@lacolmeia3d, Instagram -18 LUFS), @eliellanca (YouTube
-14 LUFS) e canal 3D/IA.

## Capabilities and Constraints

- Legenda e título sem caixa/borda/linha, centralizados no centro do quadro.
- Áudio medido antes de entregar: Instagram ~-18 LUFS (pico ≤-2 dBTP),
  YouTube -14 LUFS.
- Nunca preço em comentário/DM; nunca criança identificável em propaganda;
  nunca mencionar IA no título/descrição do YouTube.
- Interface em pt-BR, densa e escaneável, títulos em 1 linha, ícones em tudo,
  explicação só em helptip `?`, mobile como app (barra inferior + hambúrguer).
- Licença do código original ainda não definida; fork no GitHub pendente.

## Brand Commitments

Nome VolktraEditor, identidade escura com verde (incumbente do original).
Voz direta, concreta, sem texto genérico nem enfeite.

## Evidence on Hand

Código e exemplos em `exemplos/`, roteiro de melhorias em
`MELHORIAS-ELIEL.md`, regras do agente em `AGENTS.md`. Sem depoimentos,
preços ou métricas de usuário para inventar.

## Product Principles

1. O Eliel aprova a versão exata; nada publica sozinho.
2. Regra do canal vence padrão genérico (legenda, áudio, CTA).
3. Estado real na tela: sem placeholder, sem número inventado.
4. Um pedido, qualquer agente: Muse padrão, os outros a um toque.
5. Denso e escaneável antes de bonito e vazio.

## Accessibility & Inclusion

Contraste de texto ≥4.5:1, foco visível no teclado, alvos de toque ≥44px no
mobile, títulos em uma linha sem cortar o sentido.
