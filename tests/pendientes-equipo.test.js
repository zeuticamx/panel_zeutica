const test = require('node:test');
const assert = require('node:assert/strict');
const { opcionesEquipo, esSoloLectura, objetivoDe, deUsuario, objetivoVigente } = require('../src/pendientes-equipo.js');

const resp = { usuarios: [
  { usuario: 'carla', enCola: 2, enProceso: 0 },
  { usuario: 'Beto', enCola: 1, enProceso: 1 },
  { usuario: 'ana', enCola: 0, enProceso: 0 },
] };

test('ordena sin importar mayúsculas y quita la propia sesión', () => {
  assert.deepEqual(opcionesEquipo(resp, 'ANA').map((o) => o.valor), ['Beto', 'carla']);
});

test('la etiqueta dice cuánto tiene cada quien; un conteo en 0 no estorba', () => {
  const o = opcionesEquipo(resp, '');
  assert.equal(o.find((x) => x.valor === 'Beto').etiqueta, 'Beto · 1 en proceso, 1 en cola');
  assert.equal(o.find((x) => x.valor === 'carla').etiqueta, 'carla · 2 en cola');
  assert.equal(o.find((x) => x.valor === 'ana').etiqueta, 'ana · 0 en cola');
});

test('sin conteos solo se muestra el nombre y no se inventa 0', () => {
  const [o] = opcionesEquipo({ usuarios: [{ usuario: 'beto' }] }, '');
  assert.deepEqual(o, { valor: 'beto', etiqueta: 'beto', enCola: null, enProceso: null });
});

test('respuesta vacía, inválida o con duplicados', () => {
  assert.deepEqual(opcionesEquipo({ usuarios: [] }, 'x'), []);
  assert.deepEqual(opcionesEquipo(null, 'x'), []);
  assert.deepEqual(opcionesEquipo(undefined, 'x'), []);
  assert.deepEqual(opcionesEquipo(['beto', 'BETO', '', null], 'x').map((o) => o.valor), ['beto']);
});

test('solo lectura cuando se mira a otra persona', () => {
  assert.equal(esSoloLectura('', 'ana'), false);
  assert.equal(esSoloLectura(null, 'ana'), false);
  assert.equal(esSoloLectura(' ANA ', 'ana'), false);
  assert.equal(esSoloLectura('beto', 'ana'), true);
});

test('el objetivo es el compañero elegido o la propia sesión', () => {
  assert.equal(objetivoDe('beto', 'ana'), 'beto');
  assert.equal(objetivoDe('', 'ana'), 'ana');
  assert.equal(objetivoDe(null, ' ana '), 'ana');
});

test('deUsuario deja solo las tareas de ese usuario', () => {
  const lista = [{ id: 1, usuario: 'Beto' }, { id: 2, usuario: 'ana' }, { id: 3 }];
  assert.deepEqual(deUsuario(lista, 'beto').map((p) => p.id), [1]);
  assert.deepEqual(deUsuario(null, 'beto'), []);
});

test('el compañero elegido se conserva solo si sigue en la lista', () => {
  const opciones = opcionesEquipo(resp, 'ana');
  assert.equal(objetivoVigente('beto', opciones), 'Beto');
  assert.equal(objetivoVigente('dev', opciones), null);
  assert.equal(objetivoVigente('', opciones), null);
  assert.equal(objetivoVigente('beto', []), null);
});
