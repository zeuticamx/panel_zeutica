// ===== Zeutica — API Layer =====
// Primary: real backend. Mock data sólo se conserva para el login demo
// (cuando no hay servidor). Los datos de negocio vienen SIEMPRE de la API.

// Detecta dinámicamente la URL del API según el entorno
const getApiBase = () => {
  // 1. Si se inyectó explícitamente desde el servidor (via config.js o script en HTML), úsala
  if (typeof window.API_BASE_URL !== 'undefined' && window.API_BASE_URL) {
    return window.API_BASE_URL;
  }
  // 2. En desarrollo local (localhost), usa localhost:8000
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://127.0.0.1:8000';
  }
  // 3. Fallback para producción: asume que el API está en el mismo host en puerto 8000
  return `${window.location.protocol}//${window.location.hostname}:8000`;
};
const API_BASE = getApiBase();

// Login demo sin backend: solo si index.html pone window.USE_MOCK_LOGIN = true (desarrollo local).
// En producción queda apagado: el bundle no debe aceptar usuarios y contraseñas de demostración.
const USE_MOCK_LOGIN_FALLBACK = window.USE_MOCK_LOGIN === true;
const REQUEST_TIMEOUT = 4000;
// Generar el PDF y guardar la cotización tarda más que una consulta normal.
const GENERA_COTIZACION_TIMEOUT = 30000;

// Mismo host que la API, cambiando el esquema: http -> ws, https -> wss.
const WS_BASE = API_BASE.replace(/^http/, 'ws');

// ---- Datos para modo prueba ----
const MOCK = {
  productos: [
    { id: 1, sku: 'COFPLI-001', nombre: 'Cofia Plisada Blanca', categoria: 'COFIA', medida: 'PZA', ubicacion: 'CEDIS-E5', stock_bodega: 1240, stock_minimo: 300, costo_total: 4.20, precio: 8.50, precio_2: 7.90, precio_3: 7.20, precio_clean: 6.80, precio_amazon: 12.90 },
    { id: 2, sku: 'COFPLI-002', nombre: 'Cofia Plisada Azul', categoria: 'COFIA', medida: 'PZA', ubicacion: 'CEDIS-E5', stock_bodega: 86, stock_minimo: 300, costo_total: 4.40, precio: 8.70, precio_2: 8.10, precio_3: 7.40, precio_clean: 7.00, precio_amazon: 13.20 },
    { id: 3, sku: 'GUANITRL-S', nombre: 'Guante Nitrilo Negro S', categoria: 'GUANTES', medida: 'CAJA', ubicacion: 'CEDIS-A2', stock_bodega: 512, stock_minimo: 150, costo_total: 78.50, precio: 145.00, precio_2: 138.00, precio_3: 130.00, precio_clean: 125.00, precio_amazon: 189.00 },
    { id: 4, sku: 'GUANITRL-M', nombre: 'Guante Nitrilo Negro M', categoria: 'GUANTES', medida: 'CAJA', ubicacion: 'CEDIS-A2', stock_bodega: 680, stock_minimo: 150, costo_total: 78.50, precio: 145.00, precio_2: 138.00, precio_3: 130.00, precio_clean: 125.00, precio_amazon: 189.00 },
    { id: 5, sku: 'GUANITRL-L', nombre: 'Guante Nitrilo Negro L', categoria: 'GUANTES', medida: 'CAJA', ubicacion: 'CEDIS-A2', stock_bodega: 48, stock_minimo: 150, costo_total: 78.50, precio: 145.00, precio_2: 138.00, precio_3: 130.00, precio_clean: 125.00, precio_amazon: 189.00 },
    { id: 6, sku: 'MASKN95-01', nombre: 'Mascarilla N95 c/válvula', categoria: 'MASCARILLAS', medida: 'PZA', ubicacion: 'CEDIS-B1', stock_bodega: 2450, stock_minimo: 500, costo_total: 12.30, precio: 28.00, precio_2: 25.00, precio_3: 22.50, precio_clean: 21.00, precio_amazon: 39.00 },
    { id: 7, sku: 'MASKTRI-01', nombre: 'Cubrebocas Tricapa Azul', categoria: 'MASCARILLAS', medida: 'CAJA 50', ubicacion: 'CEDIS-B1', stock_bodega: 320, stock_minimo: 100, costo_total: 35.00, precio: 89.00, precio_2: 82.00, precio_3: 76.00, precio_clean: 72.00, precio_amazon: 120.00 },
    { id: 8, sku: 'BATADES-M', nombre: 'Bata Desechable PP M', categoria: 'BATAS', medida: 'PZA', ubicacion: 'CEDIS-C3', stock_bodega: 180, stock_minimo: 80, costo_total: 22.40, precio: 49.00, precio_2: 45.00, precio_3: 42.00, precio_clean: 39.00, precio_amazon: 65.00 },
    { id: 9, sku: 'BATADES-L', nombre: 'Bata Desechable PP L', categoria: 'BATAS', medida: 'PZA', ubicacion: 'CEDIS-C3', stock_bodega: 14, stock_minimo: 80, costo_total: 22.40, precio: 49.00, precio_2: 45.00, precio_3: 42.00, precio_clean: 39.00, precio_amazon: 65.00 },
    { id: 10, sku: 'GELALC-250', nombre: 'Gel Antibacterial 250ml', categoria: 'SANITIZANTE', medida: 'PZA', ubicacion: 'CEDIS-D4', stock_bodega: 890, stock_minimo: 200, costo_total: 18.00, precio: 42.00, precio_2: 38.00, precio_3: 35.00, precio_clean: 32.00, precio_amazon: 58.00 },
    { id: 11, sku: 'GELALC-1L', nombre: 'Gel Antibacterial 1L', categoria: 'SANITIZANTE', medida: 'PZA', ubicacion: 'CEDIS-D4', stock_bodega: 245, stock_minimo: 100, costo_total: 58.00, precio: 129.00, precio_2: 119.00, precio_3: 109.00, precio_clean: 99.00, precio_amazon: 169.00 },
    { id: 12, sku: 'OVEREXP-XL', nombre: 'Overol Expositor XL', categoria: 'UNIFORMES', medida: 'PZA', ubicacion: 'CEDIS-F6', stock_bodega: 92, stock_minimo: 40, costo_total: 180.00, precio: 349.00, precio_2: 329.00, precio_3: 309.00, precio_clean: 289.00, precio_amazon: 459.00 },
  ],
  clientes: [
    { id: 1001, nombre: 'Farmacia Benavides CEDIS', email: 'compras@fbenavides.mx', telefono: '81-8123-4567', ciudad: 'Monterrey', credito: true, saldo: 45200 },
    { id: 1002, nombre: 'Hospital Ángeles Pedregal', email: 'suministros@hangeles.mx', telefono: '55-5449-5500', ciudad: 'CDMX', credito: true, saldo: 128500 },
    { id: 1003, nombre: 'Clínica Santa María', email: 'admin@csm.com.mx', telefono: '33-3812-7700', ciudad: 'Guadalajara', credito: false, saldo: 0 },
    { id: 1004, nombre: 'Dental Spa Querétaro', email: 'info@dentalspa.mx', telefono: '442-215-8900', ciudad: 'Querétaro', credito: true, saldo: 18900 },
    { id: 1005, nombre: 'Consultorio Dr. Reyes', email: 'reyes@medic.mx', telefono: '55-2345-6781', ciudad: 'CDMX', credito: false, saldo: 0 },
    { id: 1006, nombre: 'Veterinaria Vida Animal', email: 'compras@vidaanimal.mx', telefono: '81-8390-1122', ciudad: 'Monterrey', credito: true, saldo: 7800 },
    { id: 1007, nombre: 'Estética Bella Vida', email: 'bella@vida.mx', telefono: '33-1256-4444', ciudad: 'Guadalajara', credito: false, saldo: 0 },
    { id: 1008, nombre: 'Laboratorio Clínico Sur', email: 'compras@labsur.mx', telefono: '55-5678-9012', ciudad: 'CDMX', credito: true, saldo: 62300 },
  ],
  ventas: (() => {
    const productos = ['Cofia Plisada Blanca','Guante Nitrilo Negro M','Mascarilla N95 c/válvula','Gel Antibacterial 250ml','Bata Desechable PP M','Cubrebocas Tricapa Azul','Overol Expositor XL','Cofia Plisada Azul'];
    const plataformas = ['Amazon','Mercado Libre','Directo','Local'];
    const today = new Date();
    const out = [];
    for (let i = 0; i < 68; i++) {
      const d = new Date(today); d.setDate(d.getDate() - Math.floor(Math.random() * 28));
      const cant = Math.floor(Math.random() * 40) + 1;
      const precio = [89, 145, 28, 42, 49, 349, 8.5][Math.floor(Math.random() * 7)];
      out.push({
        id_venta: 1000000000 + i * 7777,
        fecha: d.toISOString(),
        producto: productos[Math.floor(Math.random() * productos.length)],
        sku: 'SKU-' + (100 + i),
        cantidad: cant,
        precio: precio,
        total: cant * precio,
        utilidad_total: cant * precio * 0.28,
        plataforma: plataformas[Math.floor(Math.random() * plataformas.length)],
        nombreComprador: MOCK_getCli(i),
        condicion_pago: ['CONTADO','TRANSFERENCIA','CREDITO','TARJETA CREDITO'][Math.floor(Math.random() * 4)],
        usuario: ['gerencia','vendedor1','fparra'][Math.floor(Math.random() * 3)],
      });
    }
    return out.sort((a,b) => new Date(b.fecha) - new Date(a.fecha));
  })(),
  cotizaciones: [
    { codigo_cotizacion: 'COT-2026-0182', empresa: 'Farmacia Benavides CEDIS', fecha: '2026-04-18', subtotal: 45200, total: 52432, items_count: 12, vendido: 0, estado: 'Abierta' },
    { codigo_cotizacion: 'COT-2026-0181', empresa: 'Hospital Ángeles Pedregal', fecha: '2026-04-17', subtotal: 128500, total: 149060, items_count: 23, vendido: 0, estado: 'Enviada' },
    { codigo_cotizacion: 'COT-2026-0180', empresa: 'Dental Spa Querétaro', fecha: '2026-04-15', subtotal: 18900, total: 21924, items_count: 6, vendido: 1, estado: 'Vendida' },
    { codigo_cotizacion: 'COT-2026-0179', empresa: 'Laboratorio Clínico Sur', fecha: '2026-04-14', subtotal: 62300, total: 72268, items_count: 15, vendido: 0, estado: 'Abierta' },
    { codigo_cotizacion: 'COT-2026-0178', empresa: 'Veterinaria Vida Animal', fecha: '2026-04-12', subtotal: 7800, total: 9048, items_count: 4, vendido: 0, estado: 'Seguimiento' },
    { codigo_cotizacion: 'COT-2026-0177', empresa: 'Clínica Santa María', fecha: '2026-04-10', subtotal: 23400, total: 27144, items_count: 8, vendido: 1, estado: 'Vendida' },
  ],
  creditos: [
    { id_ventas: 9001234567, nombre: 'Hospital Ángeles Pedregal', fecha: '2026-03-22', total: 128500, abonado: 0, saldo_pendiente: 128500, dias_vencido: 32 },
    { id_ventas: 9002345678, nombre: 'Farmacia Benavides CEDIS', fecha: '2026-04-05', total: 52432, abonado: 7232, saldo_pendiente: 45200, dias_vencido: 18 },
    { id_ventas: 9003456789, nombre: 'Laboratorio Clínico Sur', fecha: '2026-04-10', total: 72268, abonado: 9968, saldo_pendiente: 62300, dias_vencido: 13 },
    { id_ventas: 9004567890, nombre: 'Dental Spa Querétaro', fecha: '2026-04-15', total: 21924, abonado: 3024, saldo_pendiente: 18900, dias_vencido: 8 },
    { id_ventas: 9005678901, nombre: 'Veterinaria Vida Animal', fecha: '2026-04-12', total: 9048, abonado: 1248, saldo_pendiente: 7800, dias_vencido: 11 },
  ],
  gastos: [
    { id: 1, fecha: '2026-04-20', concepto: 'Renta bodega CEDIS', categoria: 'Renta', monto: 45000, metodo: 'Transferencia' },
    { id: 2, fecha: '2026-04-19', concepto: 'Combustible flota', categoria: 'Logística', monto: 8200, metodo: 'Efectivo' },
    { id: 3, fecha: '2026-04-18', concepto: 'Nómina quincenal', categoria: 'Nómina', monto: 185000, metodo: 'Transferencia' },
    { id: 4, fecha: '2026-04-17', concepto: 'CFE consumo abril', categoria: 'Servicios', monto: 12400, metodo: 'Domiciliado' },
    { id: 5, fecha: '2026-04-15', concepto: 'Empaques y etiquetas', categoria: 'Insumos', monto: 6800, metodo: 'Tarjeta' },
    { id: 6, fecha: '2026-04-12', concepto: 'Mantenimiento impresora', categoria: 'Servicios', monto: 2400, metodo: 'Efectivo' },
    { id: 7, fecha: '2026-04-10', concepto: 'Publicidad Meta Ads', categoria: 'Marketing', monto: 15000, metodo: 'Tarjeta' },
  ],
  compras: [
    { id: 1, fecha: '2026-04-18', proveedor: 'Suministros Médicos MX', factura: 'F-88412', items: 12, monto: 158900, estado: 'Recibida' },
    { id: 2, fecha: '2026-04-15', proveedor: 'Textil Industrial SA', factura: 'F-88399', items: 5, monto: 89400, estado: 'En tránsito' },
    { id: 3, fecha: '2026-04-12', proveedor: 'Químicos del Bajío', factura: 'F-88356', items: 8, monto: 42300, estado: 'Recibida' },
    { id: 4, fecha: '2026-04-10', proveedor: 'Packaging Global', factura: 'F-88312', items: 3, monto: 18200, estado: 'Pendiente pago' },
    { id: 5, fecha: '2026-04-05', proveedor: 'Suministros Médicos MX', factura: 'F-88287', items: 18, monto: 245600, estado: 'Recibida' },
  ],
  traspasos: [
    { id: 1, destino: 'Amazon FBA',         almacen: 'GDL-FBA-01', sku: 'COFPLI-001', cantidad: 200, fecha_registro: '2026-04-20', estado: 'Entregado' },
    { id: 2, destino: 'Mercado Libre FULL',  almacen: 'MELI-MTY-02', sku: 'GUANITRL-M', cantidad: 50, fecha_registro: '2026-04-18', estado: 'En tránsito' },
    { id: 3, destino: 'Amazon FBA',         almacen: 'GDL-FBA-01', sku: 'MASKN95-01', cantidad: 300, fecha_registro: '2026-04-15', estado: 'Entregado' },
    { id: 4, destino: 'Cleanest Choice',    almacen: 'CC-CEDIS',   sku: 'GELALC-250', cantidad: 120, fecha_registro: '2026-04-12', estado: 'En tránsito' },
    { id: 5, destino: 'Amazon FBA',         almacen: 'GDL-FBA-02', sku: 'BATADES-M', cantidad: 80, fecha_registro: '2026-04-10', estado: 'Entregado' },
  ],
};

