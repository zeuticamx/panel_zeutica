// ===== Zeutica — Cotizaciones =====
const { useState: rp_uS, useEffect: rp_uE, useMemo: rp_uM, useRef: rp_uR } = React;

const COT_FORMAS_PAGO = [
  ['01', 'Efectivo'],
  ['02', 'Cheque nominativo'],
  ['03', 'Transferencia electrónica de fondos (SPEI)'],
  ['04', 'Tarjeta de crédito'],
  ['05', 'Monedero electrónico'],
  ['06', 'Dinero electrónico'],
  ['08', 'Vales de despensa'],
  ['12', 'Dación en pago'],
  ['13', 'Pago por subrogación'],
  ['14', 'Pago por consignación'],
  ['15', 'Condonación'],
  ['17', 'Compensación'],
  ['28', 'Tarjeta de débito'],
  ['29', 'Tarjeta de servicios'],
  ['30', 'Aplicación de anticipos'],
  ['31', 'Intermediario pagos'],
  ['99', 'Por definir'],
].map(([clave, desc]) => `${clave} - ${desc}`);

const METODO_PAGO = [
  ['PUE', 'Pago en Una sola Exhibición'],
  ['PPD', 'Pago en Parcialidades o Diferido'],
].map(([clave, desc]) => `${clave} - ${desc}`);
const COT_FORMA_PAGO_POR_DEFINIR = COT_FORMAS_PAGO.find(f => f.startsWith('99'));

// Registros viejos guardan texto libre ("TRANSFERENCIA", "EFECTIVO") en vez de la clave SAT.
const COT_ALIAS_FORMA_PAGO = {
  'EFECTIVO': '01',
  'CHEQUE': '02',
  'TRANSFERENCIA': '03',
  'SPEI': '03',
  'TRANSFERENCIA ELECTRONICA': '03',
  'TARJETA CREDITO': '04',
  'TARJETA DE CREDITO': '04',
  'TARJETA DEBITO': '28',
  'TARJETA DE DEBITO': '28',
};

// El API devuelve el pago como texto libre, como clave ("01") o como "01 - Efectivo":
// se normaliza al texto exacto del catálogo para que el <select> lo reconozca.
const cotNormalizaFormaPago = (valor) => {
  if (!valor) return '';
  const v = String(valor).trim();
  const low = v.toLowerCase();
  const clave = COT_ALIAS_FORMA_PAGO[v.toUpperCase()] || v.split('-')[0].trim();
  return COT_FORMAS_PAGO.find(f => f.toLowerCase() === low)
      || COT_FORMAS_PAGO.find(f => f.split(' - ')[1].toLowerCase() === low)
      || COT_FORMAS_PAGO.find(f => f.split(' - ')[0] === clave)
      || v;
};

const COT_COMENTARIOS = [
  'ENVIO GRATIS EN COMPRAS MAYORES A $7000.00 MAS IVA, TIEMPO DE ENTREGA DE 4-7 DIAS HABILES.',
  'EL ENVIO SE REALIZARA POR PAQUETERIA PAQUETE EXPRESS EN CASO DE REQUERIR UNA PAQUETERIA EN PARTICULAR ESTA SE COTIZARA DE MANERA ADICIONAL.',
  'ENTREGA EN BODEGA, HORARIO DE 10AM A 5:30PM',
  'OTROS...',
];

