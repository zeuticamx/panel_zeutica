// ===== Zeutica — CRM: modal de registro rápido, ficha de cliente y piezas compartidas =====
// Lo usan Mis Seguimientos, el dashboard de gerencia y la página de Clientes.
// Registro en 2 clics desde una lista: botón de tipo (abre el modal con cliente y
// tipo ya elegidos) → Guardar (o Ctrl+Enter). Notas y próximo seguimiento son obligatorios.
const { useState: crr_uS, useEffect: crr_uE, useRef: crr_uR } = React;

function crmEsGerencia() {
  return window.AppShell.GERENCIA_USERS.includes(window.api.usuario);
}

function CrmEtapaBadge({ etapa }) {
  const e = window.crmLogica.etapa(etapa);
  return (
    <span className={`badge ${e ? e.badge : ''}`}>
      <span className="badge-dot"/>{window.crmLogica.etiquetaEtapa(etapa)}
    </span>
  );
}

// Navega a Cotizaciones con el folio buscado (mismo mecanismo que «Ver cotización» de Órdenes de venta).
function crmIrACotizacion(codigo) {
  try { sessionStorage.setItem('zeutica-buscar-cotizacion', codigo); } catch {}
  window.dispatchEvent(new CustomEvent('zeutica-navegar', { detail: { pagina: 'cotizaciones' } }));
}

// Folio de la cotización a la que da seguimiento una interacción. Sin folio no pinta nada.
// Con `onClick` es un botón que abre esa cotización; sin él, una insignia de solo lectura.
function CrmFolioCotizacion({ folio, onClick }) {
  const codigo = String(folio ?? '').trim();
  if (!codigo) return null;
  if (!onClick) return <span className="crm-folio mono" title={`Cotización ${codigo}`}>{codigo}</span>;
  return (
    <button type="button" className="crm-folio crm-folio-link mono" title={`Ver cotización ${codigo}`}
      onClick={e => { e.stopPropagation(); onClick(codigo); }}>
      {codigo}
    </button>
  );
}

// Botones 📞 💬 ✉️ 🤝: cada uno abre el registro con ese tipo preseleccionado.
function CrmAccionesRapidas({ cliente, onRegistrar }) {
  return (
    <div className="crm-quick">
      {window.crmLogica.TIPOS.map(t => (
        <button key={t.key} className="crm-quick-btn" title={`Registrar ${t.label.toLowerCase()}`}
          onClick={(e) => { e.stopPropagation(); onRegistrar(cliente, t.key, cliente?.cotizacion_codigo); }}>
          {t.emoji}
        </button>
      ))}
    </div>
  );
}

function CrmEnlacesContacto({ cliente }) {
  const L = window.crmLogica;
  const enlaces = [
    { tipo: 'llamada', texto: '📞 Llamar' },
    { tipo: 'whatsapp', texto: '💬 Abrir WhatsApp' },
    { tipo: 'correo', texto: '✉️ Escribir correo' },
  ].map(e => ({ ...e, href: L.enlaceContacto(e.tipo, cliente) })).filter(e => e.href);
  if (!enlaces.length) return null;
  return (
    <div className="crm-links">
      {enlaces.map(e => (
        <a key={e.tipo} href={e.href} target={e.tipo === 'whatsapp' ? '_blank' : undefined} rel="noopener noreferrer">{e.texto}</a>
      ))}
    </div>
  );
}

function CrmChips({ opciones, valor, onChange, permitirVacio = true }) {
  return (
    <div className="crm-chips">
      {opciones.map(o => (
        <button key={o.key} type="button" className={`crm-chip ${valor === o.key ? 'active' : ''}`}
          onClick={() => onChange(valor === o.key && permitirVacio ? '' : o.key)}>
          {o.emoji ? `${o.emoji} ` : ''}{o.label}
        </button>
      ))}
    </div>
  );
}

