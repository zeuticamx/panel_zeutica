// ===== Tests del borrador que abre «Duplicar» en el Generador de cotizaciones =====
// Ejecutar: node --test tests/cotizacion-borrador.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const B = require('../src/cotizacion-borrador.js');

const FORMAS = [
  '01 - Efectivo', '03 - Transferencia electrónica de fondos (SPEI)',
  '04 - Tarjeta de crédito', '99 - Por definir',
];
const ALIAS = { 'TRANSFERENCIA': '03', 'EFECTIVO': '01', 'SPEI': '03' };
const METODOS = ['PUE - Pago en Una sola Exhibición', 'PPD - Pago en Parcialidades o Diferido'];
const COMENTARIOS = [
  'ENVIO GRATIS EN COMPRAS MAYORES A $7000.00 MAS IVA, TIEMPO DE ENTREGA DE 4-7 DIAS HABILES.',
  'ENTREGA EN BODEGA, HORARIO DE 10AM A 5:30PM',
  'OTROS...',
];
const CATALOGO = { formasPago: FORMAS, formaAlias: ALIAS, metodosPago: METODOS, comentarios: COMENTARIOS };
const CLIENTES = [
  { id: 5, nombre: 'Ferretería Uno' },
  { id: 9, nombre: 'Taller José' },
  { id: 11, nombre: 'Cliente Ñ' },
  { id: 12, nombre: 'Hermanos Gómez' },
  { id: 13, nombre: 'Distribuidora Sur' },
  { id: 14, nombre: 'Distribuidora Sur' },
];

function original(extra = {}) {
  return {
    id: 1, codigo_cotizacion: 'ZTC-1', empresa: 'Ferretería Uno', cliente_id: 5,
    descuento_porcentaje: 10, costo_envio: 250, forma_pago: '03 - Transferencia electrónica de fondos (SPEI)',
    metodo_pago: 'PUE - Pago en Una sola Exhibición', comentarios: COMENTARIOS[1],
    ...extra,
  };
}

test('itemsDe: revierte el descuento aplicado en los precios guardados y conserva la lista', () => {
  const items = B.itemsDe([
    { sku: 'A1', nombre_producto: 'Martillo', cantidad: 2, precio_unitario: 90, total_linea: 180, lista_precio: 'precio_2' },
    { sku: 'B2', nombre_producto: 'Pinzas', cantidad: 3, precio_unitario: 4.5, total_linea: 13.5, lista_precio: 'PRECIO_3' },
    { sku: 'C3', nombre_producto: 'Clavo', cantidad: 1, precio_unitario: 10, total_linea: 10 },
    { sku: 'D4', nombre_producto: 'Tornillo', cantidad: 1, precio_unitario: 5, total_linea: 5, lista_precio: 'otra' },
  ], 10);
  assert.deepEqual(items, [
    { sku: 'A1', nombre: 'Martillo', cantidad: 2, precio: 100, total: 200, lista: 'precio_2' },
    { sku: 'B2', nombre: 'Pinzas', cantidad: 3, precio: 5, total: 15, lista: 'precio_3' },
    { sku: 'C3', nombre: 'Clavo', cantidad: 1, precio: 11.11, total: 11.11, lista: 'precio' },
    { sku: 'D4', nombre: 'Tornillo', cantidad: 1, precio: 5.56, total: 5.56, lista: 'precio' },
  ]);
});

test('itemsDe: sin descuento deja el precio guardado; sin precio_unitario usa total_linea/cantidad', () => {
  const items = B.itemsDe([
    { sku: 'A1', nombre_producto: 'A', cantidad: 2, precio_unitario: 40, total_linea: 80, lista_precio: 'precio' },
    { sku: 'B2', nombre_producto: 'B', cantidad: 4, total_linea: 20, lista_precio: 'precio' },
  ], 0);
  assert.equal(items[0].precio, 40);
  assert.equal(items[0].total, 80);
  assert.equal(items[1].precio, 5);
  assert.equal(items[1].total, 20);
  assert.deepEqual(B.itemsDe(null, 10), []);
});