function MOCK_getCli(i) {
  const names = ['Farmacia Benavides CEDIS','Hospital Ángeles Pedregal','Clínica Santa María','Dental Spa Querétaro','Consultorio Dr. Reyes','Veterinaria Vida Animal','Estética Bella Vida','Laboratorio Clínico Sur'];
  return names[i % names.length];
}

// ---- Manejo de errores ----
// Regla: nunca inventar un mensaje. Lo que responde el servidor es lo que ve el
// usuario. Solo cuando el servidor no alcanzó a responder (red caída, timeout)
// se explica esa condición, dejando claro que el estado real se desconoce.

const MAX_TEXTO_ERROR = 400;   // corta cuerpos enormes (stacktrace, HTML del proxy)
const MAX_ERRORES_LOG = 20;    // bitácora en memoria para depurar desde consola

// FastAPI: {"detail": "texto"} o, en validación (422),
// {"detail": [{loc: ["body","sku"], msg: "field required"}, ...]}.
// Otros endpoints del proyecto usan message / error / msg / mensaje.
function mensajeDelCuerpo(cuerpo) {
  if (cuerpo == null) return '';
  if (typeof cuerpo === 'string') return cuerpo.trim();

  const detalle = cuerpo.detail ?? cuerpo.detalle;
  if (typeof detalle === 'string' && detalle.trim()) return detalle.trim();
  if (Array.isArray(detalle)) {
    // Cada error de validación se muestra como "campo: motivo" para poder
    // corregir el payload sin abrir la consola.
    const lineas = detalle.map(d => {
      const campo = Array.isArray(d?.loc) ? d.loc.filter(x => x !== 'body').join('.') : '';
      const motivo = d?.msg || d?.type || JSON.stringify(d);
      return campo ? `${campo}: ${motivo}` : motivo;
    });
    if (lineas.length) return lineas.join(' · ');
  }

  for (const campo of ['message', 'mensaje', 'error', 'msg']) {
    if (typeof cuerpo[campo] === 'string' && cuerpo[campo].trim()) return cuerpo[campo].trim();
  }
  // Cuerpo JSON con forma desconocida: mejor mostrarlo crudo que tragárselo.
  try { return JSON.stringify(cuerpo); } catch { return ''; }
}

function recortar(texto) {
  if (!texto) return '';
  return texto.length > MAX_TEXTO_ERROR ? `${texto.slice(0, MAX_TEXTO_ERROR)}…` : texto;
}

// Deja rastro de toda petición fallida: consola con el contexto completo y
// bitácora en api.errores (últimas 20) para inspeccionar desde el navegador.
function registrarError(info) {
  console.error(`[api] ${info.metodo} ${info.ruta} → ${info.status || 'sin respuesta'}: ${info.error}`, info);
  api.errores.unshift(info);
  if (api.errores.length > MAX_ERRORES_LOG) api.errores.length = MAX_ERRORES_LOG;
  api.ultimoError = info;
  return info;
}

// Avisa al usuario de un fallo que la vista no va a mostrar por su cuenta
// (los wrappers que devuelven listas). app.jsx conecta api.onError a los toasts.
function avisarError(info) {
  if (info && typeof api.onError === 'function') {
    try { api.onError(info); } catch (e) { console.error('[api] onError falló', e); }
  }
  return info;
}

// ---- Fetch helper ----
// Devuelve siempre el mismo shape:
//   éxito  -> { ok: true, status, data, live: true }
//   fallo  -> { ok: false, status, error, detalle, cuerpo, texto, metodo, ruta, live }
// `error` es el mensaje del servidor tal cual (detail de FastAPI); `cuerpo` es el
// JSON completo por si la vista necesita más; `status` distingue 401/404/409/500.
async function tryFetch(path, options = {}) {
  const metodo = (options.method || 'GET').toUpperCase();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), options.timeout || REQUEST_TIMEOUT);
  try {
    const authHeader = api.token ? { Authorization: `Bearer ${api.token}` } : {};
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...authHeader, ...(options.headers || {}) },
    });
    clearTimeout(t);

    let texto = '';
    try { texto = await res.text(); } catch {}
    let cuerpo = null;
    if (texto) { try { cuerpo = JSON.parse(texto); } catch { cuerpo = null; } }

    if (!res.ok) {
      // Token vencido o inválido: la sesión terminó. App registra cómo cerrarla (el login mismo
      // responde 401 ante una contraseña mala y ahí no hay sesión que cerrar).
      if (res.status === 401 && path !== '/login' && api.token && typeof api.alExpirarSesion === 'function') api.alExpirarSesion();
      const delServidor = recortar(mensajeDelCuerpo(cuerpo) || texto.trim());
      return registrarError({
        ok: false,
        status: res.status,
        // El status va al frente porque cambia la lectura: 401 es sesión, 404 es
        // ruta o registro inexistente, 500 es que el backend reventó.
        error: delServidor ? `HTTP ${res.status}: ${delServidor}` : `HTTP ${res.status} ${res.statusText || ''}`.trim(),
        detalle: delServidor,
        cuerpo,
        texto: recortar(texto),
        metodo,
        ruta: path,
        live: true, // el servidor sí respondió, aunque con error
      });
    }

    // 204 y respuestas vacías no traen JSON; no es motivo para fallar.
    let data = null;
    if (texto) {
      if (cuerpo !== null) data = cuerpo;
      else return registrarError({
        ok: false,
        status: res.status,
        error: `HTTP ${res.status}: respuesta no es JSON — ${recortar(texto.trim())}`,
        detalle: recortar(texto.trim()),
        cuerpo: null,
        texto: recortar(texto),
        metodo,
        ruta: path,
        live: true,
      });
    }
    return { ok: true, status: res.status, data, live: true };
  } catch (err) {
    clearTimeout(t);
    const abortado = err.name === 'AbortError';
    const segundos = Math.round((options.timeout || REQUEST_TIMEOUT) / 1000);
    return registrarError({
      ok: false,
      status: 0, // 0 = el servidor nunca contestó: su estado real se desconoce
      error: abortado
        ? `Sin respuesta en ${segundos}s (timeout). El servidor puede seguir procesando la petición.`
        : `No se pudo contactar a ${API_BASE} — ${err.message}`,
      detalle: err.message,
      cuerpo: null,
      texto: '',
      metodo,
      ruta: path,
      live: false,
    });
  }
}

// Wrappers de lectura que devuelven listas: la vista sigue recibiendo un array
// (los .map existentes no truenan), pero el array lleva pegado ok/error/status
// para poder mostrar el motivo real. Además avisa por api.onError, porque estas
// llamadas no devuelven la respuesta cruda y si no, el fallo quedaría invisible.
function listaConError(r, extraer) {
  const lista = r.ok ? (extraer ? extraer(r.data) : r.data) : [];
  const salida = Array.isArray(lista) ? lista : [];
  Object.defineProperties(salida, {
    ok:     { value: r.ok, enumerable: false },
    status: { value: r.status, enumerable: false },
    error:  { value: r.ok ? null : r.error, enumerable: false },
    cuerpo: { value: r.ok ? null : r.cuerpo, enumerable: false },
  });
  if (!r.ok) avisarError(r);
  return salida;
}

