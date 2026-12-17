// Pruebas de la lógica pura de Stock MeLi (panel_gerencia/src/meli-stock-logica.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/meli-stock-logica.js');

test('normalizarId recorta y pasa a mayúsculas', () => {
  assert.equal(L.normalizarId('  mlm1234567 '), 'MLM1234567');
  assert.equal(L.normalizarId(null), '');
});

test('validarId acepta MLM + 6 o más dígitos y explica el resto', () => {
  assert.equal(L.validarId('mlm1234567890'), '');
  assert.ok(L.validarId(''));
  assert.ok(L.validarId('MLM12'));
  assert.ok(L.validarId('MLA1234567'));
  assert.ok(L.validarId('MLM12 34567'));
});

test('validarMultiplicador: entero de 1 a 1000', () => {
  assert.deepEqual(L.validarMultiplicador(' 5 '), { valor: 5 });
  assert.deepEqual(L.validarMultiplicador('1000'), { valor: 1000 });
  for (const malo of ['0', '1001', '2.5', '-3', 'abc', '', null, '1e3']) {
    assert.ok(L.validarMultiplicador(malo).error, `debía rechazar ${malo}`);
  }
});

test('validarHora: HH:MM de 24 horas', () => {
  assert.equal(L.validarHora('20:00'), '');
  assert.equal(L.validarHora('00:00'), '');
  for (const mala of ['24:00', '9:00', '20:60', '', 'abc']) assert.ok(L.validarHora(mala));
});

test('filtrar busca por código, SKU y nota sin acentos', () => {
  const lista = [
    { id_meli: 'MLM1111111', sku: 'GUANTE1', nota: 'Pausada' },
    { id_meli: 'MLM2222222', sku: null, nota: 'Promoción' },
  ];
  assert.equal(L.filtrar(lista, '').length, 2);
  assert.deepEqual(L.filtrar(lista, 'guante').map(x => x.id_meli), ['MLM1111111']);
  assert.deepEqual(L.filtrar(lista, 'promocion').map(x => x.id_meli), ['MLM2222222']);
  assert.deepEqual(L.filtrar(lista, 'mlm22').map(x => x.id_meli), ['MLM2222222']);
  assert.deepEqual(L.filtrar(null, 'x'), []);
});

test('yaEnLista compara el código normalizado', () => {
  assert.equal(L.yaEnLista([{ id_meli: 'MLM1111111' }], ' mlm1111111 '), true);
  assert.equal(L.yaEnLista([], 'MLM1111111'), false);
});

test('validarSku exige texto y máximo 50 caracteres', () => {
  assert.equal(L.validarSku(' ABC-1 '), '');
  assert.equal(L.validarSku(''), 'Escribe el SKU del producto');
  assert.equal(L.validarSku('   '), 'Escribe el SKU del producto');
  assert.ok(L.validarSku('X'.repeat(51)));
  assert.equal(L.normalizarSku(' ABC '), 'ABC');
});

test('filtrar también busca por nombre del producto', () => {
  const lista = [{ id_meli: 'MLM1', sku: 'A', nombre: 'Guante de Nitrilo' }];
  assert.deepEqual(L.filtrar(lista, 'nitrilo').map(x => x.id_meli), ['MLM1']);
  assert.deepEqual(L.filtrar(lista, 'otro'), []);
});

test('contarLineasLote ignora vacías y comentarios', () => {
  assert.equal(L.contarLineasLote(''), 0);
  assert.equal(L.contarLineasLote(null), 0);
  assert.equal(L.contarLineasLote('# nota\nMLM1 A\n\n  MLM2 B  \n'), 2);
});

test('estadoJob distingue apagado, entorno, programador caído y modo prueba', () => {
  assert.equal(L.estadoJob({ habilitado: true, habilitado_en_entorno: true, scheduler_activo: true, dry_run: false }).texto, 'Encendido');
  assert.equal(L.estadoJob({ habilitado: true, habilitado_en_entorno: true, scheduler_activo: true, dry_run: true }).texto, 'Encendido (modo prueba)');
  assert.equal(L.estadoJob({ habilitado: false, habilitado_en_entorno: true, scheduler_activo: true }).tono, 'badge-danger');
  assert.match(L.estadoJob({ habilitado: true, habilitado_en_entorno: false }).texto, /entorno/);
  assert.equal(L.estadoJob({ habilitado: true, habilitado_en_entorno: true, scheduler_activo: false }).tono, 'badge-warn');
  assert.equal(L.estadoJob(null).texto, '—');
});

