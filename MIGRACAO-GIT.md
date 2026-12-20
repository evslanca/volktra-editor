# Migração para o GitHub (fork) — preparada, falta 1 toque do Eliel

Estado: o VolktraEditor roda local em `~/workspace/video/volktra-editor`,
branch `melhorias-eliel`, com commits próprios sobre o original
(`o-dev-oculto/volktra-editor`). O app do Muse no GitHub não cria
repositório nem fork (tentativa em 18/12/2026 deu 403), por isso o fork
ainda não existe.

## O toque que falta (Eliel, 1 minuto)

1. Abrir https://github.com/o-dev-oculto/volktra-editor
2. Tocar em **Fork** → criar em `3vs14nc4-rgb/volktra-editor`
3. Avisar aqui: "fork criado"

## O que o Muse faz depois (sozinho)

1. Adiciona o fork como remote e envia a branch `melhorias-eliel`.
2. Lê a branch e os commits de volta no GitHub para conferir.
3. Mantém `upstream` apontando para o original, para puxar atualizações
   sem perder as melhorias (o atualizador interno já protege arquivo mexido).

## Licença (decisão pendente)

O repositório original não tem arquivo de licença do código próprio na raiz
(só `licencas/TERCEIROS.txt`, licenças de fontes e a MIT do UltraFace).
Sem licença, o padrão legal é "todos os direitos reservados" do autor:
uso pessoal e fork no GitHub são o caminho normal, mas redistribuir ou
vender o programa derivado precisa de permissão do autor ou de uma licença
que ele publique. Não inventar licença por ele.
