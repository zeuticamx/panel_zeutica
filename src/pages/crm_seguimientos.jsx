// ===== Zeutica — CRM: Mis Seguimientos (vista del vendedor) =====
// Pestañas: Seguimientos (vencidos / hoy / próximos 7 días), Cartera (etapa en
// línea) y bitácora. Seguimientos, bitácora y calendario son del equipo: todos ven todo y
// pueden filtrar por vendedor. Cualquiera puede editar/cerrar un seguimiento ajeno (queda
// «editado por» y bitácora en el servidor; developer solo lo suyo); eliminar, solo su autor
// o gerencia. La cartera de clientes está abierta a todo el equipo (ver y operar; el dueño no
// cambia; developer solo lectura); «Mis clientes» la acota a los propios.
const { useState: crs_uS, useEffect: crs_uE, useCallback: crs_uC, useRef: crs_uR, useMemo: crs_uM } = React;

function CrmSeguimientoFila({ s, gerencia, onRegistrar, onFicha, onHecho, onEditar, onEliminar, ocupado, vencido }) {
  const L = window.crmLogica;
  const nivel = window.AppShell.nivelActual();
  const puedeEditar = L.puedeEditarSeguimiento(s, window.api.usuario, gerencia, nivel);
  const puedeEliminar = L.puedeEliminarActividad(s, window.api.usuario, gerencia);
  const ajeno = L.esAjeno(s, window.api.usuario);
  const editado = L.textoEditado(s);
  const cliente = { id: s.cliente_id, nombre: s.cliente, telefono: s.telefono, email: s.email, cotizacion_codigo: s.cotizacion_codigo };
  return (
    <div className={`crm-seg ${vencido ? 'crm-seg-vencido' : ''}`}>
      <div className="crm-seg-main" onClick={() => onFicha(s.cliente_id)}>
        <div className="crm-seg-cliente">
          <b className="truncate">{s.cliente || `Cliente #${s.cliente_id}`}</b>
          <window.CrmFolioCotizacion folio={s.cotizacion_codigo} onClick={window.crmIrACotizacion}/>
          <window.CrmEtapaBadge etapa={s.etapa}/>
          <span className="td-muted">· {s.vendedor}{ajeno ? ' (equipo)' : ''}</span>
        </div>
        <div className="crm-seg-accion">
          <span>{L.tipo(s.tipo)?.emoji}</span>
          <span className="truncate">{s.proxima_accion || 'Dar seguimiento'}{s.notas ? <span className="td-muted"> — {s.notas}</span> : null}</span>
        </div>
        {editado && <div className="td-muted" style={{ fontSize: 11 }}>{editado}</div>}
      </div>
      <div className={`crm-seg-cuando ${vencido ? 'danger' : ''}`}>
        {vencido || s.dias_atraso === 0 ? L.textoAtraso(s.dias_atraso) : window.fmt.date(s.proxima_fecha)}
      </div>
      <window.CrmAccionesRapidas cliente={cliente} onRegistrar={onRegistrar}/>
      {puedeEditar && (
        <>
          <button className="btn btn-ghost btn-sm" title="Marcar como hecho sin registrar interacción" disabled={ocupado} onClick={() => onHecho(s)}>
            <Icon name="check" size={13}/>
          </button>
          <button className="btn btn-ghost btn-sm" title={ajeno ? 'Editar seguimiento de otra persona (queda registro)' : 'Editar seguimiento'} disabled={ocupado} onClick={() => onEditar(s)}>
            <Icon name="edit" size={13}/>
          </button>
        </>
      )}
      {puedeEliminar && (
        <button className="btn btn-ghost btn-sm crm-seg-borrar" title="Eliminar seguimiento" disabled={ocupado} onClick={() => onEliminar(s)}>
          <Icon name="trash" size={13}/>
        </button>
      )}
    </div>
  );
}

