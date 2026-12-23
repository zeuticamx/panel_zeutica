// ===== Tests del cálculo de total de piezas por SKU (Ubicaciones) =====
// Ejecutar: node --test tests/ubicaciones-logica.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ubi = require('../src/ubicaciones-logica.js');

test('SKUs especiales aplican su múltiplo', () => {
  assert.equal(ubi.calcularTotalPiezas(3, 'CUBMANBLA'), 60);
  assert.equal(ubi.calcularTotalPiezas(3, 'CUBBARBLA'), 60);
  assert.equal(ubi.calcularTotalPiezas(3, 'BOLECO17'), 60);
  assert.equal(ubi.calcularTotalPiezas(3, 'BOLECO38'), 15);
});

test('SKU no listado usa el default 10', () => {
  assert.equal(ubi.MULTIPLO_DEFAULT, 10);
  assert.equal(ubi.obtenerMultiplo('GELALC-250'), 10);
  assert.equal(ubi.calcularTotalPiezas(7, 'GELALC-250'), 70);
});

test('coincidencia exacta: variantes del SKU usan default', () => {
  assert.equal(ubi.obtenerMultiplo('CUBMANBLA-2'), 10);
  assert.equal(ubi.obtenerMultiplo('BOLECO'), 10);
});

test('normaliza mayúsculas y espacios', () => {
  assert.equal(ubi.obtenerMultiplo(' boleco38 '), 5);
});

test('SKU vacío o indefinido usa default', () => {
  assert.equal(ubi.obtenerMultiplo(''), 10);
  assert.equal(ubi.obtenerMultiplo(undefined), 10);
  assert.equal(ubi.obtenerMultiplo(null), 10);
});

test('cantidades inválidas o cero dan 0; string numérico se convierte', () => {
  assert.equal(ubi.calcularTotalPiezas(0, 'BOLECO17'), 0);
  assert.equal(ubi.calcularTotalPiezas(null, 'BOLECO17'), 10 * 0 || 0);
  assert.equal(ubi.calcularTotalPiezas(undefined, 'X'), 0);
  assert.equal(ubi.calcularTotalPiezas('abc', 'X'), 0);
  assert.equal(ubi.calcularTotalPiezas(-5, 'X'), 0);
  assert.equal(ubi.calcularTotalPiezas('4', 'X'), 40);
});

test('sumarTotalPiezas suma todas las ubicaciones del SKU', () => {
  const ubs = [{ sku: 'BOLECO38', cantidad: 2 }, { cantidad: 3 }];
  assert.equal(ubi.sumarTotalPiezas(ubs, 'BOLECO38'), 25);
  assert.equal(ubi.sumarTotalPiezas([], 'X'), 0);
  assert.equal(ubi.sumarTotalPiezas(undefined, 'X'), 0);
});

test('warehouse_id Oficina (cualquier capitalización) multiplica por 1', () => {
  for (const w of ['Oficina', 'oficina', 'OFICINA', ' oficina ']) {
    assert.equal(ubi.calcularTotalPiezas(3, 'CUBMANBLA', w), 3);
    assert.equal(ubi.calcularTotalPiezas(3, 'SKU-X', w), 3);
  }
  assert.equal(ubi.calcularTotalPiezas(3, 'SKU-X', 'CEDIS-E5'), 30);
});

test('ESPFARBLA multiplica por 1', () => {
  assert.equal(ubi.obtenerMultiplo('ESPFARBLA'), 1);
  assert.equal(ubi.obtenerMultiplo('espfarbla', 'CEDIS-A1'), 1);
  assert.equal(ubi.calcularTotalPiezas(5, 'ESPFARBLA'), 5);
});

test('BOLECO30 multiplica por 5', () => {
  assert.equal(ubi.obtenerMultiplo('BOLECO30'), 5);
  assert.equal(ubi.calcularTotalPiezas(2, 'BOLECO30'), 10);
});

test('sumarTotalPiezas respeta Oficina por ubicación', () => {
  const ubs = [{ cantidad: 2, warehouse_id: 'OFICINA' }, { cantidad: 2, warehouse_id: 'CEDIS-E5' }];
  assert.equal(ubi.sumarTotalPiezas(ubs, 'SKU-X'), 2 + 20);
});

test('validarTraspaso exige múltiplo exacto al empaquetar desde Oficina', () => {
  const base = { origenId: 1, destinoId: 2, cantidad: 40, stockOrigen: 100, multiplo: 20, destinoEsOficina: false, origenEsOficina: true };
  assert.equal(ubi.validarTraspaso(base), null);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 41 }), /múltiplo de 20/);
  assert.equal(ubi.validarTraspaso({ ...base, origenEsOficina: false }), null); // sin Oficina no aplica
});

