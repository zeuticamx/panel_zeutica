// Pruebas de la lógica pura de Órdenes de venta (panel_gerencia/src/ordenes-venta.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/ordenes-venta.js');

test('dinero: null y vacío dan guion; 0 es un valor real', () => {
  assert.equal(L.dinero(null), '—');
  assert.equal(L.dinero(undefined), '—');
  assert.equal(L.dinero(''), '—');
  assert.equal(L.dinero(0), '$0.00');
  assert.equal(L.dinero(1234.5), '$1,234.50');
  assert.equal(L.dinero('abc'), '—');
});

test('fecha: toma el día del texto ISO sin convertir zona', () => {
  assert.equal(L.fecha('2026-12-07T23:30:00'), '07/12/2026');
  assert.equal(L.fecha('2026-12-07'), '07/12/2026');
  assert.equal(L.fecha(null), '—');
  assert.equal(L.fecha('raro'), 'raro');
});

test('armarQuery: filtro todas no se manda, q se recorta y escapa', () => {
  assert.equal(L.armarQuery({ filtro: 'todas', q: '', limite: 50, offset: 0 }), 'limite=50&offset=0');
  assert.equal(
    L.armarQuery({ filtro: 'por_facturar', q: ' a&b ', limite: 50, offset: 100 }),
    'filtro=por_facturar&q=a%26b&limite=50&offset=100');
  assert.equal(L.armarQuery({ filtro: 'inventado', q: '', limite: 999, offset: -3 }), 'limite=200&offset=0');
});

test('validarBusqueda: tope de 100 caracteres', () => {
  assert.equal(L.validarBusqueda('x'.repeat(100)), '');
  assert.match(L.validarBusqueda('x'.repeat(101)), /100/);
});

test('conteoDe: usa conteos del backend, null si falta', () => {
  const c = { por_facturar: 3, por_despachar: 0, en_transito: 7 };
  assert.equal(L.conteoDe(c, 'por_facturar'), 3);
  assert.equal(L.conteoDe(c, 'por_despachar'), 0);
  assert.equal(L.conteoDe(c, 'todas'), null);
  assert.equal(L.conteoDe(null, 'en_transito'), null);
});

test('textoFactura: folio, por facturar, no requiere, enviada', () => {
  const base = { facturable: true, facturada: true, folio: 'F-10', enviada_cliente: false };
  assert.deepEqual(L.textoFactura(base), { texto: 'F-10', tono: 'ok', enviada: 'Sin enviar al cliente' });
  assert.equal(L.textoFactura({ ...base, enviada_cliente: true }).enviada, 'Enviada al cliente');
  assert.deepEqual(
    L.textoFactura({ facturable: true, facturada: false, folio: null, enviada_cliente: false }),
    { texto: 'Por facturar', tono: 'warn', enviada: null });
  assert.deepEqual(
    L.textoFactura({ facturable: false, facturada: false, folio: null, enviada_cliente: false }),
    { texto: 'No requiere', tono: 'muted', enviada: null });
  assert.equal(L.textoFactura(null).texto, '—');
});

test('textoPago: estados y sin dato', () => {
  assert.deepEqual(L.textoPago({ estado: 'Pagado', saldo: null, condicion: 'CONTADO' }), { texto: 'Pagado', tono: 'ok' });
  assert.deepEqual(L.textoPago({ estado: 'Pendiente', saldo: 500, condicion: 'CREDITO' }), { texto: 'Pendiente · saldo $500.00', tono: 'danger' });
  assert.deepEqual(L.textoPago({ estado: 'Parcial', saldo: 120.5, condicion: 'CREDITO' }), { texto: 'Parcial · saldo $120.50', tono: 'warn' });
  assert.deepEqual(L.textoPago({ estado: null, saldo: null, condicion: null }), { texto: '—', tono: 'muted' });
  assert.equal(L.textoPago(null).texto, '—');
});

