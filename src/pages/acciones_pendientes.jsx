// ===== Zeutica — Acciones Pendientes: cola de atención por usuario =====
const { useState: ap_uS, useEffect: ap_uE, useCallback: ap_uC, useMemo: ap_uM } = React;

// La cola vive en FastAPI (window.api.cola*): el usuario sale del token, así que cada quien solo opera lo suyo.
// Además puede VER (solo lectura) los pendientes de los compañeros de nivel ventas (selector «Ver pendientes de»;
// gerencia y developer no aparecen). Lógica del selector en src/pendientes-equipo.js.
// Antes iba a api_java (cola en memoria + POST /api/recargar antes de leer).

// La BD mezcla mayúsc/minúsc en prioridad; normalizar para tono de badge.
const AP_PRIO_TONE = { alta: 'danger', media: 'warn', baja: 'info' };
const apPrioTone = (p) => AP_PRIO_TONE[String(p || '').toLowerCase()] || 'info';

// ¿El pendiente pertenece al usuario logeado? (case-insensitive, trim).
const apMismoUsuario = (pendiente, user) =>
  String(pendiente?.usuario || '').trim().toLowerCase() === String(user || '').trim().toLowerCase();

// Niveles de prioridad para agrupar (1 = más urgente). El backend también
// valida esta regla en /{id}/atender; aquí solo se refleja en la UI.
const AP_NIVELES = [
  { num: 1, label: 'Prioridad alta' },
  { num: 2, label: 'Prioridad media' },
  { num: 3, label: 'Prioridad baja' },
];
const apNivelNum = (p) => {
  const n = Number(p?.prioridadNumerica);
  if (n >= 1 && n <= 3) return n;
  const k = String(p?.prioridad || '').toLowerCase();
  return k === 'alta' ? 1 : k === 'media' ? 2 : 3;
};