test('detalleTotalPiezas devuelve cantidad, múltiplo y total', () => {
  assert.deepEqual(ubi.detalleTotalPiezas(3, 'BOLECO17', 'CEDIS-A1'), { cantidad: 3, multiplo: 20, total: 60 });
  assert.deepEqual(ubi.detalleTotalPiezas(5, 'ESPFARBLA', 'Oficina'), { cantidad: 5, multiplo: 1, total: 5 });
  assert.equal(ubi.detalleTotalPiezas('abc', 'X', 'Y'), null);
  assert.equal(ubi.detalleTotalPiezas(-2, 'X', 'Y'), null);
});

test('convertirTraspaso desempaqueta a Oficina y empaqueta desde Oficina', () => {
  assert.deepEqual(
    ubi.convertirTraspaso({ cantidad: 3, multiplo: 20, destinoEsOficina: true, origenEsOficina: false }),
    { restaOrigen: 3, sumaDestino: 60, factor: 20, modo: 'desempaquetar' });
  assert.deepEqual(
    ubi.convertirTraspaso({ cantidad: 40, multiplo: 20, destinoEsOficina: false, origenEsOficina: true }),
    { restaOrigen: 40, sumaDestino: 2, factor: 20, modo: 'empaquetar' });
  assert.deepEqual(
    ubi.convertirTraspaso({ cantidad: 3, multiplo: 20, destinoEsOficina: false, origenEsOficina: false }),
    { restaOrigen: 3, sumaDestino: 3, factor: 1, modo: 'directo' });
  assert.equal(ubi.convertirTraspaso({ cantidad: 0, multiplo: 20 }), null);
});

test('validarTraspaso exige origen, destino distinto y stock suficiente', () => {
  const base = { origenId: 1, destinoId: 2, cantidad: 3, stockOrigen: 10 };
  assert.equal(ubi.validarTraspaso(base), null);
  assert.match(ubi.validarTraspaso({ ...base, origenId: '' }), /origen/);
  assert.match(ubi.validarTraspaso({ ...base, destinoId: null }), /destino/);
  assert.match(ubi.validarTraspaso({ ...base, destinoId: 1 }), /diferentes/);
  assert.match(ubi.validarTraspaso({ ...base, destinoId: '1' }), /diferentes/);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 0 }), /entero mayor/);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 2.5 }), /entero mayor/);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 'abc' }), /entero mayor/);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 11 }), /insuficiente/);
  assert.match(ubi.validarTraspaso({ ...base, cantidad: 11 }), /disponible: 10/);
  assert.equal(ubi.validarTraspaso({ ...base, cantidad: '10' }), null);
});

test('esOficina reconoce variantes (0ficina, OFICINA, acentos, espacios)', () => {
  for (const w of ['Oficina', '0ficina', 'OFICINA', ' oficina ', 'Ofícina', 'Of1cina', 'OFIC1NA', 'ofi-cina',
    'ofcina', 'ofisina', 'oficna', 'OFIZINA', 'officina', '0fsina'])
    assert.equal(ubi.esOficina(w), true, w);
  for (const w of ['A1-03', 'Oficina 2', 'Ofic', 'Oficio', 'Oficin', 'Ficina', '', null, undefined, 'Bodega'])
    assert.equal(ubi.esOficina(w), false, String(w));
});

test('una tarjeta Oficina en negativo cuenta como negativa; en otras celdas sigue en 0', () => {
  assert.equal(ubi.calcularTotalPiezas(-3, 'X', '0ficina'), -3);
  assert.equal(ubi.calcularTotalPiezas(-3, 'X', 'A1-03'), 0);
  assert.equal(ubi.sumarTotalPiezas([{ cantidad: 5, warehouse_id: 'A1' }, { cantidad: -2, warehouse_id: 'OFICINA' }], 'X'), 48);
});

test('Piso FULL / FBA: se reconocen variantes y cuentan piezas', () => {
  const L = require('../src/ubicaciones-logica.js');
  for (const w of ['Piso FULL', 'piso full', 'pisofull', ' PISO-Full ', 'P1so FU11']) assert.strictEqual(L.tipoPiso(w), 'full', w);
  for (const w of ['PISOfba', 'Piso FBA']) assert.strictEqual(L.tipoPiso(w), 'fba', w);
  for (const w of ['Piso', 'FULL', 'Piso FULL 2', 'Oficina', 'A1-03', null]) assert.strictEqual(L.tipoPiso(w), null, String(w));
  assert.strictEqual(L.calcularTotalPiezas(30, 'GEL', 'Piso FULL'), 30);
  assert.strictEqual(L.esSuelta('Oficina'), true);
  assert.strictEqual(L.esSuelta('A1'), false);
});
