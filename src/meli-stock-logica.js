// ===== Stock MeLi: configuración del job =====
// Dual: global en el navegador (window.meliStockLogica) y CommonJS en tests.
// Las reglas de negocio (% del stock / % TAP / umbral / mínimo, multiplicador, ignorados) las aplica el backend
// (api_zeutica1/jobs/meli_stock.py). Aquí solo se validan los formularios con las mismas reglas
// que el backend (aviso temprano; manda el backend), se filtra y se da formato.
(function (root) {
  const MULT_MIN = 1;
  const MULT_MAX = 1000;
  const ID_RE = /^MLM\d{6,}$/;
  const HORA_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

  function normalizarId(valor) {
    return String(valor == null ? '' : valor).trim().toUpperCase();
  }

  // SKU del catálogo: se recorta, sin cambiar mayúsculas (el backend lo resuelve al canónico de productos).
  function normalizarSku(valor) {
    return String(valor == null ? '' : valor).trim();
  }

  // '' si es válido; si no, el motivo. Que exista en productos lo valida el backend (422).
  function validarSku(valor) {
    const sku = normalizarSku(valor);
    if (!sku) return 'Escribe el SKU del producto';
    if (sku.length > 50) return 'El SKU no puede tener más de 50 caracteres';
    return '';
  }

  // '' si es válido; si no, el motivo.
  function validarId(valor) {
    const id = normalizarId(valor);
    if (!id) return 'Escribe el código de la publicación';
    if (!ID_RE.test(id)) return 'El código debe verse como MLM seguido de números (ej. MLM1234567890)';
    return '';
  }

  // { valor } o { error }.
  function validarMultiplicador(valor) {
    const t = String(valor == null ? '' : valor).trim();
    if (!/^\d+$/.test(t)) return { error: `Escribe un entero entre ${MULT_MIN} y ${MULT_MAX}` };
    const n = Number(t);
    if (n < MULT_MIN || n > MULT_MAX) return { error: `El multiplicador debe estar entre ${MULT_MIN} y ${MULT_MAX}` };
    return { valor: n };
  }

  function validarHora(valor) {
    return HORA_RE.test(String(valor == null ? '' : valor).trim()) ? '' : 'La hora debe tener el formato HH:MM (24 horas)';
  }

  // ---- Reglas de publicación (porcentajes) ----
  // Espejo de jobs/meli_stock.py (REGLAS_DEFECTO, validar_porcentaje, validar_minimo,
  // calcular_nuevo_stock): aviso temprano; manda el backend.
  const PCT_MIN = 1;
  const PCT_MAX = 100;
  const MINIMO_MIN = 0;
  const MINIMO_MAX = 100;
  const REGLAS_DEFECTO = { pct_stock: 15, pct_tap: 8, umbral_cambio: 50, minimo_publicar: 2 };
  const CAMPOS_REGLAS = ['pct_stock', 'pct_tap', 'umbral_cambio', 'minimo_publicar'];
  const ETIQUETAS_REGLAS = {
    pct_stock: '% del stock', pct_tap: '% TAP', umbral_cambio: 'Umbral de cambio', minimo_publicar: 'Mínimo a publicar',
  };

  function entero(valor, min, max, mensaje) {
    const t = String(valor == null ? '' : valor).trim();
    if (!/^\d+$/.test(t)) return { error: mensaje };
    const n = Number(t);
    if (n < min || n > max) return { error: mensaje };
    return { valor: n };
  }

  // { valor } o { error } para un porcentaje (entero 1–100).
  function validarPorcentaje(valor) {
    return entero(valor, PCT_MIN, PCT_MAX, `Escribe un entero entre ${PCT_MIN} y ${PCT_MAX}`);
  }

  // { valor } o { error } para el mínimo a publicar (entero 0–100).
  function validarMinimo(valor) {
    return entero(valor, MINIMO_MIN, MINIMO_MAX, `Escribe un entero entre ${MINIMO_MIN} y ${MINIMO_MAX}`);
  }

  function validarCampoRegla(campo, valor) {
    return campo === 'minimo_publicar' ? validarMinimo(valor) : validarPorcentaje(valor);
  }

  // Formulario { campo: texto } desde la config guardada (texto, para los <input>).
  function reglasAFormulario(reglas) {
    const r = { ...REGLAS_DEFECTO, ...(reglas || {}) };
    const f = {};
    CAMPOS_REGLAS.forEach(c => { f[c] = String(r[c]); });
    return f;
  }

  // { errores: { campo: motivo }, valores: { campo: n } } — valores solo si ese campo es válido.
  function validarReglas(form) {
    const errores = {};
    const valores = {};
    CAMPOS_REGLAS.forEach(c => {
      const v = validarCampoRegla(c, form && form[c]);
      if (v.error) errores[c] = v.error; else valores[c] = v.valor;
    });
    return { errores, valores };
  }

  // Solo los campos que cambiaron respecto a lo guardado ({} = sin cambios); así no se pisa
  // lo que otra persona editó. Lanza si el formulario no es válido (validar antes).
  function armarCambioReglas(form, original) {
    const { errores, valores } = validarReglas(form);
    if (Object.keys(errores).length) return null;
    const base = { ...REGLAS_DEFECTO, ...(original || {}) };
    const cambio = {};
    CAMPOS_REGLAS.forEach(c => { if (valores[c] !== base[c]) cambio[c] = valores[c]; });
    return cambio;
  }

  // Piezas que se publicarían con `paquetes` en bodega (aritmética entera, igual que el backend).
  function publicado(paquetes, pct, minimo) {
    const p = Math.max(0, Math.floor(Number(paquetes) || 0));
    let n = Math.floor((p * pct) / 100);
    if (p > 0 && n === 0) n = minimo;
    return n;
  }

  // Texto de ejemplo vivo para la tarjeta, o '' si el formulario aún no es válido.
  function ejemploReglas(form, paquetes) {
    const p = paquetes == null ? 100 : paquetes;
    const { errores, valores } = validarReglas(form);
    if (Object.keys(errores).length) return '';
    const normal = publicado(p, valores.pct_stock, valores.minimo_publicar);
    const tap = publicado(p, valores.pct_tap, valores.minimo_publicar);
    const pocos = publicado(3, valores.pct_stock, valores.minimo_publicar);
    return `Con ${p} paquetes en bodega se publican ${normal} (${tap} en un tapete TAP). Con 3 paquetes se publican ${pocos}.`;
  }

  // Texto de una fila de la auditoría: «ana · % del stock: 15 → 20».
  function textoAuditoria(fila) {
    const ant = fila.valor_anterior == null ? '—' : fila.valor_anterior;
    const etiqueta = fila.etiqueta || ETIQUETAS_REGLAS[fila.campo] || fila.campo;
    return `${etiqueta}: ${ant} → ${fila.valor_nuevo}`;
  }

  // Filtro por texto sobre código, SKU, nombre del producto y nota (sin acentos ni mayúsculas).
  function sinAcentos(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  function filtrar(lista, q) {
    const t = sinAcentos(q).trim();
    if (!t) return lista || [];
    return (lista || []).filter(x => [x.id_meli, x.sku, x.nombre, x.nota].some(c => sinAcentos(c).includes(t)));
  }

  // Líneas útiles del alta masiva (ignora vacías y las que empiezan con #, igual que el backend).
  function contarLineasLote(texto) {
    return String(texto == null ? '' : texto)
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('#')).length;
  }

  // ¿Ya está en la lista? (para avisar antes de enviar; el backend responde 409 igual).
  function yaEnLista(lista, valor) {
    const id = normalizarId(valor);
    return (lista || []).some(x => x.id_meli === id);
  }

  // Estado del job para el encabezado: { texto, tono } (tono = clase badge-*).
  function estadoJob(cfg) {
    if (!cfg) return { texto: '—', tono: '' };
    if (cfg.habilitado_en_entorno === false) return { texto: 'Apagado por el entorno del servidor', tono: 'badge-danger' };
    if (!cfg.habilitado) return { texto: 'Apagado', tono: 'badge-danger' };
    if (cfg.scheduler_activo === false) return { texto: 'Encendido, pero el programador no está activo', tono: 'badge-warn' };
    return { texto: cfg.dry_run ? 'Encendido (modo prueba)' : 'Encendido', tono: 'badge-success' };
  }

  const ESTADO_CORRIDA = {
    ok: 'Correcto', ok_con_errores: 'Terminó con errores', error: 'Error', running: 'En curso',
    deshabilitado: 'Omitida (job apagado)', ocupado: 'Ya había una corrida en curso', nunca: 'Aún sin corridas',
  };
  function textoCorrida(ultimo) {
    if (!ultimo || !ultimo.estado) return 'Aún sin corridas';
    const base = ESTADO_CORRIDA[ultimo.estado] || ultimo.estado;
    return ultimo.fin ? `${base} · ${new Date(ultimo.fin).toLocaleString('es-MX')}` : base;
  }

  const mod = {
    MULT_MIN, MULT_MAX,
    normalizarId, normalizarSku, validarId, validarSku, validarMultiplicador, validarHora,
    PCT_MIN, PCT_MAX, MINIMO_MIN, MINIMO_MAX, REGLAS_DEFECTO, CAMPOS_REGLAS, ETIQUETAS_REGLAS,
    validarPorcentaje, validarMinimo, reglasAFormulario, validarReglas, armarCambioReglas,
    publicado, ejemploReglas, textoAuditoria,
    filtrar, contarLineasLote, yaEnLista, estadoJob, textoCorrida,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.meliStockLogica = mod;
})(typeof self !== 'undefined' ? self : this);
