// ===== Zeutica — Main App =====
const { useState: a_uS, useEffect: a_uE, useCallback: a_uC, useMemo: a_uM, useRef: a_uR } = React;

// Normaliza lo que manda el backend (snake_case, campos variables) al shape
// que usa el panel. Sirve igual para el snapshot inicial y para cada push.
function mapNotif(n, i) {
  return {
    id: n.id ?? n.notificacion_id ?? i,
    type: n.type || n.tipo || 'info',
    icon: n.icon || n.icono || 'bell',
    title: n.title || n.titulo || n.asunto || 'Notificación',
    msg: n.msg || n.mensaje || n.descripcion || '',
    time: n.time || n.fecha || n.fecha_creacion || n.created_at || new Date().toISOString(),
    unread: n.unread ?? (n.leido != null ? !n.leido : true),
  };
}

// Notificaciones en tiempo real por WebSocket (/zeutica/ws/notificaciones).
// Reemplaza al polling cada 60s: el backend manda un snapshot al conectar y
// después empuja cada notificación nueva. El GET REST queda solo de respaldo
// si el socket no logra abrir.
const WS_RECONEXION_MIN = 2000;   // primer reintento
const WS_RECONEXION_MAX = 30000;  // tope del backoff
const WS_PING_MS = 25000;         // keepalive contra timeouts de proxy

function useLiveNotifs(user) {
  const [notifs, setNotifs] = a_uS([]);
  const socketRef = a_uR(null);
  const reintentoRef = a_uR(WS_RECONEXION_MIN);

  const fetchNotifs = a_uC(async () => {
    if (!user) { setNotifs([]); return; }
    const data = await window.api.notificaciones(user);
    setNotifs((data || []).map(mapNotif));
  }, [user]);

  a_uE(() => {
    if (!user) { setNotifs([]); return; }

    let cerrado = false;      // true cuando el efecto se desmonta: no reconectar
    let timerReconexion = null;
    let timerPing = null;

    const conectar = () => {
      const url = window.api.urlNotificacionesWS();
      if (!url) { fetchNotifs(); return; } // sin token todavía: respaldo REST

      let ws;
      try { ws = new WebSocket(url); } catch { fetchNotifs(); return; }
      socketRef.current = ws;
      let abrio = false;

      ws.onopen = () => {
        abrio = true;
        reintentoRef.current = WS_RECONEXION_MIN;
        timerPing = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping');
        }, WS_PING_MS);
      };

      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }

        if (msg.tipo === 'snapshot') {
          setNotifs((msg.notificaciones || []).map(mapNotif));
          return;
        }
        if (msg.tipo === 'notificacion') {
          const nueva = mapNotif(msg.notificacion, 0);
          // Evita duplicar si el snapshot ya la traía (reconexión).
          setNotifs(prev => prev.some(n => n.id === nueva.id) ? prev : [nueva, ...prev]);
          return;
        }
        if (msg.tipo === 'leida') {
          setNotifs(prev => prev.map(n => n.id === msg.id ? { ...n, unread: false } : n));
          return;
        }
        if (msg.tipo === 'escalacion') {
          // Aviso efímero de Sofia: no vive en la tabla, solo en esta sesión.
          const nueva = mapNotif({
            id: `esc-${msg.session_id}-${Date.now()}`,
            tipo: 'warn',
            icono: 'bell',
            titulo: 'Conversación escalada',
            mensaje: msg.motivo || `WhatsApp ${msg.wa_id} requiere atención humana`,
          }, 0);
          setNotifs(prev => [nueva, ...prev]);
          return;
        }
        if (msg.tipo === 'job') {
          // Aviso efímero de jobs de marketplaces: llega a todos los conectados.
          const prov = msg.job === 'meli' ? 'MeLi' : 'Amazon';
          const ok = msg.estado === 'ok';
          const st = msg.stats || {};
          const det = ok
            ? `${st.nuevas ?? 0} nuevas · ${st.descontadas ?? 0} descontadas${msg.dry_run ? ' (prueba)' : ''}`
            : (msg.estado || 'terminó');
          const nueva = mapNotif({
            id: `job-${msg.job}-${msg.fin || Date.now()}`,
            tipo: ok ? 'success' : 'error',
            icono: 'refresh',
            titulo: ok ? `Ventas ${prov} actualizadas` : `Job ${prov} ${msg.estado}`,
            mensaje: det,
          }, 0);
          setNotifs(prev => prev.some(n => n.id === nueva.id) ? prev : [nueva, ...prev]);
          try { window.dispatchEvent(new CustomEvent('zeutica-job', { detail: msg })); } catch {}
          return;
        }
      };

      ws.onclose = () => {
        clearInterval(timerPing);
        if (cerrado) return;
        // Nunca abrió (proxy sin WS, backend caído): al menos pinta el estado
        // actual con el GET de respaldo mientras se reintenta.
        if (!abrio) fetchNotifs();
        // Backoff exponencial con tope, para no martillar al backend caído.
        timerReconexion = setTimeout(conectar, reintentoRef.current);
        reintentoRef.current = Math.min(reintentoRef.current * 2, WS_RECONEXION_MAX);
      };

      ws.onerror = () => { try { ws.close(); } catch {} };
    };

    conectar();

    return () => {
      cerrado = true;
      clearTimeout(timerReconexion);
      clearInterval(timerPing);
      if (socketRef.current) { try { socketRef.current.close(); } catch {} }
      socketRef.current = null;
    };
  }, [user, fetchNotifs]);

  const markAllRead = a_uC(() => {
    setNotifs(prev => {
      const unread = prev.filter(n => n.unread);
      // POST por cada notificación no leída; id numérico esperado por backend.
      // Las escalaciones de Sofia son efímeras (id string): no viven en la tabla.
      unread.forEach(n => {
        if (Number.isFinite(Number(n.id))) window.api.marcarNotificacionLeida(n.id);
      });
      return prev.map(n => ({ ...n, unread: false }));
    });
  }, []);
  const unreadCount = notifs.filter(n => n.unread).length;
  return { notifs, unreadCount, markAllRead };
}