test('textoCorrida traduce el estado y tolera datos vacíos', () => {
  assert.equal(L.textoCorrida(null), 'Aún sin corridas');
  assert.equal(L.textoCorrida({ estado: 'nunca' }), 'Aún sin corridas');
  assert.match(L.textoCorrida({ estado: 'deshabilitado', fin: '2026-11-19T20:00:00-06:00' }), /^Omitida \(job apagado\) · /);
  assert.equal(L.textoCorrida({ estado: 'raro' }), 'raro');
});

// ---- Reglas de publicación (porcentajes) ----

test('validarPorcentaje acepta enteros de 1 a 100 y rechaza lo demás', () => {
  assert.deepEqual(L.validarPorcentaje('15'), { valor: 15 });
  assert.deepEqual(L.validarPorcentaje(' 100 '), { valor: 100 });
  for (const malo of ['0', '101', '12.5', 'abc', '', null, '-3', '1e1']) {
    assert.ok(L.validarPorcentaje(malo).error, `debería rechazar ${malo}`);
  }
});

test('validarMinimo acepta 0 a 100', () => {
  assert.deepEqual(L.validarMinimo('0'), { valor: 0 });
  assert.deepEqual(L.validarMinimo('2'), { valor: 2 });
  assert.ok(L.validarMinimo('101').error);
  assert.ok(L.validarMinimo('1.5').error);
});

test('reglasAFormulario usa los defaults si faltan y todo como texto', () => {
  assert.deepEqual(L.reglasAFormulario({ pct_stock: 20 }),
    { pct_stock: '20', pct_tap: '8', umbral_cambio: '50', minimo_publicar: '2' });
  assert.deepEqual(L.reglasAFormulario(null), L.reglasAFormulario(L.REGLAS_DEFECTO));
});

test('validarReglas reporta el error de cada campo inválido', () => {
  const { errores, valores } = L.validarReglas({ pct_stock: '0', pct_tap: '8', umbral_cambio: 'x', minimo_publicar: '2' });
  assert.deepEqual(Object.keys(errores).sort(), ['pct_stock', 'umbral_cambio']);
  assert.deepEqual(valores, { pct_tap: 8, minimo_publicar: 2 });
});

test('armarCambioReglas manda solo lo que cambió; {} sin cambios; null si es inválido', () => {
  const original = { pct_stock: 15, pct_tap: 8, umbral_cambio: 50, minimo_publicar: 2 };
  assert.deepEqual(L.armarCambioReglas(L.reglasAFormulario(original), original), {});
  assert.deepEqual(L.armarCambioReglas({ ...L.reglasAFormulario(original), pct_stock: '20', minimo_publicar: '0' }, original),
    { pct_stock: 20, minimo_publicar: 0 });
  assert.equal(L.armarCambioReglas({ ...L.reglasAFormulario(original), pct_tap: '0' }, original), null);
});

test('publicado replica el cálculo entero del backend', () => {
  assert.equal(L.publicado(100, 15, 2), 15);
  assert.equal(L.publicado(20, 15, 2), 3);   // 0.15 * 20 en float da 3.0000000000000004
  assert.equal(L.publicado(3, 15, 2), 2);    // el % da 0 -> mínimo
  assert.equal(L.publicado(3, 15, 0), 0);    // mínimo 0: no fuerza publicación
  assert.equal(L.publicado(0, 15, 2), 0);    // sin paquetes no hay mínimo
});

test('ejemploReglas da texto con reglas válidas y vacío si no lo son', () => {
  const f = L.reglasAFormulario(L.REGLAS_DEFECTO);
  assert.equal(L.ejemploReglas(f), 'Con 100 paquetes en bodega se publican 15 (8 en un tapete TAP). Con 3 paquetes se publican 2.');
  assert.equal(L.ejemploReglas({ ...f, pct_stock: '' }), '');
});

test('textoAuditoria muestra campo y cambio', () => {
  assert.equal(L.textoAuditoria({ campo: 'pct_stock', etiqueta: '% del stock', valor_anterior: 15, valor_nuevo: 20 }), '% del stock: 15 → 20');
  assert.equal(L.textoAuditoria({ campo: 'pct_tap', valor_anterior: null, valor_nuevo: 9 }), '% TAP: — → 9');
});