// Edita notas, resultado, próxima acción y fecha de un seguimiento. Tipo y fecha de la
// interacción no se tocan (alteran la bitácora y las métricas).
function CrmSeguimientoEditarModal({ seg, onClose, onSaved, onGone }) {
  const L = window.crmLogica;
  const toast = window.useToast();
  const hoy = L.hoyISO();
  const [form, setForm] = crs_uS({
    resultado: seg.resultado || '', notas: seg.notas || '', proxima_accion: seg.proxima_accion || '',
    proxima_fecha: String(seg.proxima_fecha || '').slice(0, 10),
  });
  const [saving, setSaving] = crs_uS(false);
  const [error, setError] = crs_uS('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const payload = L.armarPayloadSeguimientoEdicion(form, seg);
  const sinCambios = Object.keys(payload).length === 0;

  const guardar = async () => {
    if (saving) return;
    if (sinCambios) { onClose(); return; }
    const invalido = L.validarSeguimientoEdicion(form, seg, hoy);
    if (invalido) { setError(invalido); return; }
    setError(''); setSaving(true);
    const r = await window.api.crmEditarInteraccion(seg.id, L.conVersion(payload, seg));
    setSaving(false);
    if (r.ok) { toast.success('Seguimiento actualizado', seg.cliente); onSaved(); onClose(); return; }
    if (r.status === 404) { toast.error('El seguimiento ya no existe', seg.cliente); onGone(); onClose(); return; }
    if (r.status === 409) { toast.warn('Alguien lo modificó antes que tú', 'Se recargó el seguimiento; vuelve a aplicar tu cambio'); onGone(); onClose(); return; }
    setError(r.error);
  };

  const guardarRef = crs_uR(guardar);
  guardarRef.current = guardar;
  crs_uE(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guardarRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  return (
    <div className="modal-backdrop" onClick={() => { if (!saving) onClose(); }}>
      <div className="modal crm-modal" onClick={e => e.stopPropagation()}>
        <div className="card-header" style={{ padding: '16px 20px 12px' }}>
          <h3 className="card-title">Editar seguimiento · {seg.cliente || `Cliente #${seg.cliente_id}`}
            {' '}<window.CrmFolioCotizacion folio={seg.cotizacion_codigo}/>
          </h3>
          <button className="btn btn-ghost btn-icon btn-sm" disabled={saving} onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div className="card-body crm-form">
          <div className="td-muted" style={{ fontSize: 12 }}>{L.tipo(seg.tipo)?.emoji} {L.etiquetaTipo(seg.tipo)} del {window.fmt.date(seg.fecha)}</div>
          <div className="field">
            <label className="field-label">Resultado <span className="td-muted">(opcional)</span></label>
            <window.CrmChips opciones={L.RESULTADOS} valor={form.resultado} onChange={v => set('resultado', v)}/>
          </div>
          <div className="field">
            <label className="field-label">Notas <span className="td-muted">(opcional)</span></label>
            <textarea className="input crm-textarea" rows={3} maxLength={L.MAX_NOTAS} value={form.notas} onChange={e => set('notas', e.target.value)}/>
          </div>
          <div className="field">
            <label className="field-label">Próximo seguimiento</label>
            <div className="crm-chips">
              {L.ATAJOS_FECHA.map(a => {
                const f = L.sumarDias(hoy, a.dias);
                return (
                  <button key={a.key} type="button" className={`crm-chip ${form.proxima_fecha === f ? 'active' : ''}`}
                    onClick={() => set('proxima_fecha', f)}>{a.label}</button>
                );
              })}
              <input type="date" className="input crm-date" value={form.proxima_fecha} onChange={e => set('proxima_fecha', e.target.value)}/>
            </div>
            <input className="input" style={{ marginTop: 8 }} maxLength={255} value={form.proxima_accion}
              onChange={e => set('proxima_accion', e.target.value)} placeholder="Próxima acción (ej. enviar cotización)"/>
          </div>
          {error && <div className="crm-error">{error}</div>}
        </div>
        <div className="card-footer">
          <span className="td-muted crm-hint"><kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Enter</kbd> guarda</span>
          <button className="btn btn-secondary btn-sm" disabled={saving} onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary btn-sm" disabled={saving || sinCambios} onClick={guardar}>
            {saving ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// Fila de seguimiento pendiente de un prospecto (aún no es cliente). Solo el dueño del
// prospecto o gerencia lo cierran/reprograman/editan (igual que el backend); el clic abre su ficha.
function CrmSeguimientoProspectoFila({ s, gerencia, onProspecto, onHechoProspecto, onEditarProspecto, ocupado, vencido }) {
  const L = window.crmLogica;
  const yo = String(window.api.usuario || '').trim().toLowerCase();
  const esMio = !!yo && String(s.vendedor || '').trim().toLowerCase() === yo;
  const puedeEditar = gerencia || esMio;
  return (
    <div className={`crm-seg ${vencido ? 'crm-seg-vencido' : ''}`}>
      <div className="crm-seg-main" onClick={() => onProspecto?.(s.prospecto_id)}>
        <div className="crm-seg-cliente">
          <b className="truncate">{s.prospecto || `Prospecto #${s.prospecto_id}`}</b>
          <span className="badge badge-info">Prospecto</span>
          <span className="td-muted">· {s.etapa}{s.vendedor ? ` · ${s.vendedor}` : ''}</span>
        </div>
        <div className="crm-seg-accion">
          <span>{L.tipo(s.tipo)?.emoji}</span>
          <span className="truncate">{s.proxima_accion || 'Dar seguimiento'}{s.notas ? <span className="td-muted"> — {s.notas}</span> : null}</span>
        </div>
      </div>
      <div className={`crm-seg-cuando ${vencido ? 'danger' : ''}`}>
        {vencido
          ? L.textoAtraso(s.dias_atraso)
          : (String(s.proxima_fecha).slice(0, 10) === L.hoyISO() ? 'Vence hoy' : window.fmt.date(s.proxima_fecha))}
      </div>
      {puedeEditar && (
        <>
          <button className="btn btn-ghost btn-sm" title="Marcar como hecho (cierra el seguimiento del prospecto)" disabled={ocupado} onClick={() => onHechoProspecto?.(s)}>
            <Icon name="check" size={13}/>
          </button>
          <button className="btn btn-ghost btn-sm" title="Editar seguimiento del prospecto" disabled={ocupado} onClick={() => onEditarProspecto?.(s)}>
            <Icon name="edit" size={13}/>
          </button>
        </>
      )}
    </div>
  );
}

// Edita notas / próxima acción / fecha de un seguimiento de prospecto (mismo formulario que
// el de clientes; el payload solo lleva lo que cambió). El backend valida dueño/gerencia.
function CrmProspectoSeguimientoEditarModal({ seg, onClose, onSaved, onGone }) {
  const L = window.crmLogica;
  const toast = window.useToast();
  const hoy = L.hoyISO();
  const [form, setForm] = crs_uS({
    resultado: seg.resultado || '', notas: seg.notas || '', proxima_accion: seg.proxima_accion || '',
    proxima_fecha: String(seg.proxima_fecha || '').slice(0, 10),
  });
  const [saving, setSaving] = crs_uS(false);
  const [error, setError] = crs_uS('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const payload = L.armarPayloadSeguimientoEdicion(form, seg);
  const sinCambios = Object.keys(payload).length === 0;

  const guardar = async () => {
    if (saving) return;
    if (sinCambios) { onClose(); return; }
    const invalido = L.validarSeguimientoEdicion(form, seg, hoy);
    if (invalido) { setError(invalido); return; }
    setError(''); setSaving(true);
    const r = await window.api.editarSeguimientoProspecto(seg.prospecto_id, seg.seguimiento_id, L.conVersion(payload, seg));
    setSaving(false);
    if (r.ok) { toast.success('Seguimiento actualizado', seg.prospecto); onSaved(); onClose(); return; }
    if (r.status === 404) { toast.error('El seguimiento ya no existe', seg.prospecto); onGone(); onClose(); return; }
    if (r.status === 409) { toast.warn('El prospecto ya fue convertido', 'Su historial vive ahora en el CRM'); onGone(); onClose(); return; }
    setError(r.error);
  };

  const guardarRef = crs_uR(guardar);
  guardarRef.current = guardar;
  crs_uE(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guardarRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  return (
    <div className="modal-backdrop" onClick={() => { if (!saving) onClose(); }}>
      <div className="modal crm-modal" onClick={e => e.stopPropagation()}>
        <div className="card-header" style={{ padding: '16px 20px 12px' }}>
          <h3 className="card-title">Editar seguimiento · {seg.prospecto || `Prospecto #${seg.prospecto_id}`}
            {' '}<span className="badge badge-info">Prospecto</span>
          </h3>
          <button className="btn btn-ghost btn-icon btn-sm" disabled={saving} onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div className="card-body crm-form">
          <div className="td-muted" style={{ fontSize: 12 }}>{L.tipo(seg.tipo)?.emoji} {L.etiquetaTipo(seg.tipo)} del {window.fmt.date(seg.fecha)}</div>
          <div className="field">
            <label className="field-label">Resultado <span className="td-muted">(opcional)</span></label>
            <window.CrmChips opciones={L.RESULTADOS} valor={form.resultado} onChange={v => set('resultado', v)}/>
          </div>
          <div className="field">
            <label className="field-label">Notas <span className="td-muted">(opcional)</span></label>
            <textarea className="input crm-textarea" rows={3} maxLength={L.MAX_NOTAS} value={form.notas} onChange={e => set('notas', e.target.value)}/>
          </div>
          <div className="field">
            <label className="field-label">Próximo seguimiento</label>
            <div className="crm-chips">
              {L.ATAJOS_FECHA.map(a => {
                const f = L.sumarDias(hoy, a.dias);
                return (
                  <button key={a.key} type="button" className={`crm-chip ${form.proxima_fecha === f ? 'active' : ''}`}
                    onClick={() => set('proxima_fecha', f)}>{a.label}</button>
                );
              })}
              <input type="date" className="input crm-date" value={form.proxima_fecha} onChange={e => set('proxima_fecha', e.target.value)}/>
            </div>
            <input className="input" style={{ marginTop: 8 }} maxLength={255} value={form.proxima_accion}
              onChange={e => set('proxima_accion', e.target.value)} placeholder="Próxima acción (ej. enviar cotización)"/>
          </div>
          {error && <div className="crm-error">{error}</div>}
        </div>
        <div className="card-footer">
          <span className="td-muted crm-hint"><kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Enter</kbd> guarda</span>
          <button className="btn btn-secondary btn-sm" disabled={saving} onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary btn-sm" disabled={saving || sinCambios} onClick={guardar}>
            {saving ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function CrmSeccionSeguimientos({ titulo, tono, items, prospectos = [], vacio, ...rest }) {
  const total = items.length + prospectos.length;
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-header">
        <h3 className="card-title" style={{ color: tono }}>{titulo} <span className="td-muted">({total})</span></h3>
      </div>
      {total === 0
        ? <div className="empty" style={{ padding: 20 }}>{vacio}</div>
        : <div className="crm-seg-lista">
            {items.map(s => <CrmSeguimientoFila key={`cli-${s.id}`} s={s} {...rest}/>)}
            {prospectos.map(s => <CrmSeguimientoProspectoFila key={`prosp-${s.seguimiento_id}`} s={s} {...rest}/>)}
          </div>}
    </div>
  );
}

function CrmCartera({ vendedor, version, onRegistrar, onFicha }) {
  const L = window.crmLogica;
  const toast = window.useToast();
  const [q, setQ] = crs_uS('');
  const [etapa, setEtapa] = crs_uS('');
  const [soloMios, setSoloMios] = crs_uS(false); // cartera abierta: por defecto toda la del equipo
  const [lista, setLista] = crs_uS([]);
  const [cargando, setCargando] = crs_uS(true);

  crs_uE(() => {
    setCargando(true);
    const t = setTimeout(async () => {
      const r = await window.api.crmClientes({ q: q.trim(), etapa, vendedor, solo_mios: soloMios, limit: 500 });
      setLista(r);
      setCargando(false);
    }, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, etapa, vendedor, soloMios, version]);

  const cambiarEtapa = async (c, nueva) => {
    const anterior = c.etapa;
    setLista(prev => prev.map(x => x.id === c.id ? { ...x, etapa: nueva } : x));
    const r = await window.api.crmCambiarEtapa(c.id, nueva);
    if (r.ok) toast.success('Etapa actualizada', `${c.nombre}: ${L.etiquetaEtapa(nueva)}`);
    else {
      setLista(prev => prev.map(x => x.id === c.id ? { ...x, etapa: anterior } : x));
      toast.error('No se pudo cambiar la etapa', r.error);
    }
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="input-group" style={{ maxWidth: 280, flex: 1 }}>
          <span className="input-group-icon"><Icon name="search" size={14}/></span>
          <input className="input" placeholder="Buscar en la cartera..." value={q} onChange={e => setQ(e.target.value)}/>
        </div>
        <window.CrmChips opciones={[{ key: '', label: 'Todas' }, ...L.ETAPAS]} valor={etapa} onChange={setEtapa} permitirVacio={false}/>
        <window.CrmChips opciones={[{ key: 'todos', label: 'Todos los clientes' }, { key: 'mios', label: 'Mis clientes' }]} valor={soloMios ? 'mios' : 'todos'} onChange={k => setSoloMios(k === 'mios')} permitirVacio={false}/>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr>
            <th>Cliente</th><th>Etapa</th><th>Última interacción</th><th>Próximo seguimiento</th>
            <th>Vendedor</th><th>Registrar</th>
          </tr></thead>
          <tbody>
            {cargando && <tr><td colSpan={6} className="td-muted"><span className="spinner"/> Cargando…</td></tr>}
            {!cargando && lista.length === 0 && <tr><td colSpan={6} className="td-muted">Sin clientes con esos filtros.</td></tr>}
            {!cargando && lista.map(c => (
              <tr key={c.id}>
                <td style={{ cursor: 'pointer' }} onClick={() => onFicha(c.id)}>
                  <div style={{ fontWeight: 500 }}>{c.nombre}</div>
                  {c.empresa && c.empresa !== c.nombre && <div className="td-muted" style={{ fontSize: 12 }}>{c.empresa}</div>}
                </td>
                <td>
                  <select className="select crm-etapa-select" value={c.etapa || ''} onChange={e => cambiarEtapa(c, e.target.value)}>
                    {!c.etapa && <option value="">Sin etapa</option>}
                    {L.ETAPAS.map(e => <option key={e.key} value={e.key}>{e.label}</option>)}
                  </select>
                </td>
                <td className="td-muted">{c.ultima_interaccion ? window.fmt.relative(c.ultima_interaccion) : '—'}</td>
                <td className={c.proximo_seguimiento && c.proximo_seguimiento < L.hoyISO() ? 'crm-txt-danger' : 'td-muted'}>
                  {c.proximo_seguimiento ? window.fmt.date(c.proximo_seguimiento) : '—'}
                </td>
                <td className="td-muted">{c.vendedor || 'Sin asignar'}</td>
                <td><window.CrmAccionesRapidas cliente={c} onRegistrar={onRegistrar}/></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Barra de filtros compartida por Seguimientos y Bitácora. Solo pinta; el estado vive en la pestaña.
function CrmBarraFiltros({ q, onQ, grupos = [], atajos, fechas, hayFiltros, onLimpiar, mensaje }) {
  return (
    <div className="card crm-filtros" style={{ marginTop: 16 }}>
      <div className="crm-filtro-fila">
        <div className="input-group" style={{ maxWidth: 320, flex: 1 }}>
          <span className="input-group-icon"><Icon name="search" size={14}/></span>
          <input className="input" placeholder="Buscar cliente, notas o acción…" value={q} onChange={e => onQ(e.target.value)}/>
        </div>
        {atajos && (
          <div className="crm-chips" role="group" aria-label="Rango rápido">
            {atajos.opciones.map(o => (
              <button key={o.key} type="button" className={`crm-chip ${atajos.activo === o.key ? 'active' : ''}`}
                aria-pressed={atajos.activo === o.key} onClick={() => atajos.onElegir(o.key)}>{o.label}</button>
            ))}
          </div>
        )}
        {fechas && (
          <>
            <input type="date" className="input" style={{ width: 150 }} aria-label="Desde" value={fechas.desde} onChange={e => fechas.onChange('desde', e.target.value)}/>
            <input type="date" className="input" style={{ width: 150 }} aria-label="Hasta" value={fechas.hasta} onChange={e => fechas.onChange('hasta', e.target.value)}/>
          </>
        )}
        {hayFiltros && <button className="btn btn-ghost btn-sm" onClick={onLimpiar}>Limpiar filtros</button>}
      </div>
      {grupos.map(g => (
        <div key={g.nombre} className="crm-chips" role="group" aria-label={g.nombre}>
          <span className="td-muted" style={{ fontSize: 12 }}>{g.nombre}:</span>
          {g.opciones.map(o => {
            const activo = g.valores.includes(o.key);
            return (
              <button key={o.key} type="button" className={`crm-chip ${activo ? 'active' : ''}`}
                aria-pressed={activo} onClick={() => g.onChange(window.crmFiltros.alternarValor(g.valores, o.key))}>{o.label}</button>
            );
          })}
        </div>
      ))}
      {mensaje && <div className="crm-txt-danger" style={{ fontSize: 12 }}>{mensaje}</div>}
    </div>
  );
}

// Valor con espera de 300 ms: devuelve el texto "aplicado" que se manda al backend.
function crsUsarDebounce(valor, ms = 300) {
  const [v, setV] = crs_uS(valor);
  crs_uE(() => { const t = setTimeout(() => setV(valor), valor ? ms : 0); return () => clearTimeout(t); }, [valor, ms]);
  return v;
}

function CrmBitacoraPropia({ vendedor, version, onFicha, qInicial = '' }) {
  const L = window.crmLogica;
  const F = window.crmFiltros;
  const base = crs_uM(() => L.rangoPreset('30d'), []);
  const inicial = String(qInicial || '').trim();
  const [items, setItems] = crs_uS([]);
  const [total, setTotal] = crs_uS(0);
  const [cargando, setCargando] = crs_uS(true);
  const [error, setError] = crs_uS('');
  const [qInput, setQInput] = crs_uS(inicial);
  const [tipos, setTipos] = crs_uS([]);
  const [resultados, setResultados] = crs_uS([]);
  // Si se llega desde «Ver bitácora» de una cotización, se amplía el rango a un año
  // para que aparezcan interacciones de la cotización aunque tengan más de 30 días.
  const [desde, setDesde] = crs_uS(() => (inicial ? L.sumarDias(L.hoyISO(), -365) : base.desde));
  const [hasta, setHasta] = crs_uS(() => (inicial ? L.hoyISO() : base.hasta));
  const reqRef = crs_uR(0);
  const POR_PAGINA = 50;
  const q = crsUsarDebounce(qInput);

  const filtros = { q, tipos, resultados, vendedor, desde, hasta };
  const mensaje = F.validarQ(qInput) || F.validarRangoBitacora(desde, hasta);
  const conFiltros = F.hayFiltros({ ...filtros, q: qInput }, base);

  const cargar = async (offset) => {
    if (mensaje) return;
    const req = ++reqRef.current;
    setCargando(true);
    const r = await window.api.crmInteracciones({ ...F.armarParamsBitacora(filtros), limit: POR_PAGINA, offset });
    if (req !== reqRef.current) return;   // llegó una respuesta de filtros anteriores
    setCargando(false);
    if (!r.ok) { setError(r.error || 'No se pudo cargar la bitácora'); return; }
    setError('');
    setTotal(r.data.total);
    setItems(prev => offset ? [...prev, ...r.data.items] : r.data.items);
  };
  // Cambiar cualquier filtro reinicia la paginación (offset 0).
  crs_uE(() => { cargar(0); }, [vendedor, version, q, tipos.join(','), resultados.join(','), desde, hasta]);

  const limpiar = () => { setQInput(''); setTipos([]); setResultados([]); setDesde(base.desde); setHasta(base.hasta); };
  const titulo = conFiltros ? 'Resultados' : 'Últimos 30 días';

  return (
    <>
      <CrmBarraFiltros q={qInput} onQ={setQInput} mensaje={mensaje} hayFiltros={conFiltros} onLimpiar={limpiar}
        grupos={[
          { nombre: 'Tipo', valores: tipos, onChange: setTipos, opciones: L.TIPOS.map(t => ({ key: t.key, label: t.label })) },
          { nombre: 'Resultado', valores: resultados, onChange: setResultados, opciones: L.RESULTADOS.map(t => ({ key: t.key, label: t.label })) },
        ]}
        atajos={{ opciones: F.PRESETS_BITACORA, activo: F.presetActivo(desde, hasta),
          onElegir: (k) => { const r = F.rangoDePreset(k); setDesde(r.desde); setHasta(r.hasta); } }}
        fechas={{ desde, hasta, onChange: (c, v) => (c === 'desde' ? setDesde(v) : setHasta(v)) }}/>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header"><h3 className="card-title">{titulo} <span className="td-muted">({total})</span></h3></div>
        {error && (
          <div className="crm-error" style={{ margin: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ flex: 1 }}>{error}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => cargar(0)}>Reintentar</button>
          </div>
        )}
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Fecha</th><th>Vendedor</th><th>Cliente</th><th>Tipo</th><th>Resultado</th><th>Notas</th><th>Próximo</th></tr></thead>
            <tbody>
              {cargando && items.length === 0 && !error && <tr><td colSpan={7} className="td-muted"><span className="spinner"/> Cargando…</td></tr>}
              {items.map(i => (
                <tr key={i.id}>
                  <td className="mono td-muted" style={{ whiteSpace: 'nowrap' }}>{window.fmt.datetime(i.fecha)}</td>
                  <td className="td-muted">{i.vendedor}</td>
                  <td style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => onFicha(i.cliente_id)}>
                    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      {i.cliente}<window.CrmFolioCotizacion folio={i.cotizacion_codigo} onClick={window.crmIrACotizacion}/>
                    </span>
                  </td>
                  <td>{L.tipo(i.tipo)?.emoji} {L.etiquetaTipo(i.tipo)}</td>
                  <td className="td-muted">{L.etiquetaResultado(i.resultado) || '—'}</td>
                  <td className="td-muted crm-notas-celda">{i.notas || '—'}</td>
                  <td className="td-muted">{i.proxima_fecha ? `${window.fmt.date(i.proxima_fecha)}${i.seguimiento_cerrado ? ' ✓' : ''}` : '—'}</td>
                </tr>
              ))}
              {!cargando && !error && items.length === 0 && (
                <tr><td colSpan={7} className="td-muted">
                  {conFiltros ? F.textoSinResultados(true) : 'Sin interacciones en los últimos 30 días.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        {items.length < total && (
          <div className="card-footer">
            <button className="btn btn-secondary btn-sm" disabled={cargando} onClick={() => cargar(items.length)}>
              {cargando ? <span className="spinner"/> : 'Cargar más'}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function PageCrmSeguimientos() {
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const gerencia = window.crmEsGerencia();
  // «Ver bitácora» de Cotizaciones deja el folio en sessionStorage: abre la pestaña
  // Bitácora con esa búsqueda precargada.
  const [bitacoraInicial] = crs_uS(() => {
    try {
      const v = sessionStorage.getItem('zeutica-buscar-bitacora') || '';
      sessionStorage.removeItem('zeutica-buscar-bitacora');
      return v;
    } catch { return ''; }
  });
  const [tab, setTab] = crs_uS(bitacoraInicial ? 'bitacora' : 'seguimientos');
  const [seg, setSeg] = crs_uS({
    vencidos: [], hoy: [], proximos: [], totales: { vencidos: 0, hoy: 0, proximos: 0 },
    prospectos: { vencidos: [], hoy: [], proximos: [], totales: { vencidos: 0, hoy: 0, proximos: 0 } },
  });
  const [cargando, setCargando] = crs_uS(true);
  const [error, setError] = crs_uS('');
  const [registro, setRegistro] = crs_uS(null);   // { cliente?, tipo? }
  const [fichaId, setFichaId] = crs_uS(null);
  const [prospectoInicial, setProspectoInicial] = crs_uS(null);  // ficha de prospecto a abrir (desde el calendario o una fila)
  const [editando, setEditando] = crs_uS(null);      // seguimiento en edición
  const [editandoProspecto, setEditandoProspecto] = crs_uS(null);  // seguimiento de prospecto en edición
  const [borrandoId, setBorrandoId] = crs_uS(null);  // evita doble clic mientras se elimina
  const [version, setVersion] = crs_uS(0);         // sube tras guardar para recargar pestañas
  const [vendedor, setVendedor] = crs_uS('');
  const [vendedores, setVendedores] = crs_uS([]);          // lista de gerencia (GET /crm/vendedores)
  const [vendedoresVistos, setVendedoresVistos] = crs_uS([]);  // el resto: quienes aparecen en los seguimientos
  const [qInput, setQInput] = crs_uS('');
  const [tiposSeg, setTiposSeg] = crs_uS([]);
  const [estadosSeg, setEstadosSeg] = crs_uS([]);
  const reqSegRef = crs_uR(0);
  const qSeg = crsUsarDebounce(qInput);
  const FQ = window.crmFiltros;
  const filtrosSeg = { q: qSeg, tipos: tiposSeg, estados: estadosSeg };
  const mensajeSeg = FQ.validarQ(qInput);
  const conFiltrosSeg = FQ.hayFiltros({ ...filtrosSeg, q: qInput, vendedor });
  const limpiarSeg = () => { setQInput(''); setTiposSeg([]); setEstadosSeg([]); setVendedor(''); };

  crs_uE(() => { if (gerencia) window.api.crmVendedores().then(r => setVendedores(Array.isArray(r) ? r : (r?.data || []))); }, [gerencia]);

  const cargar = crs_uC(async () => {
    if (FQ.validarQ(qSeg)) return;
    const req = ++reqSegRef.current;
    setCargando(true);
    const r = await window.api.crmSeguimientos(vendedor || undefined, FQ.armarParamsSeguimientos(filtrosSeg));
    if (req !== reqSegRef.current) return;   // respuesta vieja: otra consulta la reemplazó
    setCargando(false);
    if (r.ok) {
      setSeg(r.data); setError('');
      if (!vendedor && !conFiltrosSeg) {
        const pr = r.data.prospectos || {};
        const nombres = new Set([
          ...r.data.vencidos, ...r.data.hoy, ...r.data.proximos,
          ...(pr.vencidos || []), ...(pr.hoy || []), ...(pr.proximos || []),
        ].map(x => x.vendedor).filter(Boolean));
        setVendedoresVistos([...nombres].sort((a, b) => String(a).localeCompare(String(b))));
      }
    } else setError(r.error);
  }, [vendedor, qSeg, tiposSeg.join(','), estadosSeg.join(',')]);
  crs_uE(() => { cargar(); }, [cargar, version]);

  const abrirRegistro = (cliente, tipo, folio) => setRegistro({ cliente, tipo, folio });
  const refrescar = () => setVersion(v => v + 1);
  const abrirProspecto = (id) => { if (id) { setProspectoInicial(id); setTab('prospectos'); } };

  const marcarHechoProspecto = async (p) => {
    const quitar = (lista) => (lista || []).filter(x => x.seguimiento_id !== p.seguimiento_id);
    const grupo = p.dias_atraso > 0 ? 'vencidos' : (p.dias_atraso === 0 ? 'hoy' : 'proximos');
    setSeg(prev => {
      const pr = prev.prospectos || {};
      return {
        ...prev,
        prospectos: {
          ...pr,
          [grupo]: quitar(pr[grupo]),
          totales: { ...(pr.totales || {}), [grupo]: Math.max(((pr.totales || {})[grupo] || 0) - 1, 0) },
        },
      };
    });
    const r = await window.api.editarSeguimientoProspecto(p.prospecto_id, p.seguimiento_id, { seguimiento_cerrado: true });
    if (r.ok) toast.success('Seguimiento de prospecto cerrado', p.prospecto);
    else if (r.status === 409) { toast.warn('El prospecto ya fue convertido', 'Su historial vive ahora en el CRM'); cargar(); }
    else if (r.status === 404) { toast.error('El seguimiento ya no existe', p.prospecto); cargar(); }
    else { toast.error('No se pudo cerrar el seguimiento', r.error); cargar(); }
  };

  const marcarHecho = async (s) => {
    const quitar = (lista) => lista.filter(x => x.id !== s.id);
    setSeg(prev => ({ ...prev, vencidos: quitar(prev.vencidos), hoy: quitar(prev.hoy), proximos: quitar(prev.proximos) }));
    const r = await window.api.crmEditarInteraccion(s.id, window.crmLogica.conVersion({ seguimiento_cerrado: true }, s));
    if (r.ok) toast.success('Seguimiento cerrado', s.cliente);
    else if (r.status === 409) { toast.warn('Alguien lo modificó antes que tú', 'Se recargó la lista; revisa y vuelve a cerrarlo'); cargar(); }
    else { toast.error('No se pudo cerrar el seguimiento', r.error); cargar(); }
  };

  const eliminar = (s) => askConfirm(
    `¿Eliminar el seguimiento de ${s.cliente || `cliente #${s.cliente_id}`}? Se borra la interacción completa: también deja de contar en la bitácora y en las métricas.`,
    async () => {
      setBorrandoId(s.id);
      const r = await window.api.crmEliminarInteraccion(s.id);
      setBorrandoId(null);
      if (r.ok) toast.success('Seguimiento eliminado', s.cliente);
      else if (r.status === 404) toast.error('El seguimiento ya no existe', s.cliente);
      else toast.error('No se pudo eliminar', r.error);
      if (r.ok || r.status === 404) refrescar();
    },
  );

  const filaProps = {
    gerencia, onRegistrar: abrirRegistro, onFicha: setFichaId, onHecho: marcarHecho,
    onEditar: setEditando, onEliminar: eliminar, ocupado: borrandoId != null,
    onProspecto: abrirProspecto, onHechoProspecto: marcarHechoProspecto, onEditarProspecto: setEditandoProspecto,
  };
  const prosp = seg.prospectos || { vencidos: [], hoy: [], proximos: [], totales: {} };
  const prospTot = prosp.totales || {};
  const totVenc = (seg.totales?.vencidos || 0) + (prospTot.vencidos || 0);
  const totHoy = (seg.totales?.hoy || 0) + (prospTot.hoy || 0);
  const totProx = (seg.totales?.proximos || 0) + (prospTot.proximos || 0);

  return (
    <div className="page">
      {ConfirmModal}
      <div className="section-header">
        <div>
          <h2 className="section-title">Seguimientos del equipo</h2>
          <p className="section-subtitle">Contactos pendientes del equipo, la cartera de clientes del equipo y la bitácora de llamadas, correos, WhatsApp y reuniones. Lo que cambies de otra persona queda registrado.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select className="select" style={{ width: 160 }} value={vendedor} onChange={e => setVendedor(e.target.value)}>
            <option value="">Todos los vendedores</option>
            {(gerencia ? vendedores : vendedoresVistos).map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <button className="btn btn-primary btn-sm" onClick={() => abrirRegistro(null, '')}>
            <Icon name="plus" size={13}/> Registrar interacción
          </button>
        </div>
      </div>

      <div className="dash-kpis">
        <window.MiniStat label="Vencidos" value={totVenc} icon="alert" tone={totVenc ? 'danger' : undefined}/>
        <window.MiniStat label="Para hoy" value={totHoy} icon="clock" tone={totHoy ? 'warn' : undefined}/>
        <window.MiniStat label="Próximos 7 días" value={totProx} icon="bell"/>
      </div>

      <div className="tabs" style={{ marginTop: 16 }}>
        {[['seguimientos', 'Seguimientos'], ['prospectos', 'Prospectos'], ['cartera', 'Cartera'], ['bitacora', 'Bitácora'], ['calendario', 'Calendario']].map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => { setProspectoInicial(null); setTab(k); }}>{l}</button>
        ))}
      </div>

      {tab === 'seguimientos' && (
        <>
          <CrmBarraFiltros q={qInput} onQ={setQInput} mensaje={mensajeSeg} hayFiltros={conFiltrosSeg} onLimpiar={limpiarSeg}
            grupos={[
              { nombre: 'Tipo', valores: tiposSeg, onChange: setTiposSeg, opciones: window.crmLogica.TIPOS.map(t => ({ key: t.key, label: t.label })) },
              { nombre: 'Estado', valores: estadosSeg, onChange: setEstadosSeg, opciones: FQ.ESTADOS_SEGUIMIENTO },
            ]}/>
          {error && (
            <div className="crm-error" style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
              <span style={{ flex: 1 }}>{error}</span>
              <button className="btn btn-secondary btn-sm" onClick={() => cargar()}>Reintentar</button>
            </div>
          )}
          {cargando && !seg.vencidos.length && !seg.hoy.length && !seg.proximos.length
            && !prosp.vencidos.length && !prosp.hoy.length && !prosp.proximos.length && !error
            ? <div className="empty" style={{ padding: 40 }}><span className="spinner"/></div>
            : <>
                <CrmSeccionSeguimientos titulo="Vencidos" tono="var(--danger)" items={seg.vencidos} prospectos={prosp.vencidos} vencido vacio={conFiltrosSeg ? FQ.textoSinResultados(true) : 'Nada vencido. 👌'} {...filaProps}/>
                <CrmSeccionSeguimientos titulo="Hoy" tono="var(--warn)" items={seg.hoy} prospectos={prosp.hoy} vacio={conFiltrosSeg ? FQ.textoSinResultados(true) : 'Sin seguimientos para hoy.'} {...filaProps}/>
                <CrmSeccionSeguimientos titulo="Próximos 7 días" items={seg.proximos} prospectos={prosp.proximos} vacio={conFiltrosSeg ? FQ.textoSinResultados(true) : 'Sin seguimientos programados.'} {...filaProps}/>
              </>}
        </>
      )}
      {tab === 'prospectos' && (
        window.PageProspectos
          ? <window.PageProspectos embedded fichaInicialId={prospectoInicial} onConverted={refrescar}/>
          : <div className="empty" style={{ padding: 40 }}>Prospectos no disponible (revisa la versión del archivo).</div>
      )}
      {tab === 'cartera' && <CrmCartera vendedor={vendedor || undefined} version={version} onRegistrar={abrirRegistro} onFicha={setFichaId}/>}
      {tab === 'bitacora' && <CrmBitacoraPropia vendedor={vendedor || undefined} version={version} onFicha={setFichaId} qInicial={bitacoraInicial}/>}
      {tab === 'calendario' && (
        window.CrmCalendario
          ? <window.CrmCalendario vendedor={vendedor || undefined} version={version} onRegistrar={abrirRegistro} onFicha={setFichaId} onProspecto={abrirProspecto} onChanged={refrescar}/>
          : <div className="empty" style={{ padding: 40 }}>Calendario no disponible (revisa la versión del archivo).</div>
      )}
      {registro && (
        <window.CrmRegistroModal cliente={registro.cliente} tipo={registro.tipo}
          folioInicial={registro.folio}
          onClose={() => setRegistro(null)} onSaved={refrescar}/>
      )}
      {editando && (
        <CrmSeguimientoEditarModal seg={editando} onClose={() => setEditando(null)} onSaved={refrescar} onGone={refrescar}/>
      )}
      {editandoProspecto && (
        <CrmProspectoSeguimientoEditarModal seg={editandoProspecto} onClose={() => setEditandoProspecto(null)} onSaved={refrescar} onGone={refrescar}/>
      )}
      {fichaId && (
        <window.CrmFichaModal clienteId={fichaId} onClose={() => setFichaId(null)} onChanged={refrescar}
          onRegistrar={(c) => { setFichaId(null); abrirRegistro(c, ''); }}/>
      )}
    </div>
  );
}

window.PageCrmSeguimientos = PageCrmSeguimientos;
