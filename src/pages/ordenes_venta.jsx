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

// Firma de quien recoge la mercancía (antes en Cotizaciones). Se guarda en la cotización de origen.
function OvFirmaCanvas({ onSave, onCancel, saving }) {
  const canvasRef = ov_uR(null);
  const drawing = ov_uR(false);
  const [confirmSave, setConfirmSave] = ov_uS(false);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX - rect.left, y: src.clientY - rect.top };
  };
  const startDraw = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawing.current = true;
    const ctx = canvas.getContext('2d');
    const { x, y } = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const draw = (e) => {
    e.preventDefault();
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const { x, y } = getPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const stopDraw = () => { drawing.current = false; };
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  };
  const save = () => {
    const canvas = canvasRef.current;
    if (canvas) onSave(canvas.toDataURL('image/png').split(',')[1]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <canvas ref={canvasRef} width={460} height={160} aria-label="Área de firma"
        style={{ border: '1px solid var(--line-strong)', borderRadius: 'var(--r-md)', background: '#fff', cursor: 'crosshair', touchAction: 'none', width: '100%' }}
        onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
        onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw}/>
      {confirmSave && (
        <div className="crm-error">¿Confirmar guardar esta firma digital? Esta acción no se puede deshacer.</div>
      )}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => { clearCanvas(); setConfirmSave(false); }}>Limpiar</button>
        <button className="btn btn-secondary btn-sm" onClick={() => { setConfirmSave(false); onCancel(); }}>Cancelar</button>
        {confirmSave ? (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmSave(false)}>No</button>
            <button className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
              {saving ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Sí, guardar</>}
            </button>
          </>
        ) : (
          <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => setConfirmSave(true)}>
            <Icon name="check" size={13}/> Guardar firma
          </button>
        )}
      </div>
    </div>
  );
}

