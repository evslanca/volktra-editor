// =====================================================================================
// VolktraEditor — KIT DE EFEITOS DO ELIEL (catálogos do kit-efeitos-video v2.0.1)
// Estilos, paletas, ganchos/chamadas e modelos ficam em kit-eliel/*.json e entram
// no prompt do agente e na rota /api/kit-eliel. Material original do Eliel,
// sem código/asset de kit pago.
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PASTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit-eliel');
const ler = (nome) => { try { return JSON.parse(fs.readFileSync(path.join(PASTA, nome), 'utf8')); } catch { return null; } };

export function catalogoKit() {
  const estilos = ler('estilos.json')?.estilos || [];
  const paletas = ler('paletas.json')?.paletas || [];
  const g = ler('ganchos.json') || {};
  const modelos = ler('modelos.json')?.modelos || [];
  return {
    estilos, paletas, modelos,
    ganchos: g.ganchos || [], chamadas: g.chamadas_finais || [],
    contagem: {
      estilos: estilos.length, paletas: paletas.length, modelos: modelos.length,
      ganchos: (g.ganchos || []).length, chamadas: (g.chamadas_finais || []).length,
    },
  };
}

const nomeDe = (x) => (typeof x === 'string' ? x : x?.id || x?.nome || '');

/** bloco curto para o prompt do agente: o que do kit ele pode usar nesta edição */
export function blocoKit() {
  const c = catalogoKit();
  if (!c.contagem.estilos) return '';
  const estilos = c.estilos.map(nomeDe).filter(Boolean).join(', ');
  return [
    `KIT DE EFEITOS DO ELIEL (kit-eliel/): ${c.contagem.estilos} estilos (${estilos}), ${c.contagem.paletas} paletas, ${c.contagem.ganchos} ganchos, ${c.contagem.chamadas} chamadas finais e ${c.contagem.modelos} modelos.`,
    'Use o estilo/paleta/gancho do kit que combina com o perfil do canal; gancho de venda sempre honesto (exclusividade = personalização, nunca "não existe em loja nenhuma").',
  ].join('\n');
}
