// ===== Pendientes de los compañeros (solo lectura) =====
// La lista sale de GET /pendientes/equipo (api.pendientesEquipo): solo cuentas de nivel «ventas»; gerencia y
// developer nunca aparecen (manda el backend; aquí solo se arma el selector y se decide la vista).
// Dual: global en el navegador (window.pendientesEquipo) y require() en los tests.
// El nombre NO termina en «-logica» a propósito: así `logica:sync` no lo copia a app_movil
// (la app tiene su propia versión en core/pendientesEquipo.js: si cambia una regla, cambiarla en los dos).
(function (root) {
  const texto = (v) => String(v ?? '').trim();
  const clave = (v) => texto(v).toLowerCase();

  /**
   * Opciones del selector a partir de la respuesta de /pendientes/equipo ({ usuarios: [...] }, o la lista a secas).
   * Sin duplicados (sin distinguir mayúsculas), sin la propia sesión, orden alfabético.
   * Devuelve [{ valor, etiqueta, enCola, enProceso }]; los conteos que no llegan quedan en null (nunca 0 inventado).
   */
  function opcionesEquipo(respuesta, actual) {
    const lista = Array.isArray(respuesta) ? respuesta : (Array.isArray(respuesta?.usuarios) ? respuesta.usuarios : []);
    const propio = clave(actual);
    const vistos = new Set();
    const opciones = [];
    lista.forEach((u) => {
      const nombre = texto(u && typeof u === 'object' ? u.usuario : u);
      if (!nombre || clave(nombre) === propio || vistos.has(clave(nombre))) return;
      vistos.add(clave(nombre));
      const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== undefined && v !== '' ? Number(v) : null);
      const enCola = num(u?.enCola);
      const enProceso = num(u?.enProceso);
      const partes = [];
      if (enProceso) partes.push(`${enProceso} en proceso`);
      if (enCola != null) partes.push(`${enCola} en cola`);
      opciones.push({ valor: nombre, etiqueta: partes.length ? `${nombre} · ${partes.join(', ')}` : nombre, enCola, enProceso });
    });
    return opciones.sort((a, b) => a.valor.localeCompare(b.valor, 'es', { sensitivity: 'base' }));
  }

  /** ¿La vista es de otra persona (solo lectura)? `objetivo` vacío o igual a la sesión = la propia. */
  function esSoloLectura(objetivo, user) {
    const o = clave(objetivo);
    return !!o && o !== clave(user);
  }

  /** Nombre cuyas tareas se piden: el compañero elegido o, si no hay, el usuario de la sesión. */
  function objetivoDe(objetivo, user) {
    return texto(objetivo) || texto(user);
  }

  /** Tareas del `usuario` dado (sin distinguir mayúsculas): el backend ya filtra, esto es la segunda barrera. */
  function deUsuario(lista, usuario) {
    const u = clave(usuario);
    return (Array.isArray(lista) ? lista : []).filter((p) => clave(p?.usuario) === u);
  }

  /** Mantiene al compañero elegido solo si sigue en la lista (se quitó, cambió de nivel o ya no existe): si no, null. */
  function objetivoVigente(objetivo, opciones) {
    const k = clave(objetivo);
    if (!k) return null;
    const hallada = (Array.isArray(opciones) ? opciones : []).find((o) => clave(o.valor) === k);
    return hallada ? hallada.valor : null;
  }

  const mod = { opcionesEquipo, esSoloLectura, objetivoDe, deUsuario, objetivoVigente };
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.pendientesEquipo = mod;
})(typeof self !== 'undefined' ? self : this);
