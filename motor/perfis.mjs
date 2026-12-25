// =====================================================================================
// VolktraEditor — PERFIS DO ELIEL (canal → destino, áudio, legenda e regras do agente)
// O perfil escolhido no pedido manda no áudio final e entra no prompt do agente.
// Sem perfil, vale o destino: Instagram/TikTok/Kwai = -18 LUFS; YouTube = -14 LUFS.
// =====================================================================================

export const PERFIS = {
  lacolmeia: {
    nome: 'LaColmeia 3D (@lacolmeia3d)', destino: 'instagram', lufs: -18, pico: -2,
    legendaTema: 'lacolmeia', cta: 'Chamar no Direct/WhatsApp (nunca preço em comentário/DM)',
    regras: [
      'Boneco personalizado: exclusividade é a personalização (nome, cor, tema, tamanho), nunca dizer que o modelo "não existe em loja nenhuma" (alguns são free e estão em vários lugares).',
      'Qualidade = acabamento conferido na mão; preço baixo = direto da oficina, sem intermediário (sem citar valor).',
      'Mencionar a loja virtual www.lacolmeia.com.br; Espírito Santo primeiro.',
      'Nunca criança identificável em propaganda.',
    ],
  },
  eliellanca: {
    nome: '@eliellanca (gospel)', destino: 'youtube', lufs: -14, pico: -1.5,
    legendaTema: 'gospel', cta: 'Inscrever-se e comentar a palavra do vídeo',
    regras: [
      'Nunca escrever no título/descrição que o vídeo foi feito com ajuda de IA.',
      'Fé: Hebreus 11:1; nada de "fé forte/fé fraca" (Pedro: "homem de pequena fé", Mateus 14:31).',
      'Voz do Eliel falando na câmera fica original: só limpeza de EQ/compressão/volume.',
    ],
  },
  'canal-3d-ia': {
    nome: 'Canal novo 3D + Tech + IA', destino: 'youtube', lufs: -14, pico: -1.5,
    legendaTema: 'eliel', cta: 'Comentar a palavra-chave do vídeo',
    regras: [
      'IA aplicada à impressão 3D na bancada: peça na mão e custo medido em todo vídeo.',
      'Mascote palito preto e branco com detalhes vermelhos quando for animação.',
    ],
  },
  livre: {
    nome: 'Livre (sem perfil)', destino: 'youtube', lufs: -14, pico: -1.5,
    legendaTema: 'classico', cta: '', regras: [],
  },
};

export const perfilValido = (id) => Object.hasOwn(PERFIS, String(id || ''));
export const lerPerfil = (id) => PERFIS[perfilValido(id) ? id : 'livre'];

/** LUFS alvo: perfil manda; senão, plataforma (Instagram/TikTok/Kwai -18, resto -14) */
export function lufsAlvo({ perfil = '', plataformas = [], lufs = null } = {}) {
  if (Number.isFinite(+lufs) && lufs !== null && lufs !== '') return Math.max(-24, Math.min(-8, +lufs));
  if (perfilValido(perfil) && perfil !== 'livre') return PERFIS[perfil].lufs;
  const p = (plataformas || []).map((x) => String(x).toLowerCase());
  return p.some((x) => ['instagram', 'tiktok', 'kwai'].includes(x)) ? -18 : -14;
}
export function picoAlvo({ perfil = '', plataformas = [] } = {}) {
  if (perfilValido(perfil) && perfil !== 'livre') return PERFIS[perfil].pico;
  return lufsAlvo({ plataformas }) === -18 ? -2 : -1.5;
}

/** bloco de regras do perfil para o prompt do agente */
export function blocoPerfil(id) {
  if (!perfilValido(id) || id === 'livre') return '';
  const p = PERFIS[id];
  return [
    `PERFIL DO CANAL: ${p.nome}. Destino: ${p.destino}. Áudio final em ${p.lufs} LUFS (pico até ${p.pico} dBTP), medido antes de entregar.`,
    `Legenda: tema "${p.legendaTema}", padrão aprovado v5 (Eliel 20/12/2026): trechos curtos de 2-4 palavras por frame, nunca frase inteira; Anton maiúscula grande (~108px em 1080x1920), sem caixa, sem borda e sem linha em volta, centralizada no centro exato do quadro, só texto com contorno forte; palavra sendo lida em amarelo #FFC928 no tempo da voz, layout fixo (só a cor muda), legível no celular sem zoom. Âncora do meio: frase composta curta fiel ao roteiro, nunca palavra solta sozinha (ex.: SOBRE O MAR, COMEÇOU A AFUNDAR, ELE DISSE: VEM); frase longa em duas linhas equilibradas; Anton grande (~124px) dourada/coral por emoção, nunca serifada decorativa; tempero: pop elástico na frase falada, brilho suave + shine uma vez, traço pincel sob a última linha, fade de saída; sem cobrir rosto.`,
    p.cta ? `Chamada final: ${p.cta}.` : '',
    ...p.regras.map((r) => `- ${r}`),
  ].filter(Boolean).join('\n');
}
