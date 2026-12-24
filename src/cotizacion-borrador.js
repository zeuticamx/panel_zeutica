// ===== Lógica pura del borrador al duplicar una cotización =====
// Dual: global en el navegador (window.cotizacionBorrador) y CommonJS en tests.
// Reconstruye lo que se había llenado en el generador antes de guardar: los precios
// guardados en cotizacion_items ya llevan el descuento aplicado, así que se revierte
// para que el formulario vuelva a aplicar el mismo % y los totales cuadren.
(function (root) {
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const num = v => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const texto = v => String(v == null ? '' : v).trim();
  const OTROS = 'OTROS...';
  const LISTAS = ['precio', 'precio_2', 'precio_3'];
  const ENVIO_GRATIS_DESDE = 7000;

  function normalizarFormaPago(valor, formasPago, alias) {
    const crudo = texto(valor);
    const formas = Array.isArray(formasPago) ? formasPago : [];
    if (!crudo) return '';
    const low = crudo.toLowerCase();
    const clave = (alias && alias[crudo.toUpperCase()]) || crudo.split('-')[0].trim();
    return formas.find(f => f.toLowerCase() === low)
      || formas.find(f => (f.split(' - ')[1] || '').trim().toLowerCase() === low)
      || formas.find(f => f.split(' - ')[0].trim() === clave)
      || '';
  }

  function normalizarMetodoPago(valor, metodosPago) {
    const crudo = texto(valor);
    const metodos = Array.isArray(metodosPago) ? metodosPago : [];
    if (!crudo) return '';
    const low = crudo.toLowerCase();
    return metodos.find(m => m.toLowerCase() === low)
      || metodos.find(m => (m.split(' - ')[1] || '').trim().toLowerCase() === low)
      || metodos.find(m => m.split(' - ')[0].trim().toLowerCase() === low)
      || metodos.find(m => low.startsWith(m.split(' - ')[0].trim().toLowerCase()))
      || '';
  }

  const sinAcentos = t => texto(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().split(/\s+/).filter(Boolean).join(' ');

  // Nombre del cliente en el catálogo: primero por cliente_id guardado; si no,
  // por nombre exacto; si no, solo si hay una coincidencia única normalizada.
  function clienteDe(original, clientes) {
    const lista = Array.isArray(clientes) ? clientes : [];
    const id = Number((original || {}).cliente_id);
    if (Number.isInteger(id) && id > 0) {
      const porId = lista.find(c => c && Number(c.id) === id);
      if (porId) return porId.nombre;
    }
    const nombre = texto((original || {}).empresa);
    if (!nombre) return '';
    const exacto = lista.find(c => c && texto(c.nombre) === nombre);
    if (exacto) return exacto.nombre;
    const buscado = sinAcentos(nombre);
    const equivalentes = buscado ? lista.filter(c => c && sinAcentos(c.nombre) === buscado) : [];
    return equivalentes.length === 1 ? equivalentes[0].nombre : '';
  }

  function itemsDe(items, descuentoPct) {
    const factor = 1 - descuentoPct / 100;
    return (Array.isArray(items) ? items : []).map(it => {
      const cantidad = Math.max(1, Math.round(num(it && it.cantidad) || 1));
      const guardado = num(it && it.precio_unitario);
      const neto = guardado || (cantidad > 0 ? num(it && it.total_linea) / cantidad : 0);
      const precio = factor > 0 ? r2(neto / factor) : r2(neto);
      const lista = texto(it && it.lista_precio).toLowerCase();
      return {
        sku: texto(it && it.sku),
        nombre: texto(it && it.nombre_producto) || texto(it && it.sku),
        cantidad,
        precio,
        total: r2(precio * cantidad),
        lista: LISTAS.includes(lista) ? lista : 'precio',
      };
    });
  }

  // El formulario no guarda cuál radio de envío se marcó, solo el costo: se infiere
  // (250 → estándar, 150 → económico, 0 → gratis si pasa de $7,000; si no, sin envío).
  // Sin dato (columna nula, p. ej. backend viejo) se deja el valor por defecto del formulario.
  function tipoEnvioDe(original, subtotalDesc) {
    const crudo = (original || {}).costo_envio;
    if (crudo == null || texto(crudo) === '') return 'base';
    const envio = r2(num(crudo));
    if (envio === 250) return 'base';
    if (envio === 150) return 'base2';
    if (envio === 0) return subtotalDesc > ENVIO_GRATIS_DESDE ? 'base' : 'ninguno';
    return envio > 200 ? 'base' : 'base2';
  }

  function comentarioDe(original, comentarios) {
    const valor = texto((original || {}).comentarios);
    const catalogo = Array.isArray(comentarios) ? comentarios : [];
    const defecto = catalogo.length > 0 ? catalogo[0] : OTROS;
    if (!valor) return { comentario: defecto, comentarioCustom: '' };
    const enLista = catalogo.find(c => texto(c) === valor);
    if (enLista) return { comentario: enLista, comentarioCustom: '' };
    return { comentario: OTROS, comentarioCustom: valor };
  }

  // original = fila de GET /consulta/cotizacion; items = filas de GET /cotizacion/{id};
  // catalogo = { formasPago, formaAlias, metodosPago, comentarios } (los del panel).
  function armarBorrador(original, items, clientes, catalogo = {}) {
    const cot = original || {};
    const bruto = Math.min(100, Math.max(0, r2(num(cot.descuento_porcentaje))));
    const descuento = Number.isFinite(bruto) ? bruto : 0;
    const factor = 1 - descuento / 100;
    const filas = itemsDe(items, descuento);
    const subtotalBruto = filas.reduce((s, i) => s + i.total, 0);
    const subtotalDesc = subtotalBruto * factor;
    const comentario = comentarioDe(cot, catalogo.comentarios);
    return {
      cliente: clienteDe(cot, clientes),
      items: filas,
      descuento,
      tipoEnvio: tipoEnvioDe(cot, subtotalDesc),
      formaPago: normalizarFormaPago(cot.forma_pago, catalogo.formasPago, catalogo.formaAlias),
      metodoPago: normalizarMetodoPago(cot.metodo_pago, catalogo.metodosPago),
      comentario: comentario.comentario,
      comentarioCustom: comentario.comentarioCustom,
    };
  }

  const mod = {
    armarBorrador, normalizarFormaPago, normalizarMetodoPago, clienteDe, itemsDe, tipoEnvioDe,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.cotizacionBorrador = mod;
})(typeof self !== 'undefined' ? self : this);
