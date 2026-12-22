const test = require('node:test');
const assert = require('node:assert');
const H = require('../src/hoja-inventario.js');

const filtrados = [{ sku: 'A' }, { sku: 'B' }];

test('sin filtros pide todo el inventario', () => {
  const p = H.armarPeticion({ filtrados, q: '  ', cat: 'Todas', stockFilter: 'todos' });
  assert.deepStrictEqual(p, { skus: null, agrupar: 'sku', ciego: false, filtros: '' });
});

test('con filtros manda los SKU en pantalla y los describe', () => {
  const p = H.armarPeticion({ filtrados, q: 'gel ', cat: 'COFIA', stockFilter: 'bajo', agrupar: 'ubicacion', ciego: true });
  assert.deepStrictEqual(p.skus, ['A', 'B']);
  assert.strictEqual(p.agrupar, 'ubicacion');
  assert.strictEqual(p.ciego, true);
  assert.strictEqual(p.filtros, 'Búsqueda: gel, Categoría: COFIA, Stock bajo');
});

test('la descripción de filtros no pasa de 200 caracteres', () => {
  assert.strictEqual(H.describirFiltros({ q: 'x'.repeat(500) }).length, 200);
});
