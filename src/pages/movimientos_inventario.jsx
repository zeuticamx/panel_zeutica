// ===== Zeutica — Movimientos de inventario (solo descuentos/entradas, solo lectura) =====
const { useState: mi_uS, useEffect: mi_uE, useMemo: mi_uM } = React;

// Etiquetas legibles; la clave es el valor que entiende GET /inventario/movimientos.
const TIPOS_MOV_INV = [
  { clave: '', etiqueta: 'Todos' },
  { clave: 'venta', etiqueta: 'Ventas' },
  { clave: 'venta_cancelada', etiqueta: 'Ventas canceladas' },
  { clave: 'baja', etiqueta: 'Bajas' },
  { clave: 'traspaso', etiqueta: 'Traspasos' },
  { clave: 'compra', etiqueta: 'Compras' },
  { clave: 'devolucion', etiqueta: 'Devoluciones' },
];

const ETIQUETA_MOV_INV = {
  venta: 'Venta',
  venta_cancelada: 'Venta cancelada',
  baja: 'Baja',
  traspaso: 'Traspaso',
  compra: 'Compra',
  devolucion: 'Devolución',
};

const TONO_MOV_INV = {
  venta: 'danger',
  venta_cancelada: 'warn',
  baja: 'danger',
  traspaso: 'info',
  compra: 'success',
  devolucion: 'brand',
};

function PageMovimientosInventario({ user }) {
  const reqRef = React.useRef(0);
  const [rows, setRows] = mi_uS([]);
  const [loading, setLoading] = mi_uS(true);
  const [error, setError] = mi_uS('');
  const [sku, setSku] = mi_uS('');
  const [tipo, setTipo] = mi_uS('');
  // Sin fecha por defecto: el backend acota por límite y así las devoluciones antiguas no quedan ocultas.
  const [desde, setDesde] = mi_uS('');
  const [hasta, setHasta] = mi_uS('');

  const cargar = async (over = {}) => {
    const f = { sku, tipo, desde, hasta, ...over };
    const id = ++reqRef.current;
    setLoading(true);
    setError('');
    const data = await window.api.inventarioMovimientos({
      sku: f.sku.trim() || undefined, tipo: f.tipo || undefined,
      desde: f.desde || undefined, hasta: f.hasta || undefined, limite: 500,
    });
    if (id !== reqRef.current) return;
    if (data.ok === false) {
      setRows([]);
      setError(data.error || 'No se pudieron cargar los movimientos');
    } else {
      setRows(Array.isArray(data) ? data : []);
    }
    setLoading(false);
  };

  mi_uE(() => {
    cargar();
    return () => { reqRef.current += 1; };
  }, []);

  const filtrados = mi_uM(() => rows, [rows]);
  const limpiar = () => {
    setSku(''); setTipo(''); setDesde(''); setHasta('');
    cargar({ sku: '', tipo: '', desde: '', hasta: '' });
  };

  const elegirTipo = (t) => {
    setTipo(t);
    cargar({ tipo: t });
  };

  return (
    <div>
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ padding: '14px 16px 0' }}>
          <div className="tabs" role="tablist" aria-label="Tipo de movimiento" style={{ flexWrap: 'wrap' }}>
            {TIPOS_MOV_INV.map(t => (
              <button
                key={t.clave || 'todos'}
                type="button"
                role="tab"
                aria-selected={tipo === t.clave}
                className={`tab ${tipo === t.clave ? 'active' : ''}`}
                onClick={() => elegirTipo(t.clave)}
              >
                {t.etiqueta}
              </button>
            ))}
          </div>
          <div className="td-muted" style={{ fontSize: 12, marginTop: 6 }}>
            Incluye devoluciones con reingreso (+cantidad) y sin reingreso (0).
          </div>
        </div>

        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="field">
              <label className="field-label">SKU</label>
              <input className="input" placeholder="SKU..." value={sku} onChange={e => setSku(e.target.value)}/>
            </div>
            <div className="field">
              <label className="field-label">Desde</label>
              <input className="input" type="date" value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)}/>
            </div>
            <div className="field">
              <label className="field-label">Hasta</label>
              <input className="input" type="date" value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)}/>
            </div>
            {(sku || tipo || desde || hasta) && (
              <button className="btn btn-ghost btn-sm" onClick={limpiar}>
                <Icon name="x" size={13}/> Limpiar
              </button>
            )}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => cargar()} disabled={loading}>
            <Icon name="search" size={13}/> Filtrar
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Fecha</th><th>Tipo</th><th>SKU</th><th className="td-right">Cantidad</th><th>Folio</th><th>Usuario</th><th>Detalle</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="empty">Cargando movimientos...</td></tr>
              ) : error ? (
                <tr><td colSpan={7} className="empty">
                  {error}{' '}
                  <button className="btn btn-ghost btn-sm" onClick={() => cargar()}>Reintentar</button>
                </td></tr>
              ) : filtrados.length === 0 ? (
                <tr><td colSpan={7} className="empty">Sin movimientos{(sku || tipo || desde || hasta) ? ' que coincidan con el filtro' : ''}</td></tr>
              ) : filtrados.map((r, i) => {
                const cant = Number(r.cantidad) || 0;
                const etiqueta = ETIQUETA_MOV_INV[r.tipo] || r.tipo || '—';
                const tono = TONO_MOV_INV[r.tipo];
                return (
                  <tr key={`${r.tipo}-${r.fecha}-${r.sku}-${i}`}>
                    <td className="td-muted" style={{ fontSize: 12 }}>{r.fecha ? window.fmt.datetime(r.fecha) : '—'}</td>
                    <td><span className={`badge${tono ? ` badge-${tono}` : ''}`}>{etiqueta}</span></td>
                    <td className="mono" style={{ fontSize: 12 }}>{r.sku}</td>
                    <td className="td-right mono" style={{ fontWeight: 600, color: cant === 0 ? 'var(--fg-2)' : (cant < 0 ? 'var(--danger)' : 'var(--success)') }}>
                      {cant > 0 ? `+${cant}` : cant}
                    </td>
                    <td className="td-muted mono" style={{ fontSize: 12 }}>{r.folio || '—'}</td>
                    <td style={{ fontWeight: 500 }}>{r.usuario || '—'}</td>
                    <td className="td-muted">{r.detalle || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!loading && !error && filtrados.length > 0 && (
          <div className="card-footer td-muted" style={{ fontSize: 12, padding: '10px 16px' }}>
            {filtrados.length} movimiento{filtrados.length !== 1 ? 's' : ''}
            {filtrados.length >= 500 ? ' · mostrando los 500 más recientes; afina los filtros o elige un tipo para ver otros' : ''}
          </div>
        )}
      </div>
    </div>
  );
}

window.PageMovimientosInventario = PageMovimientosInventario;