function CotFirmaCanvas({ onSave, onCancel, saving }) {
  const canvasRef = rp_uR(null);
  const drawing = rp_uR(false);
  const [confirmSave, setConfirmSave] = rp_uS(false);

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
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const b64 = canvas.toDataURL('image/png').split(',')[1];
    onSave(b64);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <canvas
        ref={canvasRef}
        width={460}
        height={160}
        style={{ border: '1px solid var(--line-strong)', borderRadius: 'var(--r-md)', background: '#fff', cursor: 'crosshair', touchAction: 'none', width: '100%' }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={stopDraw}
      />
      {confirmSave && (
        <div style={{ fontSize: 12, color: 'var(--warn)', padding: '8px 12px', background: 'var(--warn-bg)', borderRadius: 'var(--r-md)', border: '1px solid var(--warn)' }}>
          ¿Confirmar guardar esta firma digital? Esta acción no se puede deshacer.
        </div>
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

function PageCotizaciones({ user }) {
  const toast = window.useToast();
  const [askConfirm, ConfirmModal] = window.useConfirm();
  const [cots, setCots] = rp_uS([]);
  const [q, setQ] = rp_uS('');
  const [estado, setEstado] = rp_uS('vigentes');

  const [showForm, setShowForm] = rp_uS(false);
  const [clientes, setClientes] = rp_uS([]);
  const [productos, setProductos] = rp_uS([]);
  const [nuevoCodigo, setNuevoCodigo] = rp_uS('');
  const [selectedCliente, setSelectedCliente] = rp_uS('');
  const [showClienteNuevo, setShowClienteNuevo] = rp_uS(false);
  const [selectedSku, setSelectedSku] = rp_uS('');
  const [listaPrecio, setListaPrecio] = rp_uS('precio');
  const [cantidad, setCantidad] = rp_uS(1);
  const [precioManual, setPrecioManual] = rp_uS(0);
  const [items, setItems] = rp_uS([]);
  const [descuento, setDescuento] = rp_uS(0);
  const [tipoEnvio, setTipoEnvio] = rp_uS('base'); // 'ninguno' | 'base' | 'base2'
  const [formaPago, setFormaPago] = rp_uS(COT_FORMAS_PAGO[0]);
  const [metodoPago, setMetodoPago] = rp_uS(METODO_PAGO[0]);
  const [comentario, setComentario] = rp_uS(COT_COMENTARIOS[0]);
  const [comentarioCustom, setComentarioCustom] = rp_uS('');
  const [submitting, setSubmitting] = rp_uS(false);
  const [verLoading, setVerLoading] = rp_uS(null);
  // Código de la cotización cuyo modal «Relacionar factura» está abierto, y su borrador.
  const [relacionCodigo, setRelacionCodigo] = rp_uS(null);
  const [relacionEdit, setRelacionEdit] = rp_uS({});
  const [savingRelacion, setSavingRelacion] = rp_uS(false);
  const [firmaModal, setFirmaModal] = rp_uS(null);
  const [verFirmaModal, setVerFirmaModal] = rp_uS(null);
  const [savingFirma, setSavingFirma] = rp_uS(false);
  const [complementoModal, setComplementoModal] = rp_uS(null);
  const [complementos, setComplementos] = rp_uS([]);
  const [loadingComplementos, setLoadingComplementos] = rp_uS(false);
  const [nuevoComplemento, setNuevoComplemento] = rp_uS('');
  const [nuevoPago, setNuevoPago] = rp_uS('');
  const [savingComplemento, setSavingComplemento] = rp_uS(false);
  // Cancelar (inactivar, no se elimina): cotización cuyo modal de motivo está abierto, y el
  // código que está cancelándose / reactivándose (bloquea los botones de esa fila).
  const [cancelarModal, setCancelarModal] = rp_uS(null);
  const [motivoCancelar, setMotivoCancelar] = rp_uS('');
  const [cancelando, setCancelando] = rp_uS(null);
  const gerencia = window.AppShell.GERENCIA_USERS.includes(user);
  const CL = window.cotizacionLogica;
  // Registrar interacción desde una cotización abierta: { cot, cliente }.
  const [registroCot, setRegistroCot] = rp_uS(null);
  // Orden principal de las vendidas: { codigo: undefined (sin consultar) | null (sin orden) | orden }.
  const [ordenes, setOrdenes] = rp_uS({});
  const ordenesPedidas = rp_uR(new Set());
  const [reabriendo, setReabriendo] = rp_uS(null);
  // Envío Skydropx: cotización abierta en el modal y guías ya generadas por código.
  // El estatus lo mantiene el webhook en la BD, así que la fuente de verdad es el
  // backend (el navegador no puede recibir la notificación de Skydropx).
  const [envioModal, setEnvioModal] = rp_uS(null);
  const [enviosGenerados, setEnviosGenerados] = rp_uS({});
  // Envíos (compras) activos por cotización: { codigo: n }. Máximo 10 por cotización.
  const [conteoEnvios, setConteoEnvios] = rp_uS({});
  // Saldo de la cuenta de Skydropx: de ahí se descuenta cada guía generada.
  const [saldoSky, setSaldoSky] = rp_uS(null);

  rp_uE(() => { (async () => setCots(await window.api.cotizaciones()))(); }, []);

  // «Ver cotización» de Órdenes de venta deja el folio en sessionStorage: se precarga la búsqueda
  // y se muestran todas (la cotización puede estar vendida o cancelada).
  rp_uE(() => {
    let folio = null;
    try { folio = sessionStorage.getItem('zeutica-buscar-cotizacion'); sessionStorage.removeItem('zeutica-buscar-cotizacion'); } catch {}
    if (folio) { setQ(folio); setEstado('todos'); }
  }, []);

  // Valores de relación tal como están en BD: sirven de base para saber qué cambió el usuario.
  const cotValoresOriginales = (cot) => ({
    relacion_factura: cot.relacion_factura || '',
    forma_pago: cotNormalizaFormaPago(cot.metodo_pago),
    fecha_pago: cot.fecha_pago ? cot.fecha_pago.slice(0, 10) : '',
  });

  const abrirRelacion = (cot) => {
    setRelacionEdit(cotValoresOriginales(cot));
    setRelacionCodigo(cot.codigo_cotizacion);
  };
  const cerrarRelacion = () => { if (!savingRelacion) setRelacionCodigo(null); };

  // ESC cierra el modal de relación, pero solo si no hay encima el de firma o complementos
  // (esos se muestran después en el DOM y quedan arriba).
  rp_uE(() => {
    if (!relacionCodigo) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !firmaModal && !verFirmaModal && !complementoModal && !savingRelacion) setRelacionCodigo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [relacionCodigo, firmaModal, verFirmaModal, complementoModal, savingRelacion]);

  // Guías Skydropx con su último estatus. Se pide una sola vez y se arma el mapa
  // por código de cotización; cada renglón solo lee su entrada.
  const cargarEnvios = async () => {
    const lista = await window.api.skydropxEnvios();
    if (!lista.ok) return; // el error ya se avisó en la capa de API
    const mapa = {};
    const porCodigo = {};
    lista.forEach(e => {
      // Si una cotización tuviera más de una guía, se queda la más reciente
      // (el backend ordena por id descendente).
      if (e.codigo_cotizacion && !mapa[e.codigo_cotizacion]) mapa[e.codigo_cotizacion] = e;
      if (e.codigo_cotizacion) (porCodigo[e.codigo_cotizacion] = porCodigo[e.codigo_cotizacion] || []).push(e);
    });
    // Una cotización puede tener varios envíos (compras); se cuentan los activos (sin cancelar).
    const SL = window.skydropxLogica;
    const conteo = {};
    Object.entries(porCodigo).forEach(([codigo, filas]) => { conteo[codigo] = SL.enviosActivos(SL.agruparEnvios(filas)); });
    setEnviosGenerados(mapa);
    setConteoEnvios(conteo);
  };

  const cargarSaldo = async () => setSaldoSky(await window.api.skydropxSaldo());

  // Clientes se cargaba solo al abrir "Nueva cotización", pero el modal de
  // Skydropx también lo necesita (para precargar CP/teléfono/domicilio del
  // cliente ya registrado) y puede abrirse sin haber tocado ese formulario.
  rp_uE(() => { cargarEnvios(); cargarSaldo(); (async () => setClientes(await window.api.clientes()))(); }, []);

  // /consulta/cotizacion solo trae "empresa" (el nombre), no domicilio/CP/teléfono
  // del cliente — esos viven en la tabla clientes. Al guardar la cotización,
  // empresa se llenó con clienteObj.nombre (ver "guardar" más arriba), así que
  // cruzar por ese mismo campo recupera esos datos para precargar el modal de
  // Skydropx sin pedírselos de nuevo al usuario.
  const abrirSkydropx = (c) => {
    // Una cancelada no cotiza envíos ni compra guías (el backend también la rechaza con 409).
    // Con guías ya generadas el modal sí abre, solo para consultarlas.
    if (!CL.puedeEnviar(c) && !enviosGenerados[c.codigo_cotizacion]) {
      toast.warn('Cotización cancelada', `${c.codigo_cotizacion} no puede cotizar envíos ni generar guías`);
      return;
    }
    const cliente = clientes.find(cl => cl.nombre === c.empresa) || null;
    setEnvioModal({ ...c, cliente });
  };

  rp_uE(() => {
    if (!showForm) return;
    (async () => {
      const [cls, prods, codigo] = await Promise.all([
        window.api.clientes(),
        window.api.productos(),
        window.api.nuevoCodigo(),
      ]);
      setClientes(cls);
      setProductos(prods);
      // Sin código no se puede guardar: antes llegaba 'ZTC-ERR' y se alcanzaba
      // a registrar una cotización con ese código.
      if (codigo) setNuevoCodigo(codigo);
      else toast.error('No se pudo obtener el folio', window.api.ultimoError?.error || 'El servidor no devolvió nuevo_codigo');
      if (prods.length > 0) {
        setSelectedSku(prods[0].sku);
        setPrecioManual(Number(prods[0].precio) || 0);
      }
    })();
  }, [showForm]);

  const metodoPagoEsPPD = metodoPago.startsWith('PPD');

  rp_uE(() => {
    if (metodoPagoEsPPD) setFormaPago(COT_FORMA_PAGO_POR_DEFINIR);
  }, [metodoPagoEsPPD]);

  const prodObj = rp_uM(() => productos.find(p => p.sku === selectedSku), [productos, selectedSku]);

  rp_uE(() => {
    if (!prodObj) return;
    const map = { precio: prodObj.precio, precio_2: prodObj.precio_2, precio_3: prodObj.precio_3 };
    setPrecioManual(Number(map[listaPrecio]) || 0);
  }, [selectedSku, listaPrecio]);

  const subtotalOriginal = rp_uM(() => items.reduce((s, i) => s + i.total, 0), [items]);
  const descuentoMonto   = subtotalOriginal * (descuento / 100);
  const subtotalDesc     = subtotalOriginal - descuentoMonto;
  const envioBase        = (subtotalDesc * 1.16) > (7000 * 1.16) ? 0 : 250;
  const envioBase2        = (subtotalDesc * 1.16) > (7000 * 1.16) ? 0 : 150;
  const costoEnvio       = tipoEnvio === 'base' ? envioBase : tipoEnvio === 'base2' ? envioBase2 : 0;
  const baseIva          = subtotalDesc + costoEnvio;
  const iva              = baseIva * 0.16;
  const totalFinal       = baseIva + iva;

  const agregarItem = () => {
    if (!selectedSku || cantidad < 1 || precioManual <= 0) return;
    setItems(prev => [...prev, {
      sku: selectedSku,
      nombre: prodObj?.nombre || selectedSku,
      cantidad,
      precio: precioManual,
      total: cantidad * precioManual,
    }]);
  };

  const removerItem = idx => setItems(prev => prev.filter((_, i) => i !== idx));

  const resetForm = () => {
    setShowForm(false); setItems([]); setDescuento(0);
    setSelectedCliente(''); setFormaPago(COT_FORMAS_PAGO[0]); setMetodoPago(METODO_PAGO[0]);
    setComentario(COT_COMENTARIOS[0]); setComentarioCustom('');
    setTipoEnvio('base');
  };

  // Alta rápida de cliente desde el selector: se recarga la lista, se selecciona el
  // recién creado y se cierra el modal. No se toca showForm ni nada del formulario
  // (su efecto reiniciaría producto y precio).
  const clienteCreado = async (respuesta, nombreEnviado) => {
    const lista = await window.api.clientes();
    const nombre = window.clienteAlta.seleccionarClienteCreado(lista, respuesta, nombreEnviado);
    setClientes(lista);
    setSelectedCliente(nombre);
    setShowClienteNuevo(false);
  };

  const guardar = async () => {
    if (!selectedCliente || items.length === 0) {
      toast.error('Formulario incompleto', 'Selecciona cliente y agrega al menos un producto');
      return;
    }
    setSubmitting(true);
    const clienteObj = clientes.find(c => c.nombre === selectedCliente) || {};
    const comentarioFinal = comentario === 'OTROS...' ? comentarioCustom : comentario;
    // El backend asigna el folio definitivo, genera el PDF y lo guarda en BD
    // (de ahí lo lee "Ver" vía /cotizaciones/base64). nuevoCodigo es solo la vista previa.
    const payload = window.cotizacionLogica.armarPayloadCotizacion({
      clienteNombre: selectedCliente,
      clienteObj,
      items,
      descuentoPct: descuento,
      descuentoMonto,
      subtotalDesc,
      costoEnvio,
      iva,
      totalFinal,
      formaPago,
      metodoPago,
      comentario: comentarioFinal,
      usuario: user,
    });
    // cliente_id va DESPUÉS de armarPayloadCotizacion (esa lógica no se toca). Es un entero
    // (el backend usa StrictInt). Con homónimos no se adivina: se guarda sin liga y se avisa.
    const liga = window.cotizacionesCliente.resolverClienteId(clientes, selectedCliente);
    if (liga.motivo === 'ok') payload.cliente_id = liga.id;
    else if (liga.motivo === 'homonimos') {
      toast.warn('Cotización sin ligar al cliente', 'Hay más de un cliente con ese nombre; no aparecerá en su ficha del CRM');
    }

    const r = await window.api.generaCotizacion(payload);
    setSubmitting(false);
    if (r.ok) {
      const codigo = r.codigo || nuevoCodigo;
      toast.success('Cotización guardada', `${codigo} · ${selectedCliente}`);
      window.fireConfetti();
      const url = URL.createObjectURL(r.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = window.cotizacionLogica.nombreArchivoCotizacion(codigo, selectedCliente);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setCots(await window.api.cotizaciones());
      resetForm();
    } else {
      toast.error(`No se pudo guardar la cotización ${nuevoCodigo}`, r.error);
    }
  };

  const guardarFirma = async (firma_base64) => {
    if (!firmaModal) return;
    setSavingFirma(true);
    const payload = {
      codigo_cotizacion: firmaModal.codigo,
      firma_base64,
      usuario: user || '',
      fecha_firma: new Date().toISOString(),
    };
    const r = await window.api.firmarCotizacion(payload);
    setSavingFirma(false);
    if (r.ok) {
      toast.success('Firma guardada', firmaModal.codigo);
      window.fireConfetti();
      setCots(prev => prev.map(c => c.codigo_cotizacion === firmaModal.codigo ? { ...c, firma_envio: firma_base64 } : c));
      setFirmaModal(null);
    } else {
      toast.error(`No se pudo guardar la firma de ${firmaModal.codigo}`, r.error);
    }
  };

  rp_uE(() => {
    if (!complementoModal) { setComplementos([]); setNuevoComplemento(''); setNuevoPago(''); return; }
    setLoadingComplementos(true);
    (async () => {
      const data = await window.api.complementosPago(complementoModal.codigo_cotizacion);
      setComplementos(data);
      setLoadingComplementos(false);
    })();
  }, [complementoModal]);

  // El pago capturado no puede exceder el saldo: total menos lo ya registrado.
  const totalComplemento = Number(complementoModal?.total) || 0;
  const pagadoComplemento = rp_uM(
    () => complementos.reduce((s, c) => s + (Number(c.pago) || 0), 0),
    [complementos]
  );
  const saldoComplemento = totalComplemento - pagadoComplemento;
  const pagoNum = Math.round((Number(nuevoPago) || 0) * 100) / 100;
  const pagoExcedeTotal = pagoNum > saldoComplemento;

  const guardarComplemento = async () => {
    if (!complementoModal || !nuevoComplemento || !nuevoPago) return;
    if (pagoNum <= 0) {
      toast.error('Pago inválido', 'Ingresa un monto mayor a cero');
      return;
    }
    if (pagoExcedeTotal) {
      toast.error('Pago inválido', `El pago no puede superar el saldo de ${window.fmt.mxn(saldoComplemento)}`);
      return;
    }
    setSavingComplemento(true);
    const payload = {
      codigo_cotizacion: complementoModal.codigo_cotizacion,
      complemento: nuevoComplemento,
      pago: pagoNum,
      usuario: user || '',
    };
    const r = await window.api.registrarComplementoPago(payload);
    setSavingComplemento(false);
    if (r.ok) {
      toast.success('Complemento agregado', complementoModal.codigo_cotizacion);
      window.fireConfetti();
      setNuevoComplemento('');
      setNuevoPago('');
      const data = await window.api.complementosPago(complementoModal.codigo_cotizacion);
      setComplementos(data);
    } else {
      toast.error(`No se pudo guardar el complemento de ${complementoModal.codigo_cotizacion}`, r.error);
    }
  };

  const guardarRelacion = async () => {
    const cot = cots.find(c => c.codigo_cotizacion === relacionCodigo);
    if (!cot) return;
    // Solo se envía si algo cambió respecto a BD.
    const registro = window.cotizacionLogica.armarRegistroRelacion(cot, relacionEdit, cotValoresOriginales(cot));
    if (!registro) { toast.warn('Sin cambios', 'No modificaste la relación'); return; }
    setSavingRelacion(true);
    const r = await window.api.relacionFactura([registro]);
    setSavingRelacion(false);
    if (r.ok) {
      toast.success('Relación guardada', cot.codigo_cotizacion);
      window.fireConfetti();
      setRelacionCodigo(null);
      setCots(await window.api.cotizaciones());
    } else {
      toast.error(`No se pudo guardar la relación de ${cot.codigo_cotizacion}`, r.error);
    }
  };

  // Recarga la lista del backend: la cancelación la puede mover otra persona.
  const recargarCotizaciones = async () => setCots(await window.api.cotizaciones());

  const abrirCancelar = (c) => { setMotivoCancelar(''); setCancelarModal(c); };
  const cerrarCancelar = () => { if (!cancelando) setCancelarModal(null); };

  // ESC cierra el modal de cancelación (si no está guardando).
  rp_uE(() => {
    if (!cancelarModal) return;
    const onKey = (e) => { if (e.key === 'Escape' && !cancelando) setCancelarModal(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelarModal, cancelando]);

  const confirmarCancelar = async () => {
    const codigo = cancelarModal.codigo_cotizacion;
    setCancelando(codigo);
    const r = await window.api.cancelarCotizacion(codigo, motivoCancelar.trim());
    setCancelando(null);
    if (r.ok) {
      setCancelarModal(null);
      toast.success('Cotización cancelada', codigo);
      // Cancelar no cancela las guías de Skydropx: se avisa para que alguien las gestione.
      if (r.data?.aviso) toast.warn(`${codigo} tiene guías de Skydropx`, r.data.aviso);
      await recargarCotizaciones();
    } else {
      toast.error(`No se pudo cancelar ${codigo}`, r.detalle || r.error);
      // 404/409: ya no está como la veía esta pantalla (vendida, facturada, ya cancelada…).
      if (r.status === 404 || r.status === 409) { setCancelarModal(null); await recargarCotizaciones(); }
    }
  };

  const reactivarCotizacion = (c) => askConfirm(
    `¿Reactivar la cotización ${c.codigo_cotizacion}? Volverá a poder cotizar envíos y aparecer en Ventas.`,
    async () => {
      setCancelando(c.codigo_cotizacion);
      const r = await window.api.reactivarCotizacion(c.codigo_cotizacion);
      setCancelando(null);
      if (r.ok) toast.success('Cotización reactivada', c.codigo_cotizacion);
      else toast.error(`No se pudo reactivar ${c.codigo_cotizacion}`, r.detalle || r.error);
      if (r.ok || r.status === 404 || r.status === 409) await recargarCotizaciones();
    });

  const verCotizacion = async (codigo) => {
    setVerLoading(codigo);
    try {
      const pdf = await window.api.cotizacionBase64(codigo);
      if (pdf) {
        const byteChars = atob(pdf);
        const byteArr = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
        const blob = new Blob([byteArr], { type: 'application/pdf' });
        window.open(URL.createObjectURL(blob), '_blank');
      } else {
        toast.warn('Sin PDF', 'Esta cotización no tiene PDF adjunto');
      }
    } catch(err) {
      // El fallo del fetch ya se reportó; aquí solo puede reventar el decodificado.
      toast.error(`No se pudo abrir el PDF de ${codigo}`, err.message);
    } finally {
      setVerLoading(null);
    }
  };

  // Fecha de hoy en YYYY-MM-DD para comparar contra fecha_vencimiento como texto.
  // Se evita new Date(fecha) a propósito: parsear "2026-09-15 12:12:43" no es
  // consistente entre navegadores y mete corrimientos de zona horaria.
  const hoy = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  // Misma regla que tenía el SQL (fecha_vencimiento >= CURDATE()), ahora del lado
  // del panel. Sin fecha se considera vigente: no se esconde una cotización por
  // un dato faltante.
  const esVigente = c => CL.esVigente(c, hoy);

  // Las pestañas salen de cotizacionLogica (con test): las canceladas solo se ven en
  // «Canceladas» y «Todas».
  const filtered = cots.filter(c => {
    if (!CL.coincideConPestana(c, estado, hoy)) return false;
    if (q && !`${c.codigo_cotizacion} ${c.empresa}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  // Orden principal de las vendidas visibles (404 = sin orden, marca manual). Se consulta una vez por
  // folio y en tandas de 50 como máximo, para no inundar al backend con una lista larga.
  rp_uE(() => {
    const pendientes = filtered
      .filter(c => c.vendido && !CL.estaCancelada(c) && !ordenesPedidas.current.has(c.codigo_cotizacion))
      .slice(0, 50).map(c => c.codigo_cotizacion);
    pendientes.forEach(async (codigo) => {
      ordenesPedidas.current.add(codigo);
      const r = await window.api.ordenPorCotizacion(codigo);
      if (r.ok) setOrdenes(prev => ({ ...prev, [codigo]: r.data }));
      else if (r.status === 404) setOrdenes(prev => ({ ...prev, [codigo]: null }));
      else ordenesPedidas.current.delete(codigo); // error de red: se reintenta en el siguiente cambio de lista
    });
  }, [cots, estado, q]);

  const verOrden = (orden) => {
    try { sessionStorage.setItem('zeutica-buscar-orden', orden.folio || ''); } catch {}
    window.dispatchEvent(new CustomEvent('zeutica-navegar', { detail: { pagina: 'ordenes_venta' } }));
  };

  const reabrirCotizacion = (c) => askConfirm(
    `¿Reabrir la cotización ${c.codigo_cotizacion}? Dejará de estar vendida y volverá a poder venderse. Si tiene una orden de venta activa, primero hay que cancelar la venta.`,
    async () => {
      setReabriendo(c.codigo_cotizacion);
      const r = await window.api.reabrirCotizacion(c.codigo_cotizacion);
      setReabriendo(null);
      if (r.ok) toast.success('Cotización reabierta', c.codigo_cotizacion);
      else toast.error(`No se pudo reabrir ${c.codigo_cotizacion}`, r.detalle || r.error);
      if (r.ok || r.status === 404 || r.status === 409) {
        ordenesPedidas.current.delete(c.codigo_cotizacion);
        setOrdenes(prev => { const n = { ...prev }; delete n[c.codigo_cotizacion]; return n; });
        await recargarCotizaciones();
      }
    });

  const abrirRegistro = (c) => {
    // Se usa el cliente_id guardado en la cotización; si es NULL (histórica sin ligar) se intenta
    // por nombre exacto. Sin coincidencia, el modal deja elegir cliente y confirma si el nombre difiere.
    const cliente = (c.cliente_id != null && clientes.find(cl => cl.id === c.cliente_id))
      || clientes.find(cl => cl.nombre === c.empresa) || null;
    setRegistroCot({ cot: c, cliente: cliente ? { id: cliente.id, nombre: cliente.nombre } : null });
  };

  // El pipeline solo cuenta lo que sigue vivo: una cotización vencida o cancelada ya no es
  // negocio por cerrar. Contarlas infla el valor con cotizaciones muertas y
  // vuelve el número inútil para decidir.
  const abiertasVigentes = cots.filter(c => CL.esAbiertaVigente(c, hoy));
  const totalPipeline = abiertasVigentes.reduce((s, c) => s + (parseFloat(c.subtotal) || 0), 0);
  const vendidas = cots.filter(c => c.vendido).length;
  const totalCanceladas = cots.filter(c => CL.estaCancelada(c)).length;

  return (
    <div className="page">
      {ConfirmModal}
      <div className="section-header">
        <div>
          <h2 className="section-title">Cotizaciones</h2>
          <p className="section-subtitle">Genera y da seguimiento a cotizaciones de clientes.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`btn btn-sm ${showForm ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setShowForm(v => !v)}>
            <Icon name="plus" size={13}/> {showForm ? 'Cerrar' : 'Nueva cotización'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Generador de cotizaciones</h3>
              <p className="card-subtitle mono" style={{ fontSize: 11 }}>{nuevoCodigo || '...'}</p>
            </div>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 20 }}>

            {/* 1. Cliente */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-2)', marginBottom: 10 }}>1. Datos del cliente</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Cliente / Empresa</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select className="select" style={{ flex: 1 }} value={selectedCliente} onChange={e => setSelectedCliente(e.target.value)}>
                      <option value="">Selecciona cliente...</option>
                      {clientes.map(c => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowClienteNuevo(true)}>
                      <Icon name="plus" size={13}/> Nuevo cliente
                    </button>
                  </div>
                </div>
                {selectedCliente && (() => {
                  const c = clientes.find(x => x.nombre === selectedCliente);
                  return c ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div className="field"><label className="field-label">Email</label><input className="input" value={c.email || ''} disabled/></div>
                      <div className="field"><label className="field-label">Teléfono</label><input className="input" value={c.telefono || ''} disabled/></div>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>

            {/* 2. Productos */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-2)', marginBottom: 10 }}>2. Productos y precios</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="field">
                    <label className="field-label">Producto</label>
                    <select className="select" value={selectedSku} onChange={e => setSelectedSku(e.target.value)}>
                      {productos.map(p => <option key={p.sku} value={p.sku}>{p.sku} — {p.nombre} · Stock: {window.fmt.int(p.stock_bodega)}</option>)}
                    </select>
                    {prodObj && (() => {
                      // Indicador informativo de stock actual (no bloquea la cotización)
                      const stock = Number(prodObj.stock_bodega) || 0;
                      const minimo = Number(prodObj.stock_minimo) || 0;
                      const tone = stock <= 0 ? 'danger' : stock < minimo ? 'warn' : 'success';
                      return (
                        <div style={{ marginTop: 6 }}>
                          <span className={`badge badge-${tone}`}>
                            <span className="badge-dot"/>Stock bodega: {window.fmt.int(stock)} {prodObj.medida || 'uds.'}
                          </span>
                          {stock > 0 && stock < minimo && (
                            <span style={{ fontSize: 11, color: 'var(--fg-2)', marginLeft: 8 }}>debajo del mínimo ({window.fmt.int(minimo)})</span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <label className="field-label">Lista de precios</label>
                    <div className="tabs" style={{ marginTop: 4 }}>
                      {[['precio','Precio A'],['precio_2','Precio B'],['precio_3','Precio C']].map(([k,v]) => (
                        <button key={k} className={`tab ${listaPrecio === k ? 'active' : ''}`} onClick={() => setListaPrecio(k)}>{v}</button>
                      ))}
                    </div>
                    {(() => {
                      const c = Number(cantidad) || 0;
                      const tier = c <= 3 ? 0 : c <= 7 ? 1 : 2;
                      const tiers = [
                        { label: '1-3', key: 'PRECIO A' },
                        { label: '4-7', key: 'PRECIO B' },
                        { label: '8+',  key: 'PRECIO C' },
                      ];
                      return (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          {tiers.map((t, i) => (
                            <span key={i} style={{
                              fontSize: 11, padding: '2px 7px', borderRadius: 4,
                              background: i === tier ? 'var(--primary)' : 'var(--bg-2)',
                              color: i === tier ? '#fff' : 'var(--text-muted)',
                              fontWeight: i === tier ? 700 : 400,
                              border: i === tier ? '1.5px solid var(--primary)' : '1.5px solid transparent',
                            }}>
                              {i === tier ? '→ ' : ''}{t.label} MASTER: {t.key}
                            </span>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="field">
                      <label className="field-label">Cantidad</label>
                      <input className="input" type="number" min="1" value={cantidad} onChange={e => setCantidad(e.target.value === '' ? '' : Math.max(1, Number(e.target.value) || 1))} onBlur={() => setCantidad(v => (v === '' || Number(v) < 1) ? 1 : Number(v))}/>
                    </div>
                    <div className="field">
                      <label className="field-label">Precio unitario</label>
                      <input className="input mono" type="number" step="0.01" value={precioManual} onChange={e => setPrecioManual(Number(e.target.value) || 0)}/>
                    </div>
                  </div>
                  <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={agregarItem}>
                    <Icon name="plus" size={13}/> Agregar producto
                  </button>
                </div>

                <div>
                  {items.length === 0 ? (
                    <div className="empty" style={{ padding: 24 }}>
                      <div className="empty-icon"><Icon name="doc"/></div>
                      <div>Sin productos agregados</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {items.map((i, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', background: 'var(--bg-2)', borderRadius: 'var(--r-md)', border: '1px solid var(--line)' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="mono" style={{ fontSize: 11, color: 'var(--fg-2)' }}>{i.sku}</div>
                            <div style={{ fontSize: 12, fontWeight: 500 }} className="truncate">{i.nombre}</div>
                            <div className="mono" style={{ fontSize: 11 }}>{i.cantidad} × {window.fmt.mxn(i.precio)}</div>
                          </div>
                          <div className="mono" style={{ fontWeight: 600, fontSize: 13 }}>{window.fmt.mxn(i.total)}</div>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => removerItem(idx)}><Icon name="x" size={12}/></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Descuento + Totales */}
            {items.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 16, alignItems: 'start' }}>
                <div className="field">
                  <label className="field-label">Descuento (%)</label>
                  <input className="input mono" type="number" min="0" max="100" value={descuento} onChange={e => setDescuento(Number(e.target.value) || 0)}/>
                </div>
                <div style={{ padding: 12, background: 'var(--bg-2)', borderRadius: 'var(--r-md)', border: '1px solid var(--line)', fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--fg-2)' }}>Subtotal</span>
                    <span className="mono">{window.fmt.mxn(subtotalOriginal)}</span>
                  </div>
                  {descuento > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--danger)' }}>
                      <span>Descuento ({descuento}%)</span>
                      <span className="mono">-{window.fmt.mxn(descuentoMonto)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--fg-2)' }}>Envío{envioBase === 0 ? ' (gratis)' : ''}</span>
                      <span className="mono">{window.fmt.mxn(costoEnvio)}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {[
                        ['ninguno', 'Sin envío'],
                        ['base', `Envío estándar${envioBase === 0 ? ' (gratis)' : ` (${window.fmt.mxn(250)})`}`],
                        ['base2', `Envío económico${envioBase2 === 0 ? ' (gratis)' : ` (${window.fmt.mxn(150)})`}`],
                      ].map(([k, label]) => (
                        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: 'var(--fg-2)', userSelect: 'none', fontSize: 12 }}>
                          <input type="radio" name="tipoEnvio" checked={tipoEnvio === k} onChange={() => setTipoEnvio(k)}/>
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--fg-2)' }}>IVA (16%)</span>
                    <span className="mono">{window.fmt.mxn(iva)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 15, borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                    <span>Total</span>
                    <span className="mono">{window.fmt.mxn(totalFinal)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Condiciones */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-2)', marginBottom: 10 }}>3. Condiciones finales</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Forma de pago</label>
                  <select className="select" value={formaPago} disabled={metodoPagoEsPPD} onChange={e => setFormaPago(e.target.value)}>
                    {COT_FORMAS_PAGO.map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Método de pago</label>
                  <select className="select" value={metodoPago} onChange={e => setMetodoPago(e.target.value)}>
                    {METODO_PAGO.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Comentarios / Envío</label>
                  <select className="select" value={comentario} onChange={e => setComentario(e.target.value)}>
                    {COT_COMENTARIOS.map(c => <option key={c} value={c}>{c.length > 55 ? c.slice(0, 55) + '…' : c}</option>)}
                  </select>
                </div>
              </div>
              {comentario === 'OTROS...' && (
                <div className="field" style={{ marginTop: 10 }}>
                  <label className="field-label">Comentario personalizado</label>
                  <textarea className="input" rows={2} value={comentarioCustom} onChange={e => setComentarioCustom(e.target.value)} style={{ height: 'auto', resize: 'vertical' }}/>
                </div>
              )}
            </div>
          </div>

          <div className="card-footer">
            <button className="btn btn-secondary btn-sm" onClick={resetForm}>Cancelar</button>
            <button className="btn btn-primary btn-sm" disabled={!selectedCliente || items.length === 0 || submitting || !nuevoCodigo} onClick={() => askConfirm(`¿Guardar cotización ${nuevoCodigo} para ${selectedCliente} por ${window.fmt.mxn(totalFinal)}?`, guardar)}>
              {submitting
                ? <><span className="spinner"/> Guardando...</>
                : <><Icon name="check" size={13}/> Guardar cotización{nuevoCodigo ? ` · ${nuevoCodigo}` : ''}</>}
            </button>
          </div>
        </div>
      )}

      {relacionCodigo && (() => {
        const cot = cots.find(c => c.codigo_cotizacion === relacionCodigo);
        if (!cot) return null;
        const ed = relacionEdit;
        const setEd = (k, v) => setRelacionEdit(prev => ({ ...prev, [k]: v }));
        return (
          <div className="modal-backdrop" onClick={cerrarRelacion}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="card-header" style={{ padding: '16px 20px 12px' }}>
                <div>
                  <h3 className="card-title">Relacionar factura</h3>
                  <p className="card-subtitle mono" style={{ fontSize: 11 }}>
                    {cot.codigo_cotizacion} · {cot.empresa} · {window.fmt.mxn(cot.total)}
                  </p>
                </div>
                <button className="btn btn-ghost btn-icon btn-sm" onClick={cerrarRelacion}><Icon name="x" size={14}/></button>
              </div>
              <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: 12, color: 'var(--fg-2)' }}>
                  La factura aplica a toda la cotización (todos sus items): {(cot.items || []).map(i => i.nombre_producto).join(', ') || 'sin items'}.
                </p>
                <div className="field">
                  <label className="field-label">N° Factura</label>
                  <input className="input" value={ed.relacion_factura || ''}
                    onChange={e => setEd('relacion_factura', e.target.value)} placeholder="N° factura"/>
                  <span style={{ fontSize: 11, color: 'var(--fg-2)' }}>Déjalo vacío para quitar la factura: las ventas de esta cotización con esa factura regresan a pendientes.</span>
                </div>
                <div className="field">
                  <label className="field-label">Método de pago</label>
                  <select className="select" value={ed.forma_pago || ''} onChange={e => setEd('forma_pago', e.target.value)}>
                    <option value="">—</option>
                    {/* Valor fuera del catálogo (clave vieja o texto libre): se muestra tal cual en vez de quedar vacío. */}
                    {ed.forma_pago && !COT_FORMAS_PAGO.includes(ed.forma_pago) && (
                      <option value={ed.forma_pago}>{ed.forma_pago}</option>
                    )}
                    {COT_FORMAS_PAGO.map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Fecha de pago</label>
                  <input className="input" type="date" value={ed.fecha_pago || ''} onChange={e => setEd('fecha_pago', e.target.value)}/>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => setFirmaModal({ codigo: cot.codigo_cotizacion })}>
                    <Icon name="edit" size={12}/> Firmar
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={!cot.firma_envio}
                    onClick={() => setVerFirmaModal({ codigo: cot.codigo_cotizacion, firma_b64: cot.firma_envio })}>
                    <Icon name="eye" size={12}/> Ver firma
                  </button>
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => setComplementoModal({ codigo_cotizacion: cot.codigo_cotizacion, total: cot.total })}>
                    <Icon name="plus" size={12}/> Complemento de pago
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button className="btn btn-secondary btn-sm" disabled={savingRelacion} onClick={cerrarRelacion}>Cancelar</button>
                  <button className="btn btn-primary btn-sm" disabled={savingRelacion}
                    onClick={() => askConfirm(`¿Guardar la relación de ${cot.codigo_cotizacion}?`, guardarRelacion)}>
                    {savingRelacion ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Guardar relación</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {showClienteNuevo && window.ClienteNuevoModal && (
        <window.ClienteNuevoModal onCreated={clienteCreado} onClose={() => setShowClienteNuevo(false)}/>
      )}

      {firmaModal && (
        <div className="modal-backdrop" onClick={() => setFirmaModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ padding: '16px 20px 12px' }}>
              <div>
                <h3 className="card-title">Captura de firma digital</h3>
                <p className="card-subtitle mono" style={{ fontSize: 11 }}>{firmaModal.codigo}</p>
              </div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setFirmaModal(null)}><Icon name="x" size={14}/></button>
            </div>
            <div style={{ padding: '0 20px 20px' }}>
              <p style={{ fontSize: 12, color: 'var(--fg-2)', marginBottom: 10 }}>Dibuja la firma con el ratón o trackpad:</p>
              <CotFirmaCanvas
                onSave={guardarFirma}
                onCancel={() => setFirmaModal(null)}
                saving={savingFirma}
              />
            </div>
          </div>
        </div>
      )}

      {verFirmaModal && (
        <div className="modal-backdrop" onClick={() => setVerFirmaModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ padding: '16px 20px 12px' }}>
              <div>
                <h3 className="card-title">Firma digital</h3>
                <p className="card-subtitle mono" style={{ fontSize: 11 }}>{verFirmaModal.codigo}</p>
              </div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setVerFirmaModal(null)}><Icon name="x" size={14}/></button>
            </div>
            <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {verFirmaModal.firma_b64 ? (
                <>
                  <img
                    src={`data:image/png;base64,${verFirmaModal.firma_b64}`}
                    alt={`Firma ${verFirmaModal.codigo}`}
                    style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', background: '#fff' }}
                  />
                  <a
                    href={`data:image/png;base64,${verFirmaModal.firma_b64}`}
                    download={`firma_${verFirmaModal.codigo}.png`}
                    className="btn btn-ghost btn-sm"
                    style={{ alignSelf: 'flex-end' }}
                  >
                    <Icon name="doc" size={13}/> Descargar PNG
                  </a>
                </>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--fg-2)' }}>Esta cotización aún no tiene firma registrada.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {complementoModal && (
        <div className="modal-backdrop" onClick={() => setComplementoModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ padding: '16px 20px 12px' }}>
              <div>
                <h3 className="card-title">Complemento de pago</h3>
                <p className="card-subtitle mono" style={{ fontSize: 11 }}>
                  {complementoModal.codigo_cotizacion} · Total {window.fmt.mxn(totalComplemento)} · Pagado {window.fmt.mxn(pagadoComplemento)} · Saldo {window.fmt.mxn(saldoComplemento)}
                </p>
              </div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setComplementoModal(null)}><Icon name="x" size={14}/></button>
            </div>
            <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-2)', marginBottom: 8 }}>Complementos registrados</div>
                {loadingComplementos ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--fg-2)' }}><span className="spinner"/> Cargando...</div>
                ) : complementos.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--fg-2)' }}>Sin complementos registrados.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {complementos.map((c, idx) => (
                      <div key={c.id || idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 10px', background: 'var(--bg-2)', borderRadius: 'var(--r-md)', border: '1px solid var(--line)', fontSize: 12 }}>
                        <span className="mono">{c.complemento ?? JSON.stringify(c)}</span>
                        <span style={{ display: 'flex', gap: 8 }}>
                          {c.pago != null && <span className="mono" style={{ fontWeight: 600 }}>{window.fmt.mxn(c.pago)}</span>}
                          {c.fecha && <span style={{ color: 'var(--fg-2)' }}>{window.fmt.date(c.fecha)}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 10 }}>
                <div className="field">
                  <label className="field-label">Nuevo complemento</label>
                  <input className="input" value={nuevoComplemento} onChange={e => setNuevoComplemento(e.target.value)} placeholder="Ingresa el complemento de pago"/>
                </div>
                <div className="field">
                  <label className="field-label">Pago</label>
                  <input className="input mono" type="number" min="0" step="0.01" max={saldoComplemento}
                    value={nuevoPago}
                    onChange={e => setNuevoPago(e.target.value)}
                    placeholder="0.00"/>
                </div>
              </div>
              {pagoExcedeTotal && (
                <div style={{ fontSize: 12, color: 'var(--danger)' }}>
                  El pago no puede superar el saldo pendiente ({window.fmt.mxn(saldoComplemento)}) — total {window.fmt.mxn(totalComplemento)} menos {window.fmt.mxn(pagadoComplemento)} ya registrados.
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setComplementoModal(null)}>Cerrar</button>
                <button className="btn btn-primary btn-sm" disabled={!nuevoComplemento || !nuevoPago || pagoExcedeTotal || savingComplemento} onClick={guardarComplemento}>
                  {savingComplemento ? <><span className="spinner"/> Guardando...</> : <><Icon name="check" size={13}/> Agregar</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {registroCot && (
        <window.CrmRegistroModal
          cliente={registroCot.cliente}
          cotizacion={{ codigo: registroCot.cot.codigo_cotizacion, empresa: registroCot.cot.empresa }}
          onClose={() => setRegistroCot(null)}
          onSaved={() => recargarCotizaciones()}/>
      )}

      {cancelarModal && (
        <div className="modal-backdrop" onClick={cerrarCancelar}>
          <div className="modal" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ padding: '16px 20px 12px' }}>
              <div>
                <h3 className="card-title">Cancelar cotización</h3>
                <p className="card-subtitle mono" style={{ fontSize: 11 }}>{cancelarModal.codigo_cotizacion} · {cancelarModal.empresa}</p>
              </div>
              <button className="btn btn-ghost btn-icon btn-sm" disabled={!!cancelando} onClick={cerrarCancelar}><Icon name="x" size={14}/></button>
            </div>
            <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--fg-1)', lineHeight: 1.6, margin: 0 }}>
                La cotización <b>no se elimina</b>: queda inactiva. Ya no podrá cotizar envíos ni generar guías con Skydropx, y dejará de aparecer en Ventas. Se puede reactivar después.
              </p>
              {enviosGenerados[cancelarModal.codigo_cotizacion] && (
                <div style={{ fontSize: 12, color: 'var(--warn)' }}>
                  Ojo: ya tiene una guía de Skydropx. Cancelar la cotización no cancela la guía; hay que gestionarla en Skydropx.
                </div>
              )}
              <div className="field">
                <label className="field-label">Motivo (opcional)</label>
                <textarea className="input" rows={3} maxLength={500} autoFocus value={motivoCancelar}
                  onChange={e => setMotivoCancelar(e.target.value)} placeholder="Ej. el cliente ya no la necesita"/>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" disabled={!!cancelando} onClick={cerrarCancelar}>Volver</button>
                <button className="btn btn-primary btn-sm" disabled={!!cancelando} onClick={confirmarCancelar}>
                  {cancelando ? <><span className="spinner"/> Cancelando...</> : <><Icon name="check" size={13}/> Cancelar cotización</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {envioModal && window.SkydropxEnvioModal && (
        <window.SkydropxEnvioModal
          cot={envioModal}
          user={user}
          envio={enviosGenerados[envioModal.codigo_cotizacion] || null}
          // Se recarga del backend en vez de parchear el estado local: el estatus
          // lo mueve el webhook, y pudo cambiar mientras el modal estaba abierto.
          // Generar una guía descuenta saldo, así que se recarga junto con los envíos.
          onClose={() => { setEnvioModal(null); cargarEnvios(); cargarSaldo(); }}
          onGuiaGenerada={() => { cargarEnvios(); cargarSaldo(); }}
        />
      )}

      <div className="dash-kpis">
        {/* Las etiquetas dicen "vigentes" a propósito: los dos últimos KPIs
            excluyen las vencidas, y sin decirlo no cuadrarían con la pestaña
            Abiertas, que sí las incluye. */}
        <window.MiniStat label="Total cotizaciones" value={cots.length} icon="doc"/>
        <window.MiniStat label="Abiertas vigentes" value={abiertasVigentes.length} icon="clock" tone="warn"/>
        <window.MiniStat label="Vendidas" value={vendidas} icon="check" tone="success"/>
        <window.MiniStat label="Pipeline vigente" value={window.fmt.mxn(totalPipeline)} icon="cash"/>
        {/* Saldo Skydropx. Si no se pudo leer se muestra "—" en vez de $0.00:
            un cero se interpretaría como "sin saldo" y frenaría envíos por error.
            Umbral de aviso arbitrario (500 MXN ≈ 2-3 guías); ajustable. */}
        <window.MiniStat
          label="Saldo Skydropx"
          value={saldoSky?.saldo != null ? window.fmt.mxn(saldoSky.saldo) : '—'}
          icon="wallet"
          tone={saldoSky?.saldo == null ? undefined
            : saldoSky.saldo <= 0 ? 'danger'
            : saldoSky.saldo < 500 ? 'warn'
            : undefined}
        />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header">
          <div style={{ display: 'flex', gap: 8, flex: 1 }}>
            <div className="input-group" style={{ maxWidth: 320, flex: 1 }}>
              <span className="input-group-icon"><Icon name="search" size={14}/></span>
              <input className="input" placeholder="Buscar cotización o cliente..." value={q} onChange={e => setQ(e.target.value)}/>
            </div>
            <div className="tabs">
              {[
                ['vigentes', 'Vigentes'],
                ['vencidas', 'Vencidas'],
                ['abiertas', 'Abiertas'],
                ['vendidas', 'Vendidas'],
                ['canceladas', `Canceladas${totalCanceladas ? ` · ${totalCanceladas}` : ''}`],
                ['todos', 'Todas'],
              ].map(([k, label]) => (
                <button key={k} className={`tab ${estado === k ? 'active' : ''}`} onClick={() => setEstado(k)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Código</th><th>Cliente</th><th>Fecha</th><th>Vence</th><th className="td-right">Items</th><th className="td-right">Subtotal</th><th className="td-right">Total</th><th>Estado</th><th>Seguimiento</th><th>Envío</th><th></th></tr></thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={11}>
                    <div className="empty" style={{ padding: 24 }}>
                      <div className="empty-icon"><Icon name="doc"/></div>
                      <div>Sin cotizaciones en esta vista</div>
                      <div className="empty-detail">
                        {q
                          ? `Ninguna coincide con "${q}".`
                          : estado === 'vigentes'
                            ? 'Ninguna cotización sigue vigente hoy. Revisa Vencidas o Todas.'
                            : estado === 'vencidas'
                              ? 'Ninguna cotización ha vencido.'
                              : estado === 'canceladas'
                                ? 'No hay cotizaciones canceladas.'
                                : 'Cambia de pestaña para ver otras cotizaciones.'}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              {filtered.map(c => (
                <tr key={c.codigo_cotizacion} style={CL.estaCancelada(c) ? { opacity: 0.6 } : undefined}>
                  <td className="mono" style={{ fontSize: 12, fontWeight: 500 }}>{c.codigo_cotizacion}</td>
                  <td>{c.empresa}</td>
                  <td className="td-muted">{window.fmt.date(c.fecha)}</td>
                  <td className="td-muted">
                    {(() => {
                      if (!c.fecha_vencimiento) return '—';
                      // Se recorta a YYYY-MM-DD para que fmt.date la arme como fecha
                      // local: pasarle "2026-09-15 12:12:43" depende del navegador.
                      const fecha = window.fmt.date(String(c.fecha_vencimiento).slice(0, 10));
                      return (c.vendido || esVigente(c))
                        ? fecha
                        : <span style={{ color: 'var(--danger)' }} title="Cotización vencida">{fecha}</span>;
                    })()}
                  </td>
                  <td className="td-right mono">
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {(c.items || []).map((item, index) => (
                        <li key={`${index}-${item.nombre_producto}`}
                          style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, padding: '2px 0' }}>
                          {item.nombre_producto}
                          {/* La factura es de toda la cotización: cada botón abre el mismo modal. */}
                          {!!c.vendido && (
                            <button type="button" className="btn btn-ghost btn-sm"
                              title={c.relacion_factura ? `Factura ${c.relacion_factura}: editar relación` : 'Relacionar factura'}
                              onClick={() => abrirRelacion(c)}>
                              {c.relacion_factura ? (
                                <>
                                  <span className="badge badge-success"><span className="badge-dot"/>Facturada</span>
                                  <span className="mono">{String(c.relacion_factura).slice(0, 8)}…</span>
                                  <Icon name="edit" size={12}/>
                                </>
                              ) : (
                                <><Icon name="doc" size={12}/> Relacionar factura</>
                              )}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="td-right mono">{window.fmt.mxn(c.subtotal)}</td>
                  <td className="td-right mono" style={{ fontWeight: 500 }}>{window.fmt.mxn(c.total)}</td>
                  <td>
                    {CL.estaCancelada(c) ? (
                      <span className="badge badge-danger"
                        title={[c.cancelada_por && `Cancelada por ${c.cancelada_por}`, c.fecha_cancelada && String(c.fecha_cancelada).slice(0, 10), c.motivo_cancelacion && `Motivo: ${c.motivo_cancelacion}`].filter(Boolean).join(' · ') || 'Cotización cancelada'}>
                        <span className="badge-dot"/>Cancelada
                      </span>
                    ) : (
                      <span className={`badge badge-${c.vendido ? 'success' : c.estado === 'Seguimiento' ? 'warn' : 'info'}`}>
                        <span className="badge-dot"/>{c.estado}
                      </span>
                    )}
                  </td>
                  <td style={{ minWidth: 170 }}>
                    {(() => {
                      const codigo = c.codigo_cotizacion;
                      const anterior = CL.textoSeguimientoAnterior(c);
                      const prox = CL.proximaAccionDe(c);
                      const cancelada = CL.estaCancelada(c);
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                          {CL.puedeRegistrarInteraccion(c) && (
                            <button className="btn btn-secondary btn-sm" onClick={() => abrirRegistro(c)}>
                              <Icon name="plus" size={12}/> Registrar interacción
                            </button>
                          )}
                          {c.vendido && !cancelada && (() => {
                            const orden = ordenes[codigo];
                            const est = CL.estadoVendida(orden);
                            if (est === 'cargando') return <span className="td-muted" style={{ fontSize: 12 }}><span className="spinner"/> Vendida</span>;
                            if (est === 'sin_orden') return <span className="badge badge-success"><span className="badge-dot"/>Vendida · sin orden</span>;
                            return (
                              <>
                                <span className="badge badge-success"><span className="badge-dot"/>Vendida</span>
                                <button className="btn btn-ghost btn-sm" onClick={() => verOrden(orden)}>Ver orden de venta <Icon name="chevRight" size={12}/></button>
                              </>
                            );
                          })()}
                          {prox && (
                            <div style={{ fontSize: 12 }} title="Próxima acción programada en el seguimiento de esta cotización">
                              <span className="td-muted">Próxima: </span>{prox.accion || 'Seguimiento'} · <span className="mono">{window.fmt.date(prox.fecha)}</span>
                              {prox.vencida && <span className="badge badge-danger" style={{ marginLeft: 6 }}>Vencida</span>}
                            </div>
                          )}
                          {anterior && (
                            <div className="td-muted" style={{ fontSize: 11 }} title="Seguimiento anterior (solo lectura)">
                              Seguimiento anterior: {anterior}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td>
                    {(() => {
                      const envio = enviosGenerados[c.codigo_cotizacion];
                      if (!envio) {
                        const bloqueada = !CL.puedeEnviar(c);
                        return (
                          <button className="btn btn-ghost btn-sm sky-btn-tabla" onClick={() => abrirSkydropx(c)}
                            disabled={bloqueada}
                            title={bloqueada ? 'Cotización cancelada: no cotiza envíos ni genera guías' : 'Cotizar envío con Skydropx'}>
                            <Icon name="pkg" size={12} /> Cotizar envío
                          </button>
                        );
                      }
                      return (
                        <button className="btn btn-ghost btn-sm sky-celda-envio" onClick={() => abrirSkydropx(c)}
                          title={`${envio.carrier || 'Guía'} · ${envio.tracking_number || ''} — ${envio.estatus_descripcion || envio.estatus_texto}`}>
                          <span className={`badge badge-${envio.estatus_tono}`}>
                            <span className="badge-dot" />{envio.estatus_texto}
                          </span>
                          <span className="mono sky-celda-track">{envio.tracking_number || 'sin rastreo'}</span>
                          {(conteoEnvios[c.codigo_cotizacion] || 0) > 1 && (
                            <span className="sky-celda-track" title="Envíos activos de esta cotización (máximo 10)">
                              {conteoEnvios[c.codigo_cotizacion]} envíos
                            </span>
                          )}
                        </button>
                      );
                    })()}
                  </td>
                  <td className="td-right">
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                      {(() => {
                        // Cancelar solo anticipa lo que el backend valida (autor o gerencia; no
                        // vendida, facturada ni ya cancelada). Reactivar solo en las canceladas.
                        const ocupada = cancelando === c.codigo_cotizacion;
                        if (CL.estaCancelada(c)) {
                          const regla = CL.puedeReactivar(c, user, gerencia);
                          return (
                            <button className="btn btn-ghost btn-sm" disabled={!regla.ok || ocupada}
                              title={regla.ok ? 'Reactivar cotización' : regla.motivo}
                              onClick={() => reactivarCotizacion(c)}>
                              {ocupada ? <span className="spinner"/> : <><Icon name="refresh" size={12}/> Reactivar</>}
                            </button>
                          );
                        }
                        if (CL.puedeReabrir(c, gerencia)) {
                          return (
                            <button className="btn btn-ghost btn-sm" disabled={reabriendo === c.codigo_cotizacion}
                              title="Reabrir cotización vendida (solo gerencia)" onClick={() => reabrirCotizacion(c)}>
                              {reabriendo === c.codigo_cotizacion ? <span className="spinner"/> : <><Icon name="refresh" size={12}/> Reabrir</>}
                            </button>
                          );
                        }
                        const regla = CL.puedeCancelar(c, user, gerencia);
                        return (
                          <button className="btn btn-ghost btn-sm" disabled={!regla.ok || ocupada}
                            title={regla.ok ? 'Cancelar cotización (no se elimina)' : regla.motivo}
                            onClick={() => abrirCancelar(c)}>
                            <Icon name="x" size={12}/> Cancelar
                          </button>
                        );
                      })()}
                      <button className="btn btn-ghost btn-sm" disabled={verLoading === c.codigo_cotizacion} onClick={() => verCotizacion(c.codigo_cotizacion)}>
                        {verLoading === c.codigo_cotizacion ? <span className="spinner"/> : <>Ver <Icon name="chevRight" size={12}/></>}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

window.PageCotizaciones = PageCotizaciones;
