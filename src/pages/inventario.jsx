// ===== Zeutica — Inventario =====
const { useState: inv_uS, useEffect: inv_uE, useMemo: inv_uM } = React;

function exportarInventarioCSV(productos, verCosto = false) {
  // Sin permiso de costo, la columna ni siquiera viaja en el archivo.
  const headers = ['SKU','Nombre','Categoría','Ubicación','Stock Bodega','Stock FBA','Stock Clean','Stock Mínimo', ...(verCosto ? ['Costo Total'] : []), 'Precio A','Precio B','Precio C'];
  const rows = productos.map(p => [
    p.sku, p.nombre, p.categoria, p.ubicacion ?? '',
    p.stock_bodega, p.stock_fba ?? '', p.stock_clean ?? '',
    p.stock_minimo, ...(verCosto ? [p.costo_total ?? ''] : []), p.precio, p.precio_2 ?? '', p.precio_3 ?? ''
  ]);
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inventario_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// SKUs eliminados (borrado lógico) con opción de restaurar; solo se monta para gerencia.
function InventarioEliminados({ askConfirm, onRestaurado }) {
  const toast = window.useToast();
  const [loading, setLoading] = inv_uS(true);
  const [error, setError] = inv_uS(null);
  const [lista, setLista] = inv_uS([]);
  const [restaurando, setRestaurando] = inv_uS(null);

  const cargar = async () => {
    setLoading(true);
    setError(null);
    const r = await window.api.productosEliminados();
    if (r.ok === false) setError(r.detalle || r.error || 'No se pudo cargar'); else setLista(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  inv_uE(() => { cargar(); }, []);

  const restaurar = (p) => askConfirm(window.inventarioLogica.mensajeConfirmarRestaurar(p), async () => {
    setRestaurando(p.sku);
    const r = await window.api.restaurarProducto(p.sku);
    setRestaurando(null);
    if (r.ok) {
      toast.success('Producto restaurado', p.sku);
      setLista(prev => prev.filter(x => x.sku !== p.sku));
      onRestaurado?.();
    } else {
      toast.error(`No se pudo restaurar ${p.sku}`, r.detalle || r.error);
      if (r.status === 404) cargar();
    }
  });

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-header">
        <h3 className="card-title">Productos eliminados</h3>
        <span className="badge">{lista.length}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>SKU</th><th>Producto</th><th>Categoría</th><th>Eliminado por</th><th>Fecha</th><th></th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}><span className="spinner"/></td></tr>
            ) : error ? (
              <tr><td colSpan={6} className="empty">{error} <button className="btn btn-secondary btn-sm" onClick={cargar}>Reintentar</button></td></tr>
            ) : lista.length === 0 ? (
              <tr><td colSpan={6} className="empty">No hay productos eliminados</td></tr>
            ) : lista.map(p => (
              <tr key={p.sku}>
                <td className="mono" style={{ fontSize: 12 }}>{p.sku}</td>
                <td>{p.nombre}</td>
                <td><span className="badge">{p.categoria}</span></td>
                <td className="td-muted">{p.eliminado_por || '—'}</td>
                <td className="td-muted mono">{p.fecha_eliminado ? String(p.fecha_eliminado).replace('T', ' ').slice(0, 16) : '—'}</td>
                <td className="td-right">
                  <button className="btn btn-secondary btn-sm" disabled={restaurando === p.sku} onClick={() => restaurar(p)}>
                    <Icon name="refresh" size={13}/> Restaurar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Opciones de la hoja de inventario físico (PDF con casillas). Usa los filtros en pantalla.
function InventarioHojaModal({ filtrados, q, cat, stockFilter, onClose }) {
  const toast = window.useToast();
  const [agrupar, setAgrupar] = inv_uS('sku');
  const [ciego, setCiego] = inv_uS(false);
  const [generando, setGenerando] = inv_uS(false);
  const [error, setError] = inv_uS(null);
  const filtros = window.hojaInventario.describirFiltros({ q, cat, stockFilter });

  inv_uE(() => {
    const alTeclear = (e) => { if (e.key === 'Escape' && !generando) onClose(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [generando]);

  const generar = async () => {
    setGenerando(true);
    setError(null);
    const r = await window.api.inventarioHojaPdf(
      window.hojaInventario.armarPeticion({ filtrados, q, cat, stockFilter, agrupar, ciego }));
    setGenerando(false);
    if (!r.ok) { setError(r.detalle || r.error || 'No se pudo generar el PDF'); return; }
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = r.nombre || 'inventario-fisico.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast.success('Hoja de inventario generada', a.download);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={() => { if (!generando) onClose(); }}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="card-header">
          <h3 className="card-title">Hoja de inventario (PDF)</h3>
          <button className="btn btn-ghost btn-sm btn-icon" disabled={generando} onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div className="card-body" style={{ display: 'grid', gap: 14 }}>
          <p className="td-muted" style={{ fontSize: 13 }}>
            {filtros ? `${filtrados.length} productos · ${filtros}` : 'Todo el inventario'}. Solo stock de bodega.
          </p>
          <div className="field">
            <label className="field-label">Agrupar</label>
            <select className="select" value={agrupar} disabled={generando} onChange={e => setAgrupar(e.target.value)}>
              <option value="sku">Por SKU (cada producto con sus ubicaciones)</option>
              <option value="ubicacion">Por ubicación (recorrido de bodega)</option>
            </select>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <input type="checkbox" checked={ciego} disabled={generando} onChange={e => setCiego(e.target.checked)}/>
            Conteo ciego (ocultar las cantidades del sistema)
          </label>
          {error && <div role="alert" style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>}
        </div>
        <div className="card-footer">
          <button className="btn btn-ghost btn-sm" disabled={generando} onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary btn-sm" disabled={generando} onClick={generar}>
            {generando ? <span className="spinner"/> : (error ? 'Reintentar' : 'Descargar PDF')}
          </button>
        </div>
      </div>
    </div>
  );
}

function PageInventario({ user }) {
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const [loading, setLoading] = inv_uS(true);
  const [productos, setProductos] = inv_uS([]);
  const [q, setQ] = inv_uS('');
  const [cat, setCat] = inv_uS('Todas');
  const [stockFilter, setStockFilter] = inv_uS('todos');
  const [showNew, setShowNew] = inv_uS(false);
  const [newProd, setNewProd] = inv_uS({ sku: '', nombre: '', categoria: '', medida: '', ubicacion: '', stock_minimo: 0, stock_bodega: 0, stock_fba: 0, stock_clean: 0, stock_total: 0, numero_referencia: 0, costo_total: 0, precio: 0, precio_2: 0, precio_3: 0, precio_amazon: 0, precio_clean: 0 });
  const [newSaving, setNewSaving] = inv_uS(false);
  const [editProduct, setEditProduct] = inv_uS(null);
  const [editSaving, setEditSaving] = inv_uS(false);
  const [eliminando, setEliminando] = inv_uS(null);
  const [expandedSkus, setExpandedSkus] = inv_uS({});
  const [ubicCache, setUbicCache] = inv_uS({});
  const [vista, setVista] = inv_uS('inventario');
  const [showHoja, setShowHoja] = inv_uS(false);
  const [subiendoStock, setSubiendoStock] = inv_uS(false);
  const [stockSubidoHoy, setStockSubidoHoy] = inv_uS(false);

  const revisarStockHoy = async () => {
    const hoyMx = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
    try {
      const s = await window.api.estadoJobMeliStock();
      const u = s.data?.ultimo || s.ultimo;
      setStockSubidoHoy(!!u && u.estado === 'ok' && !u.dry_run
        && typeof u.fin === 'string' && u.fin.slice(0, 10) === hoyMx);
    } catch {}
  };

  inv_uE(() => {
    revisarStockHoy();
    const alAvisar = (e) => { if (e.detail?.job === 'meli-stock') revisarStockHoy(); };
    window.addEventListener('zeutica-job', alAvisar);
    return () => window.removeEventListener('zeutica-job', alAvisar);
  }, []);

  const publicarStock = async () => {
    setSubiendoStock(true);
    const espera = (ms) => new Promise(res => setTimeout(res, ms));
    try {
      const r = await window.api.publicarStockMeli();
      if (!r.ok) {
        if (String(r.error || '').includes('ya en curso') || r.status === 409) {
          toast.warn('Stock MeLi ya en curso', 'Espera a que termine');
        } else {
          toast.error('No se pudo publicar stock', r.error);
        }
        return;
      }
      for (let i = 0; i < 120; i++) {
        await espera(5000);
        const s = await window.api.estadoJobMeliStock();
        const u = s.data?.ultimo || s.ultimo;
        if (!s.ok || !u) continue;
        if (u.estado && u.estado !== 'running') {
          const st = u.stats || {};
          if (u.estado === 'ok' || u.estado === 'ok_con_errores') {
            toast.success('Stock MeLi publicado', `${st.exitosos ?? 0} actualizados · ${st.errores ?? 0} errores · ${st.sin_match ?? 0} sin match`);
            revisarStockHoy();
          } else {
            toast.error('Stock MeLi falló', u.error || 'Revisa el status');
          }
          return;
        }
      }
      toast.warn('Stock MeLi sigue en curso', 'El resultado llega por notificaciones');
    } catch (e) {
      toast.error('No se pudo publicar stock', String(e?.message || e));
    } finally {
      setSubiendoStock(false);
    }
  };

  const recargarProductos = async () => {
    setLoading(true);
    const data = await window.api.productos();
    setProductos(Array.isArray(data) ? data : []);
    setLoading(false);
  };
  inv_uE(() => { recargarProductos(); }, []);

  // Borrado lógico (solo gerencia). El backend vuelve a validar inventario, embarques y compras
  // pendientes: ante 404/409 se avisa y se recarga la tabla porque la fila ya cambió.
  const eliminarProducto = (p) => {
    const regla = window.inventarioLogica.puedeEliminar(p);
    if (!regla.ok) { toast.error('No se puede eliminar', regla.motivo); return; }
    askConfirm(window.inventarioLogica.mensajeConfirmarEliminar(p), async () => {
      setEliminando(p.sku);
      const r = await window.api.eliminarProducto(p.sku);
      setEliminando(null);
      if (r.ok) {
        toast.success('Producto eliminado', p.sku);
        setProductos(prev => prev.filter(x => x.sku !== p.sku));
        setExpandedSkus(prev => { const { [p.sku]: _, ...resto } = prev; return resto; });
      } else {
        toast.error(`No se pudo eliminar ${p.sku}`, r.detalle || r.error);
        if (r.status === 404 || r.status === 409) recargarProductos();
      }
    });
  };

  const cats = inv_uM(() => ['Todas', ...Array.from(new Set(productos.map(p => p.categoria)))], [productos]);

  const filtered = inv_uM(() => productos.filter(p => {
    if (cat !== 'Todas' && p.categoria !== cat) return false;
    if (stockFilter === 'bajo' && p.stock_bodega >= p.stock_minimo) return false;
    if (stockFilter === 'critico' && p.stock_bodega >= p.stock_minimo * 0.3) return false;
    if (q && !`${p.sku} ${p.nombre} ${p.categoria}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [productos, q, cat, stockFilter]);

  // Costo: solo gerencia y developer (el backend manda costo_total en null al resto).
  const verCosto = window.inventarioLogica.puedeVerCosto(window.AppShell.nivelActual());

  const stats = inv_uM(() => {
    const total = productos.length;
    const bajo = productos.filter(p => p.stock_bodega < p.stock_minimo).length;
    const critico = productos.filter(p => p.stock_bodega < p.stock_minimo * 0.3).length;
    const valor = productos.reduce((s, p) => s + (p.stock_bodega * p.costo_total), 0);
    return { total, bajo, critico, valor };
  }, [productos]);

  function toggleExpand(sku) {
    setExpandedSkus(prev => ({ ...prev, [sku]: !prev[sku] }));
    setUbicCache(prev => {
      if (prev[sku] !== undefined) return prev;
      window.api.ubicacionesSku(sku).then(r => {
        setUbicCache(c => ({ ...c, [sku]: { loading: false, data: r.ok ? r.data : null, error: r.ok ? null : r.error } }));
      });
      return { ...prev, [sku]: { loading: true, data: null, error: null } };
    });
  }

  return (
    <div className="page">
      {ConfirmModal}
      <div className="section-header">
        <div>
          <h2 className="section-title">Inventario</h2>
          <p className="section-subtitle">Gestiona productos, niveles de stock y precios.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" disabled={subiendoStock || stockSubidoHoy} title={stockSubidoHoy ? 'Ya se publicó hoy' : 'Publicar stock a MeLi'} onClick={publicarStock}>
            <Icon name="refresh" size={13}/> {subiendoStock ? 'Publicando...' : (stockSubidoHoy ? 'Stock MeLi al día' : 'Stock Meli')}
          </button>
          <InventarioVentasSinDescontar askConfirm={askConfirm} onAprobado={recargarProductos}/>
          <button className={`btn btn-sm ${vista === 'movimientos' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setVista(v => v === 'movimientos' ? 'inventario' : 'movimientos')}>
            <Icon name="clock" size={13}/> Movimientos
          </button>
          {window.AppShell.GERENCIA_USERS?.includes(user) && (
            <button className={`btn btn-sm ${vista === 'eliminados' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setVista(v => v === 'eliminados' ? 'inventario' : 'eliminados')}>
              <Icon name="trash" size={13}/> Eliminados
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => exportarInventarioCSV(filtered, verCosto)}><Icon name="download" size={13}/> Exportar</button>
          {vista === 'inventario' && (
            <button className="btn btn-secondary btn-sm" disabled={loading || filtered.length === 0}
              title={filtered.length === 0 ? 'No hay productos con estos filtros' : 'PDF con casillas para contar a mano'}
              onClick={() => setShowHoja(true)}>
              <Icon name="ok" size={13}/> Hoja de inventario (PDF)
            </button>
          )}
          {window.AppShell.GERENCIA_USERS?.includes(user) && <button className="btn btn-primary btn-sm" onClick={() => setShowNew(true)}><Icon name="plus" size={13}/> Nuevo producto</button>}
        </div>
      </div>

      {vista === 'movimientos' ? (
        <window.PageMovimientosInventario user={user} />
      ) : vista === 'eliminados' ? (
        <InventarioEliminados askConfirm={askConfirm} onRestaurado={recargarProductos} />
      ) : (
      <>
      <div className="dash-kpis" style={{ gridTemplateColumns: `repeat(${verCosto ? 4 : 3}, 1fr)` }}>
        <MiniStat label="SKUs totales" value={window.fmt.int(stats.total)} icon="box"/>
        <MiniStat label="Stock bajo" value={stats.bajo} icon="alert" tone="warn"/>
        <MiniStat label="Stock crítico" value={stats.critico} icon="alert" tone="danger"/>
        {verCosto && <MiniStat label="Valor en bodega" value={window.fmt.mxn(stats.valor)} icon="wallet"/>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, flex: 1, flexWrap: 'wrap' }}>
            <div className="input-group" style={{ flex: 1, maxWidth: 320 }}>
              <span className="input-group-icon"><Icon name="search" size={14}/></span>
              <input className="input" placeholder="Buscar por SKU, nombre..." value={q} onChange={e => setQ(e.target.value)}/>
            </div>
            <select className="select" style={{ width: 160 }} value={cat} onChange={e => setCat(e.target.value)}>
              {cats.map(c => <option key={c}>{c}</option>)}
            </select>
            <div className="tabs">
              <button className={`tab ${stockFilter === 'todos' ? 'active' : ''}`} onClick={() => setStockFilter('todos')}>Todos</button>
              <button className={`tab ${stockFilter === 'bajo' ? 'active' : ''}`} onClick={() => setStockFilter('bajo')}>Bajo</button>
              <button className={`tab ${stockFilter === 'critico' ? 'active' : ''}`} onClick={() => setStockFilter('critico')}>Crítico</button>
            </div>
          </div>
          <span className="badge">{filtered.length} productos</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <th>SKU</th><th>Producto</th><th>Categoría</th>
              <th className="td-right">Stock</th><th className="td-right">Stock FBA</th><th className="td-right">Stock Clean</th><th className="td-right">Stock Total</th><th className="td-right">Mínimo</th>
              {verCosto && <th className="td-right">Costo</th>}<th className="td-right">Precio</th><th className="td-right">Precio B</th><th className="td-right">Precio C</th><th></th>
            </tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={verCosto ? 13 : 12} style={{ textAlign: 'center', padding: 40 }}><span className="spinner"/></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={verCosto ? 13 : 12} className="empty">Sin resultados</td></tr>
              ) : filtered.map(p => {
                const ratio = p.stock_bodega / p.stock_minimo;
                const tone = ratio < 0.3 ? 'danger' : ratio < 1 ? 'warn' : 'success';
                const isExpanded = !!expandedSkus[p.sku];
                return (
                  <React.Fragment key={p.sku}>
                    <tr>
                      <td className="mono" style={{ fontSize: 12 }}>{p.sku}</td>
                      <td>{p.nombre}</td>
                      <td><span className="badge">{p.categoria}</span></td>
                      <td className="td-right mono"><span className={`badge badge-${tone}`}><span className="badge-dot"/>{p.stock_bodega}</span></td>                      
                      <td className="td-right td-muted mono">{p.stock_fba ?? '—'}</td>
                      <td className="td-right td-muted mono">{p.stock_clean ?? '—'}</td>
                      <td className="td-right td-muted mono">{p.stock_total ?? '—'}</td>
                      <td className="td-right td-muted mono">{p.stock_minimo}</td>
                      {verCosto && <td className="td-right mono">{p.costo_total == null ? '—' : window.fmt.mxn(p.costo_total)}</td>}
                      <td className="td-right mono" style={{ fontWeight: 500 }}>{window.fmt.mxn(p.precio)}</td>
                      <td className="td-right mono" style={{ fontWeight: 500 }}>{window.fmt.mxn(p.precio_2)}</td>
                      <td className="td-right mono" style={{ fontWeight: 500 }}>{window.fmt.mxn(p.precio_3)}</td>
                      <td className="td-right" style={{ whiteSpace: 'nowrap' }}>
                        <button className="btn btn-ghost btn-sm btn-icon" title="Ver ubicaciones" onClick={() => toggleExpand(p.sku)}>
                          <Icon name={isExpanded ? 'chevUp' : 'chevDown'} size={13}/>
                        </button>
                        {window.AppShell.GERENCIA_USERS.includes(user) && (
                          <button className="btn btn-ghost btn-sm btn-icon" title="Editar" onClick={() => setEditProduct({ ...p })}><Icon name="edit" size={13}/></button>
                        )}
                        {window.AppShell.GERENCIA_USERS.includes(user) && (() => {
                          const regla = window.inventarioLogica.puedeEliminar(p);
                          return (
                            <button className="btn btn-ghost btn-sm btn-icon" title={regla.ok ? 'Eliminar' : regla.motivo}
                              disabled={!regla.ok || eliminando === p.sku} onClick={() => eliminarProducto(p)}>
                              <Icon name="trash" size={13}/>
                            </button>
                          );
                        })()}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={verCosto ? 13 : 12} className="expanded-cell">
                          <UbicPanel cache={ubicCache[p.sku]} sku={p.sku} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showHoja && (
        <InventarioHojaModal filtrados={filtered} q={q} cat={cat} stockFilter={stockFilter} onClose={() => setShowHoja(false)}/>
      )}

      {editProduct && (
        <div className="modal-backdrop" onClick={() => setEditProduct(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">Editar producto — <span className="mono" style={{ fontSize: 13 }}>{editProduct.sku}</span></h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditProduct(null)}><Icon name="x" size={14}/></button>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">SKU</label><input className="input" value={editProduct.sku} onChange={e => setEditProduct(p => ({ ...p, sku: e.target.value }))}/></div>
                <div className="field"><label className="field-label">Categoría</label><input className="input" value={editProduct.categoria} onChange={e => setEditProduct(p => ({ ...p, categoria: e.target.value }))}/></div>
              </div>
              <div className="field"><label className="field-label">Nombre</label><input className="input" value={editProduct.nombre} onChange={e => setEditProduct(p => ({ ...p, nombre: e.target.value }))}/></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">Medida</label><input className="input" value={editProduct.medida || ''} onChange={e => setEditProduct(p => ({ ...p, medida: e.target.value }))}/></div>
                <div className="field"><label className="field-label">Ubicación</label><input className="input" value={editProduct.ubicacion || ''} onChange={e => setEditProduct(p => ({ ...p, ubicacion: e.target.value }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Núm. referencia</label><input className="input" type="number" value={editProduct.numero_referencia || 0} onChange={e => setEditProduct(p => ({ ...p, numero_referencia: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock mín.</label><input className="input" type="number" value={editProduct.stock_minimo} onChange={e => setEditProduct(p => ({ ...p, stock_minimo: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Costo total</label><input className="input" type="number" value={editProduct.costo_total} onChange={e => setEditProduct(p => ({ ...p, costo_total: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Stock bodega</label><input className="input" type="number" value={editProduct.stock_bodega || 0} onChange={e => setEditProduct(p => ({ ...p, stock_bodega: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock FBA</label><input className="input" type="number" value={editProduct.stock_fba || 0} onChange={e => setEditProduct(p => ({ ...p, stock_fba: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock Clean</label><input className="input" type="number" value={editProduct.stock_clean || 0} onChange={e => setEditProduct(p => ({ ...p, stock_clean: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock Total</label><input className="input" type="number" value={editProduct.stock_total || 0} onChange={e => setEditProduct(p => ({ ...p, stock_total: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Precio A</label><input className="input" type="number" value={editProduct.precio} onChange={e => setEditProduct(p => ({ ...p, precio: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio B</label><input className="input" type="number" value={editProduct.precio_2 || 0} onChange={e => setEditProduct(p => ({ ...p, precio_2: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio C</label><input className="input" type="number" value={editProduct.precio_3 || 0} onChange={e => setEditProduct(p => ({ ...p, precio_3: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">Precio Amazon</label><input className="input" type="number" value={editProduct.precio_amazon || 0} onChange={e => setEditProduct(p => ({ ...p, precio_amazon: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio Clean</label><input className="input" type="number" value={editProduct.precio_clean || 0} onChange={e => setEditProduct(p => ({ ...p, precio_clean: Number(e.target.value) }))}/></div>
              </div>
            </div>
            <div className="card-footer">
              <button className="btn btn-ghost btn-sm" onClick={() => setEditProduct(null)}>Cancelar</button>
              <button className="btn btn-primary btn-sm" disabled={editSaving} onClick={() => askConfirm(`¿Guardar cambios en ${editProduct.nombre}?`, async () => {
                setEditSaving(true);
                const payload = {
                  sku: editProduct.sku,
                  nombre: editProduct.nombre,
                  categoria: editProduct.categoria,
                  medida: editProduct.medida || '',
                  ubicacion: editProduct.ubicacion || '',
                  stock_minimo: editProduct.stock_minimo,
                  stock_bodega: editProduct.stock_bodega || 0,                  
                  stock_fba: editProduct.stock_fba || 0,
                  stock_clean: editProduct.stock_clean || 0,                  
                  numero_referencia: editProduct.numero_referencia || 0,
                  costo_total: editProduct.costo_total,
                  precio: editProduct.precio,
                  precio_2: editProduct.precio_2 || 0,
                  precio_3: editProduct.precio_3 || 0,
                  precio_amazon: editProduct.precio_amazon || 0,
                  precio_clean: editProduct.precio_clean || 0,
                };
                const r = await window.api.editarProducto({ usuario: user, productos: [payload] });
                setEditSaving(false);
                if (r.ok) {
                  setProductos(prev => prev.map(p => p.sku === payload.sku ? { ...p, ...payload } : p));
                  toast.success('Producto actualizado', payload.nombre);
                  window.fireConfetti();
                  setEditProduct(null);
                } else {
                  toast.error('Error al guardar', r.error);
                }
              })}>{editSaving ? <span className="spinner"/> : 'Guardar cambios'}</button>
            </div>
          </div>
        </div>
      )}

      {showNew && (
        <div className="modal-backdrop" onClick={() => { setShowNew(false); setNewProd({ sku: '', nombre: '', categoria: '', medida: '', ubicacion: '', stock_minimo: 0, stock_bodega: 0, stock_fba: 0, stock_clean: 0, stock_total: 0, numero_referencia: 0, costo_total: 0, precio: 0, precio_2: 0, precio_3: 0, precio_amazon: 0, precio_clean: 0 }); }}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">Nuevo producto</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowNew(false)}><Icon name="x" size={14}/></button>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">SKU</label><input className="input" placeholder="COFPLI-001" value={newProd.sku} onChange={e => setNewProd(p => ({ ...p, sku: e.target.value }))}/></div>
                <div className="field"><label className="field-label">Categoría</label><input className="input" placeholder="COFIA" value={newProd.categoria} onChange={e => setNewProd(p => ({ ...p, categoria: e.target.value }))}/></div>
              </div>
              <div className="field"><label className="field-label">Nombre</label><input className="input" placeholder="Producto..." value={newProd.nombre} onChange={e => setNewProd(p => ({ ...p, nombre: e.target.value }))}/></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">Medida</label><input className="input" placeholder="PZA" value={newProd.medida} onChange={e => setNewProd(p => ({ ...p, medida: e.target.value }))}/></div>
                <div className="field"><label className="field-label">Ubicación</label><input className="input" placeholder="CEDIS-A1" value={newProd.ubicacion} onChange={e => setNewProd(p => ({ ...p, ubicacion: e.target.value }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Núm. referencia</label><input className="input" type="number" value={newProd.numero_referencia} onChange={e => setNewProd(p => ({ ...p, numero_referencia: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock mín.</label><input className="input" type="number" value={newProd.stock_minimo} onChange={e => setNewProd(p => ({ ...p, stock_minimo: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Costo total</label><input className="input" type="number" value={newProd.costo_total} onChange={e => setNewProd(p => ({ ...p, costo_total: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Stock bodega</label><input className="input" type="number" value={newProd.stock_bodega} onChange={e => setNewProd(p => ({ ...p, stock_bodega: Number(e.target.value) }))}/></div>                                
                <div className="field"><label className="field-label">Stock FBA</label><input className="input" type="number" value={newProd.stock_fba} onChange={e => setNewProd(p => ({ ...p, stock_fba: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock Clean</label><input className="input" type="number" value={newProd.stock_clean} onChange={e => setNewProd(p => ({ ...p, stock_clean: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Stock Total</label><input className="input" type="number" value={newProd.stock_total} onChange={e => setNewProd(p => ({ ...p, stock_total: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div className="field"><label className="field-label">Precio A</label><input className="input" type="number" value={newProd.precio} onChange={e => setNewProd(p => ({ ...p, precio: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio B</label><input className="input" type="number" value={newProd.precio_2} onChange={e => setNewProd(p => ({ ...p, precio_2: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio C</label><input className="input" type="number" value={newProd.precio_3} onChange={e => setNewProd(p => ({ ...p, precio_3: Number(e.target.value) }))}/></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label className="field-label">Precio Amazon</label><input className="input" type="number" value={newProd.precio_amazon} onChange={e => setNewProd(p => ({ ...p, precio_amazon: Number(e.target.value) }))}/></div>
                <div className="field"><label className="field-label">Precio Clean</label><input className="input" type="number" value={newProd.precio_clean} onChange={e => setNewProd(p => ({ ...p, precio_clean: Number(e.target.value) }))}/></div>
              </div>
            </div>
            <div className="card-footer">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowNew(false)}>Cancelar</button>
              <button className="btn btn-primary btn-sm" disabled={newSaving} onClick={() => askConfirm('¿Crear este nuevo producto en el inventario?', async () => {
                setNewSaving(true);
                const r = await window.api.crearProducto({ usuario: user, ...newProd });
                setNewSaving(false);
                if (r.ok) {
                  setProductos(prev => [...prev, { ...newProd, ...(r.data || {}) }]);
                  toast.success('Producto creado', newProd.nombre);
                  window.fireConfetti();
                  setShowNew(false);
                  setNewProd({ sku: '', nombre: '', categoria: '', medida: '', ubicacion: '', stock_minimo: 0, stock_bodega: 0, stock_fba: 0, stock_clean: 0, stock_total: 0, numero_referencia: 0, costo_total: 0, precio: 0, precio_2: 0, precio_3: 0, precio_amazon: 0, precio_clean: 0 });
                } else {
                  toast.error('Error al crear', r.error);
                }
              })}>{newSaving ? <span className="spinner"/> : 'Crear producto'}</button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}

function UbicPanel({ cache, sku }) {
  if (!cache || cache.loading) return <div style={{ padding: '12px 16px' }}><span className="spinner"/></div>;
  if (cache.error) return <div style={{ padding: '12px 16px', color: 'var(--danger)', fontSize: 13 }}>{cache.error}</div>;
  const d = cache.data;
  const items = Array.isArray(d) ? d : (d && typeof d === 'object') ? [d] : [];
  if (items.length === 0) return (
    <div style={{ padding: '12px 16px', color: 'var(--muted)', fontSize: 13 }}>
      Sin ubicaciones registradas para <span className="mono">{sku}</span>.
    </div>
  );
  return (
    <div className="ubic-panel-wrapper" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {items.map((item, i) => (
        <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 14px', display: 'flex', gap: 20, alignItems: 'flex-start' }}>
          {Object.entries(item).map(([k, v]) => (
            <div key={k} style={{ fontSize: 12 }}>
              <div style={{ color: 'var(--muted)', fontSize: 11, marginBottom: 2 }}>{k}</div>
              <div className="mono" style={{ fontWeight: 500 }}>
                {typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function MiniStat({ label, value, icon, tone }) {
  const toneMap = { warn: 'var(--warn)', danger: 'var(--danger)', success: 'var(--success)' };
  return (
    <div className="kpi">
      <span className="kpi-label" style={{ color: tone ? toneMap[tone] : undefined }}><Icon name={icon} size={12}/> {label}</span>
      <div className="kpi-value" style={{ fontSize: 22, marginTop: 6 }}>{value}</div>
    </div>
  );
}

window.PageInventario = PageInventario;
window.MiniStat = MiniStat;
