// ===== Tests de la lógica pura del CRM (payload, validación, fechas) =====
// Ejecutar: node --test tests/crm-logica.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crm = require('../src/crm-logica.js');

const HOY = '2026-10-01';

test('armarPayloadInteraccion solo manda lo capturado', () => {
  assert.deepEqual(
    crm.armarPayloadInteraccion({ cliente_id: '7', tipo: 'llamada', notas: '   ', proxima_accion: '', proxima_fecha: '', resultado: '' }),
    { cliente_id: 7, tipo: 'llamada' },
  );
  assert.deepEqual(
    crm.armarPayloadInteraccion({ cliente_id: 7, tipo: 'whatsapp', resultado: 'interesado', notas: ' quiere precios ', proxima_accion: ' enviar lista ', proxima_fecha: '2026-10-04' }),
    { cliente_id: 7, tipo: 'whatsapp', resultado: 'interesado', notas: 'quiere precios', proxima_accion: 'enviar lista', proxima_fecha: '2026-10-04' },
  );
});

test('armarPayloadInteraccion manda la etapa solo si cambió, y el motivo solo en perdido', () => {
  const base = { cliente_id: 1, tipo: 'correo', etapa_original: 'cotizado' };
  assert.equal(crm.armarPayloadInteraccion({ ...base, etapa: 'cotizado' }).etapa, undefined);
  assert.deepEqual(crm.armarPayloadInteraccion({ ...base, etapa: 'ganado', motivo_perdida: 'x' }), { cliente_id: 1, tipo: 'correo', etapa: 'ganado' });
  assert.deepEqual(
    crm.armarPayloadInteraccion({ ...base, etapa: 'perdido', motivo_perdida: ' precio ' }),
    { cliente_id: 1, tipo: 'correo', etapa: 'perdido', motivo_perdida: 'precio' },
  );
});

test('validarInteraccion exige cliente y tipo, nada más', () => {
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'reunion' }, HOY), null);
  assert.match(crm.validarInteraccion({ tipo: 'llamada' }, HOY), /cliente/);
  assert.match(crm.validarInteraccion({ cliente_id: 1 }, HOY), /tipo/);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'fax' }, HOY), /tipo/);
});

test('validarInteraccion rechaza compromiso en el pasado y notas largas', () => {
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', proxima_fecha: HOY }, HOY), null);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', proxima_fecha: '2026-09-30' }, HOY), /pasado/);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', notas: 'x'.repeat(2001) }, HOY), /2000/);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', etapa: 'rara' }, HOY), /Etapa/);
});

test('la etapa Seguimiento a cotización es válida y va después de Cotizado', () => {
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', etapa: 'seg_cotizacion' }, HOY), null);
  const claves = crm.ETAPAS.map(e => e.key);
  assert.equal(claves.indexOf('seg_cotizacion'), claves.indexOf('cotizado') + 1);
  assert.equal(crm.etiquetaEtapa('seg_cotizacion'), 'Seguimiento a cotización');
});

test('validarInteraccionRegistro exige notas y próximo seguimiento (el panel los hace obligatorios)', () => {
  const base = { cliente_id: 1, tipo: 'llamada', notas: 'Habló de precios', proxima_fecha: '2026-10-05' };
  assert.equal(crm.validarInteraccionRegistro(base, HOY), null);
  assert.match(crm.validarInteraccionRegistro({ ...base, notas: '   ' }, HOY), /notas/i);
  assert.match(crm.validarInteraccionRegistro({ ...base, notas: '' }, HOY), /notas/i);
  assert.match(crm.validarInteraccionRegistro({ ...base, proxima_fecha: '' }, HOY), /próximo seguimiento/i);
  assert.match(crm.validarInteraccionRegistro({ ...base, proxima_fecha: '2026-09-30' }, HOY), /pasado/);
  // La validación general (app móvil) sigue aceptando notas y fecha vacías.
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada' }, HOY), null);
});