// ESC cierra el modal (lo registra cada modal mientras está abierto).
function ovEscape(onClose) {
  ov_uE(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

function OvFirmaModal({ codigo, usuario, onClose, onGuardada }) {
  const toast = window.useToast();
  const [guardando, setGuardando] = ov_uS(false);
  ovEscape(() => { if (!guardando) onClose(); });
  const guardar = async (firma_base64) => {
    setGuardando(true);
    const r = await window.api.firmarCotizacion({ codigo_cotizacion: codigo, firma_base64, usuario: usuario || '', fecha_firma: new Date().toISOString() });
    setGuardando(false);
    if (r.ok) { toast.success('Firma guardada', codigo); onGuardada(); onClose(); }
    else toast.error(`No se pudo guardar la firma de ${codigo}`, r.detalle || r.error);
  };
  return (
    <div className="modal-backdrop" onClick={() => { if (!guardando) onClose(); }}>
      <div className="modal ov-modal" role="dialog" aria-modal="true" aria-label="Captura de firma digital" onClick={e => e.stopPropagation()}>
        <div className="ov-modal-cab">
          <h3 className="ov-modal-titulo">Captura de firma digital · {codigo}</h3>
          <button className="btn btn-ghost btn-icon" disabled={guardando} onClick={onClose} aria-label="Cerrar"><Icon name="x" size={14}/></button>
        </div>
        <div className="ov-modal-cuerpo">
          <p className="td-muted" style={{ fontSize: 12, marginBottom: 10 }}>Dibuja la firma con el ratón o trackpad:</p>
          <OvFirmaCanvas onSave={guardar} onCancel={onClose} saving={guardando}/>
        </div>
      </div>
    </div>
  );
}

function OvVerFirmaModal({ folio, codigo, onClose }) {
  const [estado, setEstado] = ov_uS({ cargando: true, error: '', firma: null });
  const reqRef = ov_uR(0);
  ovEscape(onClose);
  const cargar = ov_uC(async () => {
    const id = ++reqRef.current;
    setEstado({ cargando: true, error: '', firma: null });
    const r = await window.api.ordenFirma(folio);
    if (id !== reqRef.current) return;
    if (r.ok) setEstado({ cargando: false, error: '', firma: r.data?.firma_base64 || null });
    else setEstado({ cargando: false, error: r.detalle || r.error || 'No se pudo cargar la firma', firma: null });
  }, [folio]);
  ov_uE(() => { cargar(); return () => { reqRef.current++; }; }, [cargar]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal ov-modal" role="dialog" aria-modal="true" aria-label="Firma digital" onClick={e => e.stopPropagation()}>
        <div className="ov-modal-cab">
          <h3 className="ov-modal-titulo">Firma digital · {codigo}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Cerrar"><Icon name="x" size={14}/></button>
        </div>
        <div className="ov-modal-cuerpo">
          {estado.cargando && <div className="td-muted"><span className="spinner"/> Cargando firma...</div>}
          {estado.error && (
            <div>
              <div className="crm-error">{estado.error}</div>
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={cargar}>Reintentar</button>
            </div>
          )}
          {!estado.cargando && !estado.error && !estado.firma && <div className="empty-detail">Esta cotización aún no tiene firma registrada.</div>}
          {estado.firma && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
              <img src={`data:image/png;base64,${estado.firma}`} alt={`Firma ${codigo}`}
                style={{ maxWidth: '100%', background: '#fff', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-md)' }}/>
              <a className="btn btn-secondary btn-sm" href={`data:image/png;base64,${estado.firma}`} download={`firma_${codigo}.png`}>Descargar PNG</a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Cancelar la venta de la orden (solo gerencia, definitiva). El motivo es opcional.
function OvCancelarVentaModal({ folio, guiasActivas, onClose, onConfirmar, cancelando }) {
  const L = window.ordenesVenta;
  const [motivo, setMotivo] = ov_uS('');
  ovEscape(() => { if (!cancelando) onClose(); });
  const error = L.validarMotivoCancelacion(motivo);
  return (
    <div className="modal-backdrop" onClick={() => { if (!cancelando) onClose(); }}>
      <div className="modal ov-modal" role="dialog" aria-modal="true" aria-label="Cancelar venta" onClick={e => e.stopPropagation()}>
        <div className="ov-modal-cab">
          <h3 className="ov-modal-titulo">Cancelar la venta · {folio}</h3>
          <button className="btn btn-ghost btn-icon" disabled={cancelando} onClick={onClose} aria-label="Cerrar"><Icon name="x" size={14}/></button>
        </div>
        <div className="ov-modal-cuerpo">
          <p style={{ fontSize: 13, marginBottom: 8 }}>
            Esto es <b>definitivo</b>: regresa las piezas a bodega (y a la tarjeta Oficina), borra la comisión de la venta y
            saca la orden de los pendientes. La cotización de origen sigue vendida (gerencia puede reabrirla).
          </p>
          {guiasActivas > 0 && <div className="crm-error" style={{ marginBottom: 8 }}>
            Tiene {guiasActivas} guía(s) de Skydropx activas: cancelar la venta no las cancela.</div>}
          <label className="ov-etiqueta" htmlFor="ov-motivo-cancel">Motivo (opcional)</label>
          <textarea id="ov-motivo-cancel" className="input" rows={3} maxLength={L.MOTIVO_CANCELACION_MAX + 50} value={motivo}
            disabled={cancelando} onChange={e => setMotivo(e.target.value)} style={{ width: '100%' }}/>
          {error && <div className="crm-error">{error}</div>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
            <button className="btn btn-secondary btn-sm" disabled={cancelando} onClick={onClose}>Volver</button>
            <button className="btn btn-danger btn-sm" disabled={cancelando || !!error}
              onClick={() => onConfirmar(L.armarCancelacion(motivo))}>
              {cancelando ? 'Cancelando...' : 'Cancelar venta'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Complemento de pago (antes en Cotizaciones): se mide contra el total de la cotización de origen.
function OvComplementoModal({ codigo, total, usuario, onClose }) {
  const toast = window.useToast();
  const [lista, setLista] = ov_uS([]);
  const [cargando, setCargando] = ov_uS(true);
  const [nuevo, setNuevo] = ov_uS('');
  const [pago, setPago] = ov_uS('');
  const [guardando, setGuardando] = ov_uS(false);
  const reqRef = ov_uR(0);
  ovEscape(() => { if (!guardando) onClose(); });

  const cargar = ov_uC(async () => {
    const id = ++reqRef.current;
    setCargando(true);
    const data = await window.api.complementosPago(codigo);
    if (id !== reqRef.current) return;
    setLista(Array.isArray(data) ? data : []);
    setCargando(false);
  }, [codigo]);
  ov_uE(() => { cargar(); return () => { reqRef.current++; }; }, [cargar]);

  const totalNum = Number(total) || 0;
  const pagado = lista.reduce((s, c) => s + (Number(c.pago) || 0), 0);
  const saldo = totalNum - pagado;
  const pagoNum = Math.round((Number(pago) || 0) * 100) / 100;
  const excede = pagoNum > saldo;

  const guardar = async () => {
    if (!nuevo || !pago) return;
    if (pagoNum <= 0) { toast.error('Pago inválido', 'Ingresa un monto mayor a cero'); return; }
    if (excede) { toast.error('Pago inválido', `El pago no puede superar el saldo de ${window.fmt.mxn(saldo)}`); return; }
    setGuardando(true);
    const r = await window.api.registrarComplementoPago({ codigo_cotizacion: codigo, complemento: nuevo, pago: pagoNum, usuario: usuario || '' });
    setGuardando(false);
    if (r.ok) { toast.success('Complemento agregado', codigo); setNuevo(''); setPago(''); cargar(); }
    else toast.error(`No se pudo guardar el complemento de ${codigo}`, r.detalle || r.error);
  };

  return (
    <div className="modal-backdrop" onClick={() => { if (!guardando) onClose(); }}>
      <div className="modal ov-modal" role="dialog" aria-modal="true" aria-label="Complemento de pago" onClick={e => e.stopPropagation()}>
        <div className="ov-modal-cab">
          <h3 className="ov-modal-titulo">Complemento de pago · {codigo}</h3>
          <button className="btn btn-ghost btn-icon" disabled={guardando} onClick={onClose} aria-label="Cerrar"><Icon name="x" size={14}/></button>
        </div>
        <div className="ov-modal-cuerpo" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="td-muted mono" style={{ fontSize: 11 }}>
            Total {window.fmt.mxn(totalNum)} · Pagado {window.fmt.mxn(pagado)} · Saldo {window.fmt.mxn(saldo)}
          </div>
          <div>
            <div className="ov-etiqueta">Complementos registrados</div>
            {cargando ? <div className="td-muted"><span className="spinner"/> Cargando...</div>
              : lista.length === 0 ? <div className="td-muted" style={{ fontSize: 12 }}>Sin complementos registrados.</div>
              : lista.map((c, i) => (
                <div key={c.id || i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 10px', marginTop: 6, background: 'var(--bg-2)', borderRadius: 'var(--r-md)', border: '1px solid var(--line)', fontSize: 12 }}>
                  <span className="mono">{c.complemento ?? JSON.stringify(c)}</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{c.pago != null ? window.fmt.mxn(c.pago) : ''}</span>
                </div>
              ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 10 }}>
            <div className="field">
              <label className="field-label">Nuevo complemento</label>
              <input className="input" value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Ingresa el complemento de pago"/>
            </div>
            <div className="field">
              <label className="field-label">Pago</label>
              <input className="input mono" type="number" min="0" step="0.01" max={saldo} value={pago} onChange={e => setPago(e.target.value)} placeholder="0.00"/>
            </div>
          </div>
          {excede && <div className="crm-error">El pago no puede superar el saldo pendiente ({window.fmt.mxn(saldo)}).</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" disabled={guardando} onClick={onClose}>Cerrar</button>
            <button className="btn btn-primary btn-sm" disabled={!nuevo || !pago || excede || guardando} onClick={guardar}>
              {guardando ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Agregar</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Detalle de una orden (fila expandida): partidas, flete, cotización, factura, guías y marcas.
function OvDetalle({ folio, resumen, nivel, user, onCambio, onVerCotizacion }) {
  const L = window.ordenesVenta;
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const [det, setDet] = ov_uS(null);
  const [error, setError] = ov_uS('');
  const [ocupado, setOcupado] = ov_uS(false);
  const [rastreando, setRastreando] = ov_uS(null);
  const [firmando, setFirmando] = ov_uS(false);
  const [viendoFirma, setViendoFirma] = ov_uS(false);
  const [complemento, setComplemento] = ov_uS(false);
  const [cancelandoVenta, setCancelandoVenta] = ov_uS(false);
  const [cancelEnCurso, setCancelEnCurso] = ov_uS(false);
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

  // Seguimiento manual del envío: el formulario se rellena con lo guardado y se resincroniza si cambia la versión.
  const segGuardado = det ? det.seguimiento_envio : null;
  const [segValor, setSegValor] = ov_uS('SIN_ENVIO');
  const [segDetalle, setSegDetalle] = ov_uS('');
  ov_uE(() => {
    setSegValor((segGuardado && segGuardado.valor) || 'SIN_ENVIO');
    setSegDetalle((segGuardado && segGuardado.valor === 'OTROS' && segGuardado.detalle) || '');
  }, [segGuardado && segGuardado.version, segGuardado && segGuardado.valor]);

  // Relación de factura: el formulario se rellena con lo guardado y se resincroniza si cambia.
  const facOriginal = det ? {
    factura: det.factura?.folio || '',
    forma_pago: det.factura_cotizacion ? cotNormalizaFormaPago(det.factura_cotizacion.metodo_pago) : '',
    fecha_pago: det.factura_cotizacion?.fecha_pago ? String(det.factura_cotizacion.fecha_pago).slice(0, 10) : '',
  } : { factura: '', forma_pago: '', fecha_pago: '' };
  const [facForm, setFacForm] = ov_uS(facOriginal);
  const llaveFac = `${facOriginal.factura}|${facOriginal.forma_pago}|${facOriginal.fecha_pago}`;
  ov_uE(() => { setFacForm(facOriginal); }, [llaveFac]);

  const guardarFactura = async () => {
    const cuerpo = L.armarFactura(facOriginal, facForm);
    if (cuerpo === null) return;
    setOcupado(true);
    const r = await window.api.ordenFactura(folio, cuerpo);
    setOcupado(false);
    if (r.ok) {
      setDet(r.data);
      onCambio(r.data);
      toast.success(cuerpo.factura ? 'Factura relacionada' : 'Factura quitada', folio);
      if (cuerpo.factura && window.fireConfetti) window.fireConfetti();
      return;
    }
    if (r.status === 404 || r.status === 409) { toast.warn('La orden cambió', r.detalle || r.error); cargar(); onCambio(null); }
    else toast.error('No se pudo guardar la factura', r.detalle || r.error);
  };

  const guardarSeguimiento = async () => {
    const cuerpo = L.armarSeguimiento(segGuardado, segValor, segDetalle);
    if (cuerpo === null) return;
    setOcupado(true);
    const r = await window.api.ordenSeguimientoEnvio(folio, cuerpo);
    setOcupado(false);
    if (r.ok) {
      setDet(r.data);
      onCambio(r.data);
      toast.success('Seguimiento guardado', folio);
      return;
    }
    if (r.status === 404 || r.status === 409) { toast.warn('La orden cambió', r.detalle || r.error); cargar(); onCambio(null); }
    else toast.error('No se pudo guardar el seguimiento', r.detalle || r.error);
  };

  const marcar = async (cual, valor) => {
    const fn = { factura: window.api.ordenFacturaEnviada, mostrador: window.api.ordenEntregadaMostrador, despachado: window.api.ordenDespachado }[cual];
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

  const cancelarVenta = async (cuerpo) => {
    setCancelEnCurso(true);
    const r = await window.api.ordenCancelarVenta(folio, cuerpo);
    setCancelEnCurso(false);
    if (r.status === 0) {
      // Sin respuesta: pudo haberse cancelado; se relee en vez de reintentar a ciegas.
      toast.warn('Sin respuesta del servidor', 'Verifica el estado de la orden antes de reintentar');
      setCancelandoVenta(false); cargar(); onCambio(null);
      return;
    }
    if (r.ok) {
      setCancelandoVenta(false);
      setDet(r.data);
      onCambio(r.data);
      toast.success('Venta cancelada', folio);
      (r.data.avisos || []).forEach(a => toast.warn('Aviso', a));
      return;
    }
    if (r.status === 404 || r.status === 409) {
      setCancelandoVenta(false);
      toast.warn('La orden cambió', r.detalle || r.error); cargar(); onCambio(null);
    } else toast.error('No se pudo cancelar la venta', r.detalle || r.error);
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
  const pDesp = L.puedeMarcar(orden, 'despachado', nivel);
  const envio = orden.envio || {};
  const fc = orden.factura_cotizacion;
  const pSeg = L.puedeMarcar(orden, 'seguimiento', nivel);
  const segError = L.validarSeguimiento(segValor, segDetalle);
  const segCuerpo = L.armarSeguimiento(segGuardado, segValor, segDetalle);
  const pRel = L.puedeRelacionarFactura(orden, nivel);
  const pFirma = L.puedeFirmarOComplemento(orden, nivel);
  const pCancelar = L.puedeCancelarVenta(orden, nivel);
  const guiasActivas = (det.guias || []).filter(g => !['canceled', 'cancelled'].includes(String(g.estatus || '').toLowerCase())).length;
  const facError = L.validarFactura(facForm);
  const facCuerpo = L.armarFactura(facOriginal, facForm);
  const conCot = !!(det.cotizacion && det.cotizacion.codigo);
  const datosCot = det.cotizacion_datos || null;

  return (
    <div className="ov-detalle">
      {ConfirmModal}
      {cancelandoVenta && <OvCancelarVentaModal folio={folio} guiasActivas={guiasActivas} cancelando={cancelEnCurso}
        onClose={() => setCancelandoVenta(false)} onConfirmar={cancelarVenta}/>}
      {rastreando && <OvRastreoModal guia={rastreando} onClose={() => setRastreando(null)}/>}
      {firmando && conCot && <OvFirmaModal codigo={det.cotizacion.codigo} usuario={user} onClose={() => setFirmando(false)} onGuardada={cargar}/>}
      {viendoFirma && conCot && <OvVerFirmaModal folio={folio} codigo={det.cotizacion.codigo} onClose={() => setViendoFirma(false)}/>}
      {complemento && conCot && <OvComplementoModal codigo={det.cotizacion.codigo} total={datosCot?.total} usuario={user} onClose={() => setComplemento(false)}/>}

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
          {envio.despachado && (
            <div className="td-muted">Despachado por {envio.despachado_por || '—'} el {L.fecha(envio.despachado_fecha)}</div>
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
            <button className="btn btn-secondary btn-sm" disabled={ocupado || !(pDesp.ok || envio.despachado) || nivel === 'developer'}
              title={pDesp.ok ? '' : pDesp.motivo} onClick={() => alternar('despachado', 'Despachado', envio.despachado)}>
              {envio.despachado ? 'Quitar «Despachado»' : 'Marcar despachado'}
            </button>
          </div>
          <div className="ov-factura">
            <span className="ov-etiqueta">Relacionar factura</span>
            <input className="input" type="text" maxLength={L.FACTURA_MAX} placeholder="N° factura (vacío = quitar)" aria-label="N° factura"
              value={facForm.factura} disabled={ocupado || !pRel.ok} title={pRel.motivo}
              onChange={e => setFacForm(f => ({ ...f, factura: e.target.value }))}/>
            <select className="select" aria-label="Método de pago" value={facForm.forma_pago}
              disabled={ocupado || !pRel.ok || !conCot || !String(facForm.factura).trim()}
              title={conCot ? '' : 'Solo se guarda en órdenes que vienen de una cotización'}
              onChange={e => setFacForm(f => ({ ...f, forma_pago: e.target.value }))}>
              <option value="">Método de pago —</option>
              {facForm.forma_pago && !COT_FORMAS_PAGO.includes(facForm.forma_pago) && <option value={facForm.forma_pago}>{facForm.forma_pago}</option>}
              {COT_FORMAS_PAGO.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
            <input className="input" type="date" aria-label="Fecha de pago" value={facForm.fecha_pago}
              disabled={ocupado || !pRel.ok || !conCot || !String(facForm.factura).trim()}
              title={conCot ? '' : 'Solo se guarda en órdenes que vienen de una cotización'}
              onChange={e => setFacForm(f => ({ ...f, fecha_pago: e.target.value }))}/>
            <button className="btn btn-primary btn-sm" title={facError || pRel.motivo}
              disabled={ocupado || !pRel.ok || !!facError || facCuerpo === null}
              onClick={() => askConfirm(facCuerpo && facCuerpo.factura ? `¿Relacionar la factura ${facCuerpo.factura} a ${folio}?` : `¿Quitar la factura de ${folio}?`, guardarFactura)}>
              {facCuerpo === null ? 'Sin cambios' : 'Guardar factura'}
            </button>
            {facError && <div className="crm-error">{facError}</div>}
            {!conCot && <div className="td-muted">Orden sin cotización: la factura marca las partidas; método y fecha de pago solo se guardan con cotización.</div>}
          </div>
          <div className="ov-marcas">
            <button className="btn btn-ghost btn-sm" disabled={ocupado || !pFirma.ok} title={pFirma.motivo} onClick={() => setFirmando(true)}>
              <Icon name="edit" size={12}/> Firmar
            </button>
            <button className="btn btn-ghost btn-sm" disabled={!conCot || !datosCot?.firmada} title={conCot ? (datosCot?.firmada ? '' : 'Aún sin firma') : 'La orden no viene de una cotización'}
              onClick={() => setViendoFirma(true)}>
              <Icon name="eye" size={12}/> Ver firma
            </button>
            <button className="btn btn-ghost btn-sm" disabled={ocupado || !pFirma.ok} title={pFirma.motivo} onClick={() => setComplemento(true)}>
              <Icon name="plus" size={12}/> Complemento de pago
            </button>
          </div>
          <div className="ov-seguimiento">
            <span className="ov-etiqueta">Seguimiento del envío</span>{' '}
            <select className="input" value={segValor} disabled={ocupado || !pSeg.ok} title={pSeg.motivo}
              onChange={e => setSegValor(e.target.value)}>
              {L.SEGUIMIENTOS.map(x => <option key={x.id} value={x.id}>{x.etiqueta}</option>)}
            </select>
            {segValor === 'OTROS' && (
              <input className="input" type="text" maxLength={L.SEGUIMIENTO_OTROS_MAX} placeholder="Detalle (obligatorio)"
                value={segDetalle} disabled={ocupado || !pSeg.ok} onChange={e => setSegDetalle(e.target.value)}/>
            )}
            <button className="btn btn-secondary btn-sm" title={segError || pSeg.motivo}
              disabled={ocupado || !pSeg.ok || !!segError || segCuerpo === null} onClick={guardarSeguimiento}>
              {segCuerpo === null ? 'Sin cambios' : 'Guardar seguimiento'}
            </button>
            {segGuardado && segGuardado.valor && (
              <div className="td-muted">Capturado por {segGuardado.por || '—'} el {L.fecha(segGuardado.fecha)}</div>
            )}
          </div>
          {orden.estado === 'cancelada' && <div className="td-muted">Orden cancelada: las marcas no se pueden cambiar.</div>}
          {orden.estado === 'cancelada' && det.cancelacion && (
            <div className="td-muted">Venta cancelada por {det.cancelacion.por || '—'} el {L.fecha(det.cancelacion.fecha)}
              {det.cancelacion.motivo ? ` · Motivo: ${det.cancelacion.motivo}` : ''}</div>
          )}
          {nivel === 'gerencia' && orden.estado === 'activa' && (
            <div className="ov-marcas">
              <button className="btn btn-danger btn-sm" disabled={ocupado || !pCancelar.ok} title={pCancelar.motivo}
                onClick={() => setCancelandoVenta(true)}>Cancelar venta</button>
            </div>
          )}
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
                  const seg = L.textoSeguimiento(o.seguimiento_envio);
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
                          {seg.valor && <div className="ov-sub" title="Seguimiento manual del envío"><OvBadge tono={seg.tono}>{seg.texto}</OvBadge></div>}
                        </td>
                        <td className="td-right">{L.dinero(o.total)}</td>
                      </tr>
                      {abre && (
                        <tr className="ov-fila-detalle"><td colSpan={8}>
                          <OvDetalle folio={o.folio} resumen={o} nivel={nivel} user={user} onVerCotizacion={irACotizacion}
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
