// Gera catalogo.json a partir de estilos/*/style.json (explainer-video, MIT).
// Uso: node motor/explainer/gerar-catalogo.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const CATEGORIAS = {
  'Product & App Showcases': 'Produto e lançamento',
  'Viral Shorts & Countdowns': 'Shorts virais e contagens',
  'AI Workflows & Tech Reviews': 'IA e tecnologia',
  'Investigations, Scams & True Crime': 'Investigação e crime',
  'Business, Money & Global Maps': 'Negócios, dinheiro e mapas',
  'How Things Work & 3D Cutaways': 'Como funciona e cortes 3D',
  'Mindset, Psychology & Books': 'Mente, psicologia e livros',
  'Cinematic Essays & Visual Craft': 'Ensaios e cinema',
};
const estilos = [];
for (const id of fs.readdirSync(path.join(AQUI, 'estilos')).sort()) {
  const arq = path.join(AQUI, 'estilos', id, 'style.json');
  if (!fs.existsSync(arq) || !fs.existsSync(path.join(AQUI, 'estilos', id, 'demo', 'index.html'))) continue;
  const s = JSON.parse(fs.readFileSync(arq, 'utf8'));
  estilos.push({
    id, nome: s.titleEn || id, categoria: CATEGORIAS[s.stationTitleEn] || s.stationTitleEn || 'Outros',
    ordem: s.order ?? 999, descricao: s.taglineEn || '', duracao: s.duration || null,
    formatos: s.supports || ['16:9', '9:16'], paleta: (s.palette || []).slice(0, 6),
    uso: (s.bestForEn || []).slice(0, 3), tech: (s.tech || []).slice(0, 4),
    referencia: s.benchmarkChannel?.handle || null,
  });
}
estilos.sort((a, b) => a.ordem - b.ordem);
const catalogo = {
  fonte: 'doorlessai/explainer-video', licenca: 'MIT', total: estilos.length,
  categorias: [...new Set(estilos.map((e) => e.categoria))], estilos,
};
fs.writeFileSync(path.join(AQUI, 'catalogo.json'), JSON.stringify(catalogo, null, 1));
console.log(`catalogo.json: ${estilos.length} estilos, ${catalogo.categorias.length} categorias`);
