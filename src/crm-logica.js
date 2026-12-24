// ===== Lógica pura del CRM: catálogos, fechas, payload y validación =====
// Dual: global en el navegador (window.crmLogica) y CommonJS en tests.
(function (root) {
  const TIPOS = [
    { key: 'llamada',  label: 'Llamada',  emoji: '📞' },
    { key: 'whatsapp', label: 'WhatsApp', emoji: '💬' },
    { key: 'correo',   label: 'Correo',   emoji: '✉️' },
    { key: 'reunion',  label: 'Reunión',  emoji: '🤝' },
  ];

  const RESULTADOS = [
    { key: 'contesto',         label: 'Contestó' },
    { key: 'no_contesto',      label: 'No contestó' },
    { key: 'interesado',       label: 'Interesado' },
    { key: 'pidio_cotizacion', label: 'Pidió cotización' },
    { key: 'no_interesado',    label: 'No interesado' },
  ];

  // Mismo orden que el embudo del backend (crm_metricas.ETAPAS).
  const ETAPAS = [
    { key: 'contacto_inicial', label: 'Contacto inicial', color: 'var(--info)',    badge: 'badge-info' },
    { key: 'en_seguimiento',   label: 'En seguimiento',   color: 'var(--brand)',   badge: 'badge-brand' },
    { key: 'cotizado',         label: 'Cotizado',         color: 'var(--warn)',    badge: 'badge-warn' },
    { key: 'seg_cotizacion',   label: 'Seguimiento a cotización', color: 'var(--warn)', badge: 'badge-warn' },
    { key: 'ganado',           label: 'Cerrado / Ganado', color: 'var(--success)', badge: 'badge-success' },
    { key: 'perdido',          label: 'Perdido',          color: 'var(--danger)',  badge: 'badge-danger' },
  ];

  // Atajos de "próximo seguimiento": un clic en vez de abrir el calendario.
  const ATAJOS_FECHA = [
    { key: 'manana', label: 'Mañana',   dias: 1 },
    { key: '3d',     label: '3 días',   dias: 3 },
    { key: '1s',     label: '1 semana', dias: 7 },
  ];

  // Tipos del calendario: los 4 de interacción + cita y tarea.
  const TIPOS_EVENTO = [
    { key: 'cita',     label: 'Cita',     emoji: '📅' },
    { key: 'tarea',    label: 'Tarea',    emoji: '✅' },
    { key: 'llamada',  label: 'Llamada',  emoji: '📞' },
    { key: 'reunion',  label: 'Reunión',  emoji: '🤝' },
    { key: 'whatsapp', label: 'WhatsApp', emoji: '💬' },
    { key: 'correo',   label: 'Correo',   emoji: '✉️' },
  ];

  const ESTADOS_EVENTO = [
    { key: 'pendiente', label: 'Pendiente' },
    { key: 'hecho',     label: 'Hecho' },
    { key: 'cancelado', label: 'Cancelado' },
  ];

  const MAX_NOTAS = 2000;

  const porKey = (lista, key) => lista.find(x => x.key === key) || null;
  const etapa = (key) => porKey(ETAPAS, key);
  const tipo = (key) => porKey(TIPOS, key);
  const tipoEvento = (key) => porKey(TIPOS_EVENTO, key);
  const etiquetaEtapa = (key) => etapa(key)?.label || 'Sin etapa';
  // `nota` la crea el volcado del seguimiento anterior (spec 002): solo se lee, no se ofrece al capturar.
  const etiquetaTipo = (key) => tipo(key)?.label || (key === 'nota' ? 'Nota' : key || '');
  const etiquetaTipoEvento = (key) => tipoEvento(key)?.label || key || '';
  const etiquetaResultado = (key) => porKey(RESULTADOS, key)?.label || '';

  // Fecha local 'YYYY-MM-DD' (toISOString daría la fecha UTC: en México, de noche, sería mañana).
  function fechaISO(d) {
    const x = d instanceof Date ? d : new Date(d);
    const p = (n) => String(n).padStart(2, '0');
    return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
  }

  function desdeISO(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  // 'YYYY-MM-DD' existente en el calendario (no solo el patrón).
  function esFechaISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
    if (!m) return false;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }

  function hoyISO(ahora = new Date()) {
    return fechaISO(ahora);
  }

  function sumarDias(base, dias) {
    const d = typeof base === 'string' ? desdeISO(base) : new Date(base);
    d.setDate(d.getDate() + dias);
    return fechaISO(d);
  }

  // Rangos rápidos del dashboard. La semana empieza en lunes.
  function rangoPreset(key, ahora = new Date()) {
    const hasta = fechaISO(ahora);
    if (key === 'hoy') return { desde: hasta, hasta };
    if (key === 'semana') {
      const dow = (ahora.getDay() + 6) % 7; // lunes = 0
      return { desde: sumarDias(ahora, -dow), hasta };
    }
    if (key === 'mes') return { desde: fechaISO(new Date(ahora.getFullYear(), ahora.getMonth(), 1)), hasta };
    return { desde: sumarDias(ahora, -29), hasta }; // '30d'
  }

  function textoAtraso(dias) {
    if (!dias) return 'Vence hoy';
    if (dias === 1) return 'Venció ayer';
    return `Venció hace ${dias} días`;
  }

  // Devuelve null si es válido o el mensaje de error (mismas reglas que el backend).
  function validarInteraccion(form, hoy = hoyISO()) {
    if (!form?.cliente_id) return 'Selecciona un cliente';
    if (!tipo(form.tipo)) return 'Elige el tipo de interacción';
    // La interacción puede ser de días anteriores (no futura); la fecha compromiso, solo de hoy en adelante.
    const fecha = String(form.fecha ?? '').trim();
    if (fecha) {
      if (!esFechaISO(fecha)) return 'La fecha de la interacción no es válida (AAAA-MM-DD)';
      if (fecha > hoy) return 'La fecha de la interacción no puede estar en el futuro';
    }
    if (form.proxima_fecha && form.proxima_fecha < hoy) return 'La fecha compromiso no puede estar en el pasado';
    if (String(form.notas || '').length > MAX_NOTAS) return `Las notas admiten máximo ${MAX_NOTAS} caracteres`;
    if (form.etapa && !etapa(form.etapa)) return 'Etapa no válida';
    return null;
  }

  // Registro desde la tarjeta del panel: además de lo anterior, Notas y Próximo seguimiento son obligatorios.
  // No sustituye a validarInteraccion (la app móvil conserva los campos opcionales).
  function validarInteraccionRegistro(form, hoy = hoyISO()) {
    const base = validarInteraccion(form, hoy);
    if (base) return base;
    if (!String(form.notas || '').trim()) return 'Las notas son obligatorias';
    if (!String(form.proxima_fecha || '').trim()) return 'Elige la fecha del próximo seguimiento';
    return null;
  }

  // Evento del calendario: cliente opcional (null = tarea interna).
  function validarEvento(form) {
    if (!tipoEvento(form.tipo)) return 'Elige el tipo de evento';
    if (String(form.titulo || '').trim().length < 3) return 'El título debe tener al menos 3 caracteres';
    if (String(form.titulo || '').length > 255) return 'El título admite máximo 255 caracteres';
    if (String(form.descripcion || '').length > MAX_NOTAS) return `La descripción admite máximo ${MAX_NOTAS} caracteres`;
    if (form.cliente_id != null && !(Number(form.cliente_id) > 0)) return 'Cliente no válido';
    if (!form.inicio) return 'Elige fecha y hora de inicio';
    const ini = new Date(form.inicio);
    if (isNaN(ini)) return 'Inicio no válido';
    if (form.fin) {
      const fin = new Date(form.fin);
      if (isNaN(fin)) return 'Fin no válido';
      if (fin < ini) return 'El fin no puede ser anterior al inicio';
    }
    return null;
  }

  function armarPayloadEvento(form) {
    const texto = (v) => String(v ?? '').trim();
    const p = { tipo: form.tipo, titulo: texto(form.titulo), todo_dia: !!form.todo_dia };
    if (form.cliente_id != null) p.cliente_id = Number(form.cliente_id);
    if (texto(form.descripcion)) p.descripcion = texto(form.descripcion);
    if (form.inicio) p.inicio = form.inicio.length === 16 ? form.inicio + ':00' : form.inicio;
    if (form.fin) p.fin = form.fin.length === 16 ? form.fin + ':00' : form.fin;
    if (form.origen_seguimiento_id) p.origen_seguimiento_id = Number(form.origen_seguimiento_id);
    return p;
  }

  // 'YYYY-MM-DDTHH:mm' para <input type="datetime-local">.
  function aInputLocal(v) {
    const d = v instanceof Date ? v : new Date(v);
    if (isNaN(d)) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function aLas9(isoDia) {
    return `${isoDia}T09:00`;
  }

  // Clave 'YYYY-MM-DD' de cualquier fecha/hora.
  function claveDia(v) {
    return fechaISO(v instanceof Date ? v : new Date(v));
  }

  function mismoDia(a, b) {
    return claveDia(a) === claveDia(b);
  }

  // Lunes de la semana que contiene a `base` (semana del calendario: lunes-domingo).
  function lunesSemana(base) {
    const d = typeof base === 'string' ? desdeISO(base.slice(0, 10)) : new Date(base);
    const dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  // 42 días (6x7) para la grilla del mes, empezando en lunes.
  function diasGrillaMes(ancla) {
    const ref = typeof ancla === 'string' ? desdeISO(ancla.slice(0, 10)) : new Date(ancla);
    const primero = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const inicio = lunesSemana(primero);
    const dias = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(inicio);
      d.setDate(d.getDate() + i);
      dias.push(d);
    }
    return dias;
  }

  function diasSemana(ancla) {
    const inicio = lunesSemana(ancla);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(inicio);
      d.setDate(d.getDate() + i);
      return d;
    });
  }

  // Rango [desde, hasta] ISO según vista del calendario + día ancla.
  function rangoVista(vista, ancla) {
    const a = typeof ancla === 'string' ? ancla.slice(0, 10) : fechaISO(ancla);
    if (vista === 'dia') return { desde: a, hasta: a };
    if (vista === 'semana') {
      const dias = diasSemana(a);
      return { desde: fechaISO(dias[0]), hasta: fechaISO(dias[6]) };
    }
    if (vista === 'agenda') return { desde: sumarDias(a, -7), hasta: sumarDias(a, 30) };
    const ref = desdeISO(a);
    const desde = fechaISO(new Date(ref.getFullYear(), ref.getMonth(), 1));
    const hasta = fechaISO(new Date(ref.getFullYear(), ref.getMonth() + 1, 0));
    return { desde, hasta };
  }

  function moverAncla(vista, ancla, dir) {
    const a = typeof ancla === 'string' ? desdeISO(ancla.slice(0, 10)) : new Date(ancla);
    if (vista === 'dia') a.setDate(a.getDate() + dir);
    else if (vista === 'semana') a.setDate(a.getDate() + 7 * dir);
    else a.setMonth(a.getMonth() + dir);
    return fechaISO(a);
  }

  function tituloRango(vista, ancla) {
    const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    const a = typeof ancla === 'string' ? desdeISO(ancla.slice(0, 10)) : new Date(ancla);
    if (vista === 'dia') return a.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (vista === 'semana') {
      const d = diasSemana(a);
      const ini = d[0].getDate(), fin = d[6].getDate();
      const mIni = meses[d[0].getMonth()], mFin = meses[d[6].getMonth()];
      return mIni === mFin ? `${ini}–${fin} de ${mIni} de ${d[6].getFullYear()}` : `${ini} ${mIni} – ${fin} ${mFin} ${d[6].getFullYear()}`;
    }
    return `${meses[a.getMonth()].charAt(0).toUpperCase() + meses[a.getMonth()].slice(1)} de ${a.getFullYear()}`;
  }

  // Solo manda lo capturado: si no hay fecha de interacción (hoy), el backend pone fecha=ahora
  // y el vendedor sale del token. Un día anterior viaja con la hora local actual para ordenar
  // dentro de ese día en la bitácora.
  // La etapa va solo si cambió respecto a la actual del cliente.
  function armarPayloadInteraccion(form, ahora = new Date()) {
    const p = { cliente_id: Number(form.cliente_id), tipo: form.tipo };
    const texto = (v) => String(v ?? '').trim();
    const fecha = texto(form.fecha);
    if (fecha && esFechaISO(fecha) && fecha !== fechaISO(ahora)) {
      const d = ahora instanceof Date ? ahora : new Date(ahora);
      const dos = (n) => String(n).padStart(2, '0');
      p.fecha = `${fecha}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
    }
    if (texto(form.cotizacion_codigo)) p.cotizacion_codigo = texto(form.cotizacion_codigo);
    if (form.resultado) p.resultado = form.resultado;
    if (texto(form.notas)) p.notas = texto(form.notas);
    if (texto(form.proxima_accion)) p.proxima_accion = texto(form.proxima_accion);
    if (form.proxima_fecha) p.proxima_fecha = form.proxima_fecha;
    if (form.etapa && form.etapa !== form.etapa_original) {
      p.etapa = form.etapa;
      if (form.etapa === 'perdido' && texto(form.motivo_perdida)) p.motivo_perdida = texto(form.motivo_perdida);
    }
    return p;
  }

  // Folio de la cotización a la que da seguimiento la interacción ('' si es general del cliente).
  function folioCotizacion(item) {
    return String(item?.cotizacion_codigo ?? '').trim();
  }

  // Cotizaciones a las que se puede ligar una interacción nueva: ni vendidas ni canceladas
  // (espejo de lo que acepta el backend; una vencida sí se puede seguir).
  function cotizacionesLigables(lista) {
    return (Array.isArray(lista) ? lista : []).filter(c => !!c &&
      !(Number(c.cancelada) || 0) && !(Number(c.vendido) || 0));
  }

  // Comparación de nombres sin acentos, mayúsculas ni espacios repetidos (confirmación al ligar cotización).
  const normNombre = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
  const nombresIguales = (a, b) => !!normNombre(a) && normNombre(a) === normNombre(b);

  const minus = (v) => String(v ?? '').trim().toLowerCase();

  // ¿Es de otra persona? (ni el autor —`autor`, o `vendedor` en eventos— ni el dueño actual del cliente).
  function esAjeno(item, usuario) {
    const yo = minus(usuario);
    if (!item || !yo) return false;
    return ![item.autor, item.vendedor].some(v => minus(v) === yo);
  }

  // Editar/cerrar/reprogramar una actividad CRM: cualquier sesión, también las ajenas (queda registro).
  // Developer es solo lectura: únicamente lo suyo. Gerencia siempre. Espejo de clasificar_cambio del
  // backend, que es el que manda.
  function puedeEditarSeguimiento(s, usuario, gerencia, nivel) {
    if (!s || !minus(usuario)) return false;
    if (gerencia) return true;
    if (nivel === 'developer') return !esAjeno(s, usuario);
    return true;
  }

  // Eliminar: solo su autor (`autor`; en eventos `vendedor`) o gerencia. Espejo del backend.
  function puedeEliminarActividad(item, usuario, gerencia) {
    if (!item) return false;
    if (gerencia) return true;
    const yo = minus(usuario);
    return !!yo && minus(item.autor ?? item.vendedor) === yo;
  }

  // Agrega la versión leída para que el backend responda 409 si otra persona ya cambió la actividad.
  // Un payload vacío («Sin cambios») se queda vacío.
  function conVersion(payload, original) {
    const p = { ...(payload || {}) };
    if (Object.keys(p).length && original && original.version != null) p.version = Number(original.version);
    return p;
  }

  // «Editado por X · fecha» o '' si nadie la ha editado.
  function textoEditado(item) {
    if (!item || !item.editado_por) return '';
    const cuando = item.fecha_editado ? ` · ${String(item.fecha_editado).replace('T', ' ').slice(0, 16)}` : '';
    return `Editado por ${item.editado_por}${cuando}`;
  }

  // Valor normalizado para comparar: el backend manda null donde el form tiene ''.
  const textoONulo = (v) => String(v ?? '').trim() || null;

  // Devuelve null si es válido o el mensaje de error. Una fecha ya vencida se acepta
  // mientras no se toque (el backend solo rechaza fechas pasadas que se envían).
  function validarSeguimientoEdicion(form, original, hoy = hoyISO()) {
    if (!form?.proxima_fecha) return 'Indica la fecha del seguimiento (para quitarlo, elimínalo)';
    if (form.proxima_fecha !== String(original?.proxima_fecha ?? '').slice(0, 10) && form.proxima_fecha < hoy) {
      return 'La fecha compromiso no puede estar en el pasado';
    }
    if (String(form.notas || '').length > MAX_NOTAS) return `Las notas admiten máximo ${MAX_NOTAS} caracteres`;
    if (String(form.proxima_accion || '').length > 255) return 'La próxima acción admite máximo 255 caracteres';
    return null;
  }

  // Solo manda lo que cambió, para no pisar lo que otra persona editó. {} = «Sin cambios».
  function armarPayloadSeguimientoEdicion(form, original) {
    const p = {};
    ['resultado', 'notas', 'proxima_accion'].forEach(k => {
      const nuevo = textoONulo(form[k]);
      if (nuevo !== textoONulo(original?.[k])) p[k] = nuevo;
    });
    const fecha = String(form.proxima_fecha || '').slice(0, 10);
    if (fecha && fecha !== String(original?.proxima_fecha ?? '').slice(0, 10)) p.proxima_fecha = fecha;
    return p;
  }

  // Enlace para contactar desde la lista (tel:, mailto:, wa.me). null si no hay dato.
  function enlaceContacto(tipoKey, cliente) {
    const tel = String(cliente?.telefono ?? '').replace(/\D/g, '');
    if (tipoKey === 'llamada' && tel.length >= 7) return `tel:${tel}`;
    if (tipoKey === 'whatsapp' && tel.length >= 10) return `https://wa.me/${tel.length === 10 ? '52' + tel : tel}`;
    if (tipoKey === 'correo' && cliente?.email && String(cliente.email).includes('@')) return `mailto:${cliente.email}`;
    return null;
  }

  // Parámetros de query para el backend: omite vacíos y repite claves de listas.
  function queryString(params) {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (Array.isArray(v)) v.filter(x => x !== '' && x != null).forEach(x => qs.append(k, x));
      else if (v !== '' && v != null && v !== false) qs.append(k, v);
    });
    const s = qs.toString();
    return s ? `?${s}` : '';
  }

  // Mes del que se puede descargar la bitácora (el servidor siempre exporta el mes en curso).
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const etiquetaMesEnCurso = (ahora = new Date()) => `${MESES[ahora.getMonth()]} ${ahora.getFullYear()}`;

  // Serie diaria → puntos de LineChart, con etiqueta solo cada `cada` días para no encimar.
  function puntosSerie(serie, maxEtiquetas = 10) {
    const lista = Array.isArray(serie) ? serie : [];
    const cada = Math.max(1, Math.ceil(lista.length / maxEtiquetas));
    return lista.map((d, i) => {
      const [, m, dd] = String(d.dia).split('-');
      const visible = i % cada === 0 || i === lista.length - 1;
      return { label: visible ? `${dd}/${m}` : '', v: Number(d.total) || 0 };
    });
  }

  const mod = {
    TIPOS, RESULTADOS, ETAPAS, ATAJOS_FECHA, MAX_NOTAS, TIPOS_EVENTO, ESTADOS_EVENTO,
    etapa, tipo, tipoEvento, etiquetaEtapa, etiquetaTipo, etiquetaTipoEvento, etiquetaResultado,
    fechaISO, hoyISO, sumarDias, rangoPreset, textoAtraso, esFechaISO,
    validarInteraccion, validarInteraccionRegistro, armarPayloadInteraccion, validarEvento, armarPayloadEvento,
    nombresIguales, folioCotizacion, cotizacionesLigables,
    puedeEditarSeguimiento, puedeEliminarActividad, esAjeno, conVersion, textoEditado,
    validarSeguimientoEdicion, armarPayloadSeguimientoEdicion,
    aInputLocal, aLas9, claveDia, mismoDia, lunesSemana, diasGrillaMes, diasSemana,
    rangoVista, moverAncla, tituloRango,
    enlaceContacto, queryString, puntosSerie, etiquetaMesEnCurso,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.crmLogica = mod;
})(typeof self !== 'undefined' ? self : this);
