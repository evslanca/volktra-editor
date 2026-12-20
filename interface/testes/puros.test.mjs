// Testes dos módulos puros (sem render, sem rede): ajudantes do servidor,
// temas de legenda, layout de cortes e slug de sons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slug, nomeSeguro, TIPOS, EXT_VIDEO, EXT_AUDIO } from '../servidor-ajudantes.mjs';
import { resolverTema, limparTema, textoQueContrasta, corAss, TEMAS } from '../../motor/temas.mjs';
import { normalizarLayout, filtroLayout } from '../../motor/layout.mjs';
import { slugSom, LIMITES } from '../../motor/sons.mjs';

test('slug: acento, espaço e pontuação viram hífen limpo', () => {
  assert.equal(slug('Meu Vídeo Novo!'), 'meu-video-novo');
  assert.equal(slug('  Ação & Reação  '), 'acao-reacao');
  assert.equal(slug(''), '');
  assert.equal(slug(null), '');
  assert.ok(slug('a'.repeat(100)).length <= 60);
});

test('nomeSeguro: tira pasta e caractere proibido, recusa vazio', () => {
  assert.equal(nomeSeguro('../../etc/passwd'), 'passwd');
  assert.equal(nomeSeguro('video:final?.mp4'), 'video_final_.mp4');
  assert.equal(nomeSeguro(''), null);
  assert.equal(nomeSeguro('..'), null);
});

test('extensões e tipos cobrem o que a tela envia', () => {
  assert.ok(EXT_VIDEO.includes('.mp4') && EXT_AUDIO.includes('.mp3'));
  assert.equal(TIPOS['.mp4'], 'video/mp4');
  assert.equal(TIPOS['.ttf'], 'font/ttf');
});

test('resolverTema: tema inválido cai no padrão, cor inválida é ignorada', () => {
  const r = resolverTema({ tema: 'nao-existe', cor: 'vermelho' });
  assert.equal(r.tema, 'classico');
  assert.equal(r.cor, TEMAS.classico.cor);
  assert.equal(resolverTema({ tema: 'lacolmeia' }).estilo, 'cor');
});

test('limparTema: só guarda o que difere do tema', () => {
  assert.deepEqual(limparTema({ tema: 'gospel' }), { tema: 'gospel' });
  const c = limparTema({ tema: 'gospel', destaque: '#00FF00', maiusculas: false });
  assert.equal(c.destaque, '#00FF00');
  assert.equal(c.maiusculas, false);
});

test('textoQueContrasta e corAss', () => {
  assert.equal(textoQueContrasta('#FFFFFF'), '#000000');
  assert.equal(textoQueContrasta('#000000'), '#FFFFFF');
  assert.equal(corAss('#22F23C'), '&H003CF222&');
});

test('normalizarLayout: normal/inválido vira null, valores são limitados', () => {
  assert.equal(normalizarLayout(null), null);
  assert.equal(normalizarLayout({ tipo: 'normal' }), null);
  assert.equal(normalizarLayout({ tipo: 'x' }), null);
  const l = normalizarLayout({ tipo: 'jogo', proporcaoCam: 9, legenda: 'lado', focoX: 2 });
  assert.equal(l.proporcaoCam, 0.5);
  assert.equal(l.legenda, 'meio');
  assert.equal(l.focoX, 1);
});

test('normalizarLayout: webcam sem área marcada dá erro claro', () => {
  assert.throws(() => normalizarLayout({ tipo: 'cam-jogo' }), /webcam/);
});

test('filtroLayout: monta filtro 9:16 com legenda no meio', () => {
  const f = filtroLayout({ tipo: 'cam-jogo', cam: { x: 0.7, y: 0.7, w: 0.3, h: 0.3 } }, 1920, 1080);
  assert.ok(f.filtro.includes('vstack'));
  assert.ok(f.filtro.endsWith('[v]'));
  assert.ok(f.legendaY > 0 && f.legendaY < 1920);
  assert.equal(filtroLayout({ tipo: 'normal' }, 1920, 1080), null);
});

test('slugSom e limites de som', () => {
  assert.equal(slugSom('Palmas Felizes!'), 'palmas-felizes');
  assert.ok(LIMITES.efeitoMax > LIMITES.efeitoAuto);
  assert.ok(LIMITES.musicaMax > LIMITES.musicaMin);
});
