// Testes do motor: perfis do Eliel, temas de legenda sem caixa e kit de efeitos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERFIS, lufsAlvo, picoAlvo, blocoPerfil } from '../../motor/perfis.mjs';
import { TEMAS, resolverTema } from '../../motor/temas.mjs';
import { catalogoKit, blocoKit } from '../../motor/kit-eliel.mjs';

test('perfis: LaColmeia é Instagram -18, @eliellanca é YouTube -14', () => {
  assert.equal(PERFIS.lacolmeia.lufs, -18);
  assert.equal(PERFIS.eliellanca.lufs, -14);
  assert.equal(lufsAlvo({ perfil: 'lacolmeia' }), -18);
  assert.equal(lufsAlvo({ plataformas: ['instagram'] }), -18);
  assert.equal(lufsAlvo({ plataformas: ['youtube'] }), -14);
  assert.equal(lufsAlvo({ lufs: -16 }), -16);
  assert.equal(picoAlvo({ perfil: 'lacolmeia' }), -2);
});

test('bloco do perfil leva as regras honestas de venda', () => {
  const b = blocoPerfil('lacolmeia');
  assert.match(b, /-18 LUFS/);
  assert.match(b, /sem caixa/);
  assert.match(b, /nunca dizer que o modelo/);
  assert.equal(blocoPerfil('livre'), '');
});

test('temas do Eliel: legenda sem caixa (estilo cor)', () => {
  for (const id of ['eliel', 'lacolmeia', 'gospel']) {
    assert.ok(TEMAS[id], `tema ${id} existe`);
    assert.equal(TEMAS[id].estilo, 'cor');
    assert.equal(resolverTema({ tema: id }).estilo, 'cor');
  }
});

test('kit do Eliel dentro: catálogos completos', () => {
  const c = catalogoKit();
  assert.equal(c.contagem.estilos, 17);
  assert.equal(c.contagem.paletas, 25);
  assert.equal(c.contagem.ganchos, 32);
  assert.equal(c.contagem.modelos, 110);
  assert.match(blocoKit(), /KIT DE EFEITOS DO ELIEL/);
});