test('fecha de la interacción: acepta días anteriores, rechaza futura o inválida', () => {
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', fecha: HOY }, HOY), null);
  assert.equal(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', fecha: '2026-09-25' }, HOY), null);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', fecha: '2026-10-02' }, HOY), /futuro/);
  assert.match(crm.validarInteraccion({ cliente_id: 1, tipo: 'llamada', fecha: '2026-02-30' }, HOY), /no es válida/);
  const base = { cliente_id: 1, tipo: 'llamada', notas: 'Habló de precios', proxima_fecha: '2026-10-05' };
  assert.equal(crm.validarInteraccionRegistro({ ...base, fecha: '2026-09-25' }, HOY), null);
  assert.match(crm.validarInteraccionRegistro({ ...base, fecha: '2026-10-02' }, HOY), /futuro/);
});

test('armarPayloadInteraccion manda días anteriores con la hora local y omite la de hoy', () => {
  const ahora = new Date(2026, 9, 1, 14, 5, 9);
  assert.deepEqual(
    crm.armarPayloadInteraccion({ cliente_id: 7, tipo: 'llamada', fecha: '2026-09-29' }, ahora),
    { cliente_id: 7, tipo: 'llamada', fecha: '2026-09-29T14:05:09' },
  );
  assert.deepEqual(
    crm.armarPayloadInteraccion({ cliente_id: 7, tipo: 'llamada', fecha: HOY }, ahora),
    { cliente_id: 7, tipo: 'llamada' },
  );
  assert.deepEqual(
    crm.armarPayloadInteraccion({ cliente_id: 7, tipo: 'llamada', fecha: '' }, ahora),
    { cliente_id: 7, tipo: 'llamada' },
  );
});

test('fechas locales: sumarDias cruza meses y hoyISO no usa UTC', () => {
  assert.equal(crm.sumarDias('2026-09-29', 3), '2026-10-02');
  assert.equal(crm.sumarDias('2026-12-31', 1), '2027-01-01');
  // 23:30 local del 1 de octubre sigue siendo 1 de octubre
  assert.equal(crm.hoyISO(new Date(2026, 9, 1, 23, 30)), '2026-10-01');
});

test('rangoPreset: hoy, semana desde lunes, mes y 30 días', () => {
  const jueves = new Date(2026, 9, 1, 10, 0); // 1-oct-2026 es jueves
  assert.deepEqual(crm.rangoPreset('hoy', jueves), { desde: '2026-10-01', hasta: '2026-10-01' });
  assert.deepEqual(crm.rangoPreset('semana', jueves), { desde: '2026-09-28', hasta: '2026-10-01' });
  assert.deepEqual(crm.rangoPreset('mes', jueves), { desde: '2026-10-01', hasta: '2026-10-01' });
  assert.deepEqual(crm.rangoPreset('30d', jueves), { desde: '2026-09-02', hasta: '2026-10-01' });
  const domingo = new Date(2026, 9, 4, 10, 0);
  assert.equal(crm.rangoPreset('semana', domingo).desde, '2026-09-28');
});

test('textoAtraso', () => {
  assert.equal(crm.textoAtraso(0), 'Vence hoy');
  assert.equal(crm.textoAtraso(1), 'Venció ayer');
  assert.equal(crm.textoAtraso(5), 'Venció hace 5 días');
});

test('enlaceContacto arma tel / wa.me (con lada 52) / mailto', () => {
  assert.equal(crm.enlaceContacto('llamada', { telefono: 3312345678 }), 'tel:3312345678');
  assert.equal(crm.enlaceContacto('whatsapp', { telefono: '33-1234-5678' }), 'https://wa.me/523312345678');
  assert.equal(crm.enlaceContacto('whatsapp', { telefono: '5213312345678' }), 'https://wa.me/5213312345678');
  assert.equal(crm.enlaceContacto('correo', { email: 'a@b.mx' }), 'mailto:a@b.mx');
  assert.equal(crm.enlaceContacto('whatsapp', { telefono: 0 }), null);
  assert.equal(crm.enlaceContacto('correo', { email: '' }), null);
  assert.equal(crm.enlaceContacto('reunion', { telefono: 3312345678 }), null);
});

test('queryString omite vacíos y repite listas', () => {
  assert.equal(crm.queryString({ q: '', etapa: null, solo_mios: false }), '');
  assert.equal(crm.queryString({ desde: '2026-10-01', vendedor: ['ana', 'luis'], tipo: [] }), '?desde=2026-10-01&vendedor=ana&vendedor=luis');
  assert.equal(crm.queryString({ solo_mios: true, q: 'a b' }), '?solo_mios=true&q=a+b');
});

