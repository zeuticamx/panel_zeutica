// ===== Zeutica — Órdenes de venta (spec 002) =====
// Muestra lo que calcula el backend (pago, filtros, conteos, estatus en español). Lógica de formato y de
// qué botones se ofrecen en src/ordenes-venta.js (window.ordenesVenta). Lectura: cualquier sesión; las
// marcas «Factura enviada» y «Entregada en mostrador» las rechaza el backend a developer (403).
const { useState: ov_uS, useEffect: ov_uE, useCallback: ov_uC, useRef: ov_uR } = React;

const OV_BADGE = { ok: 'badge-success', warn: 'badge-warn', danger: 'badge-danger', info: 'badge-info', muted: '' };

function OvBadge({ tono, children }) {
  return <span className={`badge ${OV_BADGE[tono] || ''}`}>{children}</span>;
}

// Modal con el resultado de «Rastrear» (ESC y clic fuera cierran).
function OvRastreoModal({ guia, onClose }) {
  const L = window.ordenesVenta;
  const [estado, setEstado] = ov_uS({ cargando: true, error: '', eventos: [] });
  const reqRef = ov_uR(0);

  const consultar = ov_uC(async () => {
    const id = ++reqRef.current;
    setEstado({ cargando: true, error: '', eventos: [] });
    const r = await window.api.skydropxRastreo(guia.tracking_number, guia.carrier);
    if (id !== reqRef.current) return;
    if (!r.ok) { setEstado({ cargando: false, error: L.mensajeRastreo(r), eventos: [] }); return; }
    setEstado({ cargando: false, error: '', eventos: L.eventosRastreo(r.data?.rastreo) });
  }, [guia.tracking_number, guia.carrier]);

  ov_uE(() => { consultar(); return () => { reqRef.current++; }; }, [consultar]);
  ov_uE(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal ov-modal" role="dialog" aria-modal="true" aria-label="Rastreo de guía" onClick={e => e.stopPropagation()}>
        <div className="ov-modal-cab">
          <h3 className="ov-modal-titulo">Rastreo · {guia.carrier} · {guia.tracking_number}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Cerrar"><Icon name="x" size={14}/></button>
        </div>
        <div className="ov-modal-cuerpo">
          {estado.cargando && <div className="td-muted"><span className="spinner"/> Consultando al carrier...</div>}
          {estado.error && (
            <div>
              <div className="crm-error">{estado.error}</div>
              <div className="td-muted" style={{ fontSize: 11, marginTop: 6 }}>La guía sigue disponible para copiar.</div>
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={consultar}>Reintentar</button>
            </div>
          )}
          {!estado.cargando && !estado.error && estado.eventos.length === 0 && (
            <div className="empty-detail">El carrier aún no reporta movimientos de esta guía.</div>
          )}
          {estado.eventos.length > 0 && (
            <ul className="ov-eventos">
              {estado.eventos.map((e, i) => (
                <li key={i}>
                  <strong>{e.texto}</strong>
                  <span className="td-muted"> {e.fecha ? `· ${window.ordenesVenta.fecha(e.fecha)}` : ''}{e.lugar ? ` · ${e.lugar}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// Detalle de una orden (fila expandida): partidas, flete, cotización, factura, guías y marcas.
function OvDetalle({ folio, resumen, nivel, onCambio, onVerCotizacion }) {
  const L = window.ordenesVenta;
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const [det, setDet] = ov_uS(null);
  const [error, setError] = ov_uS('');
  const [ocupado, setOcupado] = ov_uS(false);
  const [rastreando, setRastreando] = ov_uS(null);
  const reqRef = ov_uR(0);

  const cargar = ov_uC(async () => {
    const id = ++reqRef.current;
    setError('');
    const r = await window.api.ordenVenta(folio);
    if (id !== reqRef.current) return;
    if (r.ok) setDet(r.data); else setError(r.detalle || r.error || 'No se pudo cargar la orden');
  }, [folio]);

  ov_uE(() => { cargar(); return () => { reqRef.current++; }; }, [cargar]);

  const orden = det || resumen;

  const marcar = async (cual, valor) => {
    const fn = cual === 'factura' ? window.api.ordenFacturaEnviada : window.api.ordenEntregadaMostrador;
    setOcupado(true);
    const r = await fn(folio, valor);
    setOcupado(false);
    if (r.ok) {
      setDet(r.data);
      onCambio(r.data);
      toast.success(valor ? 'Marca guardada' : 'Marca quitada', folio);
      return;
    }
    // 404 / 409: la orden cambió o no admite la marca; se recarga para mostrar el estado real.
    if (r.status === 404 || r.status === 409) { toast.warn('La orden cambió', r.detalle || r.error); cargar(); onCambio(null); }
    else toast.error('No se pudo guardar la marca', r.detalle || r.error);
  };

  const alternar = (cual, etiqueta, actual) => {
    if (actual) askConfirm(`¿Quitar la marca «${etiqueta}» de ${folio}?`, () => marcar(cual, false));
    else marcar(cual, true);
  };

  const copiar = async (guia) => {
    try { await navigator.clipboard.writeText(String(guia)); toast.success('Guía copiada', String(guia)); }
    catch { toast.error('No se pudo copiar', 'Selecciona el número y cópialo a mano'); }
  };

  if (!det && !error) return <div className="ov-detalle td-muted"><span className="spinner"/> Cargando detalle...</div>;
  if (!det && error) {
    return (
      <div className="ov-detalle">
        <div className="crm-error">{error}</div>
        <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={cargar}>Reintentar</button>
      </div>
    );
  }

  const fac = L.textoFactura(orden.factura);
  const cot = L.textoCotizacion(orden.cotizacion);
  const pFac = L.puedeMarcar(orden, 'factura', nivel);
  const pMos = L.puedeMarcar(orden, 'mostrador', nivel);
  const envio = orden.envio || {};
  const fc = orden.factura_cotizacion;

  return (
    <div className="ov-detalle">
      {ConfirmModal}
      {rastreando && <OvRastreoModal guia={rastreando} onClose={() => setRastreando(null)}/>}

      <div className="ov-grid">
        <div>
          <div className="ov-etiqueta">Partidas</div>
          <table className="table ov-mini">
            <thead><tr><th>SKU</th><th>Producto</th><th className="td-right">Cant.</th><th className="td-right">Precio</th></tr></thead>
            <tbody>
              {(det.partidas || []).map((p, i) => (
                <tr key={i}><td className="mono">{p.sku || '—'}</td><td>{p.producto || '—'}</td>
                  <td className="td-right">{p.cantidad ?? '—'}</td><td className="td-right">{L.dinero(p.precio)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="ov-datos">
          <div><span className="ov-etiqueta">Flete cotizado</span> {L.dinero(det.flete_cotizado)}</div>
          <div>
            <span className="ov-etiqueta">Cotización de origen</span>{' '}
            {cot ? (
              <>
                <button className="btn btn-ghost btn-sm" onClick={() => onVerCotizacion(cot.codigo)}>Ver cotización {cot.codigo}</button>
                {cot.insignia && <OvBadge tono={cot.insignia === 'Cancelada' ? 'danger' : 'info'}>{cot.insignia}</OvBadge>}
              </>
            ) : 'Sin cotización'}
          </div>
          <div>
            <span className="ov-etiqueta">Factura</span> {fac.texto}
            {det.factura?.folios_distintos && <span className="td-muted"> · folios distintos entre partidas</span>}
            {fc && <span className="td-muted"> · cotización: {fc.relacion_factura}{fc.metodo_pago ? ` · ${fc.metodo_pago}` : ''}{fc.fecha_pago ? ` · pago ${L.fecha(fc.fecha_pago)}` : ''}</span>}
          </div>
          {orden.factura?.enviada_cliente && (
            <div className="td-muted">Enviada por {orden.factura.enviada_por || '—'} el {L.fecha(orden.factura.enviada_fecha)}</div>
          )}
          {envio.entregada_mostrador && (
            <div className="td-muted">Entregada en mostrador por {envio.mostrador_por || '—'} el {L.fecha(envio.mostrador_fecha)}</div>
          )}
          <div className="ov-marcas">
            <button className="btn btn-secondary btn-sm" disabled={ocupado || !(pFac.ok || orden.factura?.enviada_cliente)}
              title={pFac.ok ? '' : pFac.motivo} onClick={() => alternar('factura', 'Factura enviada al cliente', orden.factura?.enviada_cliente)}>
              {orden.factura?.enviada_cliente ? 'Quitar «Factura enviada»' : 'Marcar factura enviada'}
            </button>
            <button className="btn btn-secondary btn-sm" disabled={ocupado || !(pMos.ok || envio.entregada_mostrador) || nivel === 'developer'}
              title={pMos.ok ? '' : pMos.motivo} onClick={() => alternar('mostrador', 'Entregada en mostrador', envio.entregada_mostrador)}>
              {envio.entregada_mostrador ? 'Quitar «Entregada en mostrador»' : 'Marcar entregada en mostrador'}
            </button>
          </div>
          {orden.estado === 'cancelada' && <div className="td-muted">Orden cancelada: las marcas no se pueden cambiar.</div>}
        </div>
      </div>

      <div className="ov-etiqueta" style={{ marginTop: 12 }}>Guías (activas y canceladas)</div>
      {(det.guias || []).length === 0 ? (
        <div className="td-muted" style={{ fontSize: 12 }}>{orden.cotizacion ? 'La cotización no tiene guías.' : 'Sin cotización de origen: no hay guías ligadas.'}</div>
      ) : (
        <table className="table ov-mini">
          <thead><tr><th>Envío</th><th>Paquetería</th><th>Guía</th><th>Estado</th><th/></tr></thead>
          <tbody>
            {det.guias.map((g, i) => {
              const a = L.accionesGuia(g);
              return (
                <tr key={i}>
                  <td>{g.numero_envio}</td>
                  <td>{g.carrier || 'Sin paquetería'}</td>
                  <td className="mono">{g.tracking_number || '—'}</td>
                  <td><OvBadge tono={L.tonoEstatus(g.estatus)}>{g.estatus_texto || g.estatus || '—'}</OvBadge></td>
                  <td className="ov-guia-acc">
                    <button className="btn btn-ghost btn-sm" disabled={!a.copiar.ok} title={a.copiar.motivo} onClick={() => copiar(g.tracking_number)}>Copiar guía</button>
                    <button className="btn btn-ghost btn-sm" disabled={!a.rastrear.ok} title={a.rastrear.motivo} onClick={() => setRastreando(g)}>Rastrear</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function PageOrdenesVenta({ user }) {
  const L = window.ordenesVenta;
  const toast = window.useToast();
  const nivel = window.AppShell?.nivelActual ? window.AppShell.nivelActual() : 'ventas';

  const [filtro, setFiltro] = ov_uS('todas');
  // «Ver orden de venta» de Cotizaciones deja el folio en sessionStorage['zeutica-buscar-orden'].
  const folioInicial = (() => {
    try { const f = sessionStorage.getItem('zeutica-buscar-orden') || ''; sessionStorage.removeItem('zeutica-buscar-orden'); return f; } catch { return ''; }
  })();
  const [qTexto, setQTexto] = ov_uS(folioInicial);
  const [q, setQ] = ov_uS(folioInicial);
  const [offset, setOffset] = ov_uS(0);
  const [datos, setDatos] = ov_uS(null);
  const [cargando, setCargando] = ov_uS(true);
  const [error, setError] = ov_uS('');
  const [abierta, setAbierta] = ov_uS(null);
  const reqRef = ov_uR(0);

  const errorBusqueda = L.validarBusqueda(qTexto);

  // La búsqueda se aplica con una pausa para no pedir en cada tecla.
  ov_uE(() => {
    if (errorBusqueda) return undefined;
    const t = setTimeout(() => { setQ(qTexto.trim()); setOffset(0); }, 350);
    return () => clearTimeout(t);
  }, [qTexto, errorBusqueda]);

  const cargar = ov_uC(async (silencioso = false) => {
    const id = ++reqRef.current;
    if (!silencioso) setCargando(true);
    const r = await window.api.ordenesVenta(L.armarQuery({ filtro, q, limite: L.LIMITE_DEFECTO, offset }));
    if (id !== reqRef.current) return;            // llegó una respuesta vieja
    setCargando(false);
    if (r.ok) { setDatos(r.data); setError(''); }
    else setError(r.detalle || r.error || 'No se pudieron cargar las órdenes');
  }, [filtro, q, offset]);

  ov_uE(() => { cargar(); return () => { reqRef.current++; }; }, [cargar]);

  const irACotizacion = (codigo) => {
    try { sessionStorage.setItem('zeutica-buscar-cotizacion', codigo); } catch {}
    window.dispatchEvent(new CustomEvent('zeutica-navegar', { detail: { pagina: 'cotizaciones' } }));
  };

  const cambiarFiltro = (f) => { setFiltro(f); setOffset(0); setAbierta(null); };

  const ordenes = datos?.ordenes || [];
  const pag = L.pagina({ total: datos?.total, limite: datos?.limite, offset: datos?.offset });

  return (
    <div className="page ov-page">
      <div className="section-header">
        <div>
          <h2 className="section-title">Órdenes de venta</h2>
          <p className="section-subtitle">Factura, pago y envío de cada pedido. La orden se crea al registrar la venta en Ventas.</p>
        </div>
        <button className="btn btn-ghost btn-sm" disabled={cargando} onClick={() => cargar()}>
          <Icon name="refresh" size={13} style={cargando ? { animation: 'spin 1s linear infinite' } : undefined}/> Actualizar
        </button>
      </div>

      <div className="ov-barra">
        <div className="tabs" role="tablist">
          {L.FILTROS.map(f => {
            const n = L.conteoDe(datos?.conteos, f.id);
            return (
              <button key={f.id} role="tab" aria-selected={filtro === f.id} className={`tab${filtro === f.id ? ' active' : ''}`} onClick={() => cambiarFiltro(f.id)}>
                {f.etiqueta}{n !== null ? ` · ${n}` : ''}
              </button>
            );
          })}
        </div>
        <div className="ov-buscar">
          <div className="input-group">
            <span className="input-group-icon"><Icon name="search" size={14}/></span>
            <input className="input" placeholder="Folio, cliente, cotización, factura o guía" value={qTexto} onChange={e => setQTexto(e.target.value)} aria-label="Buscar órdenes"/>
          </div>
          {errorBusqueda && <div className="crm-error">{errorBusqueda}</div>}
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        {cargando && !datos && <div style={{ padding: 24 }}><span className="spinner"/> Cargando órdenes...</div>}

        {error && (
          <div className="empty" style={{ padding: 24 }}>
            <div className="empty-icon"><Icon name="alert"/></div>
            <div>No se pudieron cargar las órdenes</div>
            <div className="empty-detail">{error}</div>
            <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => cargar()}>Reintentar</button>
          </div>
        )}

        {!error && datos && ordenes.length === 0 && (
          <div className="empty" style={{ padding: 24 }}>
            <div className="empty-icon"><Icon name="doc"/></div>
            <div>{q || filtro !== 'todas' ? 'Ninguna orden coincide con el filtro o la búsqueda' : 'Todavía no hay órdenes de venta'}</div>
            <div className="empty-detail">Las órdenes se crean al registrar una venta del portal en Ventas.</div>
          </div>
        )}

        {!error && ordenes.length > 0 && (
          <div className="table-wrap" style={{ opacity: cargando ? 0.6 : 1 }}>
            <table className="table ov-tabla">
              <thead>
                <tr><th/><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Factura</th><th>Pago</th><th>Envío</th><th className="td-right">Total</th></tr>
              </thead>
              <tbody>
                {ordenes.map(o => {
                  const fac = L.textoFactura(o.factura);
                  const pago = L.textoPago(o.pago);
                  const env = L.textoEnvio(o.envio);
                  const cot = L.textoCotizacion(o.cotizacion);
                  const abre = abierta === o.folio;
                  return (
                    <React.Fragment key={o.folio}>
                      <tr className={`ov-fila${o.estado === 'cancelada' ? ' ov-cancelada' : ''}`}>
                        <td>
                          <button className="btn btn-ghost btn-icon btn-sm" aria-expanded={abre} aria-label={abre ? 'Ocultar detalle' : 'Ver detalle'}
                            onClick={() => setAbierta(abre ? null : o.folio)}>
                            <span aria-hidden="true">{abre ? '▾' : '▸'}</span>
                          </button>
                        </td>
                        <td className="mono">
                          {o.folio}
                          {o.estado === 'cancelada' && <> <OvBadge tono="danger">Cancelada</OvBadge></>}
                          {cot && <div className="td-muted ov-sub">{cot.codigo}{cot.insignia ? ` · ${cot.insignia}` : ''}</div>}
                        </td>
                        <td>{L.fecha(o.fecha)}</td>
                        <td>{o.cliente || '—'}{o.vendedor && <div className="td-muted ov-sub">{o.vendedor}</div>}</td>
                        <td><OvBadge tono={fac.tono}>{fac.texto}</OvBadge>{fac.enviada && <div className="td-muted ov-sub">{fac.enviada}</div>}</td>
                        <td><OvBadge tono={pago.tono}>{pago.texto}</OvBadge></td>
                        <td>
                          <OvBadge tono={env.tono}>{env.texto}</OvBadge>{env.contador && <span className="td-muted ov-sub"> · {env.contador}</span>}
                          {env.detalle && <div className="td-muted ov-sub">{env.detalle}</div>}
                        </td>
                        <td className="td-right">{L.dinero(o.total)}</td>
                      </tr>
                      {abre && (
                        <tr className="ov-fila-detalle"><td colSpan={8}>
                          <OvDetalle folio={o.folio} resumen={o} nivel={nivel} onVerCotizacion={irACotizacion}
                            onCambio={() => cargar(true)}/>
                        </td></tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!error && datos && datos.total > 0 && (
          <div className="ov-pie">
            <span className="td-muted">{pag.desde}–{pag.hasta} de {datos.total}</span>
            <span>
              <button className="btn btn-ghost btn-sm" disabled={!pag.hayAnterior || cargando} onClick={() => setOffset(Math.max(0, offset - L.LIMITE_DEFECTO))}>Anterior</button>
              <button className="btn btn-ghost btn-sm" disabled={!pag.haySiguiente || cargando} onClick={() => setOffset(offset + L.LIMITE_DEFECTO)}>Siguiente</button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

window.PageOrdenesVenta = PageOrdenesVenta;