// Command Palette
function CommandPalette({ open, onClose, setCurrent, user, onRegistrarCrm }) {
  const [q, setQ] = a_uS('');
  const inputRef = a_uR(null);
  a_uE(() => { if (open && inputRef.current) inputRef.current.focus(); }, [open]);
  a_uE(() => {
    const onKey = (e) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const items = window.AppShell.NAV
    .filter(n => window.AppShell.canSee(n, user))
    .map(n => ({ type: 'nav', key: n.key, label: `Ir a ${n.label}`, icon: n.icon }));
  const actions = [
    { type: 'action', key: 'new-venta', label: 'Nueva venta', icon: 'plus', nav: 'ventas' },
    { type: 'action', key: 'new-cot',   label: 'Nueva cotización', icon: 'doc', nav: 'cotizaciones' },
    { type: 'action', key: 'new-cli',   label: 'Nuevo cliente', icon: 'users', nav: 'clientes' },
    { type: 'action', key: 'new-crm',   label: 'Registrar interacción (llamada, WhatsApp…)', icon: 'chat', modal: 'crm' },
  ];
  const all = [...actions, ...items];
  const filtered = q ? all.filter(i => i.label.toLowerCase().includes(q.toLowerCase())) : all;

  const go = (item) => {
    // Registro CRM: abre el modal encima de la página actual, sin navegar.
    if (item.modal === 'crm') { onRegistrarCrm(); onClose(); setQ(''); return; }
    const target = item.nav || item.key;
    setCurrent(target);
    onClose();
    setQ('');
  };

  return (
    <div className="cmdk-backdrop" onClick={onClose}>
      <div className="cmdk" onClick={e => e.stopPropagation()}>
        <div className="cmdk-head">
          <Icon name="search" size={16}/>
          <input
            ref={inputRef}
            className="cmdk-input"
            placeholder="Buscar comando o navegar..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <kbd className="kbd">ESC</kbd>
        </div>
        <div className="cmdk-list">
          {filtered.length === 0 ? (
            <div className="empty" style={{ padding: 40 }}>Sin resultados para "{q}"</div>
          ) : filtered.map(item => (
            <button key={item.key} className="cmdk-item" onClick={() => go(item)}>
              <Icon name={item.icon} size={14}/>
              <span>{item.label}</span>
              <span className="cmdk-item-kind">{item.type === 'action' ? 'Acción' : 'Navegar'}</span>
            </button>
          ))}
        </div>
        <div className="cmdk-foot">
          <span><kbd className="kbd">↑↓</kbd> navegar</span>
          <span><kbd className="kbd">↵</kbd> seleccionar</span>
        </div>
      </div>
    </div>
  );
}

// Notifications Panel
function NotifPanel({ notifs, markAllRead, onClose }) {
  const panelRef = a_uR(null);
  a_uE(() => {
    const onDoc = (e) => { if (panelRef.current && !panelRef.current.contains(e.target)) onClose(); };
    setTimeout(() => document.addEventListener('click', onDoc), 0);
    return () => document.removeEventListener('click', onDoc);
  }, [onClose]);

  const iconBg = {
    success: { bg: 'var(--success-bg)', color: 'var(--success)' },
    warn:    { bg: 'var(--warn-bg)', color: 'var(--warn)' },
    error:   { bg: 'var(--danger-bg)', color: 'var(--danger)' },
    info:    { bg: 'var(--info-bg)', color: 'var(--info)' },
  };

  return (
    <div className="notif-panel" ref={panelRef}>
      <div className="notif-head">
        <div className="notif-head-title">Notificaciones</div>
        <button className="btn btn-ghost btn-sm" onClick={markAllRead}>Marcar todas leídas</button>
      </div>
      <div className="notif-list">
        {notifs.length === 0 ? (
          <div className="empty" style={{ padding: 40 }}>
            <div className="empty-icon"><Icon name="bell"/></div>
            <div>Sin notificaciones</div>
          </div>
        ) : notifs.map(n => {
          const c = iconBg[n.type] || iconBg.info;
          return (
          <div key={n.id} className="notif-item" style={{ background: n.unread ? 'var(--row-hi)' : undefined }}>
            <div className="notif-icon" style={{ background: c.bg, color: c.color }}>
              <Icon name={n.icon} size={14}/>
            </div>
            <div className="notif-body">
              <div className="notif-title">{n.title}</div>
              <div className="notif-msg">{n.msg}</div>
              <div className="notif-time">{window.fmt.relative(n.time.toISOString ? n.time.toISOString() : n.time)}</div>
            </div>
            {n.unread && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--brand)', marginTop: 10, flexShrink: 0 }}/>}
          </div>
          );
        })}
      </div>
    </div>
  );
}

function App() {
  const [auth, setAuth] = a_uS(() => {
    // La sesión vive en sessionStorage (se borra al cerrar la pestaña); se purga el token que
    // versiones anteriores dejaban guardado en localStorage.
    try { localStorage.removeItem('zeutica-auth'); } catch {}
    try { return JSON.parse(sessionStorage.getItem('zeutica-auth') || 'null'); } catch { return null; }
  });
  const [current, setCurrent] = a_uS(() => localStorage.getItem('zeutica-page') || 'dashboard');
  const [cmdOpen, setCmdOpen] = a_uS(false);
  const [notifOpen, setNotifOpen] = a_uS(false);
  const [mobileMenuOpen, setMobileMenuOpen] = a_uS(false);
  const [crmRegistroOpen, setCrmRegistroOpen] = a_uS(false); // registro CRM desde Ctrl+K
  const toast = window.useToast();

  // Nivel de la sesión (gerencia / developer / ventas) antes de pintar nada que lo consulte.
  window.AppShell.aplicarNivel(auth?.user, auth?.nivel);
  // Sesión guardada antes de existir los niveles: se pide el nivel una vez.
  a_uE(() => {
    if (!auth || auth.nivel) return;
    let vivo = true;
    window.api.nivelesUsuario().then(r => {
      if (vivo && r.ok) setAuth(a => (a ? { ...a, nivel: r.data.mi_nivel || 'ventas' } : a));
    });
    return () => { vivo = false; };
  }, [auth?.user, auth?.nivel]);

  a_uE(() => { if (auth) { try { sessionStorage.setItem('zeutica-auth', JSON.stringify(auth)); } catch {} } }, [auth]);
  // Un 401 de la API (token vencido) cierra la sesión una sola vez y avisa.
  a_uE(() => {
    let avisado = false;
    window.api.alExpirarSesion = () => {
      if (avisado) return;
      avisado = true;
      try { sessionStorage.removeItem('zeutica-auth'); } catch {}
      setAuth(null);
      toast.warn('Sesión vencida', 'Vuelve a iniciar sesión');
    };
    return () => { window.api.alExpirarSesion = null; };
  }, []);
  a_uE(() => { localStorage.setItem('zeutica-page', current); }, [current]);
  a_uE(() => { window.api.token = auth?.token ?? null; window.api.id_usuario = auth?.id_usuario ?? null; window.api.usuario = auth?.user ?? null; }, [auth]);
  a_uE(() => { setMobileMenuOpen(false); }, [current]);

  // Navegación pedida por una página (p. ej. «Ver cotización» de Órdenes de venta): detail = { pagina }.
  a_uE(() => {
    const ir = (e) => { const p = e.detail?.pagina; if (p) setCurrent(p); };
    window.addEventListener('zeutica-navegar', ir);
    return () => window.removeEventListener('zeutica-navegar', ir);
  }, []);

  // Cmd+K handler
  a_uE(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setCmdOpen(v => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Errores de peticiones que la vista no muestra por su cuenta (los wrappers de
  // lectura que devuelven listas). Se muestra el mensaje del servidor tal cual,
  // con la ruta y el status, para saber qué falló y dónde.
  const ultimosAvisos = a_uR(new Map());
  const rafagaAvisos = a_uR({ desde: 0, mostrados: 0, callados: 0, timer: null });
  a_uE(() => {
    const VENTANA = 6000;   // agrupa lo que caiga junto (una vista que monta y pide 5 cosas)
    const MAX_TOASTS = 3;   // más que esto se resume en uno solo

    window.api.onError = (info) => {
      const clave = `${info.metodo} ${info.ruta} ${info.error}`;
      const ahora = Date.now();
      // Varias vistas piden lo mismo al montar: no repetir el mismo toast.
      if (ahora - (ultimosAvisos.current.get(clave) || 0) < VENTANA) return;
      ultimosAvisos.current.set(clave, ahora);

      const rafaga = rafagaAvisos.current;
      if (ahora - rafaga.desde > VENTANA) { rafaga.desde = ahora; rafaga.mostrados = 0; rafaga.callados = 0; }

      const titulo = info.status
        ? `Error ${info.status} en ${info.ruta}`
        : `Sin respuesta del servidor (${info.ruta})`;

      if (rafaga.mostrados < MAX_TOASTS) {
        rafaga.mostrados++;
        toast.error(titulo, info.detalle || info.error);
        return;
      }
      // Backend caído: no tapar la pantalla con un toast por endpoint.
      // Se resume, y el detalle completo de cada uno queda en api.errores.
      rafaga.callados++;
      clearTimeout(rafaga.timer);
      rafaga.timer = setTimeout(() => {
        toast.error(
          `Otras ${rafaga.callados} peticiones fallaron`,
          `Última: ${titulo} — ${info.detalle || info.error}. El detalle de todas está en la consola (api.errores).`
        );
        rafaga.callados = 0;
      }, 1200);
    };
    return () => { window.api.onError = null; clearTimeout(rafagaAvisos.current.timer); };
  }, [toast]);

  const { notifs, unreadCount, markAllRead } = useLiveNotifs(auth?.id_usuario);

  // Toast on new notif (realtime)
  const prevCountRef = a_uR(notifs.length);
  a_uE(() => {
    if (notifs.length > prevCountRef.current) {
      const latest = notifs[0];
      toast[latest.type === 'error' ? 'error' : latest.type === 'warn' ? 'warn' : latest.type === 'success' ? 'success' : 'info'](latest.title, latest.msg);
    }
    prevCountRef.current = notifs.length;
  }, [notifs.length]);

  // Route guard — if non-gerencia tries to visit restricted page, redirect.
  // IMPORTANT: este hook debe ir antes del early-return para no violar las Rules of Hooks
  const currentItem = window.AppShell.NAV.find(n => n.key === current);
  a_uE(() => {
    if (!auth) return;
    if (currentItem && !window.AppShell.canSee(currentItem, auth.user)) {
      setCurrent('inventario');
      toast.warn('Acceso restringido', 'Solo gerencia puede ver esta sección');
    }
  }, [current, auth?.user]);

  if (!auth) {
    return <window.LoginScreen onLogin={setAuth}/>;
  }

  const logout = () => {
    try { sessionStorage.removeItem('zeutica-auth'); } catch {}
    setAuth(null);
    toast.info('Sesión cerrada', 'Hasta pronto');
  };

  const pages = {
    dashboard:    window.PageDashboard,
    acciones_pendientes: window.PageAccionesPendientes,
    clientes_potenciales: window.PageClientesPotenciales,
    promociones_meli: window.PagePromocionesMeli,
    conversaciones_sofi: window.PageConversacionesSofi,
    enviar_plantillas: window.PageEnviarPlantillas,
    usuarios:     window.PageUsuarios,
    contrasena:   window.PageContrasena,
    inventario:   window.PageInventario,
    ubicaciones:  window.PageUbicaciones,
    conteo:       window.PageConteo,
    ventas:       window.PageVentas,
    ordenes_venta: window.PageOrdenesVenta,
    cotizaciones: window.PageCotizaciones,
    clientes:     window.PageClientes,
    reportes:     window.PageReportes,
    full:         window.PageFull,    
    gastos:       window.PageGastos,
    embarques:    window.PageEmbarques,
    punto_reorden: window.PagePuntoReorden,
    mercado_ads: window.PageMercadoAds,
    analisis_competencia: window.PageAnalisisCompetencia,
    meli_stock: window.PageMeliStock,
    //pendientes:   window.PagePendientes,
    cleanest:     window.PageCleanest,
    compras:      window.PageCompras,
    cobranza:     window.PageCobranza,
    cuentaspagar: window.PageCuentasPagar,
    devoluciones: window.PageDevoluciones,
    registro_ingresos: window.PageRegistroIngresos,
    registro_movimientos: window.PageRegistroMovimientos,
    gerencia:             window.PageGerencia,
    crm_seguimientos:     window.PageCrmSeguimientos,
    crm_gerencia:         window.PageCrmGerencia,
    comisiones:           window.PageComisiones,
  };
  const PageComp = pages[current] || window.PageDashboard;

  return (
    <div className="app" data-screen-label={`app-${current}`}>
      {mobileMenuOpen && (
        <div className="sidebar-overlay" onClick={() => setMobileMenuOpen(false)} aria-hidden="true"/>
      )}
      <window.AppShell.Sidebar
        current={current}
        setCurrent={setCurrent}
        user={auth.user}
        onLogout={logout}
        live={auth.live}
        mobileOpen={mobileMenuOpen}
      />
      <main className="main">
        <window.AppShell.Topbar
          current={current}
          user={auth.user}
          onOpenNotifs={() => setNotifOpen(v => !v)}
          notifCount={unreadCount}
          onCmd={() => setCmdOpen(true)}
          onMenuToggle={() => setMobileMenuOpen(v => !v)}
          setCurrent={setCurrent}
        />
        {notifOpen && (
          <NotifPanel notifs={notifs} markAllRead={markAllRead} onClose={() => setNotifOpen(false)}/>
        )}
        <PageComp key={current} user={auth.user}/>
      </main>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} setCurrent={setCurrent} user={auth.user} onRegistrarCrm={() => setCrmRegistroOpen(true)}/>
      {crmRegistroOpen && <window.CrmRegistroModal onClose={() => setCrmRegistroOpen(false)}/>}
    </div>
  );
}

function Root() {
  return (
    <window.ToastProvider>
      <App/>
    </window.ToastProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root/>);