test('puntosSerie etiqueta cada N días y siempre el último', () => {
  const serie = Array.from({ length: 30 }, (_, i) => ({ dia: crm.sumarDias('2026-09-02', i), total: i }));
  const p = crm.puntosSerie(serie, 10);
  assert.equal(p.length, 30);
  assert.equal(p[0].label, '02/09');
  assert.equal(p[1].label, '');
  assert.equal(p[29].label, '01/10');
  assert.equal(p[29].v, 29);
  assert.deepEqual(crm.puntosSerie(null), []);
});

test('etiquetas con valores desconocidos no truenan', () => {
  assert.equal(crm.etiquetaEtapa(null), 'Sin etapa');
  assert.equal(crm.etiquetaEtapa('ganado'), 'Cerrado / Ganado');
  assert.equal(crm.etiquetaTipo('whatsapp'), 'WhatsApp');
  assert.equal(crm.etiquetaResultado('x'), '');
});

test('validarEvento: interna sin cliente es válida, con cliente exige id', () => {
  assert.equal(crm.validarEvento({ tipo: 'tarea', titulo: 'Preparar lista', inicio: '2026-10-05T09:00' }), null);
  assert.equal(crm.validarEvento({ tipo: 'cita', titulo: 'Visita', inicio: '2026-10-05T10:00', cliente_id: 3 }), null);
  assert.match(crm.validarEvento({ tipo: 'fax', titulo: 'Visita', inicio: '2026-10-05T10:00' }), /tipo/);
  assert.match(crm.validarEvento({ tipo: 'cita', titulo: 'ab', inicio: '2026-10-05T10:00' }), /3 caracteres/);
  assert.match(crm.validarEvento({ tipo: 'cita', titulo: 'Visita' }), /inicio/i);
  assert.match(crm.validarEvento({ tipo: 'cita', titulo: 'Visita', inicio: '2026-10-05T11:00', fin: '2026-10-05T10:00' }), /anterior/);
  assert.match(crm.validarEvento({ tipo: 'cita', titulo: 'Visita', inicio: '2026-10-05T10:00', cliente_id: 0 }), /Cliente/);
});

test('armarPayloadEvento recorta, agrega segundos y omite vacíos', () => {
  assert.deepEqual(
    crm.armarPayloadEvento({ tipo: 'tarea', titulo: '  Lista  ', descripcion: '   ', inicio: '2026-10-05T09:00', todo_dia: true }),
    { tipo: 'tarea', titulo: 'Lista', inicio: '2026-10-05T09:00:00', todo_dia: true },
  );
  const p = crm.armarPayloadEvento({ tipo: 'cita', titulo: 'Visita', descripcion: ' llevar muestras ', inicio: '2026-10-05T10:00:00', fin: '2026-10-05T11:00:00', cliente_id: '3', origen_seguimiento_id: 9 });
  assert.equal(p.cliente_id, 3);
  assert.equal(p.fin, '2026-10-05T11:00:00');
  assert.equal(p.origen_seguimiento_id, 9);
});

test('calendario: grilla del mes en lunes y rango por vista', () => {
  const dias = crm.diasGrillaMes('2026-10-15');
  assert.equal(dias.length, 42);
  assert.equal(crm.fechaISO(dias[0]), '2026-09-28'); // lunes previo al 1-oct (jueves)
  assert.deepEqual(crm.rangoVista('dia', '2026-10-05'), { desde: '2026-10-05', hasta: '2026-10-05' });
  assert.deepEqual(crm.rangoVista('semana', '2026-10-01'), { desde: '2026-09-28', hasta: '2026-10-04' });
  assert.deepEqual(crm.rangoVista('mes', '2026-10-15'), { desde: '2026-10-01', hasta: '2026-10-31' });
  assert.equal(crm.moverAncla('mes', '2026-10-15', 1), '2026-11-15');
  assert.equal(crm.moverAncla('dia', '2026-10-15', -1), '2026-10-14');
  assert.equal(crm.claveDia(new Date(2026, 9, 5, 23, 59)), '2026-10-05');
  assert.equal(crm.aInputLocal(new Date(2026, 9, 5, 9, 7)), '2026-10-05T09:07');
});

