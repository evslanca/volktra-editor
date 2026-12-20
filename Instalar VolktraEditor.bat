@echo off
chcp 65001 >nul
title Instalar VolktraEditor
cd /d "%~dp0"
echo.
echo  ==========================================================
echo     VolktraEditor - instalação
echo  ==========================================================
echo   Pode rodar de novo quando quiser: só instala o que faltar.
echo.

rem ---------------------------------------------------------------- Node.js
rem confere RODANDO o node (o "where" acha restos de instalações antigas que não funcionam)
call :achar_node
if errorlevel 1 goto sem_node
:node_ok
set "NODE_MAIOR=0"
for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node" 2^>nul') do set "NODE_MAIOR=%%v"
if %NODE_MAIOR% LSS 20 (
  echo  O Node.js deste computador é antigo. Instale a versão LTS em https://nodejs.org e rode este instalador de novo.
  goto erro
)

rem ---------------------------------------------------------------- bibliotecas
echo  [1/3] Instalando as bibliotecas (ffmpeg, Whisper, Playwright)...
if exist package-lock.json (
  call npm.cmd ci --no-audit --no-fund --loglevel=error
) else (
  call npm.cmd install --no-audit --no-fund --loglevel=error
)
if errorlevel 1 (
  echo.
  echo  Não consegui instalar as bibliotecas. Confira a internet e tente de novo.
  goto erro
)

rem ---------------------------------------------------------------- assistente de IA (quem monta a edição)
echo.
echo  [2/3] Assistente de IA (é ele que monta a edição dos vídeos)
echo.
echo     1 - Claude Code  (Anthropic)  - conta Claude Pro ou Max
echo     2 - Codex        (OpenAI)     - conta ChatGPT
echo     3 - Antigravity  (Google)     - conta Google
echo     4 - Gemini CLI   (Google)     - conta Google
echo     5 - Pular (fica o Muse, agente padrao do Eliel, pela fila local)
echo.
choice /c 12345 /n /m " Qual IA você quer usar? Digite o número: "
set "IA="
if errorlevel 5 goto conferir
if errorlevel 4 (set "IA=gemini" & set "IA_CMD=gemini" & set "IA_NOME=Gemini CLI" & set "IA_ENTRAR=gemini" & goto ia_escolhida)
if errorlevel 3 (set "IA=antigravity" & set "IA_CMD=agy" & set "IA_NOME=Antigravity" & set "IA_ENTRAR=agy login" & goto ia_escolhida)
if errorlevel 2 (set "IA=codex" & set "IA_CMD=codex" & set "IA_NOME=Codex" & set "IA_ENTRAR=codex login" & goto ia_escolhida)
set "IA=claude" & set "IA_CMD=claude" & set "IA_NOME=Claude Code" & set "IA_ENTRAR=claude auth login"

:ia_escolhida
rem Claude instalado mas fora do PATH ("claude não é reconhecido"): usa a pasta do instalador oficial; o instalar.mjs grava no PATH de vez
if "%IA%"=="claude" (where claude >nul 2>nul || if exist "%USERPROFILE%\.local\bin\claude.exe" set "PATH=%PATH%;%USERPROFILE%\.local\bin")
where %IA_CMD% >nul 2>nul
if not errorlevel 1 (
  echo  %IA_NOME% já está instalado.
  goto ia_entrar
)
echo  O %IA_NOME% não está instalado.
choice /c SN /m " Instalar o %IA_NOME% agora (instalador oficial)"
if errorlevel 2 goto conferir
if "%IA%"=="claude" (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"
  set "PATH=%PATH%;%USERPROFILE%\.local\bin"
)
if "%IA%"=="codex" call npm.cmd install -g @openai/codex --no-audit --no-fund --loglevel=error
if "%IA%"=="gemini" call npm.cmd install -g @google/gemini-cli --no-audit --no-fund --loglevel=error
if "%IA%"=="antigravity" powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://antigravity.google/cli/install.ps1 | iex"
rem o npm põe os comandos em %APPDATA%\npm e o Antigravity em %LOCALAPPDATA%\agy\bin (os terminais novos já enxergam; aqui acrescenta para esta janela)
if exist "%APPDATA%\npm" set "PATH=%PATH%;%APPDATA%\npm"
if exist "%LOCALAPPDATA%\agy\bin" set "PATH=%PATH%;%LOCALAPPDATA%\agy\bin"
where %IA_CMD% >nul 2>nul
if errorlevel 1 (
  echo  Terminou a instalação do %IA_NOME%, mas esta janela ainda não enxerga o comando "%IA_CMD%".
  echo  Depois de tudo, FECHE esta janela, abra um terminal e digite  %IA_ENTRAR%  para entrar com a sua conta.
  goto conferir
)

:ia_entrar
rem entrar na conta: já conectado = só avisa; senão abre o login da própria IA (navegador) e confere de novo
node motor\entrar-ia.mjs --ia %IA%

:conferir
rem ---------------------------------------------------------------- conferência final + modelos do Whisper
echo.
echo  [3/3] Conferindo tudo e baixando os modelos de reconhecimento de fala...
if defined IA (node motor\instalar.mjs --ia %IA%) else (node motor\instalar.mjs)
if errorlevel 1 goto erro

echo.
echo  Pronto! Para abrir: dois cliques em "Abrir VolktraEditor.bat".
echo  Para trocar de agente depois: no programa, menu lateral, "Agente editor-chefe"
echo  (a IA nova precisa estar instalada: rode este instalador de novo e escolha ela).
echo.
pause
exit /b 0

:achar_node
node -v >nul 2>nul
if not errorlevel 1 exit /b 0
rem não rodou: procura nas pastas onde o instalador do Node coloca ele (vale também logo depois de instalar, sem reabrir)
for %%d in ("%ProgramFiles%\nodejs" "%LOCALAPPDATA%\Programs\nodejs") do (
  if exist "%%~d\node.exe" (
    set "PATH=%%~d;%PATH%"
    exit /b 0
  )
)
exit /b 1

:sem_node
echo  Falta o Node.js (o programa que roda o VolktraEditor).
where node >nul 2>nul
if not errorlevel 1 (
  echo  Achei um "node" que não funciona neste computador ^(resto de uma instalação antiga^):
  where node
  echo  Instalar o Node.js de novo resolve.
)
where winget >nul 2>nul
if errorlevel 1 goto sem_winget
choice /c SN /m " Instalar o Node.js LTS agora pelo winget"
if errorlevel 2 goto sem_winget
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
echo.
call :achar_node
if not errorlevel 1 (
  echo  Node.js instalado. Continuando a instalação...
  echo.
  goto node_ok
)
echo  Terminou a instalação do Node.js. FECHE esta janela e rode o "Instalar VolktraEditor.bat" de novo.
echo  Se aparecer este mesmo aviso, reinicie o computador e rode de novo.
pause
exit /b 0

:sem_winget
echo  Baixe e instale a versão LTS em https://nodejs.org e depois rode este instalador de novo.
goto erro

:erro
echo.
echo  A instalação não terminou. Veja a mensagem acima.
pause
exit /b 1
