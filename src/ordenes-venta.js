// ===== Órdenes de venta: lógica pura de la pantalla =====
// Dual: global en el navegador (window.ordenesVenta) y CommonJS en tests.
// El nombre NO termina en `-logica.js` a propósito: la app móvil no tiene esta pantalla (R46) y así
// `logica:sync` no lo copia a `app_movil/`. Las reglas (pago, filtros, conteos, estatus en español)
// las calcula el backend; aquí solo se da formato, se valida el aviso temprano y se decide qué botones
// se ofrecen (manda el backend).
(function (root) {
  const LIMITE_DEFECTO = 50;
  const LIMITE_MAX = 200;
  const BUSQUEDA_MAX = 100;

  const FILTROS = [
    { id: 'todas', etiqueta: 'Todas' },
    { id: 'por_facturar', etiqueta: 'Por facturar' },
    { id: 'por_despachar', etiqueta: 'Por despachar' },
    { id: 'en_transito', etiqueta: 'En tránsito' },
  ];

  const SIN_DATO = '—';

  function numero(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // null = «—», nunca 0; 0 sí es un valor real ($0.00).
  function dinero(v) {
    const n = numero(v);
    if (n === null) return SIN_DATO;
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Lee el día del texto ISO (AAAA-MM-DD…) sin pasar por Date: evita el corrimiento de zona horaria.
  function fecha(v) {
    if (!v) return SIN_DATO;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
  }

  function validarBusqueda(q) {
    return String(q || '').trim().length > BUSQUEDA_MAX ? `La búsqueda admite máximo ${BUSQUEDA_MAX} caracteres` : '';
  }

  function armarQuery({ filtro, q, limite, offset }) {
    const p = [];
    if (FILTROS.some(f => f.id === filtro) && filtro !== 'todas') p.push(`filtro=${filtro}`);
    const texto = String(q || '').trim();
    if (texto) p.push(`q=${encodeURIComponent(texto)}`);
    const lim = Math.min(Math.max(Math.trunc(numero(limite) ?? LIMITE_DEFECTO), 1), LIMITE_MAX);
    const off = Math.max(Math.trunc(numero(offset) ?? 0), 0);
    p.push(`limite=${lim}`, `offset=${off}`);
    return p.join('&');
  }

  function conteoDe(conteos, filtro) {
    if (!conteos || filtro === 'todas') return null;
    const n = numero(conteos[filtro]);
    return n === null ? null : n;
  }

  function pagina({ total, limite, offset }) {
    const t = numero(total) || 0;
    const lim = numero(limite) || LIMITE_DEFECTO;
    const off = numero(offset) || 0;
    if (t === 0) return { desde: 0, hasta: 0, hayAnterior: false, haySiguiente: false };
    return { desde: off + 1, hasta: Math.min(off + lim, t), hayAnterior: off > 0, haySiguiente: off + lim < t };
  }

  function textoFactura(f) {
    if (!f) return { texto: SIN_DATO, tono: 'muted', enviada: null };
    const folio = String(f.folio || '').trim();
    if (folio) {
      return { texto: folio, tono: 'ok', enviada: f.enviada_cliente ? 'Enviada al cliente' : 'Sin enviar al cliente' };
    }
    if (f.facturable) return { texto: 'Por facturar', tono: 'warn', enviada: null };
    return { texto: 'No requiere', tono: 'muted', enviada: null };
  }

  function textoPago(p) {
    if (!p || !p.estado) return { texto: SIN_DATO, tono: 'muted' };
    const saldo = numero(p.saldo);
    const conSaldo = saldo !== null && p.estado !== 'Pagado' ? ` · saldo ${dinero(saldo)}` : '';
    const tono = p.estado === 'Pagado' ? 'ok' : p.estado === 'Parcial' ? 'warn' : p.estado === 'Pendiente' ? 'danger' : 'muted';
    return { texto: `${p.estado}${conSaldo}`, tono };
  }

  const TONO_ESTATUS = {
    delivered: 'ok',
    exception: 'danger', failed: 'danger', expired: 'danger', returned: 'danger',
    created: 'info', label_created: 'info', generated: 'info', waiting: 'info', waiting_pickup: 'info',
    picked_up: 'info', in_transit: 'info', out_for_delivery: 'info',
    cancelled: 'muted', canceled: 'muted',
  };
  function tonoEstatus(estatus) {
    return TONO_ESTATUS[String(estatus || '').trim().toLowerCase()] || 'muted';
  }

  function textoEnvio(e) {
    if (!e) return { texto: SIN_DATO, detalle: null, tono: 'muted', contador: null };
    const u = e.ultimo;
    if (!u) {
      return e.entregada_mostrador
        ? { texto: 'Entregada en mostrador', detalle: null, tono: 'ok', contador: null }
        : { texto: 'Sin envío', detalle: null, tono: 'muted', contador: null };
    }
    return {
      texto: u.estatus_texto || u.estatus || SIN_DATO,
      detalle: `${u.carrier || 'Sin paquetería'} · ${u.guia || 'sin guía'}`,
      tono: tonoEstatus(u.estatus),
      contador: numero(e.activos) > 1 ? `${e.activos} envíos` : null,
    };
  }

  function textoCotizacion(c) {
    if (!c || !c.codigo) return null;
    return { codigo: c.codigo, insignia: c.cancelada ? 'Cancelada' : c.vendida ? 'Vendida' : null };
  }

  // Solo anticipa: manda el backend (403 developer, 409 cancelada o sin factura vinculada).
  function puedeMarcar(orden, cual, nivel) {
    if (nivel === 'developer') return { ok: false, motivo: 'Developer solo puede consultar' };
    if (!orden || orden.estado !== 'activa') return { ok: false, motivo: 'La orden está cancelada' };
    if (cual === 'factura' && !String(orden.factura?.folio || '').trim()) {
      return { ok: false, motivo: 'Sin factura vinculada: primero vincula la factura' };
    }
    return { ok: true, motivo: '' };
  }

  function accionesGuia(g) {
    const guia = String(g?.tracking_number || '').trim();
    const carrier = String(g?.carrier || '').trim();
    if (!guia) {
      const motivo = 'La guía aún no tiene número';
      return { copiar: { ok: false, motivo }, rastrear: { ok: false, motivo } };
    }
    return {
      copiar: { ok: true, motivo: '' },
      rastrear: carrier ? { ok: true, motivo: '' } : { ok: false, motivo: 'Sin paquetería: no se puede rastrear (la guía sí se puede copiar)' },
    };
  }

  function mensajeRastreo(r) {
    return (r && (r.detalle || r.error)) || 'No se pudo consultar el rastreo';
  }

  // Tolerante con la forma de la respuesta de Skydropx.
  function eventosRastreo(rastreo) {
    const raiz = Array.isArray(rastreo) ? { events: rastreo } : (rastreo && (rastreo.data || rastreo)) || {};
    const claves = ['tracking_events', 'events', 'history', 'tracking_history'];
    let lista = null;
    for (const fuente of [raiz, raiz.attributes || {}]) {
      for (const k of claves) if (Array.isArray(fuente[k])) { lista = fuente[k]; break; }
      if (lista) break;
    }
    if (!lista) return [];
    const pri = (o, ...ks) => { for (const k of ks) if (o && o[k]) return o[k]; return null; };
    return lista.map(e => ({
      texto: String(pri(e, 'description', 'status_details', 'message', 'status') || 'Actualización'),
      fecha: pri(e, 'occurred_at', 'date', 'timestamp', 'created_at'),
      lugar: pri(e, 'location', 'city'),
    }));
  }

  const mod = {
    LIMITE_DEFECTO, LIMITE_MAX, BUSQUEDA_MAX, FILTROS, SIN_DATO,
    dinero, fecha, validarBusqueda, armarQuery, conteoDe, pagina,
    textoFactura, textoPago, tonoEstatus, textoEnvio, textoCotizacion,
    puedeMarcar, accionesGuia, mensajeRastreo, eventosRastreo,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.ordenesVenta = mod;
})(typeof self !== 'undefined' ? self : this);