test('textoEnvio: sin envío, mostrador, último y contador', () => {
  assert.deepEqual(L.textoEnvio({ activos: 0, ultimo: null, entregada_mostrador: false }),
    { texto: 'Sin envío', detalle: null, tono: 'muted', contador: null });
  assert.equal(L.textoEnvio({ activos: 0, ultimo: null, entregada_mostrador: true }).texto, 'Entregada en mostrador');
  assert.equal(L.textoEnvio({ activos: 0, ultimo: null, entregada_mostrador: false, despachado: true }).texto, 'Despachado');
  assert.equal(L.textoEnvio({ activos: 0, ultimo: null, entregada_mostrador: true, despachado: true }).texto, 'Entregada en mostrador');
  const e = L.textoEnvio({
    activos: 3, entregada_mostrador: false,
    ultimo: { carrier: 'DHL', guia: '123', estatus: 'in_transit', estatus_texto: 'En tránsito', numero_envio: 3 },
  });
  assert.equal(e.texto, 'En tránsito');
  assert.equal(e.detalle, 'DHL · 123');
  assert.equal(e.contador, '3 envíos');
  assert.equal(e.tono, 'info');
  const uno = L.textoEnvio({ activos: 1, entregada_mostrador: false,
    ultimo: { carrier: null, guia: null, estatus: 'created', estatus_texto: 'Guía creada', numero_envio: 1 } });
  assert.equal(uno.contador, null);
  assert.equal(uno.detalle, 'Sin paquetería · sin guía');
});

test('tonoEstatus: entregado ok, incidencias danger, desconocido muted', () => {
  assert.equal(L.tonoEstatus('delivered'), 'ok');
  assert.equal(L.tonoEstatus('exception'), 'danger');
  assert.equal(L.tonoEstatus('FAILED'), 'danger');
  assert.equal(L.tonoEstatus('canceled'), 'muted');
  assert.equal(L.tonoEstatus('in_transit'), 'info');
  assert.equal(L.tonoEstatus('algo_raro'), 'muted');
});

test('textoCotizacion: sin cotización, cancelada, vendida', () => {
  assert.equal(L.textoCotizacion(null), null);
  assert.deepEqual(L.textoCotizacion({ codigo: 'COT-1', cancelada: true, vendida: false }), { codigo: 'COT-1', insignia: 'Cancelada' });
  assert.deepEqual(L.textoCotizacion({ codigo: 'COT-1', cancelada: false, vendida: true }), { codigo: 'COT-1', insignia: 'Vendida' });
  assert.deepEqual(L.textoCotizacion({ codigo: 'COT-1', cancelada: null, vendida: null }), { codigo: 'COT-1', insignia: null });
});

test('puedeMarcar: developer lee, cancelada bloquea, factura enviada exige folio', () => {
  const orden = { estado: 'activa', factura: { folio: 'F-1' } };
  assert.equal(L.puedeMarcar(orden, 'factura', 'ventas').ok, true);
  assert.equal(L.puedeMarcar(orden, 'factura', 'gerencia').ok, true);
  assert.equal(L.puedeMarcar(orden, 'factura', 'developer').ok, false);
  assert.equal(L.puedeMarcar({ ...orden, estado: 'cancelada' }, 'mostrador', 'ventas').ok, false);
  const sin = L.puedeMarcar({ estado: 'activa', factura: { folio: null } }, 'factura', 'ventas');
  assert.equal(sin.ok, false);
  assert.match(sin.motivo, /factura vinculada/i);
  assert.equal(L.puedeMarcar({ estado: 'activa', factura: { folio: null } }, 'mostrador', 'ventas').ok, true);
  assert.equal(L.puedeMarcar(orden, 'despachado', 'ventas').ok, true);
  assert.equal(L.puedeMarcar({ ...orden, estado: 'cancelada' }, 'despachado', 'ventas').ok, false);
});

test('accionesGuia: sin número, ambos deshabilitados con motivo; sin paquetería solo rastrear', () => {
  const a = L.accionesGuia({ carrier: 'DHL', tracking_number: '123' });
  assert.equal(a.copiar.ok, true);
  assert.equal(a.rastrear.ok, true);
  const b = L.accionesGuia({ carrier: null, tracking_number: '123' });
  assert.equal(b.copiar.ok, true);
  assert.equal(b.rastrear.ok, false);
  const c = L.accionesGuia({ carrier: 'DHL', tracking_number: null });
  assert.equal(c.copiar.ok, false);
  assert.equal(c.rastrear.ok, false);
  assert.ok(c.copiar.motivo);
});