// `cotizacion` (opcional) = { codigo, empresa }: la interacción da seguimiento a esa cotización
// (se manda como cotizacion_codigo). Si no viene con cliente precargado se elige uno y, si su nombre
// difiere del de la cotización, se pide confirmación (el backend la liga y no compara nombres).
// `folioInicial` (opcional) hereda el folio de una fila de seguimiento, sin confirmación de nombre.
function CrmRegistroModal({ cliente: clienteInicial, tipo: tipoInicial, cotizacion, folioInicial, onClose, onSaved }) {
  const L = window.crmLogica;
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const [cliente, setCliente] = crr_uS(clienteInicial || null);
  const [ficha, setFicha] = crr_uS(null);
  const [fichaError, setFichaError] = crr_uS('');
  const [q, setQ] = crr_uS('');
  const [resultados, setResultados] = crr_uS([]);
  const [buscando, setBuscando] = crr_uS(false);
  const [altaAbierta, setAltaAbierta] = crr_uS(false);
  const [saving, setSaving] = crr_uS(false);
  const [confirmado, setConfirmado] = crr_uS(false);
  const [error, setError] = crr_uS('');
  const [cotsTodas, setCotsTodas] = crr_uS(null);   // null = cargando; [] = el cliente no tiene cotizaciones
  const [cotsError, setCotsError] = crr_uS('');
  const [cotsIntento, setCotsIntento] = crr_uS(0);
  const [folio, setFolio] = crr_uS(cotizacion?.codigo || folioInicial || '');
  const codigoFolio = String(cotizacion?.codigo || folio || '').trim();
  const [histCot, setHistCot] = crr_uS(null);   // interacciones filtradas por la cotización; null = cargando
  const [histCotError, setHistCotError] = crr_uS('');
  const [histCotIntento, setHistCotIntento] = crr_uS(0);
  const [form, setForm] = crr_uS({
    tipo: tipoInicial || '', fecha: L.hoyISO(), notas: '', proxima_accion: '', proxima_fecha: '',
    etapa: '', etapa_original: '', motivo_perdida: '',
  });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const notasRef = crr_uR(null);
  const buscarRef = crr_uR(null);
  const hoy = L.hoyISO();

  // Al elegir cliente: ficha (etapa actual, últimas interacciones) y permiso.
  crr_uE(() => {
    setFicha(null); setFichaError('');
    if (!cliente?.id) return;
    let vivo = true;
    window.api.crmCliente(cliente.id).then(r => {
      if (!vivo) return;
      if (r.ok) {
        setFicha(r.data);
        const etapa = r.data?.cliente?.etapa || '';
        setForm(f => ({ ...f, etapa, etapa_original: etapa }));
        // La ficha ya es de lectura abierta: el permiso lo dice el backend con puede_editar.
        if (r.data?.puede_editar === false) setFichaError('Developer solo puede consultar clientes de otros vendedores.');
      } else {
        setFichaError(r.status === 403 ? 'Developer solo puede consultar clientes de otros vendedores.' : r.error);
      }
    });
    return () => { vivo = false; };
  }, [cliente?.id]);

  // Cotizaciones del cliente a las que se puede ligar la interacción (si no viene ya con folio).
  // El backend manda: aquí solo se anticipa y se evita mandar un folio que ya no aplica.
  crr_uE(() => {
    setFolio(cotizacion?.codigo || folioInicial || '');
    setCotsTodas(null); setCotsError('');
    if (!cliente?.id || cotizacion) return;
    let vivo = true;
    window.api.cotizacionesPorCliente(cliente.id).then(r => {
      if (!vivo) return;
      if (r.ok) setCotsTodas(Array.isArray(r.data?.cotizaciones) ? r.data.cotizaciones : []);
      else { setCotsTodas([]); setCotsError(r.error || 'No se pudieron cargar las cotizaciones'); }
    });
    return () => { vivo = false; };
  }, [cliente?.id, cotizacion?.codigo, folioInicial, cotsIntento]);

  // Con una cotización en cuestión (abierta desde ella o elegida en el selector), el historial
  // muestra solo las interacciones ligadas a ese folio (el filtro lo hace el backend).
  crr_uE(() => {
    setHistCotError('');
    if (!cliente?.id || !codigoFolio) { setHistCot(null); return; }
    let vivo = true;
    setHistCot(null);
    window.api.crmCliente(cliente.id, { cotizacion_codigo: codigoFolio }).then(r => {
      if (!vivo) return;
      if (r.ok) setHistCot(Array.isArray(r.data?.interacciones) ? r.data.interacciones : []);
      else { setHistCot([]); setHistCotError(r.error || 'No se pudo cargar el historial de la cotización'); }
    });
    return () => { vivo = false; };
  }, [cliente?.id, codigoFolio, histCotIntento]);

  // Búsqueda con espera de 250 ms para no pedir por cada tecla.
  crr_uE(() => {
    if (cliente) return;
    const texto = q.trim();
    if (!texto) { setResultados([]); return; }
    setBuscando(true);
    const t = setTimeout(async () => {
      const lista = await window.api.crmClientes({ q: texto, limit: 8 });
      setResultados(lista);
      setBuscando(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q, cliente]);

  crr_uE(() => {
    const el = cliente && form.tipo ? notasRef.current : (!cliente ? buscarRef.current : null);
    if (el) setTimeout(() => el.focus(), 30);
  }, [!!cliente, !!form.tipo]);

  const puedeGuardar = cliente && form.tipo && !saving && !fichaError;

  // Opciones del selector: las cotizaciones ligables (ni vendidas ni canceladas) más el folio
  // heredado, que se muestra aunque ya no esté abierta para no perder el contexto; si de verdad
  // ya no aplica, el backend responde 409 con el motivo.
  const opcionesCot = (() => {
    const lista = L.cotizacionesLigables(cotsTodas).map(c => ({ codigo: c.codigo_cotizacion, total: c.total, estado: '' }));
    if (folio && !lista.some(o => o.codigo === folio)) {
      const c = (cotsTodas || []).find(x => x.codigo_cotizacion === folio);
      const estado = c ? (window.cotizacionesCliente?.estadoDe(c, hoy) || '') : '';
      lista.unshift({ codigo: folio, total: c?.total, estado });
    }
    return lista;
  })();

  const guardar = async () => {
    if (!puedeGuardar) return;
    const datos = { ...form, cliente_id: cliente.id, cotizacion_codigo: codigoFolio };
    const invalido = L.validarInteraccionRegistro(datos, hoy);
    if (invalido) { setError(invalido); return; }
    // Cotización sin cliente conocido: se liga al elegido; si el nombre difiere, se confirma antes.
    if (cotizacion && !clienteInicial && !confirmado && !L.nombresIguales(cliente.nombre, cotizacion.empresa)) {
      askConfirm(`La cotización ${cotizacion.codigo} es de «${cotizacion.empresa || 'sin nombre'}» y elegiste a «${cliente.nombre}». Al guardar quedará ligada a ese cliente. ¿Continuar?`,
        () => { setConfirmado(true); setTimeout(() => guardarRef.current(), 0); });
      return;
    }
    setError(''); setSaving(true);
    const r = await window.api.crmRegistrarInteraccion(L.armarPayloadInteraccion(datos));
    setSaving(false);
    if (r.ok) {
      const fechaElegida = form.fecha && form.fecha !== hoy ? ` · ${window.fmt.date(form.fecha)}` : '';
      toast.success('Interacción registrada', `${L.etiquetaTipo(form.tipo)} · ${cliente.nombre}${codigoFolio ? ` · ${codigoFolio}` : ''}${fechaElegida}`);
      onSaved?.(r.data);
      onClose();
    } else {
      // 409 (cotización vendida/cancelada/ligada a otro cliente) y 422 (folio o cliente distinto): mensaje del backend.
      setConfirmado(false);
      setError(r.detalle || r.error);
    }
  };

  // Esc cierra, Ctrl/Cmd+Enter guarda. Mientras el alta de cliente está abierta, no se toca.
  const guardarRef = crr_uR(guardar);
  guardarRef.current = guardar;
  crr_uE(() => {
    const onKey = (e) => {
      if (altaAbierta) return;
      if (e.key === 'Escape' && !saving) onClose();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guardarRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [altaAbierta, saving, onClose]);

  const historial = codigoFolio ? (histCot || []) : (ficha?.interacciones || []);
  const historialCargando = codigoFolio ? histCot === null : (!ficha && !fichaError);
  const historialError = codigoFolio ? histCotError : (ficha ? '' : fichaError);

  return (
    <div className="modal-backdrop" onClick={() => { if (!saving && !altaAbierta) onClose(); }}>
      <div className="modal crm-modal crm-modal-registro" onClick={e => e.stopPropagation()}>
        <div className="card-header" style={{ padding: '16px 20px 12px' }}>
          <div>
            <h3 className="card-title">Registrar interacción</h3>
            {cotizacion && <p className="card-subtitle mono" style={{ fontSize: 11 }}>Seguimiento de la cotización {cotizacion.codigo}{cotizacion.empresa ? ` · ${cotizacion.empresa}` : ''}</p>}
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" disabled={saving} onClick={onClose}><Icon name="x" size={14}/></button>
        </div>

        <div className="crm-registro-grid">
          {/* Historial amplio: últimas 20 interacciones que trae la ficha */}
          <section className="crm-historial">
            <div className="crm-historial-head">
              <h4 className="crm-historial-titulo">
                {codigoFolio ? `Historial de la cotización ${codigoFolio}` : 'Historial con el cliente'}
              </h4>
              {cliente && !historialCargando && !historialError && (
                <span className="td-muted" style={{ fontSize: 11 }}>
                  {historial.length} interacción{historial.length === 1 ? '' : 'es'} reciente{historial.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <div className="crm-historial-lista">
              {!cliente ? (
                <div className="crm-historial-vacio">Selecciona un cliente para ver las interacciones que se han tenido con él.</div>
              ) : historialCargando ? (
                <div className="crm-historial-vacio"><span className="spinner"/> Cargando historial…</div>
              ) : historialError ? (
                <div className="crm-historial-vacio">
                  {codigoFolio ? 'No se pudo cargar el historial de la cotización.' : 'No se pudo cargar el historial del cliente.'}
                  {codigoFolio && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8, display: 'block' }}
                      onClick={() => setHistCotIntento(n => n + 1)}>Reintentar</button>
                  )}
                </div>
              ) : historial.length === 0 ? (
                <div className="crm-historial-vacio">
                  {codigoFolio
                    ? `Aún no hay interacciones registradas para la cotización ${codigoFolio}.`
                    : 'Aún no hay interacciones registradas con este cliente.'}
                </div>
              ) : historial.map(i => (
                <article key={i.id} className="crm-hist-item">
                  <div className="crm-hist-meta">
                    <span className="crm-hist-emoji">{L.tipo(i.tipo)?.emoji}</span>
                    <span className="crm-hist-tipo">{L.etiquetaTipo(i.tipo)}</span>
                    <span className="td-muted mono">{window.fmt.date(i.fecha)}</span>
                    {L.etiquetaResultado(i.resultado) && <span className="crm-hist-resultado">{L.etiquetaResultado(i.resultado)}</span>}
                    {i.cotizacion_codigo && <CrmFolioCotizacion folio={i.cotizacion_codigo} onClick={crmIrACotizacion}/>}
                    {i.vendedor && <span className="td-muted">· {i.vendedor}</span>}
                  </div>
                  {i.notas
                    ? <p className="crm-hist-notas">{i.notas}</p>
                    : <p className="crm-hist-notas td-muted">Sin notas</p>}
                  {(i.proxima_fecha || i.proxima_accion) && (
                    <div className="crm-hist-prox">
                      <span>Próximo seguimiento{i.proxima_fecha ? `: ${window.fmt.date(i.proxima_fecha)}` : ':'}</span>
                      {i.proxima_accion && <span>{i.proxima_accion}</span>}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          <div className="card-body crm-form crm-registro-form">
          {/* Cliente */}
          {cliente ? (
            <div className="crm-cliente-sel">
              <div style={{ minWidth: 0 }}>
                <div className="crm-cliente-nombre">{cliente.nombre}</div>
                <div className="crm-cliente-sub">
                  {ficha?.cliente?.empresa && ficha.cliente.empresa !== cliente.nombre ? `${ficha.cliente.empresa} · ` : ''}
                  {ficha ? <CrmEtapaBadge etapa={ficha.cliente.etapa}/> : !fichaError && <span className="spinner"/>}
                  {ficha?.cliente?.vendedor && <span className="td-muted"> · {ficha.cliente.vendedor}</span>}
                </div>
                {ficha && <CrmEnlacesContacto cliente={ficha.cliente}/>}
              </div>
              {!clienteInicial && (
                <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => { setCliente(null); setQ(''); }}>Cambiar</button>
              )}
            </div>
          ) : (
            <div className="field">
              <label className="field-label">Cliente</label>
              <div className="input-group">
                <span className="input-group-icon"><Icon name="search" size={14}/></span>
                <input ref={buscarRef} className="input" value={q} onChange={e => setQ(e.target.value)}
                  placeholder="Nombre, empresa, contacto o teléfono…"
                  onKeyDown={e => { if (e.key === 'Enter' && resultados[0]) setCliente(resultados[0]); }}/>
              </div>
              {q.trim() && (
                <div className="crm-resultados">
                  {buscando && <div className="crm-resultado td-muted"><span className="spinner"/> Buscando…</div>}
                  {!buscando && resultados.map(c => (
                    <button key={c.id} className="crm-resultado" onClick={() => setCliente(c)}>
                      <span className="truncate"><b>{c.nombre}</b>{c.empresa && c.empresa !== c.nombre ? <span className="td-muted"> · {c.empresa}</span> : null}</span>
                      <CrmEtapaBadge etapa={c.etapa}/>
                    </button>
                  ))}
                  {!buscando && !resultados.length && <div className="crm-resultado td-muted">Sin coincidencias.</div>}
                </div>
              )}
              <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => setAltaAbierta(true)}>
                <Icon name="plus" size={12}/> Dar de alta un cliente nuevo
              </button>
            </div>
          )}

          {fichaError && <div className="crm-error">{fichaError}</div>}

          {/* Cotización (solo si no viene ya ligada desde Cotizaciones o un seguimiento con folio) */}
          {cliente && !cotizacion && (
            <div className="field">
              <label className="field-label">Cotización <span className="td-muted">(opcional)</span></label>
              {cotsError ? (
                <div className="crm-error" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ flex: 1 }}>{cotsError}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCotsIntento(n => n + 1)}>Reintentar</button>
                </div>
              ) : cotsTodas === null ? (
                <div className="td-muted" style={{ fontSize: 12 }}><span className="spinner"/> Cargando cotizaciones…</div>
              ) : opcionesCot.length === 0 ? (
                <div className="td-muted" style={{ fontSize: 12 }}>Este cliente no tiene cotizaciones abiertas.</div>
              ) : (
                <select className="select" value={folio} disabled={saving} onChange={e => setFolio(e.target.value)}>
                  <option value="">Sin cotización · seguimiento general del cliente</option>
                  {opcionesCot.map(c => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.codigo}{Number.isFinite(Number(c.total)) && c.total !== null ? ` · ${window.fmt.mxn(Number(c.total))}` : ''}{c.estado && c.estado !== 'abierta' ? ` · ${window.cotizacionesCliente?.etiquetaEstado(c.estado) || c.estado}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Tipo */}
          <div className="crm-tipos">
            {L.TIPOS.map(t => (
              <button key={t.key} type="button" className={`crm-tipo-btn ${form.tipo === t.key ? 'active' : ''}`} onClick={() => set('tipo', t.key)}>
                <span className="crm-tipo-emoji">{t.emoji}</span>{t.label}
              </button>
            ))}
          </div>

          {/* Fecha de la interacción: hoy por defecto; se puede capturar de días anteriores (nunca futura) */}
          <div className="field">
            <label className="field-label">Fecha de la interacción</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="date" className="input crm-date" max={hoy} value={form.fecha || hoy}
                onChange={e => set('fecha', e.target.value)} aria-label="Fecha de la interacción"/>
              {form.fecha && form.fecha !== hoy && (
                <>
                  <button type="button" className="crm-chip" onClick={() => set('fecha', hoy)}>Hoy</button>
                  <span className="td-muted" style={{ fontSize: 12 }}>Se registrará con fecha anterior.</span>
                </>
              )}
            </div>
          </div>

          <div className="field">
            <label className="field-label">Notas <span className="crm-req" title="Obligatorio">*</span></label>
            <textarea ref={notasRef} className="input crm-textarea" rows={3} maxLength={L.MAX_NOTAS} required
              value={form.notas} onChange={e => set('notas', e.target.value)} placeholder="¿Qué pasó? Acuerdos, objeciones, datos útiles…"/>
          </div>

          <div className="field">
            <label className="field-label">Próximo seguimiento <span className="crm-req" title="Obligatorio">*</span></label>
            <div className="crm-chips">
              {L.ATAJOS_FECHA.map(a => {
                const f = L.sumarDias(hoy, a.dias);
                return (
                  <button key={a.key} type="button" className={`crm-chip ${form.proxima_fecha === f ? 'active' : ''}`}
                    onClick={() => set('proxima_fecha', form.proxima_fecha === f ? '' : f)}>{a.label}</button>
                );
              })}
              <input type="date" className="input crm-date" min={hoy} value={form.proxima_fecha} required onChange={e => set('proxima_fecha', e.target.value)}/>
              {form.proxima_fecha && <button type="button" className="crm-chip" onClick={() => set('proxima_fecha', '')}>Ninguno</button>}
            </div>
            <input className="input" style={{ marginTop: 8 }} maxLength={255} value={form.proxima_accion}
              onChange={e => set('proxima_accion', e.target.value)} placeholder="Próxima acción (opcional, ej. enviar cotización)"/>
          </div>

          <div className="field">
            <label className="field-label">Etapa comercial {!form.etapa_original && cliente && <span className="td-muted">(entra como Contacto inicial)</span>}</label>
            <CrmChips opciones={L.ETAPAS} valor={form.etapa} onChange={v => set('etapa', v || form.etapa_original)} permitirVacio={false}/>
            {form.etapa === 'perdido' && form.etapa_original !== 'perdido' && (
              <input className="input" style={{ marginTop: 8 }} maxLength={255} value={form.motivo_perdida}
                onChange={e => set('motivo_perdida', e.target.value)} placeholder="Motivo (opcional): precio, competencia, sin presupuesto…"/>
            )}
          </div>

          {error && <div className="crm-error">{error}</div>}
          </div>
        </div>

        <div className="card-footer">
          <span className="td-muted crm-hint"><kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Enter</kbd> guarda</span>
          <button className="btn btn-secondary btn-sm" disabled={saving} onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary btn-sm" disabled={!puedeGuardar} onClick={guardar}>
            {saving ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Guardar</>}
          </button>
        </div>
      </div>
      {ConfirmModal}

      {altaAbierta && (
        <window.ClienteNuevoModal
          onClose={() => setAltaAbierta(false)}
          onCreated={(data, nombre) => {
            setAltaAbierta(false);
            const id = data?.id ?? data?.['id '];
            if (id != null) setCliente({ id, nombre: data?.nombre || nombre });
          }}
        />
      )}
    </div>
  );
}

// Bloque «Cotizaciones» de la ficha (solo lectura): todos los estados, filtro por estado y «Mostrar más».
const CFC_PAGINA = 50;
function CrmFichaCotizaciones({ clienteId, onDetalle }) {
  const CC = window.cotizacionesCliente;
  const toast = window.useToast();
  const [lista, setLista] = crr_uS(null);
  const [error, setError] = crr_uS('');
  const [filtro, setFiltro] = crr_uS('todas');
  const [visibles, setVisibles] = crr_uS(CFC_PAGINA);
  const [pdfCargando, setPdfCargando] = crr_uS(null);
  const reqRef = crr_uR(0);
  const hoy = window.crmLogica.hoyISO();

  const cargar = async () => {
    const req = ++reqRef.current;
    setLista(null); setError('');
    const r = await window.api.cotizacionesPorCliente(clienteId);
    if (req !== reqRef.current) return;
    if (r.ok) setLista(Array.isArray(r.data?.cotizaciones) ? r.data.cotizaciones : []);
    else setError(r.error || 'No se pudieron cargar las cotizaciones');
  };
  crr_uE(() => { setFiltro('todas'); setVisibles(CFC_PAGINA); cargar(); return () => { reqRef.current++; }; }, [clienteId]);

  const abrirPdf = async (cot) => {
    setPdfCargando(cot.id);
    try {
      const pdf = await window.api.cotizacionBase64(cot.codigo_cotizacion);
      if (!pdf) { toast.warn('Sin PDF', 'No se pudo obtener el PDF de esta cotización'); return; }
      const bytes = atob(pdf);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      window.open(URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })), '_blank');
    } catch (err) {
      toast.error(`No se pudo abrir el PDF de ${cot.codigo_cotizacion}`, err.message);
    } finally { setPdfCargando(null); }
  };

  const conteo = lista ? CC.contarPorEstado(lista, hoy) : null;
  const filtradas = lista ? CC.filtrarPorEstado(lista, filtro, hoy) : [];
  const mostradas = filtradas.slice(0, visibles);

  return (
    <div className="field crm-cots">
      <label className="field-label">Cotizaciones{conteo ? ` (${conteo.todas})` : ''}</label>
      {error && (
        <div className="crm-error">{error} <button className="btn btn-ghost btn-sm" onClick={cargar}>Reintentar</button></div>
      )}
      {!lista && !error && <div className="empty"><span className="spinner"/></div>}
      {lista && (
        <>
          <div className="crm-chips">
            {CC.FILTROS.map(f => (
              <button key={f.key} type="button" className={`crm-chip ${filtro === f.key ? 'active' : ''}`}
                onClick={() => { setFiltro(f.key); setVisibles(CFC_PAGINA); }}>
                {f.label} · {conteo[f.key]}
              </button>
            ))}
          </div>
          {filtradas.length === 0 ? (
            <div className="td-muted" style={{ fontSize: 13 }}>{CC.textoVacio(filtro, lista.length)}</div>
          ) : (
            <div className="crm-cots-lista">
              {mostradas.map(c => {
                const estado = CC.estadoDe(c, hoy);
                return (
                  <div key={c.id} className={`crm-cot-fila ${estado === 'cancelada' ? 'crm-cot-fila-cancelada' : ''}`}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="crm-timeline-head">
                        <b className="mono">{c.codigo_cotizacion}</b>
                        <span className={`badge crm-cot-${estado}`}
                          title={estado === 'cancelada' ? (CC.tituloCancelada(c, window.fmt.datetime) || undefined) : undefined}>{CC.etiquetaEstado(estado)}</span>
                      </div>
                      <div className="td-muted" style={{ fontSize: 12 }}>
                        {window.fmt.date(c.fecha)} · {CC.formatearTotal(c.total)}{c.usuario ? ` · ${c.usuario}` : ''}
                      </div>
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => onDetalle(c)}>Detalle</button>
                    <button className="btn btn-secondary btn-sm" disabled={!c.tiene_pdf || pdfCargando === c.id}
                      title={c.tiene_pdf ? 'Abrir PDF' : 'Sin PDF guardado'}
                      onClick={() => abrirPdf(c)}>
                      {pdfCargando === c.id ? <span className="spinner"/> : 'PDF'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {filtradas.length > visibles && (
            <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setVisibles(v => v + CFC_PAGINA)}>
              Mostrar más ({filtradas.length - visibles})
            </button>
          )}
        </>
      )}
    </div>
  );
}

// Modal hijo con las partidas de una cotización. ESC lo cierra en fase de captura y no llega a la ficha.
function CrmCotDetalleModal({ cot, onClose }) {
  const CC = window.cotizacionesCliente;
  const [items, setItems] = crr_uS(null);
  const [error, setError] = crr_uS('');
  const reqRef = crr_uR(0);

  const cargar = async () => {
    const req = ++reqRef.current;
    setItems(null); setError('');
    const r = await window.api.cotizacionDetalle(cot.id);
    if (req !== reqRef.current) return;
    if (Array.isArray(r)) setItems(r); else setError('No se pudo cargar el detalle de la cotización');
  };
  crr_uE(() => { cargar(); return () => { reqRef.current++; }; }, [cot.id]);
  crr_uE(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="modal crm-modal" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
        <div className="card-header" style={{ padding: '16px 20px 12px' }}>
          <h3 className="card-title">Cotización {cot.codigo_cotizacion}</h3>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div className="card-body crm-form">
          <div className="td-muted" style={{ fontSize: 12 }}>
            {window.fmt.date(cot.fecha)} · {CC.etiquetaEstado(CC.estadoDe(cot, window.crmLogica.hoyISO()))} · Total {CC.formatearTotal(cot.total)}
          </div>
          {error && <div className="crm-error">{error} <button className="btn btn-ghost btn-sm" onClick={cargar}>Reintentar</button></div>}
          {!items && !error && <div className="empty"><span className="spinner"/></div>}
          {items && items.length === 0 && <div className="td-muted" style={{ fontSize: 13 }}>Sin partidas</div>}
          {items && items.length > 0 && (
            <table className="table">
              <thead><tr><th>SKU</th><th>Producto</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="mono">{it.sku}</td>
                    <td>{it.nombre_producto}</td>
                    <td>{it.cantidad}</td>
                    <td>{CC.formatearTotal(it.precio_unitario)}</td>
                    <td>{CC.formatearTotal(it.total_linea)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card-footer">
          <button className="btn btn-secondary btn-sm" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

// Ficha: datos, etapa (editable), vendedor (gerencia reasigna) e historial.
function CrmFichaModal({ clienteId, onClose, onRegistrar, onChanged }) {
  const L = window.crmLogica;
  const toast = window.useToast();
  const gerencia = crmEsGerencia();
  const [ficha, setFicha] = crr_uS(null);
  const [error, setError] = crr_uS('');
  const [vendedores, setVendedores] = crr_uS([]);
  const [guardando, setGuardando] = crr_uS(false);
  const [detalleCot, setDetalleCot] = crr_uS(null); // cotización cuyo detalle está abierto (modal hijo)
  const hijoAbiertoRef = crr_uR(false);
  hijoAbiertoRef.current = !!detalleCot;
  const fichaReqRef = crr_uR(0);

  // Descarta respuestas viejas si cambia clienteId mientras había una petición en curso.
  const cargar = async () => {
    const req = ++fichaReqRef.current;
    const r = await window.api.crmCliente(clienteId);
    if (req !== fichaReqRef.current) return;
    if (r.ok) { setFicha(r.data); setError(''); } else setError(r.error);
  };
  crr_uE(() => { setFicha(null); setError(''); setDetalleCot(null); cargar(); return () => { fichaReqRef.current++; }; }, [clienteId]);
  crr_uE(() => { if (gerencia) window.api.crmVendedores().then(setVendedores); }, [gerencia]);
  crr_uE(() => {
    // ESC cierra primero el detalle de cotización (hijo) y solo después la ficha.
    const onKey = (e) => { if (e.key === 'Escape' && !hijoAbiertoRef.current) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cambiarEtapa = async (etapa) => {
    setGuardando(true);
    const r = await window.api.crmCambiarEtapa(clienteId, etapa);
    setGuardando(false);
    if (!r.ok) { toast.error('No se pudo cambiar la etapa', r.error); return; }
    toast.success('Etapa actualizada', L.etiquetaEtapa(etapa));
    await cargar(); onChanged?.();
  };

  const reasignar = async (vendedor) => {
    if (!vendedor) return;
    setGuardando(true);
    const r = await window.api.crmAsignarVendedor(clienteId, vendedor);
    setGuardando(false);
    if (!r.ok) { toast.error('No se pudo reasignar', r.error); return; }
    toast.success('Cliente reasignado', vendedor);
    await cargar(); onChanged?.();
  };

  const c = ficha?.cliente;
  const puedeEditar = ficha ? ficha.puede_editar !== false : false;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal crm-modal" style={{ maxWidth: 680 }} onClick={e => e.stopPropagation()}>
        <div className="card-header" style={{ padding: '16px 20px 12px' }}>
          <h3 className="card-title">{c ? c.nombre : 'Cliente'}</h3>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}><Icon name="x" size={14}/></button>
        </div>
        <div className="card-body crm-form">
          {error && <div className="crm-error">{error}</div>}
          {!c && !error && <div className="empty"><span className="spinner"/></div>}
          {c && (
            <>
              <div className="crm-ficha-datos">
                <div><span className="field-label">Empresa</span><div>{c.empresa || '—'}</div></div>
                <div><span className="field-label">Teléfono</span><div className="mono">{c.telefono || '—'}</div></div>
                <div><span className="field-label">Email</span><div className="truncate">{c.email || '—'}</div></div>
                <div>
                  <span className="field-label">Vendedor</span>
                  {gerencia ? (
                    <select className="select" disabled={guardando} value={c.vendedor || ''} onChange={e => reasignar(e.target.value)}>
                      <option value="">Sin asignar</option>
                      {[...new Set([...(c.vendedor ? [c.vendedor] : []), ...vendedores])].map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                  ) : <div>{c.vendedor || 'Sin asignar'}</div>}
                </div>
              </div>
              <CrmEnlacesContacto cliente={c}/>
              <div className="field">
                <label className="field-label">Etapa comercial {c.motivo_perdida && <span className="td-muted">— motivo: {c.motivo_perdida}</span>}</label>
                {puedeEditar ? (
                  <CrmChips opciones={L.ETAPAS} valor={c.etapa || ''} permitirVacio={false}
                    onChange={v => { if (!guardando && v !== c.etapa) cambiarEtapa(v); }}/>
                ) : (
                  <div><CrmEtapaBadge etapa={c.etapa}/> <span className="td-muted" style={{ fontSize: 12 }}>Solo lectura: el cliente es de otro vendedor</span></div>
                )}
              </div>
              <div className="field">
                <label className="field-label">Interacciones recientes</label>
                {ficha.interacciones.length === 0 ? <div className="td-muted" style={{ fontSize: 13 }}>Aún no hay interacciones.</div> : (
                  <div className="crm-timeline">
                    {ficha.interacciones.map(i => (
                      <div key={i.id} className="crm-timeline-item">
                        <span className="crm-timeline-emoji">{L.tipo(i.tipo)?.emoji}</span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="crm-timeline-head">
                            <b>{L.etiquetaTipo(i.tipo)}</b>
                            {i.resultado && <span className="badge">{L.etiquetaResultado(i.resultado)}</span>}
                            <CrmFolioCotizacion folio={i.cotizacion_codigo} onClick={crmIrACotizacion}/>
                            <span className="td-muted">{window.fmt.datetime(i.fecha)} · {i.vendedor}</span>
                          </div>
                          {i.notas && <div className="crm-timeline-notas">{i.notas}</div>}
                          {i.proxima_fecha && (
                            <div className="td-muted" style={{ fontSize: 12 }}>
                              ⏭ {i.proxima_accion || 'Seguimiento'} — {window.fmt.date(i.proxima_fecha)}{i.seguimiento_cerrado ? ' ✓' : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <CrmFichaCotizaciones clienteId={clienteId} onDetalle={setDetalleCot}/>
              {ficha.historial_etapas.length > 0 && (
                <div className="td-muted" style={{ fontSize: 12 }}>
                  Historial de etapa: {ficha.historial_etapas.map((h, idx) => (
                    <span key={idx}>{idx ? ' · ' : ''}{L.etiquetaEtapa(h.etapa_nueva)} ({window.fmt.date(h.fecha)}, {h.usuario})</span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <div className="card-footer">
          <button className="btn btn-secondary btn-sm" onClick={onClose}>Cerrar</button>
          {c && onRegistrar && puedeEditar && (
            <button className="btn btn-primary btn-sm" onClick={() => onRegistrar({ id: c.id, nombre: c.nombre })}>
              <Icon name="plus" size={13}/> Registrar interacción
            </button>
          )}
        </div>
      </div>
      {detalleCot && <CrmCotDetalleModal cot={detalleCot} onClose={() => setDetalleCot(null)}/>}
    </div>
  );
}

window.CrmRegistroModal = CrmRegistroModal;
window.CrmFichaModal = CrmFichaModal;
window.CrmEtapaBadge = CrmEtapaBadge;
window.CrmAccionesRapidas = CrmAccionesRapidas;
window.CrmFolioCotizacion = CrmFolioCotizacion;
window.crmIrACotizacion = crmIrACotizacion;
window.CrmChips = CrmChips;
window.crmEsGerencia = crmEsGerencia;
