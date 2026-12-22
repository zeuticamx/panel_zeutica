// ===== Inventario: hoja de inventario físico en PDF =====
// Dual: global en el navegador (window.hojaInventario) y CommonJS en tests.
// El PDF lo arma el backend (POST /inventario/hoja-conteo); aquí solo la petición.
// Sin sufijo «-logica» a propósito: la app móvil no tiene esta función.
(function (root) {
  const ETIQUETAS_STOCK = { bajo: 'Stock bajo', critico: 'Stock crítico' };

  function describirFiltros({ q, cat, stockFilter } = {}) {
    const partes = [];
    if (String(q || '').trim()) partes.push(`Búsqueda: ${String(q).trim()}`);
    if (cat && cat !== 'Todas') partes.push(`Categoría: ${cat}`);
    if (ETIQUETAS_STOCK[stockFilter]) partes.push(ETIQUETAS_STOCK[stockFilter]);
    return partes.join(', ').slice(0, 200);
  }

  // Sin filtros se manda skus = null (todo el inventario, incluidas tarjetas fuera del catálogo).
  function armarPeticion({ filtrados, q, cat, stockFilter, agrupar, ciego } = {}) {
    const filtros = describirFiltros({ q, cat, stockFilter });
    return {
      skus: filtros ? (filtrados || []).map(p => String(p.sku)) : null,
      agrupar: agrupar === 'ubicacion' ? 'ubicacion' : 'sku',
      ciego: !!ciego,
      filtros,
    };
  }

  const mod = { describirFiltros, armarPeticion };
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.hojaInventario = mod;
})(typeof self !== 'undefined' ? self : this);