test('mensajeRastreo: usa error del servicio y cae a texto genérico', () => {
  assert.equal(L.mensajeRastreo({ ok: false, detalle: 'Carrier no soportado' }), 'Carrier no soportado');
  assert.equal(L.mensajeRastreo({ ok: false, error: 'HTTP 502' }), 'HTTP 502');
  assert.equal(L.mensajeRastreo({ ok: false }), 'No se pudo consultar el rastreo');
});

test('eventosRastreo: normaliza listas de formas distintas', () => {
  assert.deepEqual(L.eventosRastreo(null), []);
  const ev = L.eventosRastreo({ data: { attributes: { tracking_events: [{ description: 'Salió', occurred_at: '2026-12-01T10:00:00' }] } } });
  assert.equal(ev.length, 1);
  assert.equal(ev[0].texto, 'Salió');
  const ev2 = L.eventosRastreo([{ message: 'Entregado', date: '2026-12-02' }]);
  assert.equal(ev2[0].texto, 'Entregado');
});

test('pagina: texto de rango y si hay más', () => {
  assert.deepEqual(L.pagina({ total: 120, limite: 50, offset: 50 }), { desde: 51, hasta: 100, hayAnterior: true, haySiguiente: true });
  assert.deepEqual(L.pagina({ total: 0, limite: 50, offset: 0 }), { desde: 0, hasta: 0, hayAnterior: false, haySiguiente: false });
});

test('textoSeguimiento: sin captura = Sin envío; Otros muestra su detalle', () => {
  assert.deepEqual(L.textoSeguimiento(null), { texto: 'Sin envío', tono: 'muted', valor: null });
  assert.equal(L.textoSeguimiento({ valor: null }).valor, null);
  assert.equal(L.textoSeguimiento({ valor: 'ENTREGADO' }).texto, 'Entregado');
  assert.equal(L.textoSeguimiento({ valor: 'EN_TRANSITO' }).tono, 'info');
  assert.equal(L.textoSeguimiento({ valor: 'OTROS', detalle: ' Recoge mañana ' }).texto, 'Otros: Recoge mañana');
  assert.equal(L.textoSeguimiento({ valor: 'OTROS', detalle: '' }).texto, 'Otros');
});

test('validarSeguimiento: Otros exige detalle de máximo 255; valor fuera del catálogo se rechaza', () => {
  assert.equal(L.validarSeguimiento('ENTREGADO', ''), '');
  assert.notEqual(L.validarSeguimiento('OTROS', '   '), '');
  assert.notEqual(L.validarSeguimiento('OTROS', 'x'.repeat(256)), '');
  assert.equal(L.validarSeguimiento('OTROS', 'x'.repeat(255)), '');
  assert.notEqual(L.validarSeguimiento('LLAMAR', ''), '');
  assert.deepEqual(L.SEGUIMIENTOS.map(s => s.id), ['SIN_ENVIO', 'POR_DESPACHAR', 'EN_TRANSITO', 'ENTREGADO', 'OTROS']);
});

test('armarSeguimiento: sin cambios = null; manda la versión leída; el detalle solo con Otros', () => {
  const orig = { valor: 'POR_DESPACHAR', detalle: null, version: 3 };
  assert.equal(L.armarSeguimiento(orig, 'POR_DESPACHAR', 'basura'), null);
  assert.deepEqual(L.armarSeguimiento(orig, 'ENTREGADO', 'basura'), { valor: 'ENTREGADO', version: 3 });
  assert.deepEqual(L.armarSeguimiento(orig, 'OTROS', ' a '), { valor: 'OTROS', detalle: 'a', version: 3 });
  // Orden sin captura: elegir «Sin envío» sí se guarda (queda explícito, igual que en el backend).
  assert.deepEqual(L.armarSeguimiento({ valor: null, version: 1 }, 'SIN_ENVIO', ''), { valor: 'SIN_ENVIO', version: 1 });
  assert.equal(L.armarSeguimiento({ valor: 'OTROS', detalle: 'a', version: 2 }, 'OTROS', 'a'), null);
  assert.deepEqual(L.armarSeguimiento({ valor: 'OTROS', detalle: 'a', version: 2 }, 'OTROS', 'b'), { valor: 'OTROS', detalle: 'b', version: 2 });
});