// Misma lectura de errores para respuestas fetch que no pasan por tryFetch
// (api_java se llama directo desde algunas vistas). Devuelve el mismo shape.
async function interpretarRespuesta(res, { metodo = 'GET', ruta = '' } = {}) {
  let texto = '';
  try { texto = await res.text(); } catch {}
  let cuerpo = null;
  if (texto) { try { cuerpo = JSON.parse(texto); } catch { cuerpo = null; } }

  if (!res.ok) {
    const delServidor = recortar(mensajeDelCuerpo(cuerpo) || texto.trim());
    return registrarError({
      ok: false,
      status: res.status,
      error: delServidor ? `HTTP ${res.status}: ${delServidor}` : `HTTP ${res.status} ${res.statusText || ''}`.trim(),
      detalle: delServidor,
      cuerpo,
      texto: recortar(texto),
      data: cuerpo,
      metodo,
      ruta: ruta || res.url,
      live: true,
    });
  }
  return { ok: true, status: res.status, data: cuerpo, live: true };
}

// Igual que listaConError pero para respuestas que no son lista (objeto o null).
function valorConError(r, extraer, porDefecto = null) {
  if (!r.ok) { avisarError(r); return porDefecto; }
  return extraer ? extraer(r.data) : r.data;
}

// ---- Public API ----
const api = {
  live: false, // flipped true on first successful call
  token: null, // JWT set after login; sent in every request via Authorization: Bearer
  errores: [],      // bitácora de las últimas peticiones fallidas (ver registrarError)
  ultimoError: null,
  onError: null,    // app.jsx lo conecta a los toasts para fallos no visibles en la vista

  async login(usuario, password) {
    const r = await tryFetch('/login', { method: 'POST', body: JSON.stringify({ usuario, password }) });
    if (r.ok && r.data.access_token) {
      api.live = true;
      api.token = r.data.access_token;
      api.usuario = usuario;
      api.id_usuario = r.data.id_usuario;
      return { ok: true, token: r.data.access_token, user: usuario, id_usuario: r.data.id_usuario, nivel: r.data.nivel || 'ventas', live: true };
    }
    // El servidor contestó y rechazó: ese motivo manda, no el login demo.
    // El fallback mock solo aplica cuando no hubo respuesta (status 0).
    if (r.status) {
      return { ok: false, error: r.error, status: r.status, detalle: r.detalle };
    }
    if (USE_MOCK_LOGIN_FALLBACK) {
      const valid = [
        { u: 'gerencia', p: 'gerencia' },
        { u: 'ventas', p: 'ventas' },
        { u: 'demo', p: 'demo' },
      ];
      const ok = valid.some(c => c.u === usuario.toLowerCase() && c.p === password);
      if (ok) {
        api.usuario = usuario.toLowerCase();
        return { ok: true, token: 'mock-token-' + Date.now(), user: usuario.toLowerCase(), nivel: usuario.toLowerCase() === 'gerencia' ? 'gerencia' : 'ventas', live: false };
      }
      // Sin backend: se dice explícitamente, para no confundirlo con un rechazo real.
      return { ok: false, error: `${r.error} (modo demo: usa gerencia / ventas / demo)`, status: 0 };
    }
    return { ok: false, error: r.error, status: r.status ?? 0 };
  },

  async serverStatus() {
    const r = await tryFetch('/');
    return { online: r.ok, live: r.ok, error: r.ok ? null : r.error, status: r.status };
  },

  async productos() {
    return listaConError(await tryFetch('/zeutica/productos'));
  },
  async ventasSinDescontar() {
    return tryFetch('/zeutica/ventas-sin-descontar');
  },
  async ventasSinDescontarProductos(q = '') {
    return tryFetch(`/zeutica/ventas-sin-descontar/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  },
  async ventasSinDescontarEquivalencias() {
    return tryFetch('/zeutica/ventas-sin-descontar/equivalencias');
  },
  async ventasSinDescontarPreview(payload) {
    return tryFetch('/zeutica/ventas-sin-descontar/preview', {
      method: 'POST', body: JSON.stringify(payload),
    });
  },
  async ventasSinDescontarAprobar(payload) {
    return tryFetch('/zeutica/ventas-sin-descontar/aprobar', {
      method: 'POST', body: JSON.stringify(payload),
    });
  },
  async ventasSinDescontarEditarEquivalencia(id, payload) {
    return tryFetch(`/zeutica/ventas-sin-descontar/equivalencias/${encodeURIComponent(id)}`, {
      method: 'PUT', body: JSON.stringify(payload),
    });
  },
  async ventasSinDescontarDesactivarEquivalencia(id) {
    return tryFetch(`/zeutica/ventas-sin-descontar/equivalencias/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  async clientes() {
    return listaConError(await tryFetch('/zeutica/clientes'));
  },
  async clientesPotenciales({ descartados = false } = {}) {
    const r = await tryFetch(`/zeutica/clientes-potenciales${descartados ? '?descartados=true' : ''}`);
    if (!r.ok) return { ok: false, error: r.error, status: r.status, data: [] };
    const lista = Array.isArray(r.data) ? r.data : (r.data?.clientes ?? r.data?.items ?? []);
    return { ok: true, data: lista };
  },
  async actualizarClientePotencial(id, payload) {
    return tryFetch(`/zeutica/clientes-potenciales/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ id, ...payload }) });
  },
  // Lote: [{ id, notas }, ...]
  async actualizarNotasClientesPotenciales(lote) {
    return tryFetch('/zeutica/clientes-potenciales/notas-lote', { method: 'PATCH', body: JSON.stringify(lote) });
  },
  // Historial del agente Sofi: { conversaciones: [{ session_id, message: "<json string>" }] }
  async conversacionesSofi() {
    const r = await tryFetch('/zeutica/sofi-conversaciones');
    if (!r.ok) return { ok: false, error: r.error, status: r.status, data: [] };
    const lista = Array.isArray(r.data) ? r.data : (r.data?.conversaciones ?? r.data?.items ?? []);
    return { ok: true, data: lista };
  },
  async crearCliente(payload, usuario) {
    const u = encodeURIComponent(usuario || api.usuario || '');
    return tryFetch(`/zeutica/clientenuevo/${u}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  async editarCliente(payload, usuario) {
    const u = encodeURIComponent(usuario || api.usuario || '');
    return tryFetch(`/zeutica/editcliente/${u}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  // Baja lógica de clientes (solo gerencia; el usuario sale del token)
  async eliminarCliente(id) {
    return tryFetch(`/zeutica/clientes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async restaurarCliente(id) {
    return tryFetch(`/zeutica/clientes/${encodeURIComponent(id)}/restaurar`, { method: 'POST' });
  },
  async clientesEliminados() {
    return listaConError(await tryFetch('/zeutica/clientes-eliminados'));
  },
  async ventasMes(f1, f2) {
    return listaConError(await tryFetch(`/zeutica/ventas/${f1}/${f2}`));
  },
  async cotizaciones() {
    return listaConError(await tryFetch('/zeutica/consulta/cotizacion'), d => d?.cotizaciones || d);
  },
  // Exclusivo para sección Ventas: cotizaciones abiertas con items completos (sku, cantidad, precio).
  async cotizacionesVentas() {
    return listaConError(await tryFetch('/zeutica/cotizaciones/ventas'), d => d?.cotizaciones || d);
  },
  async creditos() {
    return listaConError(await tryFetch('/zeutica/ventas-credito'), d => Array.isArray(d) ? d : d?.data);
  },
  async abonosRegistro() {
    return listaConError(await tryFetch('/zeutica/abonos-registro'), d => Array.isArray(d) ? d : d?.data);
  },
  // Schema backend: { id_ventas: int, saldo_abonado: float }
  async registrarAbono(payload) {
    return tryFetch('/zeutica/abonos', { method: 'POST', body: JSON.stringify(payload) });
  },
  async gastos() {
    return listaConError(await tryFetch('/zeutica/gastos'), d => Array.isArray(d) ? d : d?.data);
  },
  async compras() {
    return listaConError(await tryFetch('/zeutica/registro-compras'), d => Array.isArray(d) ? d : d?.data);
  },
  async registrarCompra(payload) {
    return tryFetch('/zeutica/compras', { method: 'POST', body: JSON.stringify(payload) });
  },
  async proveedores() {
    return listaConError(
      await tryFetch('/zeutica/proveedores'),
      d => Array.isArray(d) ? d : (d?.proveedores ?? d?.data)
    );
  },
  async crearProveedor(payload) {
    return tryFetch('/zeutica/proveedor-nuevo', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Cuentas por pagar (deuda a proveedores). Espejo de creditos/abonos.
  async cuentasPorPagar() {
    return listaConError(await tryFetch('/zeutica/cuentas-por-pagar'), d => Array.isArray(d) ? d : d?.data);
  },
  // Backend calcula fecha_vencimiento (fecha_factura + plazo_dias), saldo_pendiente y estado.
  async crearCuentaPagar(payload) {
    return tryFetch('/zeutica/cuentas-por-pagar', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Schema backend: { id_cuenta: int, monto: float, metodo: str, referencia: str, fecha_pago: str, usuario: str }
  async registrarPagoProveedor(payload) {
    return tryFetch('/zeutica/pagos-proveedor', { method: 'POST', body: JSON.stringify(payload) });
  },
  async ultimosCostos(sku) {
    return listaConError(await tryFetch(`/zeutica/ultimos-costos/${sku}`), d => d?.costos);
  },
  async actualizarCostoPromedio(sku, costo_prom) {
    return tryFetch('/zeutica/costoPromedio', { method: 'POST', body: JSON.stringify({ sku, costo_prom }) });
  },
  async traspasos() {
    const r = await tryFetch('/zeutica/traspasos/reporte');
    // Los datos de prueba solo salen en modo demo (sin sesión real contra el
    // backend). Con backend real un fallo se muestra como fallo, no se disfraza
    // de datos válidos.
    if (!r.ok && !api.live && r.status === 0) return MOCK.traspasos;
    return listaConError(r, d => Array.isArray(d) ? d : d?.data);
  },
  async registrarTraspaso(payload) {
    return tryFetch('/zeutica/traspaso', { method: 'POST', body: JSON.stringify(payload) });
  },
  async registrarTraspasoClean(payload) {
    return tryFetch('/zeutica/traspaso/clean', { method: 'POST', body: JSON.stringify(payload) });
  },
  async registrarTraspasoFba(payload) {
    return tryFetch('/zeutica/traspaso/fba', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Revierte un traspaso (BAJA/FBA/CLEAN) dentro de 15 días; `payload` = { motivo? }. El usuario sale del token.
  async revertirTraspaso(id, payload) {
    return tryFetch(`/zeutica/traspasos/${encodeURIComponent(id)}/revertir`, { method: 'POST', body: JSON.stringify(payload || {}) });
  },
  // URL prefirmada de S3 (5 min) para bajar el APK: { download_url, filename, expira_en, tamano_bytes, ultima_modificacion }.
  // Respuesta cruda (sin avisarError): DownloadApkButton muestra su propio toast.
  async appDescargaUrl() {
    return tryFetch('/zeutica/app/download-url');
  },
  // Registro de reversiones: { total, registros: [{ id, stock_actual_id, sku, cantidad, almacen, usuario_original, fecha_original, usuario, fecha, motivo }] }.
  async traspasosReversiones() {
    return tryFetch('/zeutica/traspasos/reversiones');
  },
  // Recibe el id numérico de la cotización (no el código ZTC-###);
  // devuelve un array de items {sku, nombre_producto, cantidad, precio_unitario, total_linea}.
  async cotizacionDetalle(id) {
    return valorConError(await tryFetch(`/zeutica/cotizacion/${encodeURIComponent(id)}`, { method: 'GET' }));
  },
  // PDF base64 de una cotización; /consulta/cotizacion ya no lo entrega.
  async cotizacionBase64(codigo) {
    const r = await tryFetch(`/zeutica/cotizaciones/base64/${encodeURIComponent(codigo)}`);
    return valorConError(
      r,
      d => (typeof d === 'string' ? d : (d?.pdf || d?.base64 || d?.pdf_base64 || '')),
      ''
    );
  },
  async nuevoCodigo() {
    // Devuelve null si falla: 'ZTC-ERR' se veía como un código válido y se
    // alcanzaba a guardar. La vista debe frenar y mostrar el motivo.
    return valorConError(await tryFetch('/zeutica/cotizaciones/nuevo-codigo'), d => d?.nuevo_codigo ?? null);
  },
  // El backend asigna el folio, genera el PDF, lo guarda en BD y lo devuelve binario.
  // Éxito: { ok, blob, codigo, id }; fallo: mismo shape de error que tryFetch.
  async generaCotizacion(payload) {
    const ruta = '/zeutica/genera-cotizacion';
    const segundos = GENERA_COTIZACION_TIMEOUT / 1000;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), GENERA_COTIZACION_TIMEOUT);
    try {
      const authHeader = api.token ? { Authorization: `Bearer ${api.token}` } : {};
      const res = await fetch(`${API_BASE}${ruta}`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let texto = '';
        try { texto = await res.text(); } catch {}
        let cuerpo = null;
        try { cuerpo = JSON.parse(texto); } catch {}
        const delServidor = recortar(mensajeDelCuerpo(cuerpo) || texto.trim());
        return registrarError({
          ok: false, status: res.status,
          error: delServidor ? `HTTP ${res.status}: ${delServidor}` : `HTTP ${res.status} ${res.statusText || ''}`.trim(),
          detalle: delServidor, cuerpo, texto: recortar(texto), metodo: 'POST', ruta, live: true,
        });
      }
      const blob = await res.blob();
      return {
        ok: true, status: res.status, live: true, blob,
        codigo: res.headers.get('X-Codigo-Cotizacion') || null,
        id: res.headers.get('X-Cotizacion-Id') || null,
      };
    } catch (err) {
      const abortado = err.name === 'AbortError';
      return registrarError({
        ok: false, status: 0,
        error: abortado
          ? `Sin respuesta en ${segundos}s (timeout). La cotización pudo haberse guardado; revisa la lista antes de reintentar.`
          : `Sin conexión con el servidor: ${err.message}`,
        detalle: err.message, cuerpo: null, texto: '', metodo: 'POST', ruta, live: false,
      });
    } finally {
      clearTimeout(t);
    }
  },
  async marcarCotizacionVendida(codigo) {
    return tryFetch('/zeutica/cotizaciones/vendido', {
      method: 'POST',
      body: JSON.stringify({ vendido: 1, codigo_cotizacion: codigo }),
    });
  },
  // Cancelar = inactivar (no se elimina). El usuario sale del token. La respuesta puede traer
  // `aviso` si la cotización ya tenía guías de Skydropx (cancelar no las cancela).
  async cancelarCotizacion(codigo, motivo) {
    return tryFetch(`/zeutica/cotizaciones/${encodeURIComponent(codigo)}/cancelar`, {
      method: 'POST',
      body: JSON.stringify({ motivo: motivo || null }),
    });
  },
  async reactivarCotizacion(codigo) {
    return tryFetch(`/zeutica/cotizaciones/${encodeURIComponent(codigo)}/reactivar`, { method: 'POST' });
  },
  // Duplicar recotizando con el precio vigente. simular=true no escribe nada y devuelve el plan
  // (precios anteriores/nuevos, omitidas y totales); simular=false crea la copia y su PDF.
  async duplicarCotizacion(codigo, simular = true) {
    const q = simular ? '?simular=true' : '?simular=false';
    return tryFetch(`/zeutica/cotizaciones/${encodeURIComponent(codigo)}/duplicar${q}`, { method: 'POST' });
  },
  // Reabrir una vendida (solo gerencia; 404 no existe, 409 cancelada/no vendida/con orden activa).
  async reabrirCotizacion(codigo, motivo) {
    return tryFetch(`/zeutica/cotizaciones/${encodeURIComponent(codigo)}/reabrir`, {
      method: 'POST',
      body: JSON.stringify({ motivo: motivo || null }),
    });
  },
  async firmarCotizacion(payload) {
    return tryFetch('/zeutica/firma-ventas', { method: 'POST', body: JSON.stringify(payload) });
  },
  async complementosPago(id) {
    return listaConError(
      await tryFetch(`/zeutica/complemento-pago/${encodeURIComponent(id)}`),
      d => Array.isArray(d) ? d : (d?.data || d?.complementos)
    );
  },
  async registrarComplementoPago(payload) {
    return tryFetch('/zeutica/complemento-pago', { method: 'POST', body: JSON.stringify(payload) });
  },
  async registrarVenta(payload) {
    return tryFetch('/zeutica/producto/venta', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Venta completa del portal en una sola transacción:
  // { id_venta, fecha, nombreComprador, otros, plataforma, usuario, condicion_pago,
  //   items: [{ sku, producto, cantidad, precio }] }. 409 si id_venta ya existe.
  async registrarVentaCompleta(payload) {
    return tryFetch('/zeutica/ventas/registrar', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Marca/desmarca facturada una venta (todas sus partidas). El usuario sale del token.
  async marcarVentaFacturada(idVentas, facturada, factura) {
    return tryFetch(`/zeutica/ventas/${encodeURIComponent(idVentas)}/facturada`, {
      method: 'PATCH', body: JSON.stringify({ facturada: !!facturada, factura: factura || null }),
    });
  },
  // Devolución de producto. sku en path; body schema { sku, producto, cantidad, plataforma, reingreso }.
  async registrarDevolucion(sku, payload, usuario) {
    return tryFetch(`/zeutica/producto/devolucion/${encodeURIComponent(sku)}`, { method: 'POST', body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }) });
  },
  // Traer las devoluciones totales.
  async devoluciones() {
    return listaConError(await tryFetch('/zeutica/productos/devoluciones'), d => Array.isArray(d) ? d : d?.data);
  },
  // Traer los registro de login.
  async registroIngresos() {
    return listaConError(await tryFetch('/zeutica/registro-login'), d => Array.isArray(d) ? d : d?.data);
  },
  // Auditoría visible para todos los usuarios autenticados (filtros server-side).
  async consultaRegistros(filtros = {}) {
    const qs = new URLSearchParams();
    if (filtros.seccion) qs.set('seccion', filtros.seccion);
    if (filtros.q) qs.set('q', filtros.q);
    if (filtros.desde) qs.set('desde', filtros.desde);
    if (filtros.hasta) qs.set('hasta', filtros.hasta);
    if (filtros.limite) qs.set('limite', String(filtros.limite));
    const suf = qs.toString() ? `?${qs.toString()}` : '';
    return listaConError(await tryFetch(`/zeutica/consulta-registros${suf}`), d => Array.isArray(d) ? d : d?.data);
  },
  async registrarVentaCleanest(cleanestPayload) {
    return tryFetch('/zeutica/cleanest/venta', { method: 'POST', body: JSON.stringify(cleanestPayload) }); 
  },
  // Jobs de marketplaces (permiso general: cualquier usuario autenticado).
  async traerVentasMeli() {
    return tryFetch('/zeutica/jobs/meli/run', { method: 'POST', body: JSON.stringify({ motivo: 'panel-ventas' }) });
  },
  async traerVentasAmazon() {
    return tryFetch('/zeutica/jobs/amazon/run', { method: 'POST', body: JSON.stringify({ motivo: 'panel-ventas' }) });
  },
  async estadoJobMeli() {
    return tryFetch('/zeutica/jobs/meli/status', { method: 'GET' });
  },
  async estadoJobAmazon() {
    return tryFetch('/zeutica/jobs/amazon/status', { method: 'GET' });
  },
  // Job stock MeLi (permiso general).
  async publicarStockMeli() {
    return tryFetch('/zeutica/jobs/meli-stock/run', { method: 'POST', body: JSON.stringify({ motivo: 'panel-inventario' }) });
  },
  async estadoJobMeliStock() {
    return tryFetch('/zeutica/jobs/meli-stock/status', { method: 'GET' });
  },
  // Configuración del job de stock MeLi (página «Stock MeLi»; cualquier sesión puede ver y editar).
  async meliStockConfig() {
    return tryFetch('/zeutica/meli-stock/config');
  },
  // Quién cambió cada porcentaje, cuándo y de qué a qué (solo gerencia; 403 al resto).
  async meliStockAuditoriaReglas(limite = 100) {
    return tryFetch(`/zeutica/meli-stock/reglas/auditoria?limite=${encodeURIComponent(limite)}`);
  },
  // datos = { habilitado, dry_run, hora: 'HH:MM', version, [pct_stock, pct_tap, umbral_cambio, minimo_publicar] }
  // (409 si la versión es vieja; las reglas son opcionales: las que no se mandan no se tocan)
  async meliStockGuardarConfig(datos) {
    return tryFetch('/zeutica/meli-stock/config', { method: 'PUT', body: JSON.stringify(datos) });
  },
  async meliStockAgregarIgnorado(id_meli, nota) {
    return tryFetch('/zeutica/meli-stock/ignorados', { method: 'POST', body: JSON.stringify({ id_meli, nota: nota || null }) });
  },
  async meliStockQuitarIgnorado(id_meli) {
    return tryFetch(`/zeutica/meli-stock/ignorados/${encodeURIComponent(id_meli)}`, { method: 'DELETE' });
  },
  // multiplicador 1 equivale a quitarlo (el backend lo borra).
  async meliStockGuardarMultiplicador(id_meli, multiplicador) {
    return tryFetch(`/zeutica/meli-stock/multiplicadores/${encodeURIComponent(id_meli)}`, { method: 'PUT', body: JSON.stringify({ multiplicador }) });
  },
  async meliStockQuitarMultiplicador(id_meli) {
    return tryFetch(`/zeutica/meli-stock/multiplicadores/${encodeURIComponent(id_meli)}`, { method: 'DELETE' });
  },
  // Mapeo publicación MeLi → SKU (tabla publicaciones_meli que consulta el job en mapa_db).
  async meliStockAgregarPublicacion(id_meli, sku) {
    return tryFetch('/zeutica/meli-stock/publicaciones', { method: 'POST', body: JSON.stringify({ id_meli, sku }) });
  },
  async meliStockEditarPublicacion(id_meli, sku) {
    return tryFetch(`/zeutica/meli-stock/publicaciones/${encodeURIComponent(id_meli)}`, { method: 'PUT', body: JSON.stringify({ sku }) });
  },
  async meliStockQuitarPublicacion(id_meli) {
    return tryFetch(`/zeutica/meli-stock/publicaciones/${encodeURIComponent(id_meli)}`, { method: 'DELETE' });
  },
  // texto = una línea por publicación con "MLM... SKU" (o "SKU MLM..."); no pisa asignaciones existentes.
  async meliStockImportarPublicaciones(texto) {
    return tryFetch('/zeutica/meli-stock/publicaciones/lote', { method: 'POST', body: JSON.stringify({ texto }) });
  },
  // Promociones MeLi en vivo (reemplaza al webhook n8n; con sesión).
  async promocionesMeli(forzar = false) {
    return tryFetch(`/zeutica/meli/promociones${forzar ? '?forzar=true' : ''}`, { method: 'GET' });
  },
  // Auditoría de descuentos/entradas de inventario (solo fecha, tipo, SKU, cantidad, folio, usuario).
  async inventarioMovimientos(filtros = {}) {
    const qs = new URLSearchParams();
    if (filtros.sku) qs.set('sku', filtros.sku);
    if (filtros.tipo) qs.set('tipo', filtros.tipo);
    if (filtros.desde) qs.set('desde', filtros.desde);
    if (filtros.hasta) qs.set('hasta', filtros.hasta);
    if (filtros.limite) qs.set('limite', String(filtros.limite));
    const suf = qs.toString() ? `?${qs.toString()}` : '';
    return listaConError(await tryFetch(`/zeutica/inventario/movimientos${suf}`), d => Array.isArray(d) ? d : d?.data);
  },
  async registrarGastoSku(payload) {
    return tryFetch('/zeutica/producto/venta', { method: 'POST', body: JSON.stringify(payload) });
  },
  async registrarGasto(payload) {
    return tryFetch('/zeutica/gastos', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Solo gerencia (el backend responde 403 a cualquier otro usuario). Eliminar es un borrado lógico.
  async editarGasto(id, payload) {
    return tryFetch(`/zeutica/gastos/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  async eliminarGasto(id) {
    return tryFetch(`/zeutica/gastos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async consultarGastos(usuario) {
    return tryFetch(`/zeutica/consultagastos?usuario=${encodeURIComponent(usuario || '')}`, { method: 'GET' });
  },
  async cleanest() {
    return listaConError(await tryFetch('/zeutica/cleanest'), d => Array.isArray(d) ? d : d?.data);
  },
  async ubicacionesSku(sku) {
    return tryFetch(`/zeutica/productos/ubicaciones/${encodeURIComponent(sku)}`);
  },
  // El usuario de la bitácora lo toma el servidor del token; ya no se manda en el body ni en la URL.
  async editarUbicacion(sku, payload) {
    return tryFetch(`/zeutica/ubicacion/editar/${encodeURIComponent(sku)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  async crearUbicacion(sku, payload) {
    return tryFetch(`/zeutica/productos/ubicacionNueva/${encodeURIComponent(sku)}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  // Compras con piezas aún sin tarjeta: { total, facturas: [{ num_factura, proveedor, fecha_registro, items: [{ id, sku, nombre, cantidad, cantidad_ubicada, pendiente }] }] }.
  async comprasPorUbicar() {
    return tryFetch('/zeutica/compras/por-ubicar');
  },
  // Reparte parte de una compra en una celda: { warehouse_id, cantidad, cama }. Crea la tarjeta y suma lo ubicado.
  async ubicarCompra(id, payload) {
    return tryFetch(`/zeutica/compras/${encodeURIComponent(id)}/ubicar`, { method: 'POST', body: JSON.stringify(payload) });
  },
  // Saca la compra de la lista sin crear tarjetas.
  async compraSinUbicacion(id) {
    return tryFetch(`/zeutica/compras/${encodeURIComponent(id)}/sin-ubicacion`, { method: 'POST' });
  },
  // Envía piezas de una compra a venta directa (sin tarjeta): { cantidad, cliente_id, referencia?, nota? }.
  async compraVentaDirecta(id, payload) {
    return tryFetch(`/zeutica/compras/${encodeURIComponent(id)}/venta-directa`, { method: 'POST', body: JSON.stringify(payload) });
  },
  // Envíos a venta directa vigentes: { total, registros: [{ id, compra_id, sku, cantidad, cliente, referencia, nota, usuario, fecha }] }.
  async comprasVentaDirecta() {
    return tryFetch('/zeutica/compras/venta-directa');
  },
  // Anula un envío a venta directa (solo gerencia): las piezas vuelven a estar pendientes.
  async anularVentaDirecta(registroId) {
    return tryFetch(`/zeutica/compras/venta-directa/${encodeURIComponent(registroId)}`, { method: 'DELETE' });
  },
  async eliminarUbicacion(id) {
    return tryFetch(`/zeutica/producto/eliminarUbi/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async registroUbicaciones(sku) {
    return tryFetch(`/zeutica/ubicaciones/registro/${encodeURIComponent(sku)}`);
  },
  // Traspaso informativo entre tarjetas del mismo SKU (origen -N, destino +N).
  // No toca productos ni traspasos FULL; el usuario sale del token en lecturas
  // pero aquí va en el body, igual que editar/crear ubicación.
  async traspasarUbicacion(payload) {
    return tryFetch('/zeutica/ubicaciones/traspaso', { method: 'POST', body: JSON.stringify(payload) });
  },
  async traspasosUbicaciones(sku) {
    return tryFetch(`/zeutica/ubicaciones/traspasos/${encodeURIComponent(sku)}`);
  },
  // Mueve una tarjeta a otra celda: solo cambia su warehouse_id (= ID de la celda).
  async moverUbicacion(id, payload) {
    return tryFetch(`/zeutica/ubicaciones/mover/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  // Plano de la bodega: { version, anaqueles: [{ id, codigo, x, y, columnas, niveles, celdas }], ocupacion }.
  async disposicionBodega() {
    return tryFetch('/zeutica/anaqueles');
  },
  // Todas las tarjetas de stock_ubicacion (todos los SKUs) para auditar por celda:
  // { tarjetas: [{ id, sku, nombre, warehouse_id, cama, cantidad }] }.
  async tarjetasBodega() {
    return tryFetch('/zeutica/anaqueles/tarjetas');
  },
  // Reemplaza la disposición completa (cualquier usuario con sesión). Exige la `version` leída: 409 si otro usuario guardó antes.
  async guardarDisposicionBodega(payload) {
    return tryFetch('/zeutica/anaqueles/disposicion', { method: 'PUT', body: JSON.stringify(payload) });
  },
  // Descarga binaria de un archivo (mismo patrón que generaCotizacion: tryFetch solo sirve JSON).
  // Éxito: { ok, blob, nombre }. `cuerpo` (opcional) convierte la descarga en POST con JSON.
  async descargarBinario(ruta, nombreDefault, { cuerpo: enviar, segundos = 30 } = {}) {
    const metodo = enviar === undefined ? 'GET' : 'POST';
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), segundos * 1000);
    try {
      const authHeader = api.token ? { Authorization: `Bearer ${api.token}` } : {};
      const res = await fetch(`${API_BASE}${ruta}`, {
        method: metodo,
        signal: ctrl.signal,
        headers: { ...authHeader, ...(metodo === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
        ...(metodo === 'POST' ? { body: JSON.stringify(enviar) } : {}),
      });
      if (!res.ok) {
        let texto = '';
        try { texto = await res.text(); } catch {}
        let cuerpo = null;
        try { cuerpo = JSON.parse(texto); } catch {}
        const delServidor = recortar(mensajeDelCuerpo(cuerpo) || texto.trim());
        return registrarError({
          ok: false, status: res.status,
          error: delServidor ? `HTTP ${res.status}: ${delServidor}` : `HTTP ${res.status} ${res.statusText || ''}`.trim(),
          detalle: delServidor, cuerpo, texto: recortar(texto), metodo, ruta, live: true,
        });
      }
      const blob = await res.blob();
      const disp = res.headers.get('Content-Disposition') || '';
      const nombre = (disp.match(/filename=([^;]+)/) || [])[1] || nombreDefault;
      return { ok: true, status: res.status, live: true, blob, nombre: nombre.replace(/["']/g, '') };
    } catch (err) {
      const abortado = err.name === 'AbortError';
      return registrarError({
        ok: false, status: 0,
        error: abortado
          ? `Sin respuesta en ${segundos}s (timeout).`
          : `Sin conexión con el servidor: ${err.message}`,
        detalle: err.message, cuerpo: null, texto: '', metodo, ruta, live: false,
      });
    } finally {
      clearTimeout(t);
    }
  },
  // PDF de inventario físico con casillas para palomear.
  async inventarioHojaPdf(peticion) {
    return api.descargarBinario('/zeutica/inventario/hoja-conteo', 'inventario-fisico.pdf',
      { cuerpo: peticion, segundos: 60 });
  },
  // Excel de conteo cíclico.
  async ubicacionesReporteConteo(sku) {
    return api.descargarBinario(
      `/zeutica/ubicaciones/reporte-conteo${sku ? `?sku=${encodeURIComponent(sku)}` : ''}`,
      `conteo-ciclico-${sku || 'todos'}.xlsx`,
    );
  },
  // Excel de la bitácora CRM (solo gerencia). El periodo lo fija el servidor: mes en curso.
  async crmExportarBitacora({ vendedor, tipo } = {}) {
    return api.descargarBinario(
      `/zeutica/crm/interacciones/exportar${window.crmLogica.queryString({ vendedor, tipo })}`,
      'crm-bitacora.xlsx',
    );
  },
  async editarProducto(payload, usuario) {
    return tryFetch('/zeutica/productos/editados', { method: 'POST', body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }) });
  },
  // Borrado lógico (solo gerencia): el backend rechaza con 409 si hay inventario, embarques o compras pendientes.
  async eliminarProducto(sku) {
    return tryFetch(`/zeutica/producto/${encodeURIComponent(sku)}`, { method: 'DELETE' });
  },
  async restaurarProducto(sku) {
    return tryFetch(`/zeutica/producto/${encodeURIComponent(sku)}/restaurar`, { method: 'POST' });
  },
  async productosEliminados() {
    return listaConError(await tryFetch('/zeutica/productos?eliminados=true'));
  },
  async crearProducto(payload, usuario) {
    return tryFetch('/zeutica/producto/nuevo', { method: 'POST', body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }) });
  },
  async registrarConteo(payload) {
    return tryFetch('/zeutica/inventario/conteo', { method: 'POST', body: JSON.stringify(payload) });
  },
  async crearOrden(payload, usuario) {
    const u = encodeURIComponent(usuario || api.usuario || '');
    return tryFetch(`/zeutica/ordenes/${u}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  async actualizarOrden(id, payload, usuario) {
    const u = encodeURIComponent(usuario || api.usuario || '');
    return tryFetch(`/zeutica/cleanest/${id}/${u}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async obtenerFirma(norden) {
    return tryFetch(`/zeutica/obtener-firma?numero_orden=${encodeURIComponent(norden)}`);
  },
  async enviarFirma(payload) {
    return tryFetch('/zeutica/efirma', { method: 'POST', body: JSON.stringify(payload) });
  },
  async verificarVenta(norden) {
    return tryFetch(`/zeutica/verifica-venta/${encodeURIComponent(norden)}`);
  },
  // URL del canal WebSocket de notificaciones. El token va por query param
  // porque el navegador no permite mandar header Authorization en un WebSocket.
  urlNotificacionesWS() {
    if (!api.token) return null;
    return `${WS_BASE}/zeutica/ws/notificaciones?token=${encodeURIComponent(api.token)}`;
  },
  // Notificaciones del empleado logueado. id_usuario = int devuelto por /login (auth.id_usuario).
  // Respaldo: el camino normal es el WebSocket (urlNotificacionesWS), esto solo
  // se usa si la conexión WS no logra abrirse.
  async notificaciones(id_usuario) {
    return listaConError(
      await tryFetch(`/zeutica/empleados/${encodeURIComponent(id_usuario)}/notificaciones`),
      d => Array.isArray(d) ? d : (d?.notificaciones || d?.data)
    );
  },
  async pendientesRegistro(estado = 'Pendiente') {
    const q = estado ? `?estado=${encodeURIComponent(estado)}` : '';
    return listaConError(await tryFetch(`/zeutica/pendientes-registro${q}`), d => Array.isArray(d) ? d : d?.data);
  },
  async agregarPendiente(payload) {
    return tryFetch('/zeutica/pendientes-agregar', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Mismo schema que agregarPendiente; id_pendiente va en la ruta.
  async actualizarPendiente(id, payload) {
    return tryFetch(`/zeutica/pendientes-actualizar/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async eliminarPendiente(id) {
    return tryFetch(`/zeutica/pendientes-eliminar/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  // ---- Cola de pendientes por usuario (antes api_java; ahora FastAPI, sin caché en memoria) ----
  // El usuario sale del token: cada quien ve y opera lo suyo; gerencia puede pedir `usuario` o ver todo.
  async colaListar(usuario) {
    return tryFetch(`/zeutica/pendientes${usuario ? `?usuario=${encodeURIComponent(usuario)}` : ''}`);
  },
  async colaEnProceso(usuario) {
    return tryFetch(`/zeutica/pendientes/en-proceso${usuario ? `?usuario=${encodeURIComponent(usuario)}` : ''}`);
  },
  // Compañeros cuyos pendientes se pueden VER (solo lectura): cuentas de nivel ventas, sin gerencia ni developer.
  async pendientesEquipo() {
    return tryFetch('/zeutica/pendientes/equipo');
  },
  async colaEstadisticas(usuario) {
    return tryFetch(`/zeutica/pendientes/estadisticas${usuario ? `?usuario=${encodeURIComponent(usuario)}` : ''}`);
  },
  async colaDetalle(id) {
    return tryFetch(`/zeutica/pendientes/${encodeURIComponent(id)}`);
  },
  // payload: { actividad, prioridad, observaciones?, fecha_promesa?, recurrencia?, usuario? (otro: solo gerencia) }
  async colaNueva(payload) {
    return tryFetch('/zeutica/pendientes/nueva', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Pasa tu tarea a 'en proceso'. Responde { atendido, enCola }.
  async colaAtender(id) {
    return tryFetch(`/zeutica/pendientes/${encodeURIComponent(id)}/atender`, { method: 'POST' });
  },
  // Si tiene recurrencia, el servidor crea la siguiente instancia (oculta hasta su fecha).
  async colaTerminar(id) {
    return tryFetch(`/zeutica/pendientes/${encodeURIComponent(id)}/terminar`, { method: 'POST' });
  },
  // valor: diaria | semanal | quincenal | mensual; vacío = quitar.
  async colaCambiarRecurrencia(id, valor) {
    return tryFetch(`/zeutica/pendientes/${encodeURIComponent(id)}/recurrencia`, { method: 'POST', body: JSON.stringify({ valor: valor || null }) });
  },
  // Solo lectura: tareas en proceso de fparra con su tiempo (usuarios visores, p. ej. ventas).
  async pendientesCronometro() {
    return tryFetch('/zeutica/pendientes/cronometro');
  },
  // Cronómetro de fparra (solo gerencia; fparra mismo recibe 403). El KPI y las duraciones los calcula el backend.
  async pendientesTiempos(incluirIntercambiadas = false) {
    return tryFetch(`/zeutica/pendientes/tiempos${incluirIntercambiadas ? '?incluir_intercambiadas=true' : ''}`);
  },
  // valor=false quita la marca de «Intercambiado».
  async pendienteIntercambiar(id, valor = true) {
    return tryFetch(`/zeutica/pendientes/${encodeURIComponent(id)}/intercambiar`, { method: 'POST', body: JSON.stringify({ valor }) });
  },
  // Solo notifica por Telegram (backend no toca DB en estos dos). Payload completo del schema `pendientes`.
  async notificarPendienteTomado(id, payload = {}) {
    return tryFetch(`/zeutica/pendientes-tomar/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  async notificarPendienteTerminado(id, payload = {}) {
    return tryFetch(`/zeutica/pendientes-terminar/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify(payload) });
  },
  // ---- CRM (bitácora, seguimientos, embudo) ----
  // El vendedor sale del token en el backend: nunca se manda usuario.
  // Las lecturas de objeto devuelven el resultado crudo de tryFetch para que la
  // vista distinga 403 (cliente de otro vendedor) de un fallo de red.
  async crmClientes(params = {}) {
    return listaConError(await tryFetch(`/zeutica/crm/clientes${window.crmLogica.queryString(params)}`));
  },
  async crmCliente(id, filtros = {}) {
    return tryFetch(`/zeutica/crm/clientes/${encodeURIComponent(id)}${window.crmLogica.queryString(filtros)}`);
  },
  async crmRegistrarInteraccion(payload) {
    return tryFetch('/zeutica/crm/interacciones', { method: 'POST', body: JSON.stringify(payload) });
  },
  async crmInteracciones(params = {}) {
    return tryFetch(`/zeutica/crm/interacciones${window.crmLogica.queryString(params)}`);
  },
  async crmEditarInteraccion(id, payload) {
    return tryFetch(`/zeutica/crm/interacciones/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async crmEliminarInteraccion(id) {
    return tryFetch(`/zeutica/crm/interacciones/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  // filtros opcionales: { q, tipo: [], estado: [] } (las listas se repiten en la URL; el armado
  // de q/tipo/estado sale de window.crmFiltros.armarParamsSeguimientos). Sin filtros = como antes.
  async crmSeguimientos(vendedor, filtros = {}) {
    return tryFetch(`/zeutica/crm/seguimientos${window.crmLogica.queryString({ ...filtros, vendedor })}`);
  },
  // Cotizaciones ligadas a un cliente (todos los estados, sin PDF). 404 si el cliente no existe.
  async cotizacionesPorCliente(clienteId) {
    return tryFetch(`/zeutica/cotizaciones/por-cliente/${encodeURIComponent(clienteId)}`);
  },
  async crmAgenda(params = {}) {
    return tryFetch(`/zeutica/crm/agenda${window.crmLogica.queryString(params)}`);
  },
  async crmCrearEvento(payload) {
    return tryFetch('/zeutica/crm/eventos', { method: 'POST', body: JSON.stringify(payload) });
  },
  async crmEditarEvento(id, payload) {
    return tryFetch(`/zeutica/crm/eventos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async crmEliminarEvento(id) {
    return tryFetch(`/zeutica/crm/eventos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async crmCambiarEtapa(id, etapa, motivo_perdida) {
    return tryFetch(`/zeutica/crm/clientes/${encodeURIComponent(id)}/etapa`, { method: 'PATCH', body: JSON.stringify({ etapa, motivo_perdida }) });
  },
  async crmAsignarVendedor(id, vendedor) {
    return tryFetch(`/zeutica/crm/clientes/${encodeURIComponent(id)}/vendedor`, { method: 'PUT', body: JSON.stringify({ vendedor }) });
  },
  async crmVendedores() {
    return listaConError(await tryFetch('/zeutica/crm/vendedores'));
  },
  async crmMetricasResumen(params = {}) {
    return tryFetch(`/zeutica/crm/metricas/resumen${window.crmLogica.queryString(params)}`, { timeout: 10000 });
  },
  async crmMetricasEmbudo(params = {}) {
    return tryFetch(`/zeutica/crm/metricas/embudo${window.crmLogica.queryString(params)}`, { timeout: 10000 });
  },
  // ---- Prospectos (alta con datos de cliente + seguimiento + conversión) ----
  // Todos los usuarios ven todos los prospectos; ?vendedor= filtra por dueño.
  // Convertidos ocultos salvo ver_convertidos=true.
  async prospectos(params = {}) {
    return listaConError(await tryFetch(`/zeutica/prospectos${window.crmLogica.queryString(params)}`));
  },
  async prospectoFicha(id) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}`);
  },
  async crearProspecto(payload) {
    return tryFetch('/zeutica/prospectos', { method: 'POST', body: JSON.stringify(payload) });
  },
  async editarProspecto(id, payload) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async cambiarEtapaProspecto(id, etapa, medio_contacto) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}/etapa`, { method: 'PATCH', body: JSON.stringify({ etapa, medio_contacto }) });
  },
  async eliminarProspecto(id) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async eliminarSeguimientoProspecto(prospectoId, seguimientoId) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(prospectoId)}/seguimientos/${encodeURIComponent(seguimientoId)}`, { method: 'DELETE' });
  },
  async editarSeguimientoProspecto(prospectoId, seguimientoId, payload) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(prospectoId)}/seguimientos/${encodeURIComponent(seguimientoId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async registrarSeguimientoProspecto(id, payload) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}/seguimientos`, { method: 'POST', body: JSON.stringify(payload) });
  },
  async convertirProspecto(id) {
    return tryFetch(`/zeutica/prospectos/${encodeURIComponent(id)}/convertir`, { method: 'POST' });
  },
  // ---- Comisiones por SKU ----
  // Solo gerencia edita la matriz (el backend responde 403 a los demás). El vendedor sale del token.
  async comisionesConfig(vendedor) {
    return listaConError(await tryFetch(`/zeutica/comisiones/config${window.crmLogica.queryString({ vendedor })}`));
  },
  async comisionesGuardar(vendedor, items) {
    return tryFetch('/zeutica/comisiones/config', { method: 'PUT', body: JSON.stringify({ vendedor, items }) });
  },
  async comisionesReporte(params = {}) {
    return tryFetch(`/zeutica/comisiones/reporte${window.crmLogica.queryString(params)}`, { timeout: 15000 });
  },
  async comisionesCandidatos(idVentas) {
    return tryFetch(`/zeutica/comisiones/candidatos/${encodeURIComponent(idVentas)}`);
  },
  // seguimiento_id y/o cotizacion (folio): al menos uno.
  async comisionesVincular(id_ventas, { seguimiento_id, cotizacion } = {}) {
    return tryFetch('/zeutica/comisiones/vinculos', { method: 'POST', body: JSON.stringify({ id_ventas, seguimiento_id: seguimiento_id || undefined, cotizacion: cotizacion || undefined }) });
  },
  async comisionesDesvincular(idVentas) {
    return tryFetch(`/zeutica/comisiones/vinculos/${encodeURIComponent(idVentas)}`, { method: 'DELETE' });
  },
  async comisionesRecalcular(desde, hasta) {
    return tryFetch('/zeutica/comisiones/recalcular', { method: 'POST', body: JSON.stringify({ desde, hasta }), timeout: 60000 });
  },
  // ---- Punto de reorden (solo gerencia; el backend calcula y responde 403 a los demás) ----
  async reorden() {
    return tryFetch('/zeutica/reorden', { timeout: 30000 });
  },
  async reordenGuardarParametros(sku, { lead_time_meses, nivel_servicio_z }) {
    return tryFetch(`/zeutica/reorden/parametros/${encodeURIComponent(sku)}`, { method: 'PUT', body: JSON.stringify({ lead_time_meses, nivel_servicio_z }) });
  },
  // Manda ya el aviso de Telegram con los SKU por comprar (202: corre en segundo plano).
  async reordenAvisar() {
    return tryFetch('/zeutica/jobs/reorden/run', { method: 'POST', body: JSON.stringify({ motivo: 'manual' }) });
  },
  // ---- Motor Zentor / Mercado Ads (leer: cualquier sesión; todo lo demás solo gerencia) ----
  async zentorMetricas(desde, hasta) {
    const qs = new URLSearchParams();
    if (desde) qs.set('desde', desde);
    if (hasta) qs.set('hasta', hasta);
    const sufijo = qs.toString();
    return tryFetch(`/zeutica/mercado-ads/metricas${sufijo ? `?${sufijo}` : ''}`, { timeout: 60000 });
  },
  async zentorReglas() {
    return tryFetch('/zeutica/mercado-ads/reglas');
  },
  // datos = { target_acos, max_clicks_without_sale, min_spend_threshold, auto_pilot, version } (409 si la versión es vieja)
  async zentorGuardarReglas(datos) {
    return tryFetch('/zeutica/mercado-ads/reglas', { method: 'PUT', body: JSON.stringify(datos) });
  },
  // estado_motor: 'activo' | 'pausa'
  async zentorMotor(estado_motor) {
    return tryFetch('/zeutica/mercado-ads/motor', { method: 'PUT', body: JSON.stringify({ estado_motor }) });
  },
  // accion: 'pausar' | 'activar'. desde/hasta = el rango que se está viendo (el backend revalida contra él).
  // manual = true: pausa/reactivación a criterio de gerencia, sin exigir que el motor la recomiende.
  async zentorAplicar(item_id, accion, desde, hasta, manual = false) {
    return tryFetch('/zeutica/mercado-ads/acciones/aplicar', { method: 'POST', body: JSON.stringify({ item_id, accion, desde, hasta, manual }), timeout: 60000 });
  },
  async zentorEvaluar() {
    return tryFetch('/zeutica/mercado-ads/evaluar', { method: 'POST', timeout: 120000 });
  },
  // ---- Análisis de Competencia ML (cualquier sesión; 1 análisis nuevo por usuario por semana, gerencia sin tope) ----
  // payload = { url, enfoque, sku?, margen_objetivo?, comision_pct? }. Tarda: Context.dev + IA (hasta ~3 min).
  async competenciaAnalizar(payload) {
    return tryFetch('/zeutica/competencia/analizar', { method: 'POST', body: JSON.stringify(payload), timeout: 200000 });
  },
  async competenciaCupo() {
    return tryFetch('/zeutica/competencia/cupo');
  },
  // usuario: solo lo respeta gerencia (filtra); para el resto el backend devuelve siempre lo propio.
  async competenciaHistorial(usuario) {
    return tryFetch(`/zeutica/competencia/historial${usuario ? `?usuario_filtro=${encodeURIComponent(usuario)}` : ''}`);
  },
  async competenciaDetalle(id) {
    return tryFetch(`/zeutica/competencia/${encodeURIComponent(id)}`);
  },
  async marcarNotificacionLeida(notificacion_id) {
    return tryFetch(`/zeutica/notificaciones/marcar-leida/${encodeURIComponent(notificacion_id)}`, { method: 'POST' });
  },
  async empleadosUsuarios() {
    return listaConError(await tryFetch('/zeutica/empleados-usuarios'), d => Array.isArray(d) ? d : d?.data);
  },
  async editarEmpleadoUsuario(payload) {
    return tryFetch('/zeutica/empleados-editados', { method: 'PUT', body: JSON.stringify(payload) });
  },
  // Niveles asignables + nivel efectivo de la sesión (para sesiones guardadas antes de existir los niveles).
  async nivelesUsuario() {
    return tryFetch('/zeutica/usuarios/niveles');
  },
  // Cuentas con su nivel (gerencia y developer leen; solo gerencia cambia)
  async cuentasUsuarios() {
    return tryFetch('/zeutica/usuarios/lista');
  },
  async cambiarNivelUsuario(nombre, nivel) {
    return tryFetch(`/zeutica/usuarios/${encodeURIComponent(nombre)}/nivel`, { method: 'PUT', body: JSON.stringify({ nivel }) });
  },
  // Renombra la cuenta y arrastra el nombre en el resto de tablas (solo gerencia). `simular` solo cuenta lo que cambiaría.
  // Responde { status, nombre_anterior, nombre_usuario, total, tablas, afectados: [{ tabla, columna, filas }] }.
  async renombrarUsuario(nombre, nuevoNombre, simular = false) {
    return tryFetch(`/zeutica/usuarios/${encodeURIComponent(nombre)}/nombre`, { method: 'PUT', body: JSON.stringify({ nuevo_nombre: nuevoNombre, simular }) });
  },
  // Alta de cuenta de acceso (solo gerencia): { nombre_usuario, password, nivel: 'ventas'|'developer' }
  async crearUsuario(payload) {
    return tryFetch('/zeutica/usuarios/nuevo', { method: 'POST', body: JSON.stringify(payload) });
  },
  async crearEmpleadoUsuario(payload) {
    return tryFetch('/zeutica/empleado/nuevo', { method: 'POST', body: JSON.stringify(payload) });
  },
  // Endpoint pendiente en backend: ajustar ruta cuando exista
  // Exige sesión y la contraseña vigente de quien la cambia.
  async cambiarPassword(usuario, password_actual, password_nueva) {
    return tryFetch('/zeutica/cambio-passw', { method: 'PUT', body: JSON.stringify({ usuario, password_actual, password_nueva }) });
  },

  // ---- Enviar plantillas (WhatsApp Cloud API de Meta) ----
  // Devuelve { ok, data: [plantillas], configuracion }. Las plantillas vienen
  // directo de Meta (solo las APPROVED) con sus `componentes` para la vista previa.
  async plantillasWhatsapp({ refrescar = false } = {}) {
    const q = refrescar ? '?refrescar=true' : '';
    // Meta puede tardar más que el timeout corto por defecto en la primera llamada.
    const r = await tryFetch(`/zeutica/whatsapp/plantillas${q}`, { timeout: 15000 });
    if (!r.ok) return { ok: false, error: r.error, status: r.status, data: [], configuracion: null };
    const lista = Array.isArray(r.data) ? r.data : (r.data?.plantillas ?? []);
    return { ok: true, data: lista, configuracion: r.data?.configuracion ?? null };
  },
  // payload: { telefono, plantilla, idioma, variables_encabezado, variables_cuerpo,
  //            url_encabezado, tipo_encabezado, nombre_archivo, destinatario }
  // Envío real y no reversible: un 200 significa que el mensaje ya salió.
  async enviarPlantillaWhatsapp(payload, usuario) {
    return tryFetch('/zeutica/whatsapp/enviar-plantilla', {
      method: 'POST',
      timeout: 20000,
      body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }),
    });
  },

  // ---- Envíos Skydropx (cotización, guía y rastreo) ----
  // Todos los timeouts van muy por encima del REQUEST_TIMEOUT de 4s: Skydropx
  // consulta a los carriers en vivo y el backend además espacia las llamadas
  // para respetar el límite de 2 req/s.
  //
  // Devuelve { client_id, client_secret, webhook_secret, base_url, ambiente }.
  // `ambiente` es lo que decide si la UI advierte que las guías son reales.
  async skydropxConfiguracion() {
    return valorConError(await tryFetch('/zeutica/skydropx/configuracion', { timeout: 10000 }), d => d, null);
  },
  // payload: { address_from, address_to, parcels: [{length,width,height,weight}], extras, cantidad_bultos }
  // cantidad_bultos (default 1): envíos multipaquete. El backend clona el
  // único parcel esa cantidad de veces si no vienen detallados uno por uno.
  // Cotizar no cuesta ni genera guía. Devuelve { cotizacion_id, tarifas[] }.
  async skydropxCotizar(payload) {
    return tryFetch('/zeutica/skydropx/cotizaciones', {
      method: 'POST',
      timeout: 45000,
      body: JSON.stringify(payload),
    });
  },
  // Reconsulta una cotización que llegó sin tarifas porque los carriers seguían respondiendo.
  async skydropxCotizacion(id) {
    return tryFetch(`/zeutica/skydropx/cotizaciones/${encodeURIComponent(id)}`, { timeout: 30000 });
  },
  // payload: { rate_id, address_from, address_to, parcels, cantidad_bultos, referencia, usuario }
  // Va contra Skydropx V2: la respuesta trae { envio, guardado, shipment_ids,
  // paquetes: [{package_number, tracking_number, etiqueta_url, shipment_id, package_id}] },
  // una entrada por guía (2+ cuando cantidad_bultos > 1).
  // OJO: en ambiente producción esto contrata el envío y se cobra. No es reversible.
  async skydropxGenerarGuia(payload, usuario) {
    return tryFetch('/zeutica/skydropx/envios', {
      method: 'POST',
      timeout: 60000,
      body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }),
    });
  },
  // Órdenes de venta (spec 002). `consulta` = cadena ya armada por ordenesVenta.armarQuery.
  async ordenesVenta(consulta = '') {
    return tryFetch(`/zeutica/ordenes-venta${consulta ? `?${consulta}` : ''}`);
  },
  async ordenVenta(folio) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}`);
  },
  // Orden principal de una cotización (404 = no tiene orden).
  async ordenPorCotizacion(codigo) {
    return tryFetch(`/zeutica/ordenes-venta/por-cotizacion/${encodeURIComponent(codigo)}`);
  },
  async ordenFacturaEnviada(folio, valor) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/factura-enviada`, {
      method: 'PATCH', body: JSON.stringify({ valor: !!valor }),
    });
  },
  // Relaciona (o quita con `factura: null`) la factura de la orden; el backend marca las partidas y la cotización.
  async ordenFactura(folio, cuerpo) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/factura`, {
      method: 'PATCH', body: JSON.stringify(cuerpo),
    });
  },
  // Firma (PNG base64) de la cotización de la orden.
  async ordenFirma(folio) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/firma`);
  },
  async ordenEntregadaMostrador(folio, valor) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/entregada-mostrador`, {
      method: 'PATCH', body: JSON.stringify({ valor: !!valor }),
    });
  },
  async ordenDespachado(folio, valor) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/despachado`, {
      method: 'PATCH', body: JSON.stringify({ valor: !!valor }),
    });
  },
  // Seguimiento manual del envío. `version` opcional: si otra persona lo cambió antes, el backend da 409.
  async ordenSeguimientoEnvio(folio, { valor, detalle, version }) {
    const cuerpo = { valor };
    if (detalle !== undefined && detalle !== null) cuerpo.detalle = detalle;
    if (version !== undefined && version !== null) cuerpo.version = version;
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/seguimiento`, {
      method: 'PATCH', body: JSON.stringify(cuerpo),
    });
  },
  // Cancela la venta de la orden (solo gerencia, definitiva): repone stock y Oficina, borra la comisión.
  async ordenCancelarVenta(folio, cuerpo) {
    return tryFetch(`/zeutica/ordenes-venta/${encodeURIComponent(folio)}/cancelar`, {
      method: 'POST', body: JSON.stringify(cuerpo || {}),
    });
  },
  async skydropxRastreo(trackingNumber, carrierName) {
    const params = new URLSearchParams({ tracking_number: trackingNumber, carrier_name: carrierName });
    return tryFetch(`/zeutica/skydropx/rastreo?${params.toString()}`, { timeout: 30000 });
  },
  // Saldo disponible en la cuenta de Skydropx. Devuelve { saldo, moneda, crudo }.
  // `saldo` llega en null si Skydropx cambió el nombre de la llave: en ese caso
  // el panel avisa que no se pudo leer, en vez de pintar un cero engañoso.
  async skydropxSaldo() {
    return valorConError(await tryFetch('/zeutica/skydropx/saldo', { timeout: 15000 }), d => d, null);
  },
  // Envíos guardados con su último estatus (el que dejó el webhook de Skydropx).
  // Cada fila trae `estatus_texto` y `estatus_tono` ya traducidos por el backend.
  async skydropxEnvios(codigoCotizacion) {
    const q = codigoCotizacion ? `?codigo_cotizacion=${encodeURIComponent(codigoCotizacion)}` : '';
    return listaConError(await tryFetch(`/zeutica/skydropx/envios${q}`, { timeout: 15000 }), d => d?.envios);
  },
  // Pide al backend completar tracking/etiqueta pendientes consultando a Skydropx
  // (sin esperar el webhook). Devuelve la misma lista que skydropxEnvios.
  async skydropxRefrescarEnvios(codigoCotizacion) {
    return listaConError(
      await tryFetch('/zeutica/skydropx/envios/refrescar', {
        method: 'POST',
        body: JSON.stringify({ codigo_cotizacion: codigoCotizacion }),
        timeout: 30000,
      }),
      d => d?.envios
    );
  },
  // Línea de tiempo de una guía, armada con los eventos que mandó el webhook.
  async skydropxEventosEnvio(trackingNumber) {
    return listaConError(
      await tryFetch(`/zeutica/skydropx/envios/${encodeURIComponent(trackingNumber)}/eventos`, { timeout: 15000 }),
      d => d?.eventos
    );
  },
  // Libreta de direcciones guardada en la cuenta de Skydropx. Cada elemento:
  // { id, alias, tipo ('from'|'to'), default, direccion: { postal_code, area_level1, street1, ... } }.
  async skydropxDirecciones() {
    return listaConError(await tryFetch('/zeutica/skydropx/direcciones', { timeout: 20000 }), d => d?.direcciones);
  },
  // payload: { alias_name, address_type: 'from'|'to', default, address: {...} }.
  // Guarda en la libreta de la cuenta de Skydropx; devuelve { direccion } normalizada.
  async skydropxGuardarDireccion(payload, usuario) {
    return tryFetch('/zeutica/skydropx/direcciones', {
      method: 'POST',
      timeout: 20000,
      body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }),
    });
  },
  // Medidas de caja predefinidas (catálogo propio): [{ id, nombre, length, width, height, weight, package_type }].
  async skydropxCajas() {
    return listaConError(await tryFetch('/zeutica/skydropx/cajas', { timeout: 15000 }), d => d?.cajas);
  },
  // payload: { nombre, length, width, height, weight, package_type }. 409 si el nombre ya existe.
  async skydropxGuardarCaja(payload, usuario) {
    return tryFetch('/zeutica/skydropx/cajas', {
      method: 'POST',
      timeout: 15000,
      body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }),
    });
  },
  // Catálogo de embalajes estándar para package_type: [{ code, name }].
  async skydropxEmbalajes() {
    return listaConError(await tryFetch('/zeutica/skydropx/embalajes', { timeout: 20000 }), d => d?.embalajes);
  },
  // Recolección, paso 1: fechas/horarios que ofrece el carrier para un shipment.
  // Devuelve { horarios: [{fecha, hora_inicio, hora_fin}], carrier, recoleccion }.
  async skydropxCoberturaRecoleccion(shipmentId) {
    const q = `?shipment_id=${encodeURIComponent(shipmentId)}`;
    return tryFetch(`/zeutica/skydropx/recolecciones/cobertura${q}`, { timeout: 20000 });
  },
  // Recolección, paso 2: payload { shipment_id, fecha, hora_inicio, hora_fin, paquetes, peso_total }.
  async skydropxAgendarRecoleccion(payload, usuario) {
    return tryFetch('/zeutica/skydropx/recolecciones', {
      method: 'POST',
      timeout: 30000,
      body: JSON.stringify({ ...payload, usuario: usuario || api.usuario }),
    });
  },
  // Recolecciones ya agendadas para los envíos de una cotización.
  async skydropxRecolecciones(codigoCotizacion) {
    const q = `?codigo_cotizacion=${encodeURIComponent(codigoCotizacion)}`;
    return listaConError(await tryFetch(`/zeutica/skydropx/recolecciones${q}`, { timeout: 15000 }), d => d?.recolecciones);
  },

  // ---- Rastreo de Importaciones (embarques) ----
  async embarques({ proveedor, numeroContenedor, conForwarder, salioDeChina } = {}) {
    const params = new URLSearchParams();
    if (proveedor) params.set('proveedor', proveedor);
    if (numeroContenedor) params.set('numero_contenedor', numeroContenedor);
    if (conForwarder !== undefined && conForwarder !== null) params.set('con_forwarder', conForwarder);
    if (salioDeChina !== undefined && salioDeChina !== null) params.set('salio_de_china', salioDeChina);
    const qs = params.toString();
    return listaConError(await tryFetch(`/zeutica/embarques${qs ? '?' + qs : ''}`));
  },
  async embarqueDetalle(id) {
    return valorConError(await tryFetch(`/zeutica/embarques/${encodeURIComponent(id)}`));
  },
  async crearEmbarque(payload) {
    return tryFetch('/zeutica/embarques', { method: 'POST', body: JSON.stringify(payload) });
  },
  // payload es la cabecera completa (numero_contenedor, invoices, proveedores,
  // llegada_manzanillo_tentativa, fecha_llegada_real, fecha_de_recibido, usuario).
  async editarEmbarqueCabecera(id, payload) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  async eliminarEmbarque(id, usuario) {
    const u = encodeURIComponent(usuario || api.usuario || 'sistema');
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(id)}?usuario=${u}`, { method: 'DELETE' });
  },
  // tipo: 'ANTICIPO_CHINA' | 'LIQUIDADO_CHINA' | 'HL_LIQUIDADA'
  async marcarEtapaEmbarque(id, tipo, payload) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(id)}/etapas/${tipo}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  // tipo: 'CON_FORWARDER' | 'SALIO_DE_CHINA'
  async marcarEstatusEmbarque(id, tipo, payload) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(id)}/estatus/${tipo}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  // item: { sku, qty, cbm, pct_contenedor }
  async agregarItemEmbarque(embarqueId, item) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/items`, { method: 'POST', body: JSON.stringify(item) });
  },
  async editarItemEmbarque(embarqueId, itemId, item) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/items/${encodeURIComponent(itemId)}`, { method: 'PUT', body: JSON.stringify(item) });
  },
  async eliminarItemEmbarque(embarqueId, itemId) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
  },
  // ---- Costeo de importación / Landed Cost (solo gerencia; el backend calcula) ----
  // Todas devuelven { embarque, liquidacion, estado, items: [{ item_id, sku, entrada, calculado,
  // advertencias }], resumen, advertencias, cerrado, cerrado_por, cerrado_en } (simular, sin embarque/cerrado).
  async landedCost(embarqueId) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/landed-cost`);
  },
  // liquidacion: todos los campos de logística y aduana (reemplaza los guardados). 409 = costeo cerrado.
  async landedCostGuardarLiquidacion(embarqueId, liquidacion) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/landed-cost/liquidacion`, { method: 'PUT', body: JSON.stringify(liquidacion) });
  },
  // cambios: solo los campos de costo que cambiaron (landedCostLogica.armarPayloadItem).
  async landedCostGuardarItem(embarqueId, itemId, cambios) {
    return tryFetch(`/zeutica/embarques/${encodeURIComponent(embarqueId)}/items/${encodeURIComponent(itemId)}/costos`, { method: 'PATCH', body: JSON.stringify(cambios) });
  },
  // Vista previa sin guardar (landedCostLogica.armarSimulacion).
  async landedCostSimular(cuerpo) {
    return tryFetch('/zeutica/landed-cost/simular', { method: 'POST', body: JSON.stringify(cuerpo) });
  },
  // { valor, fecha } — tipo de cambio USD/MXN del dia (Banxico, con cache diaria en backend)
  async tipoCambioHoy() {
    return valorConError(await tryFetch('/zeutica/tipo-cambio/hoy'));
  },
  // { valor, fecha } — tipo de cambio USD/MXN de referencia para una fecha especifica
  // (o el dato disponible mas reciente antes de esa fecha). Solo para previsualizar
  // en el formulario; el backend nunca lo usa para calcular montos.
  async tipoCambioFecha(fecha) {
    return valorConError(await tryFetch(`/zeutica/tipo-cambio/${encodeURIComponent(fecha)}`));
  },
};

window.api = api;
window.api.mock = MOCK;
// Para las vistas que llaman a api_java directo y necesitan el mismo criterio
// de error (mensaje del servidor + status + bitácora en api.errores).
window.api.interpretarRespuesta = interpretarRespuesta;
window.api.registrarError = registrarError;
window.fmt = {
  mxn: (n) => '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  int: (n) => Number(n || 0).toLocaleString('es-MX'),
  date: (iso) => {
    try {
      // Las columnas DATE llegan como 'YYYY-MM-DD' y new Date() las lee como UTC:
      // en México eso restaba un día. Cuando viene solo fecha, la armo local.
      const m = typeof iso === 'string' && iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(iso);
      return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch { return iso; }
  },
  datetime: (iso) => {
    try { return new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    catch { return iso; }
  },
  relative: (iso) => {
    const diff = (new Date() - new Date(iso)) / 1000;
    if (diff < 60) return 'hace un momento';
    if (diff < 3600) return `hace ${Math.floor(diff/60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff/3600)} h`;
    return `hace ${Math.floor(diff/86400)} d`;
  },
};
