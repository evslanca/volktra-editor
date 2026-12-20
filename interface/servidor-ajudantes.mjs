// Ajudantes do servidor da interface: texto, arquivos e respostas HTTP.
import path from 'node:path';

export const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.json': 'application/json',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/mp4', '.mkv': 'video/x-matroska', '.srt': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac',
};
export const EXT_VIDEO = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v'];
export const EXT_AUDIO = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.webm']; // .webm = narração gravada no próprio app (Gravar narração)
export const EXT_IMAGEM = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif']; // materiais de apoio do vídeo animado (cards, ícones, prints)

// "Meu Vídeo Novo!" → "meu-video-novo"
export function slug(txt) {
  return String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

// nome de arquivo seguro (sem pastas, sem caracteres proibidos no Windows)
export function nomeSeguro(nome) {
  const base = path.basename(String(nome || '')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return base && base !== '.' && base !== '..' ? base.slice(0, 150) : null;
}

export function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

export async function lerCorpo(req, limite = 2_000_000, bruto = false) {
  let tam = 0; const partes = [];
  for await (const p of req) { tam += p.length; if (tam > limite) throw new Error('corpo grande demais'); partes.push(p); }
  const b = Buffer.concat(partes);
  return bruto ? b : b.toString('utf8');
}