test('el borrador reconstruido reproduce el subtotal con descuento y el total de la cotización', () => {
  const o = original();
  const b = B.armarBorrador(o, [
    { sku: 'A1', nombre_producto: 'Martillo', cantidad: 2, precio_unitario: 90, total_linea: 180, lista_precio: 'precio' },
    { sku: 'B2', nombre_producto: 'Pinzas', cantidad: 1, precio_unitario: 13.5, total_linea: 13.5 },
  ], CLIENTES, CATALOGO);
  const subtotalOriginal = b.items.reduce((s, i) => s + i.total, 0);
  const descuentoMonto = subtotalOriginal * b.descuento / 100;
  const subtotalDesc = subtotalOriginal - descuentoMonto;
  const envio = b.tipoEnvio === 'base' ? (subtotalDesc > 7000 ? 0 : 250) : b.tipoEnvio === 'base2' ? (subtotalDesc > 7000 ? 0 : 150) : 0;
  const iva = (subtotalDesc + envio) * 0.16;
  assert.equal(Math.round(subtotalDesc * 100) / 100, 193.5);
  assert.equal(envio, 250);
  assert.equal(Math.round((subtotalDesc + envio + iva) * 100) / 100, 514.46);
});

test('tipoEnvioDe: infiere el radio de envío desde costo_envio', () => {
  assert.equal(B.tipoEnvioDe({ costo_envio: 250 }, 100), 'base');
  assert.equal(B.tipoEnvioDe({ costo_envio: '250.00' }, 100), 'base');
  assert.equal(B.tipoEnvioDe({ costo_envio: 150 }, 100), 'base2');
  assert.equal(B.tipoEnvioDe({ costo_envio: 0 }, 7001), 'base');
  assert.equal(B.tipoEnvioDe({ costo_envio: 0 }, 7000), 'ninguno');
  assert.equal(B.tipoEnvioDe({ costo_envio: '0' }, 100), 'ninguno');
  assert.equal(B.tipoEnvioDe({ costo_envio: 220 }, 100), 'base');
  assert.equal(B.tipoEnvioDe({ costo_envio: 100 }, 100), 'base2');
  assert.equal(B.tipoEnvioDe({ costo_envio: null }, 100), 'base');
  assert.equal(B.tipoEnvioDe({}, 100), 'base');
});

test('clienteDe: por cliente_id, luego nombre exacto y luego única coincidencia normalizada', () => {
  assert.equal(B.clienteDe({ cliente_id: 9, empresa: 'Otro nombre' }, CLIENTES), 'Taller José');
  assert.equal(B.clienteDe({ cliente_id: 999, empresa: 'Taller José' }, CLIENTES), 'Taller José');
  // Sin acentos ni mayúsculas: única coincidencia «Ferretería Uno».
  assert.equal(B.clienteDe({ empresa: 'FERRETERIA UNO' }, CLIENTES), 'Ferretería Uno');
  assert.equal(B.clienteDe({ empresa: 'Cliente N' }, CLIENTES), 'Cliente Ñ');
  // Homónimos: no adivina.
  assert.equal(B.clienteDe({ empresa: 'DISTRIBUIDORA SUR' }, CLIENTES), '');
  assert.equal(B.clienteDe({ empresa: 'No existe' }, CLIENTES), '');
  assert.equal(B.clienteDe({ empresa: '' }, CLIENTES), '');
  assert.equal(B.clienteDe({ empresa: 'Ferretería Uno' }, null), '');
});

test('normalizarFormaPago: catálogo, clave, descripción y alias de textos viejos', () => {
  assert.equal(B.normalizarFormaPago('03 - Transferencia electrónica de fondos (SPEI)', FORMAS, ALIAS), '03 - Transferencia electrónica de fondos (SPEI)');
  assert.equal(B.normalizarFormaPago('03', FORMAS, ALIAS), '03 - Transferencia electrónica de fondos (SPEI)');
  assert.equal(B.normalizarFormaPago('transferencia electrónica de fondos (spei)', FORMAS, ALIAS), '03 - Transferencia electrónica de fondos (SPEI)');
  assert.equal(B.normalizarFormaPago('TRANSFERENCIA', FORMAS, ALIAS), '03 - Transferencia electrónica de fondos (SPEI)');
  assert.equal(B.normalizarFormaPago(' 01 - Efectivo ', FORMAS, ALIAS), '01 - Efectivo');
  assert.equal(B.normalizarFormaPago('desconocida', FORMAS, ALIAS), '');
  assert.equal(B.normalizarFormaPago(null, FORMAS, ALIAS), '');
});