test('etiquetaMesEnCurso nombra el mes de la descarga', () => {
  assert.equal(crm.etiquetaMesEnCurso(new Date(2026, 9, 19)), 'octubre 2026');
  assert.equal(crm.etiquetaMesEnCurso(new Date(2027, 0, 1)), 'enero 2027');
});

// ---------- Editar / borrar seguimientos ----------

const SEG = { id: 9, autor: 'luis', vendedor: 'ana', resultado: 'contesto', notas: 'Llamar', proxima_accion: 'Enviar cotización', proxima_fecha: '2026-09-20' };

test('puedeEditarSeguimiento: cualquier sesión puede aplicar cambios; developer solo lo suyo', () => {
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'luis', false), true);   // autor
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'ANA', false), true);    // dueño actual, sin importar mayúsculas
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'pedro', false), true);  // ajeno: ahora también (queda registro)
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'pedro', true), true);   // gerencia
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'pedro', false, 'developer'), false); // developer: solo lectura
  assert.equal(crm.puedeEditarSeguimiento(SEG, 'luis', false, 'developer'), true);   // lo suyo sí
  assert.equal(crm.puedeEditarSeguimiento(null, 'luis', false), false);
  assert.equal(crm.puedeEditarSeguimiento(SEG, '', false), false);
});

test('puedeEliminarActividad: solo el autor o gerencia', () => {
  assert.equal(crm.puedeEliminarActividad(SEG, 'luis', false), true);   // autor
  assert.equal(crm.puedeEliminarActividad(SEG, 'ana', false), false);   // dueña pero no autora
  assert.equal(crm.puedeEliminarActividad(SEG, 'pedro', true), true);   // gerencia
  assert.equal(crm.puedeEliminarActividad({ vendedor: 'ana' }, 'ANA', false), true); // evento: el autor es `vendedor`
  assert.equal(crm.puedeEliminarActividad({ vendedor: 'ana' }, 'luis', false), false);
  assert.equal(crm.puedeEliminarActividad(null, 'ana', true), false);
});

test('esAjeno: ni autor ni dueño', () => {
  assert.equal(crm.esAjeno(SEG, 'luis'), false);
  assert.equal(crm.esAjeno(SEG, 'Ana'), false);
  assert.equal(crm.esAjeno(SEG, 'pedro'), true);
  assert.equal(crm.esAjeno(SEG, ''), false);
});

test('conVersion agrega la versión leída solo si hay cambios', () => {
  assert.deepEqual(crm.conVersion({ notas: 'x' }, { version: 3 }), { notas: 'x', version: 3 });
  assert.deepEqual(crm.conVersion({}, { version: 3 }), {});                       // «Sin cambios» no se manda
  assert.deepEqual(crm.conVersion({ notas: 'x' }, { id: 1 }), { notas: 'x' });     // backend viejo: sin versión
  assert.deepEqual(crm.conVersion({ seguimiento_cerrado: true }, { version: '5' }), { seguimiento_cerrado: true, version: 5 });
});

test('textoEditado muestra quién y cuándo, o vacío', () => {
  assert.equal(crm.textoEditado({ editado_por: 'ana', fecha_editado: '2026-10-05T09:30:00' }), 'Editado por ana · 2026-10-05 09:30');
  assert.equal(crm.textoEditado({ editado_por: 'ana' }), 'Editado por ana');
  assert.equal(crm.textoEditado({ editado_por: null }), '');
  assert.equal(crm.textoEditado(null), '');
});

test('armarPayloadSeguimientoEdicion manda solo lo que cambió', () => {
  const igual = { resultado: 'contesto', notas: 'Llamar', proxima_accion: 'Enviar cotización', proxima_fecha: '2026-09-20' };
  assert.deepEqual(crm.armarPayloadSeguimientoEdicion(igual, SEG), {});
  assert.deepEqual(crm.armarPayloadSeguimientoEdicion({ ...igual, notas: '  Volver a llamar ' }, SEG), { notas: 'Volver a llamar' });
  assert.deepEqual(crm.armarPayloadSeguimientoEdicion({ ...igual, proxima_fecha: '2026-10-05' }, SEG), { proxima_fecha: '2026-10-05' });
});

