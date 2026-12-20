#!/usr/bin/env node
// Vigia do servidor: se a porta 4600 cair, sobe a interface de novo.
// Uso: node motor/vigia-servidor.mjs  (fica rodando; Ctrl+C para parar)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = Number(process.env.PORTA || 4600);
const INTERVALO_MS = 15000;
let filho = null;

async function noAr() {
  try {
    const r = await fetch(`http://127.0.0.1:${PORTA}/api/info`, { signal: AbortSignal.timeout(2000) });
    return r.ok;
  } catch { return false; }
}

async function conferir() {
  if (await noAr()) return;
  if (filho && filho.exitCode === null && !filho.signalCode) return; // já subindo
  console.log(`[vigia] porta ${PORTA} fora do ar, religando o servidor…`);
  filho = spawn(process.execPath, [path.join(RAIZ, 'interface', 'servidor.mjs'), '--sem-navegador'], {
    cwd: RAIZ, stdio: 'inherit', env: { ...process.env, PORTA: String(PORTA) },
  });
  filho.on('exit', (codigo) => console.log(`[vigia] servidor saiu (código ${codigo}), confiro de novo em ${INTERVALO_MS / 1000}s`));
}

console.log(`[vigia] vigiando http://127.0.0.1:${PORTA} a cada ${INTERVALO_MS / 1000}s`);
await conferir();
setInterval(conferir, INTERVALO_MS);