test('normalizarMetodoPago: catálogo, clave y descripción', () => {
  assert.equal(B.normalizarMetodoPago('PUE - Pago en Una sola Exhibición', METODOS), METODOS[0]);
  assert.equal(B.normalizarMetodoPago('PUE', METODOS), METODOS[0]);
  assert.equal(B.normalizarMetodoPago('ppd', METODOS), METODOS[1]);
  assert.equal(B.normalizarMetodoPago('Pago en Parcialidades o Diferido', METODOS), METODOS[1]);
  assert.equal(B.normalizarMetodoPago('otro', METODOS), '');
  assert.equal(B.normalizarMetodoPago(null, METODOS), '');
});

test('armarBorrador: comentario de catálogo, personalizado o vacío; forma, método y cliente', () => {
  const filas = [
    { sku: 'A1', nombre_producto: 'Martillo', cantidad: 2, precio_unitario: 90, total_linea: 180, lista_precio: 'precio_2' },
  ];
  const b = B.armarBorrador(original(), filas, CLIENTES, CATALOGO);
  assert.equal(b.cliente, 'Ferretería Uno');
  assert.equal(b.descuento, 10);
  assert.equal(b.tipoEnvio, 'base');
  assert.equal(b.formaPago, '03 - Transferencia electrónica de fondos (SPEI)');
  assert.equal(b.metodoPago, METODOS[0]);
  assert.equal(b.comentario, COMENTARIOS[1]);
  assert.equal(b.comentarioCustom, '');
  assert.deepEqual(b.items, [{ sku: 'A1', nombre: 'Martillo', cantidad: 2, precio: 100, total: 200, lista: 'precio_2' }]);

  const custom = B.armarBorrador(original({ comentarios: 'Pasar por la tarde' }), [], CLIENTES, CATALOGO);
  assert.equal(custom.comentario, 'OTROS...');
  assert.equal(custom.comentarioCustom, 'Pasar por la tarde');

  const vacio = B.armarBorrador(original({ comentarios: null }), [], CLIENTES, CATALOGO);
  assert.equal(vacio.comentario, COMENTARIOS[0]);
  assert.equal(vacio.comentarioCustom, '');

  const sinDatos = B.armarBorrador({}, [], CLIENTES, CATALOGO);
  assert.equal(sinDatos.cliente, '');
  assert.equal(sinDatos.descuento, 0);
  assert.equal(sinDatos.tipoEnvio, 'base');
  assert.equal(sinDatos.formaPago, ''); // la vista pone el valor por defecto
  assert.equal(sinDatos.metodoPago, '');
  assert.equal(sinDatos.comentario, COMENTARIOS[0]);
  assert.deepEqual(sinDatos.items, []);

  const nulo = B.armarBorrador(null, null, null, {});
  assert.equal(nulo.comentario, 'OTROS...');
  assert.equal(nulo.descuento, 0);
});

test('armarBorrador: descuento acotado a 0-100 y texto convertido a número', () => {
  const items = [{ sku: 'A1', nombre_producto: 'A', cantidad: 1, precio_unitario: 100, total_linea: 100, lista_precio: 'precio' }];
  assert.equal(B.armarBorrador(original({ descuento_porcentaje: '15.5' }), items, CLIENTES, CATALOGO).descuento, 15.5);
  assert.equal(B.armarBorrador(original({ descuento_porcentaje: null }), items, CLIENTES, CATALOGO).descuento, 0);
  assert.equal(B.armarBorrador(original({ descuento_porcentaje: 150 }), items, CLIENTES, CATALOGO).descuento, 100);
  // 100 % de descuento: el precio guardado es 0 y no se puede recuperar.
  const cien = B.armarBorrador(original({ descuento_porcentaje: 100 }),
    [{ sku: 'A1', nombre_producto: 'A', cantidad: 2, precio_unitario: 0, total_linea: 0, lista_precio: 'precio' }],
    CLIENTES, CATALOGO);
  assert.equal(cien.descuento, 100);
  assert.equal(cien.items[0].precio, 0);
  assert.equal(cien.items[0].total, 0);
});