test('armarPayloadSeguimientoEdicion: vaciar un texto o el resultado manda null', () => {
  const base = { resultado: 'contesto', notas: 'Llamar', proxima_accion: 'Enviar cotización', proxima_fecha: '2026-09-20' };
  assert.deepEqual(
    crm.armarPayloadSeguimientoEdicion({ ...base, resultado: '', notas: '   ', proxima_accion: '' }, SEG),
    { resultado: null, notas: null, proxima_accion: null },
  );
  // nulos del backend equivalen a vacío: no es un cambio
  const vacio = { ...SEG, resultado: null, notas: null, proxima_accion: null };
  assert.deepEqual(crm.armarPayloadSeguimientoEdicion({ ...base, resultado: '', notas: '', proxima_accion: '' }, vacio), {});
});

test('validarSeguimientoEdicion: fecha vencida solo se acepta si no se tocó', () => {
  const f = { resultado: 'contesto', notas: 'x', proxima_accion: '', proxima_fecha: '2026-09-20' };
  assert.equal(crm.validarSeguimientoEdicion(f, SEG, HOY), null);                       // vencido sin cambiar la fecha
  assert.match(crm.validarSeguimientoEdicion({ ...f, proxima_fecha: '2026-09-25' }, SEG, HOY), /pasado/);
  assert.equal(crm.validarSeguimientoEdicion({ ...f, proxima_fecha: HOY }, SEG, HOY), null);
  assert.match(crm.validarSeguimientoEdicion({ ...f, proxima_fecha: '' }, SEG, HOY), /fecha/i);
  assert.match(crm.validarSeguimientoEdicion({ ...f, notas: 'a'.repeat(crm.MAX_NOTAS + 1) }, SEG, HOY), /máximo/);
});

// ---- Spec 002 (T9) ----
test('etiquetaTipo: «nota» (volcado del seguimiento anterior) se muestra como Nota', () => {
  assert.equal(crm.etiquetaTipo('nota'), 'Nota');
  assert.equal(crm.etiquetaTipo('llamada'), 'Llamada');
  assert.equal(crm.tipo('nota'), null); // no se ofrece en el formulario de alta
});

test('nombresIguales: sin acentos, mayúsculas ni espacios de más', () => {
  assert.equal(crm.nombresIguales('Ferretería  Peña', ' FERRETERIA pena'), true);
  assert.equal(crm.nombresIguales('Ferretería Uno', 'Ferretería Dos'), false);
  assert.equal(crm.nombresIguales('', 'X'), false);
  assert.equal(crm.nombresIguales(null, null), false);
});

test('armarPayloadInteraccion manda cotizacion_codigo solo si hay folio', () => {
  const f = { cliente_id: 3, tipo: 'llamada' };
  assert.equal('cotizacion_codigo' in crm.armarPayloadInteraccion(f), false);
  assert.equal(crm.armarPayloadInteraccion({ ...f, cotizacion_codigo: ' COT-5 ' }).cotizacion_codigo, 'COT-5');
});

test('folioCotizacion: folio recortado o vacío si la interacción es general', () => {
  assert.equal(crm.folioCotizacion({ cotizacion_codigo: ' ZTC-42 ' }), 'ZTC-42');
  assert.equal(crm.folioCotizacion({ cotizacion_codigo: null }), '');
  assert.equal(crm.folioCotizacion({}), '');
  assert.equal(crm.folioCotizacion(null), '');
});

test('cotizacionesLigables: excluye vendidas y canceladas, deja vencidas y abiertas', () => {
  const lista = [
    { codigo_cotizacion: 'ZTC-1', vendido: 0, cancelada: 0 },
    { codigo_cotizacion: 'ZTC-2', vendido: 1, cancelada: 0 },
    { codigo_cotizacion: 'ZTC-3', vendido: 0, cancelada: 1 },
    { codigo_cotizacion: 'ZTC-4', vendido: '0', cancelada: '0', fecha_vencimiento: '2020-01-01' },
    null,
  ];
  assert.deepEqual(crm.cotizacionesLigables(lista).map(c => c.codigo_cotizacion), ['ZTC-1', 'ZTC-4']);
  assert.deepEqual(crm.cotizacionesLigables(null), []);
  assert.deepEqual(crm.cotizacionesLigables(undefined), []);
});
