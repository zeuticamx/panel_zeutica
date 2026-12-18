// Bandeja de ventas de MeLi/Amazon que no pudieron descontar inventario.
const { useState: vsd_uS, useEffect: vsd_uE } = React;

function InventarioVentasSinDescontar({ askConfirm, onAprobado }) {
  const toast = window.useToast();
  const [abierto, setAbierto] = vsd_uS(false);
  const [pestana, setPestana] = vsd_uS('pendientes');
  const [cargando, setCargando] = vsd_uS(false);
  const [error, setError] = vsd_uS(null);
  const [datos, setDatos] = vsd_uS({ total_grupos: 0, total_incidencias: 0, total_piezas: 0, grupos: [] });
  const [equivalencias, setEquivalencias] = vsd_uS([]);
  const [seleccion, setSeleccion] = vsd_uS(null);
  const [consulta, setConsulta] = vsd_uS('');
  const [productos, setProductos] = vsd_uS([]);
  const [errorProductos, setErrorProductos] = vsd_uS(null);
  const [sku, setSku] = vsd_uS('');
  const [preview, setPreview] = vsd_uS(null);
  const [errorPreview, setErrorPreview] = vsd_uS(null);
  const [guardando, setGuardando] = vsd_uS(false);
  const [editando, setEditando] = vsd_uS({});
  const [guardandoEq, setGuardandoEq] = vsd_uS(null);

  const soloLectura = window.AppShell?.nivelActual?.() === 'developer';
  const claveGrupo = g => `${g.origen}\u0000${g.codigo_origen}`;
  const campoSku = (listaId, valor, onChange, placeholder = 'Buscar SKU…') => (
    <input className="input" list={listaId} value={valor}
      placeholder={placeholder} onChange={e => onChange(e.target.value)}
      style={{ minWidth: 150 }}/>
  );

  const cargar = async () => {
    setCargando(true);
    setError(null);
    const [r, e] = await Promise.all([
      window.api.ventasSinDescontar(),
      window.api.ventasSinDescontarEquivalencias(),
    ]);
    if (!r.ok) setError(r.detalle || r.error || 'No se pudo cargar la bandeja');
    else setDatos(r.data || { total_grupos: 0, total_incidencias: 0, total_piezas: 0, grupos: [] });
    if (!e.ok) setError(prev => prev || e.detalle || e.error || 'No se pudieron cargar equivalencias');
    else setEquivalencias(Array.isArray(e.data) ? e.data : []);
    setCargando(false);
  };

  const buscarProductos = async () => {
    setErrorProductos(null);
    const r = await window.api.ventasSinDescontarProductos(consulta);
    if (!r.ok) setErrorProductos(r.detalle || r.error || 'No se pudieron cargar productos');
    else setProductos(Array.isArray(r.data) ? r.data : []);
  };

  vsd_uE(() => {
    if (!abierto) return undefined;
    cargar();
    const tecla = e => { if (e.key === 'Escape' && !guardando && !guardandoEq) setAbierto(false); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [abierto]);

  vsd_uE(() => {
    if (!abierto) return undefined;
    const t = setTimeout(buscarProductos, 250);
    return () => clearTimeout(t);
  }, [abierto, consulta]);

  const elegirGrupo = g => {
    setSeleccion(g);
    setSku('');
    setPreview(null);
    setErrorPreview(null);
    setPestana('pendientes');
  };

  const solicitarPreview = async () => {
    if (!seleccion || !sku.trim()) {
      setErrorPreview('Selecciona una venta y un SKU del catálogo.');
      return;
    }
    setGuardando(true);
    setErrorPreview(null);
    setPreview(null);
    const r = await window.api.ventasSinDescontarPreview({
      origen: seleccion.origen, codigo_origen: seleccion.codigo_origen,
      sku_destino: sku.trim(), ids: seleccion.ids,
    });
    setGuardando(false);
    if (r.ok) setPreview(r.data);
    else {
      setErrorPreview(r.detalle || r.error || 'No se pudo calcular la vista previa');
      if (r.status === 409) cargar();
    }
  };

  const aprobar = () => {
    if (!preview || soloLectura) return;
    const sinCodigo = !String(preview.codigo_origen || '').trim();
    const texto = `Se descontarán ${window.fmt.int(preview.total_a_descontar)} piezas del SKU ${preview.sku_destino}. ` +
      `Stock: ${preview.stock_actual} → ${preview.stock_resultante}. ` +
      `${preview.stock_negativo ? 'El resultado será negativo. ' : ''}` +
      `${sinCodigo ? 'No hay código externo, así que no quedará una equivalencia para futuras ventas. ' : ''}` +
      `¿Aprobar${sinCodigo ? '' : ' y guardar esta equivalencia'}?`;
    askConfirm(texto, async () => {
      setGuardando(true);
      const r = await window.api.ventasSinDescontarAprobar({
        origen: preview.origen, codigo_origen: preview.codigo_origen,
        sku_destino: preview.sku_destino, ids: seleccion.ids,
        stock_actual: preview.stock_actual,
      });
      setGuardando(false);
      if (!r.ok) {
        toast.error('No se pudo aprobar el descuento', r.detalle || r.error);
        if (r.status === 409) {
          setPreview(null);
          cargar();
        }
        return;
      }
      toast.success('Descuento aprobado', `${r.data.piezas_descontadas} piezas · ${r.data.sku_destino}`);
      setPreview(null);
      setSeleccion(null);
      onAprobado?.();
      cargar();
    });
  };

  const guardarEquivalencia = (eq) => {
    const borrador = editando[eq.id] || {};
    const payload = {
      sku_destino: String(borrador.sku_destino ?? eq.sku_destino).trim(),
      multiplicador: Number(borrador.multiplicador ?? eq.multiplicador),
    };
    if (!payload.sku_destino || !Number.isInteger(payload.multiplicador) || payload.multiplicador < 1) {
      toast.error('Revisa la equivalencia', 'Elige un SKU válido y un multiplicador entero mayor que cero.');
      return;
    }
    setGuardandoEq(eq.id);
    window.api.ventasSinDescontarEditarEquivalencia(eq.id, payload).then(r => {
      setGuardandoEq(null);
      if (!r.ok) {
        toast.error('No se pudo corregir la equivalencia', r.detalle || r.error);
        return;
      }
      toast.success('Equivalencia actualizada', `${eq.codigo_origen} → ${payload.sku_destino}`);
      setEditando(prev => { const copia = { ...prev }; delete copia[eq.id]; return copia; });
      cargar();
    });
  };

  const quitarEquivalencia = eq => askConfirm(
    `¿Desactivar la equivalencia ${eq.origen_label} “${eq.codigo_origen}” → ${eq.sku_destino}? ` +
    'Las ventas ya aprobadas no cambiarán.',
    async () => {
      setGuardandoEq(eq.id);
      const r = await window.api.ventasSinDescontarDesactivarEquivalencia(eq.id);
      setGuardandoEq(null);
      if (!r.ok) toast.error('No se pudo desactivar', r.detalle || r.error);
      else {
        toast.success('Equivalencia desactivada', eq.codigo_origen);
        cargar();
      }
    });

  const opcionesProductos = (id = 'vsd-productos') => (
    <datalist id={id}>
      {productos.map(p => <option key={p.sku} value={p.sku}>{p.nombre} · stock {p.stock_bodega}</option>)}
    </datalist>
  );

  vsd_uE(() => {
    const actualizarContador = async () => {
      const r = await window.api.ventasSinDescontar();
      if (r.ok) setDatos(r.data || { total_grupos: 0, total_incidencias: 0, total_piezas: 0, grupos: [] });
    };
    actualizarContador();
    const timer = setInterval(actualizarContador, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <button className="btn btn-secondary btn-sm" onClick={() => setAbierto(true)}
        title="Revisar ventas sin descuento de inventario">
        <Icon name="alert" size={13}/> Ventas sin descontar
        {datos.total_grupos > 0 && <span className="badge badge-warn" style={{ marginLeft: 6 }}>{datos.total_grupos}</span>}
      </button>
      {abierto && (
        <div className="modal-backdrop" onClick={() => !guardando && !guardandoEq && setAbierto(false)}
          style={{ zIndex: 1200 }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Ventas sin descontar"
            onClick={e => e.stopPropagation()} style={{ width: 'min(1100px, 96vw)', maxWidth: 'none', maxHeight: '92vh', overflow: 'auto' }}>
            <div className="card-header" style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--surface)' }}>
              <div>
                <h3 className="card-title">Ventas sin descontar</h3>
                <div className="td-muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Los códigos externos se agrupan por coincidencia exacta. La aprobación guarda la equivalencia y descuenta las piezas pendientes.
                </div>
              </div>
              <button className="btn btn-ghost btn-sm btn-icon" aria-label="Cerrar" onClick={() => setAbierto(false)}>
                <Icon name="x" size={14}/>
              </button>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="tabs">
                  <button className={`tab ${pestana === 'pendientes' ? 'active' : ''}`} onClick={() => setPestana('pendientes')}>
                    Pendientes · {datos.total_grupos}
                  </button>
                  <button className={`tab ${pestana === 'equivalencias' ? 'active' : ''}`} onClick={() => setPestana('equivalencias')}>
                    Equivalencias · {equivalencias.length}
                  </button>
                </div>
                <button className="btn btn-ghost btn-sm" disabled={cargando} onClick={cargar}>
                  <Icon name="refresh" size={13}/> Actualizar
                </button>
                <div className="input-group" style={{ marginLeft: 'auto', maxWidth: 300 }}>
                  <span className="input-group-icon"><Icon name="search" size={13}/></span>
                  <input className="input" placeholder="Buscar SKU o producto…" value={consulta}
                    onChange={e => setConsulta(e.target.value)}/>
                </div>
              </div>
              {error && <div className="alert alert-danger" role="alert">{error} <button className="btn btn-secondary btn-sm" onClick={cargar}>Reintentar</button></div>}
              {errorProductos && <div className="alert alert-danger">{errorProductos}</div>}

              {pestana === 'pendientes' ? (
                <>
                  <div className="td-muted" style={{ fontSize: 13 }}>
                    {datos.total_incidencias} líneas · {window.fmt.int(datos.total_piezas)} piezas pendientes.
                    {soloLectura && ' Tu cuenta puede consultar y previsualizar; no puede aprobar descuentos.'}
                  </div>
                  {cargando ? <div className="empty"><span className="spinner"/></div> :
                    datos.grupos.length === 0 ? <div className="empty">No hay ventas pendientes de ligar a un SKU.</div> :
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, .85fr) minmax(0, 1.4fr)', gap: 14 }}>
                      <div style={{ display: 'grid', alignContent: 'start', gap: 6, maxHeight: 520, overflow: 'auto' }}>
                        {datos.grupos.map(g => (
                          <button key={claveGrupo(g)} className={`btn ${seleccion && claveGrupo(seleccion) === claveGrupo(g) ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => elegirGrupo(g)} style={{ textAlign: 'left', display: 'grid', gap: 4, whiteSpace: 'normal' }}>
                            <strong>{g.origen_label} · <span className="mono">{g.codigo_origen || '(sin código)'}</span></strong>
                            <span style={{ fontSize: 12 }}>{g.titulo || 'Sin descripción'} · {g.incidencias} línea(s) · {window.fmt.int(g.piezas)} pzas</span>
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'grid', alignContent: 'start', gap: 12, minWidth: 0 }}>
                        {!seleccion ? <div className="empty">Selecciona un código externo para revisar sus ventas.</div> : (
                          <>
                            <div className="card" style={{ padding: 12 }}>
                              <div><strong>{seleccion.origen_label}</strong> · Código original: <span className="mono">{seleccion.codigo_origen || '(sin código)'}</span></div>
                              <div className="td-muted" style={{ fontSize: 12, marginTop: 4 }}>
                                {seleccion.incidencias} línea(s) · {window.fmt.int(seleccion.piezas)} piezas · multiplicador observado ×{seleccion.multiplicador}
                              </div>
                              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                                <input className="input" list="vsd-productos" value={sku} placeholder="Busca y elige un SKU"
                                  onChange={e => { setSku(e.target.value); setPreview(null); }}/>
                                {opcionesProductos()}
                                <button className="btn btn-primary" disabled={guardando || !sku.trim()} onClick={solicitarPreview}>
                                  {guardando ? <span className="spinner"/> : 'Previsualizar'}
                                </button>
                              </div>
                            </div>
                            {errorPreview && <div className="alert alert-danger">{errorPreview}</div>}
                            {preview && (
                              <div className="card" style={{ padding: 12, display: 'grid', gap: 10 }}>
                                <div>
                                  <strong>SKU destino: {preview.sku_destino} · {preview.producto_nombre}</strong>
                                  <div className="td-muted" style={{ marginTop: 4 }}>
                                    Stock bodega: <span className="mono">{preview.stock_actual} → {preview.stock_resultante}</span>
                                    {' · '}Descuento: −{window.fmt.int(preview.total_a_descontar)} pzas
                                  </div>
                                  {preview.stock_negativo && <div style={{ color: 'var(--danger)', fontWeight: 600, marginTop: 6 }}>
                                    El stock quedará negativo. Revisa que el SKU sea correcto antes de aprobar.
                                  </div>}
                                </div>
                                {preview.codigo_origen ? null : <div className="alert alert-warning">
                                  Esta venta llegó sin código externo. La aprobación será solo para estas partidas; las ventas futuras sin código seguirán requiriendo revisión.
                                </div>}
                                {preview.avisos?.map((a, i) => <div className="alert alert-warning" key={i}>{a}</div>)}
                                <div className="table-wrap" style={{ maxHeight: 230 }}>
                                  <table className="table">
                                    <thead><tr><th>Venta</th><th>Fecha</th><th>Producto</th><th>Acción</th><th className="td-right">Piezas</th></tr></thead>
                                    <tbody>{preview.lineas.map(l => (
                                      <tr key={l.id}>
                                        <td className="mono">{l.id_venta}</td><td>{l.fecha_venta || '—'}</td>
                                        <td>{l.producto || '—'}{l.historica ? ' · histórica' : ''}</td>
                                        <td>{l.accion === 'fusionar' ? 'Fusionar' : l.accion === 'ya_es_sku' ? 'Ya coincide' : 'Reasignar'}</td>
                                        <td className="td-right mono">{window.fmt.int(l.piezas_a_descontar)}</td>
                                      </tr>
                                    ))}</tbody>
                                  </table>
                                </div>
                                {!soloLectura && <button className="btn btn-primary" disabled={guardando} onClick={aprobar}>
                                  {guardando ? <span className="spinner"/> : (preview.codigo_origen ? 'Aprobar descuento y guardar equivalencia' : 'Aprobar descuento')}
                                </button>}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  }
                </>
              ) : (
                <div className="table-wrap">
                  {cargando ? <div className="empty"><span className="spinner"/></div> :
                    equivalencias.length === 0 ? <div className="empty">No hay equivalencias activas.</div> :
                    <table className="table">
                      <thead><tr><th>Plataforma</th><th>Código externo</th><th>SKU</th><th>Multiplicador</th><th>Actualizado por</th><th></th></tr></thead>
                      <tbody>{equivalencias.map(eq => {
                        const borrador = editando[eq.id] || {};
                        return <tr key={eq.id}>
                          <td>{eq.origen_label}</td>
                          <td className="mono">{eq.codigo_origen}</td>
                          <td>{soloLectura ? eq.sku_destino : campoSku(`vsd-eq-${eq.id}`, borrador.sku_destino ?? eq.sku_destino,
                            v => setEditando(prev => ({ ...prev, [eq.id]: { ...prev[eq.id], sku_destino: v } })))}
                            {opcionesProductos(`vsd-eq-${eq.id}`)}
                          </td>
                          <td>{soloLectura ? `×${eq.multiplicador}` : <input className="input" type="number" min="1" step="1" style={{ width: 90 }}
                            value={borrador.multiplicador ?? eq.multiplicador}
                            onChange={e => setEditando(prev => ({ ...prev, [eq.id]: { ...prev[eq.id], multiplicador: e.target.value } }))}/>}</td>
                          <td>{eq.actualizado_por || eq.creado_por || '—'}</td>
                          <td className="td-right" style={{ whiteSpace: 'nowrap' }}>
                            {!soloLectura && <>
                              <button className="btn btn-secondary btn-sm" disabled={guardandoEq === eq.id} onClick={() => guardarEquivalencia(eq)}>Guardar</button>{' '}
                              <button className="btn btn-ghost btn-sm" disabled={guardandoEq === eq.id} onClick={() => quitarEquivalencia(eq)}>Desactivar</button>
                            </>}
                          </td>
                        </tr>;
                      })}</tbody>
                    </table>
                  }
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

window.InventarioVentasSinDescontar = InventarioVentasSinDescontar;