// Cronómetro en vivo de la tarea abierta (solo llega `segundosTranscurridos` para usuarios cronometrados).
// El servidor da la base; aquí solo se suma lo que pasa desde que llegó la respuesta.
function TiempoEnCurso({ base }) {
  const [recibido] = ap_uS(() => Date.now());
  const [ahora, setAhora] = ap_uS(() => Date.now());
  ap_uE(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seg = window.pendientesTiempo.segundosEnVivo(base, recibido, ahora);
  if (seg == null) return null;
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60;
  const p = (n) => String(n).padStart(2, '0');
  return <span className="mono" title="Tiempo desde que tomaste la tarea">⏱ {p(h)}:{p(m)}:{p(s)}</span>;
}

// Solo lectura para usuarios visores (p. ej. `ventas`): tareas en proceso de fparra con su contador.
// Se refresca cada 15 s para que aparezca/desaparezca cuando fparra toma o termina una tarea.
function CronometroVisor() {
  const [tareas, setTareas] = ap_uS(null);
  const [error, setError]   = ap_uS(null);
  const [acumulado, setAcumulado] = ap_uS(null);
  const reqRef = React.useRef(0);

  const cargar = ap_uC(async () => {
    const mia = ++reqRef.current;
    const r = await window.api.pendientesCronometro();
    if (mia !== reqRef.current) return;      // respuesta vieja: se descarta
    if (!r.ok) { setError(r.error || 'No se pudo cargar el cronómetro'); return; }
    setError(null);
    setTareas(Array.isArray(r.data?.en_proceso) ? r.data.en_proceso : []);
    setAcumulado(r.data?.acumulado || null);
  }, []);

  ap_uE(() => {
    cargar();
    const id = setInterval(cargar, 15000);
    return () => clearInterval(id);
  }, [cargar]);

  return (
    <section style={{ marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Tareas en proceso de fparra</h3>
        <button className="btn btn-ghost btn-sm" onClick={cargar}><Icon name="refresh" size={13}/> Actualizar</button>
      </div>
      {!error && acumulado && (
        <div className="card" style={{ padding: '12px 16px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13 }}>Tiempo acumulado en tareas cerradas</span>
          <span style={{ textAlign: 'right' }}>
            <b className="mono">{window.pendientesTiempo.formatearDuracion(acumulado.segundos)}</b>
            <span className="td-muted" style={{ fontSize: 12, display: 'block' }}>
              {acumulado.tareas} tarea{acumulado.tareas === 1 ? '' : 's'}{acumulado.sin_dato ? ` · ${acumulado.sin_dato} sin dato` : ''}
            </span>
          </span>
        </div>
      )}
      {error ? (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ color: 'var(--danger)', fontWeight: 600 }}>No se pudo cargar el cronómetro</div>
          <div style={{ fontSize: 12, color: 'var(--fg-2)', marginTop: 4 }}>{error}</div>
          <button className="btn btn-secondary btn-sm" style={{ marginTop: 12 }} onClick={cargar}>
            <Icon name="refresh" size={13}/> Reintentar
          </button>
        </div>
      ) : tareas == null ? (
        <div className="empty" style={{ padding: 24 }}><div className="spinner" style={{ width: 20, height: 20, margin: '0 auto' }}/></div>
      ) : tareas.length === 0 ? (
        <div className="card td-muted" style={{ padding: 20, textAlign: 'center', fontSize: 13 }}>
          fparra no tiene tareas en proceso.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tareas.map((t) => (
            <article key={t.id} className="card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className={`badge badge-${apPrioTone(t.prioridad)}`} style={{ fontSize: 11, flexShrink: 0 }}>
                <span className="badge-dot"/> {t.prioridad || '—'}
              </span>
              <div style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14 }}>{t.actividad}</div>
              {t.segundosTranscurridos != null
                ? <TiempoEnCurso key={`${t.id}-${t.segundosTranscurridos}`} base={t.segundosTranscurridos}/>
                : <span className="td-muted" style={{ fontSize: 12 }}>Sin cronómetro</span>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function DetalleFila({ etiqueta, valor }) {
  if (valor == null || valor === '') return null;
  return (
    <div style={{ display: 'flex', gap: 10, fontSize: 13 }}>
      <span style={{ color: 'var(--fg-2)', minWidth: 110, flexShrink: 0, textTransform: 'capitalize' }}>
        {etiqueta}
      </span>
      <span style={{ fontWeight: 500 }}>{valor}</span>
    </div>
  );
}

// Tarjeta de un pendiente dentro de su grupo de prioridad. En `soloLectura` (se miran los de un compañero)
// no hay botón «Atender»: solo el dueño toma sus tareas.
function TarjetaPendiente({ p, habilitada, motivoBloqueo, acting, onAtender, soloLectura }) {
  return (
    <article
      className="card"
      title={motivoBloqueo || undefined}
      style={{
        padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12,
        opacity: habilitada ? 1 : 0.55,
      }}
    >
      <span className={`badge badge-${apPrioTone(p.prioridad)}`} style={{ fontSize: 11, flexShrink: 0 }}>
        <span className="badge-dot"/> {p.prioridad || '—'}
      </span>
      {/* La cola se lee completa: la actividad y las observaciones envuelven en vez de recortarse con «…».
          También se muestra el registro: dentro de cada prioridad va primero la que llegó antes. */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
          {p.actividad}
        </div>
        <div style={{ fontSize: 12, color: 'var(--fg-2)', marginTop: 2, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {p.fechaPromesa && <span>Promesa: {window.fmt.date(p.fechaPromesa)}</span>}
          {p.fecha && <span>Registrado: {window.fmt.date(p.fecha)}</span>}
          {p.observaciones && (
            <span style={{ overflowWrap: 'anywhere', maxWidth: '100%' }}>
              {p.observaciones}
            </span>
          )}
        </div>
      </div>
      {!soloLectura && (
        <button
          className="btn btn-primary btn-sm"
          disabled={!habilitada || acting}
          onClick={() => onAtender(p)}
          style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Icon name="chevRight" size={13}/> Atender
        </button>
      )}
    </article>
  );
}

function PageAccionesPendientes({ user }) {
  const toast = window.useToast();
  const [enProceso, setEnProceso] = ap_uS([]);      // tareas activas (estado 'en proceso')
  const [acting, setActing]       = ap_uS(false);    // POST atender/terminar en curso
  const [actingId, setActingId]   = ap_uS(null);     // id de la tarea que se está cerrando
  const [error, setError]         = ap_uS(null);
  const [misPendientes, setMisPendientes] = ap_uS([]);   // /api/pendientes del usuario
  const [loadingLista, setLoadingLista]   = ap_uS(false);
  // Ver los pendientes de un compañero (solo lectura). null = los míos. El backend decide a quién se puede ver
  // (solo cuentas de nivel ventas; gerencia y developer no): aquí solo se ofrece lo que devuelve /pendientes/equipo.
  const [verUsuario, setVerUsuario] = ap_uS(null);
  const [equipo, setEquipo] = ap_uS({ estado: 'cargando', opciones: [], error: '' }); // estado: cargando | ok | error
  const reqEquipo = React.useRef(0);
  const reqCola = React.useRef(0);
  const E = window.pendientesEquipo;
  const objetivo = E.objetivoDe(verUsuario, user);   // de quién son las tareas que se muestran
  const soloLectura = E.esSoloLectura(verUsuario, user);

  const cargarEquipo = ap_uC(async () => {
    const mia = ++reqEquipo.current;
    setEquipo((e) => ({ ...e, estado: e.estado === 'ok' ? 'ok' : 'cargando' }));
    const r = await window.api.pendientesEquipo();
    if (mia !== reqEquipo.current) return;           // respuesta vieja: se descarta
    if (!r.ok) { setEquipo({ estado: 'error', opciones: [], error: r.error || 'Sin respuesta del servidor' }); return; }
    const opciones = E.opcionesEquipo(r.data, user);
    setEquipo({ estado: 'ok', opciones, error: '' });
    // Si el compañero que se miraba ya no está (cambió de nivel o se eliminó), se vuelve a lo propio.
    setVerUsuario((actual) => (actual && !E.objetivoVigente(actual, opciones) ? null : actual));
  }, [user]);
  ap_uE(() => { cargarEquipo(); }, [cargarEquipo]);

  // Tareas 'en proceso' del objetivo. Pueden ser varias, todas del mismo nivel.
  // El backend responde array; se tolera la respuesta antigua (objeto único).
  // Se pide SIEMPRE con un usuario (el logueado o el compañero elegido): sin él, el backend le da TODAS las
  // tareas a gerencia (eso es del Monitor Gerencia). Las respuestas viejas (se cambió de persona) se descartan.
  const cargarEnProceso = ap_uC(async () => {
    const mia = ++reqCola.current;
    const r = await window.api.colaEnProceso(objetivo);
    if (mia !== reqCola.current) return;
    if (r.ok) {
      const d = r.data;
      const lista = Array.isArray(d) ? d : (d ? [d.atendido ?? d] : []);
      setEnProceso(E.deUsuario(lista.filter(Boolean), objetivo));
      return;
    }
    if (r.status === 404) { setEnProceso([]); return; }
    if (r.status === 403 && soloLectura) { setVerUsuario(null); toast.error('No disponible', 'Los pendientes de ese usuario ya no se pueden ver'); cargarEquipo(); return; }
    setError(r.error);
  }, [objetivo, soloLectura, cargarEquipo]);

  // Lista completa de pendientes del objetivo (el backend filtra por ?usuario=).
  const reqLista = React.useRef(0);
  const cargarLista = ap_uC(async () => {
    const mia = ++reqLista.current;
    setLoadingLista(true);
    const r = await window.api.colaListar(objetivo);
    if (mia !== reqLista.current) return;
    setLoadingLista(false);
    if (!r.ok) {
      if (r.status === 403 && soloLectura) { setVerUsuario(null); cargarEquipo(); return; }  // el aviso ya lo dio cargarEnProceso
      setError(r.error);
      setMisPendientes([]);
      return;
    }
    const lista = Array.isArray(r.data) ? r.data : (r.data?.pendientes ?? r.data?.items ?? []);
    setMisPendientes(objetivo ? E.deUsuario(lista, objetivo) : lista);
  }, [objetivo, soloLectura, cargarEquipo]);

  // Al montar y al cambiar de persona: leer la cola (siempre sale de MySQL; no hay nada que sincronizar antes).
  ap_uE(() => {
    (async () => {
      setError(null);
      setEnProceso([]); setMisPendientes([]);        // no mostrar lo de la otra persona mientras carga
      await Promise.all([cargarEnProceso(), cargarLista()]);
    })();
  }, [cargarEnProceso, cargarLista]);

  const refrescarTodo = ap_uC(async () => {
    setError(null);
    await Promise.all([cargarEnProceso(), cargarLista(), cargarEquipo()]);
  }, [cargarEnProceso, cargarLista, cargarEquipo]);

  // Agrupar por nivel de prioridad — solo organiza visualmente. El usuario puede
  // atender cualquier tarea propia sin importar el nivel de otras en cola o abiertas.
  const grupos = ap_uM(() => {
    const g = { 1: [], 2: [], 3: [] };
    misPendientes.forEach((p) => { g[apNivelNum(p)].push(p); });
    return g;
  }, [misPendientes]);

  // Atender una tarea elegida. El backend re-valida nivel y pertenencia (409/404).
  const atender = async (p) => {
    if (!apMismoUsuario(p, user)) {
      toast.error('No autorizado', `Esta tarea pertenece a ${p?.usuario || 'otro usuario'}`);
      return;
    }
    setActing(true);
    const r = await window.api.colaAtender(p.id);
    setActing(false);
    if (!r.ok) {
      toast.error('No se pudo atender', r.error);
      return;
    }
    const atendido = r.data?.atendido ?? null;
    if (atendido) setEnProceso((prev) => [...prev.filter((t) => t.id !== atendido.id), atendido]);
    toast.info('En proceso', atendido?.actividad || 'Tarea tomada');
    cargarLista();
    // Solo notificación (Telegram), best-effort: no bloquea ni afecta el flujo si falla.
    window.api.notificarPendienteTomado(p.id, {
      id_pendiente: p.id,
      usuario: user,
      actividad: p.actividad,
      prioridad: p.prioridad,
      estado: 'en_proceso',
      observaciones: p.observaciones ?? null,
      fecha_promesa: p.fechaPromesa ?? null,
    }).catch(() => {});
  };

  // Atendido: marca terminado una de las tareas abiertas; las demás siguen activas.
  const terminar = async (tarea) => {
    const id = tarea?.id;
    if (id == null) return;
    setActing(true);
    setActingId(id);
    const r = await window.api.colaTerminar(id);
    setActing(false);
    setActingId(null);
    if (!r.ok) {
      toast.error('No se pudo terminar', r.error);
      return;
    }
    toast.success('Tarea completada', tarea?.actividad || '');
    window.fireConfetti?.();
    setEnProceso((prev) => prev.filter((t) => t.id !== id));
    cargarLista();
    // Solo notificación (Telegram), best-effort: no bloquea ni afecta el flujo si falla.
    window.api.notificarPendienteTerminado(id, {
      id_pendiente: id,
      usuario: user,
      actividad: tarea?.actividad,
      prioridad: tarea?.prioridad,
      estado: 'terminado',
      observaciones: tarea?.observaciones ?? null,
      fecha_promesa: tarea?.fechaPromesa ?? null,
    }).catch(() => {});
  };

  const sinTareas = !loadingLista && !error && misPendientes.length === 0 && enProceso.length === 0;

  return (
    <div className="page">
      <div className="section-header">
        <div>
          <h2 className="section-title">Pendientes</h2>
          <p className="section-subtitle">
            {soloLectura
              ? `Estás viendo los pendientes de ${objetivo} (solo lectura).`
              : 'Elige cualquier tarea propia sin importar su prioridad; puedes tener varias abiertas a la vez.'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Ver los pendientes de un compañero: solo cuentas de nivel ventas (manda el backend). */}
          {equipo.estado === 'cargando' && <span className="spinner" style={{ width: 14, height: 14 }} title="Cargando compañeros…"/>}
          {equipo.estado === 'error' && (
            <button className="btn btn-ghost btn-sm" onClick={cargarEquipo} title={`No se pudo cargar la lista de compañeros. ${equipo.error}`}>
              <Icon name="refresh" size={13}/> Reintentar compañeros
            </button>
          )}
          {equipo.estado === 'ok' && (
            equipo.opciones.length === 0
              ? <span className="td-muted" style={{ fontSize: 12 }}>Sin compañeros para consultar</span>
              : (
                <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  Ver pendientes de
                  <select className="select" value={verUsuario || ''} onChange={(e) => setVerUsuario(e.target.value || null)}>
                    <option value="">Yo</option>
                    {equipo.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
                  </select>
                </label>
              )
          )}
          {enProceso.length > 0 && (
            <span className="td-muted" style={{ fontSize: 12 }}>En proceso: <b>{enProceso.length}</b></span>
          )}
          {misPendientes.length > 0 && (
            <span className="td-muted" style={{ fontSize: 12 }}>En cola: <b>{misPendientes.length}</b></span>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={refrescarTodo}
            disabled={loadingLista || acting}
            title="Actualizar"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <Icon name="refresh" size={13} style={loadingLista ? { animation: 'spin 1s linear infinite' } : undefined}/>
            Actualizar
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 640, margin: '24px auto 0' }}>
        {!soloLectura && window.pendientesTiempo.esVisor(user) && <CronometroVisor/>}

        {/* Estado: error */}
        {error && (
          <div className="card" style={{ padding: 40, textAlign: 'center' }}>
            <div className="empty-icon" style={{ color: 'var(--danger)' }}><Icon name="close"/></div>
            <div style={{ color: 'var(--danger)', fontWeight: 600, marginTop: 8 }}>Error de conexión</div>
            <div style={{ fontSize: 12, color: 'var(--fg-2)', marginTop: 4 }}>{error}</div>
            <button className="btn btn-secondary btn-sm" style={{ marginTop: 16 }} onClick={refrescarTodo}>
              <Icon name="refresh" size={13}/> Reintentar
            </button>
          </div>
        )}

        {/* Tareas activas: se pueden tener varias del mismo nivel a la vez */}
        {!error && enProceso.map((t) => (
          <div key={t.id ?? t.actividad} className="card" style={{ padding: 28, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <span className={`badge badge-${apPrioTone(t.prioridad)}`} style={{ fontSize: 12 }}>
                <span className="badge-dot"/> {t.prioridad || 'Sin prioridad'}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {t.segundosTranscurridos != null && <TiempoEnCurso key={t.id} base={t.segundosTranscurridos}/>}
                <span className="badge badge-info" style={{ fontSize: 12 }}>
                  <span className="badge-dot"/> En proceso
                </span>
              </span>
            </div>

            <h3 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>
              {t.actividad}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
              <DetalleFila etiqueta="Usuario" valor={t.usuario}/>
              <DetalleFila etiqueta="Observaciones" valor={t.observaciones}/>
              <DetalleFila etiqueta="Fecha promesa" valor={t.fechaPromesa ? window.fmt.date(t.fechaPromesa) : null}/>
              <DetalleFila etiqueta="Registrado" valor={t.fecha ? window.fmt.date(t.fecha) : null}/>
            </div>

            {!soloLectura && (
              <button
                className="btn btn-primary"
                onClick={() => terminar(t)}
                disabled={acting}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <Icon name="ok" size={15}/> {actingId === t.id ? 'Marcando…' : 'Atendido'}
              </button>
            )}
          </div>
        ))}

        {/* Estado: cargando */}
        {!error && loadingLista && misPendientes.length === 0 && enProceso.length === 0 && (
          <div className="empty" style={{ padding: 56 }}>
            <div className="spinner" style={{ width: 24, height: 24, margin: '0 auto 10px' }}/>
            <div>Cargando pendientes…</div>
          </div>
        )}

        {/* Estado: sin tareas */}
        {sinTareas && (
          <div className="empty" style={{ padding: 56 }}>
            <div className="empty-icon"><Icon name="ok"/></div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{soloLectura ? `${objetivo} está al día` : '¡Todo al día!'}</div>
            <div style={{ fontSize: 13, color: 'var(--fg-2)', marginTop: 4 }}>
              {soloLectura ? `${objetivo} no tiene tareas pendientes ni en proceso.` : 'No hay tareas pendientes en la cola.'}
            </div>
          </div>
        )}

        {/* Grupos por prioridad — solo agrupan visualmente; todas las tarjetas
            quedan habilitadas, el usuario elige libremente cuál atender. */}
        {!error && AP_NIVELES.map(({ num, label }) => {
          const tareas = grupos[num];
          if (!tareas || tareas.length === 0) return null;
          return (
            <section key={num} style={{ marginTop: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                  {label} <span className="td-muted" style={{ fontWeight: 400 }}>({tareas.length})</span>
                </h3>
                <span className="td-muted" style={{ fontSize: 12 }}>· primero lo que llegó antes</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tareas.map((p) => (
                  <TarjetaPendiente
                    key={p.id ?? p.actividad}
                    p={p}
                    habilitada={true}
                    motivoBloqueo={null}
                    acting={acting}
                    onAtender={atender}
                    soloLectura={soloLectura}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

window.PageAccionesPendientes = PageAccionesPendientes;