// ===== Relación de factura desde la orden =====
test('validarFactura: avisa de longitud y de fecha; sin factura no valida', () => {
  assert.equal(L.validarFactura({ factura: '' , fecha_pago: 'mañana' }), '');
  assert.equal(L.validarFactura({ factura: 'F-1', fecha_pago: '2026-05-04' }), '');
  assert.match(L.validarFactura({ factura: 'x'.repeat(101) }), /100/);
  assert.match(L.validarFactura({ factura: 'F-1', fecha_pago: '04/05/2026' }), /AAAA-MM-DD/);
});

test('armarFactura: sin cambios = null; cambio manda el cuerpo; vaciar quita', () => {
  const o = { factura: 'F-1', forma_pago: '01 - Efectivo', fecha_pago: '2026-05-04' };
  assert.equal(L.armarFactura(o, { ...o }), null);
  assert.equal(L.armarFactura(o, { ...o, factura: ' F-1 ' }), null);
  assert.deepEqual(L.armarFactura(o, { ...o, forma_pago: '' }), { factura: 'F-1', metodo_pago: null, fecha_pago: '2026-05-04' });
  assert.deepEqual(L.armarFactura({}, { factura: ' F-9 ', forma_pago: '03 - SPEI', fecha_pago: '' }),
    { factura: 'F-9', metodo_pago: '03 - SPEI', fecha_pago: null });
  assert.deepEqual(L.armarFactura(o, { factura: '  ' }), { factura: null });
  assert.equal(L.armarFactura({}, { factura: '', forma_pago: '03 - SPEI' }), null);
});

test('puedeRelacionarFactura y puedeFirmarOComplemento solo anticipan', () => {
  const activa = { estado: 'activa', cotizacion: { codigo: 'ZTC-1', cancelada: false } };
  assert.equal(L.puedeRelacionarFactura(activa, 'ventas').ok, true);
  assert.equal(L.puedeRelacionarFactura(activa, 'developer').ok, false);
  assert.equal(L.puedeRelacionarFactura({ estado: 'cancelada' }, 'ventas').ok, false);
  assert.equal(L.puedeFirmarOComplemento(activa, 'ventas').ok, true);
  assert.equal(L.puedeFirmarOComplemento({ estado: 'activa', cotizacion: null }, 'ventas').ok, false);
  assert.equal(L.puedeFirmarOComplemento({ estado: 'activa', cotizacion: { codigo: 'Z', cancelada: true } }, 'ventas').ok, false);
});

// ===== Cancelar la venta (solo gerencia) =====
test('puedeCancelarVenta: solo gerencia, orden activa y sin factura (solo anticipa)', () => {
  const activa = { estado: 'activa', factura: { folio: null } };
  assert.equal(L.puedeCancelarVenta(activa, 'gerencia').ok, true);
  assert.equal(L.puedeCancelarVenta(activa, 'ventas').ok, false);
  assert.equal(L.puedeCancelarVenta(activa, 'developer').ok, false);
  assert.equal(L.puedeCancelarVenta({ estado: 'cancelada' }, 'gerencia').ok, false);
  assert.match(L.puedeCancelarVenta({ estado: 'activa', factura: { folio: 'F-1' } }, 'gerencia').motivo, /factura/);
  assert.equal(L.puedeCancelarVenta(null, 'gerencia').ok, false);
});

test('armarCancelacion y validarMotivoCancelacion', () => {
  assert.deepEqual(L.armarCancelacion('  error  '), { motivo: 'error' });
  assert.deepEqual(L.armarCancelacion('   '), { motivo: null });
  assert.deepEqual(L.armarCancelacion(undefined), { motivo: null });
  assert.equal(L.validarMotivoCancelacion('x'.repeat(500)), '');
  assert.match(L.validarMotivoCancelacion('x'.repeat(501)), /500/);
});
