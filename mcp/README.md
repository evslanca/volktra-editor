# MCP inteligente do VolktraEditor

Servidor MCP local (stdio, sem dependências) para qualquer agente usar o
VolktraEditor por ferramentas, sem abrir a tela: Muse, Claude Code, Codex, Antigravity e Gemini.

## Ferramentas

- `status` — versão, agente editor-chefe, pedidos pendentes, projetos
- `perfis` — perfis de canal com LUFS, pico e tema de legenda
- `kit` — catálogo do kit de efeitos do Eliel
- `projetos` — projetos, perfil, formato e se já tem vídeo editado
- `fila` — pedidos aguardando/processando na fila do Muse
- `pedido` — status, progresso ao vivo e resultado de um pedido
- `criar_pedido` — cria pedido de edição ou pergunta na fila do Muse
- `cancelar_pedido` — cancela pedido ainda aguardando

Regra: nada publica sozinho. Pedido criado é montado no motor local e o
resultado volta para aprovação do Eliel.

## Conectar

Comando do servidor (ajuste o caminho da pasta do programa):

```json
{
  "mcpServers": {
    "volktraeditor": {
      "command": "node",
      "args": ["C:/caminho/volktra-editor/mcp/volktra-mcp.mjs"]
    }
  }
}
```

- Claude Code: `claude mcp add volktraeditor -- node <pasta>/mcp/volktra-mcp.mjs`
- Gemini CLI: bloco `mcpServers` no `settings.json` dele
- Codex: bloco `[mcp_servers.volktraeditor]` no `config.toml` dele
