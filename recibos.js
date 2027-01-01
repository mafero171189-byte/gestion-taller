// recibos.js — Recibo interno de una orden entregada: vista previa, número, PDF y WhatsApp.
// index.html lo carga unos segundos después de entrar, al pedir un recibo (ver
// abrirReciboDesdePDFModal) o en el link del cliente (ver descargarReciboPublico). El recibo de
// las ventas de mostrador sigue en index.html. Si este archivo falla, el resto de la app anda.

(function () {
    const ESTILOS = `
        body.dark-mode #modalReciboPreview > div { background: var(--navy-900) !important; }
        body.dark-mode #reciboPreviewContenido [style*="background:var(--indigo-50)"],
        body.dark-mode #reciboPreviewContenido [style*="background: var(--indigo-50)"] { background: var(--navy-880) !important; }
        body.dark-mode #reciboPreviewContenido { color: var(--gray-200) !important; }
    `;

    const MODAL = `
    <div id="modalReciboPreview" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.82);z-index:15000;display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);">
      <div style="background:white;border-radius:20px;width:92%;max-width:420px;max-height:90vh;overflow-y:auto;box-shadow:0 30px 80px rgba(0,0,0,0.45);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
        <div style="background:linear-gradient(135deg,var(--primary),var(--secondary));padding:18px 22px;border-radius:20px 20px 0 0;display:flex;justify-content:space-between;align-items:center;">
          <div style="color:white;font-family:'Outfit',sans-serif;font-size:16px;font-weight:800;">🧾 Recibo Interno</div>
          <button onclick="cerrarModalRecibo()" style="background:rgba(255,255,255,0.1);border:none;color:white;width:30px;height:30px;border-radius:50%;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;">✕</button>
        </div>
        <div id="reciboPreviewContenido" style="padding:22px 24px;font-family:'Outfit',sans-serif;"></div>
        <div style="padding:16px 22px 20px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--gray-100);">
          <button id="btnReciboDescargar" onclick="factDescargarReciboPDF()" style="width:100%;padding:14px;background:linear-gradient(135deg,var(--secondary),var(--navy-700));color:white;border:none;border-radius:12px;font-family:'Outfit',sans-serif;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(30,77,140,0.35);">⬇️ DESCARGAR PDF</button>
          <button id="btnReciboWapp" onclick="factEnviarReciboWapp()" style="width:100%;padding:13px;background:var(--wapp);color:white;border:none;border-radius:12px;font-family:'Outfit',sans-serif;font-size:14px;font-weight:800;cursor:pointer;">📲 ENVIAR POR WHATSAPP</button>
          <button onclick="cerrarModalRecibo()" style="width:100%;padding:11px;background:transparent;color:var(--gray-500);border:none;border-radius:12px;font-family:'Outfit',sans-serif;font-size:13px;font-weight:700;cursor:pointer;">Cerrar</button>
        </div>
      </div>
    </div>
    `;

    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    document.body.insertAdjacentHTML('beforeend', MODAL);
})();

(function() {

    // ── Estado interno ──────────────────────────────────────────────────────
    let _factOrdenesVisibles = [];   // órdenes filtradas mostradas en tabla
    let _factSeleccionados   = [];   // IDs seleccionados
    let _factReciboActual    = null; // orden del recibo en preview
    let _factNroRecibo       = null; // número asignado al recibo en curso
    const FACT_CACHE_KEY     = () => 'st_fact_nro_' + (window.currentUser || '');

    // ── Helpers ─────────────────────────────────────────────────────────────
    function _fmtMonto(n) {
        return (window.fmt || new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0 })).format(n || 0);
    }

    function _parseFechaOrden(r) {
        // Soporta "DD/M/YYYY, HH:MM:SS", "DD/MM/YYYY HH:MM:SS", "DD/MM/YYYY", ISO
        const raw = _fechaConBarras(r.fechaEntrega || r.fechaEstado || r.fecha);
        if (!raw) return null;
        try {
            if (raw.includes('/')) {
                const solofecha = raw.split(/[\s,]/)[0]; // "15/3/2026"
                const partes = solofecha.split('/');
                if (partes.length === 3) {
                    const dd = parseInt(partes[0], 10);
                    const mm = parseInt(partes[1], 10);
                    const yy = parseInt(partes[2], 10);
                    if (!isNaN(dd) && !isNaN(mm) && !isNaN(yy) && yy > 1000) {
                        return new Date(yy, mm - 1, dd);
                    }
                }
            }
            const d = new Date(raw);
            return isNaN(d) ? null : d;
        } catch(e) { return null; }
    }

    function _fechaStr(r) {
        const d = _parseFechaOrden(r);
        if (!d || isNaN(d)) return r.fechaEntrega || r.fecha || '—';
        return d.toLocaleDateString(_localeActual, { day:'2-digit', month:'2-digit', year:'numeric' });
    }

    function _totalOrden(r) {
        const precio   = parseFloat(r.precio) || 0;
        const descMonto = parseFloat(r.descuentoMonto) || 0;
        return Math.max(0, precio - descMonto);
    }

    function _siguienteNroRecibo() {
        const key = FACT_CACHE_KEY();
        const actual = parseInt(localStorage.getItem(key) || '0', 10);
        const siguiente = actual + 1;
        localStorage.setItem(key, String(siguiente));
        return siguiente;
    }

    // ── Inicializar filtros al abrir el módulo ───────────────────────────────
    window.initFacuracionFiltros = function() {
        const hoy  = new Date();
        const y    = hoy.getFullYear();
        const m    = String(hoy.getMonth() + 1).padStart(2, '0');
        const d    = String(hoy.getDate()).padStart(2, '0');
        const iso  = `${y}-${m}-${d}`;
        const primerDia = `${y}-${m}-01`;

        const desde = document.getElementById('factFiltroDesde');
        const hasta = document.getElementById('factFiltroHasta');
        if (desde && !desde.value) desde.value = primerDia;
        if (hasta && !hasta.value) hasta.value = iso;
    };

    window.factMesActual = function() {
        const hoy  = new Date();
        const y    = hoy.getFullYear();
        const m    = String(hoy.getMonth() + 1).padStart(2, '0');
        const d    = String(hoy.getDate()).padStart(2, '0');
        document.getElementById('factFiltroDesde').value = `${y}-${m}-01`;
        document.getElementById('factFiltroHasta').value = `${y}-${m}-${d}`;
        renderTablaFacturacion();
    };

    // ── Render tabla ─────────────────────────────────────────────────────────
    window.renderTablaFacturacion = function() {
        initFacuracionFiltros();

        const desde     = document.getElementById('factFiltroDesde').value;
        const hasta     = document.getElementById('factFiltroHasta').value;
        const buscar    = (document.getElementById('factFiltroBuscar').value || '').toLowerCase().trim();

        const filtroCmp = document.getElementById('factFiltroComprobante').value;

        const desdeDate = desde ? new Date(desde + 'T00:00:00') : null;
        const hastaDate = hasta ? new Date(hasta + 'T23:59:59') : null;

        // Combinar activas + archivadas que sean Entregado
        const todasEntregadas = [
            ...(window.registros || []),
            ...(window.registrosArchivados || [])
        ].filter(r => r.estado === 'Entregado');

        // Filtrar por fecha
        let filtradas = todasEntregadas.filter(r => {
            const fd = _parseFechaOrden(r);
            if (desdeDate && fd && fd < desdeDate) return false;
            if (hastaDate && fd && fd > hastaDate) return false;
            return true;
        });

        // Filtrar por búsqueda
        if (buscar) {
            filtradas = filtradas.filter(r =>
                (r.cliente || '').toLowerCase().includes(buscar) ||
                (r.equipo  || '').toLowerCase().includes(buscar) ||
                (r.modelo  || '').toLowerCase().includes(buscar) ||
                (r.orden   || '').toLowerCase().includes(buscar)
            );
        }

        // Filtrar por comprobante
        if (filtroCmp === 'sin') filtradas = filtradas.filter(r => !r.nroRecibo);
        if (filtroCmp === 'con') filtradas = filtradas.filter(r =>  r.nroRecibo);

        // Ordenar por fecha desc
        filtradas.sort((a, b) => {
            const da = _parseFechaOrden(a), db = _parseFechaOrden(b);
            if (!da && !db) return 0;
            if (!da) return 1;
            if (!db) return -1;
            return db - da;
        });

        _factOrdenesVisibles = filtradas;
        _factSeleccionados   = [];
        _actualizarBarraMultiple();

        // Resumen
        const totalMonto = filtradas.reduce((s, r) => s + _totalOrden(r), 0);
        const conRecibo  = filtradas.filter(r => r.nroRecibo).length;
        const sinRecibo  = filtradas.length - conRecibo;
        const resumenEl  = document.getElementById('factResumen');
        if (resumenEl) {
            resumenEl.innerHTML = [
                { label: 'Órdenes', valor: filtradas.length, color: '#1e4d8c', bg: '#eff6ff', border: '#bfdbfe' },
                { label: 'Total facturado', valor: _fmtMonto(totalMonto), color: '#059669', bg: '#f0fdf4', border: '#bbf7d0' },
                { label: 'Con recibo', valor: conRecibo, color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
                { label: 'Sin recibo', valor: sinRecibo, color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
            ].map(c => `
                <div style="flex:1;min-width:120px;background:${c.bg};border:1.5px solid ${c.border};border-radius:12px;padding:14px 16px;">
                  <div style="font-size:11px;font-weight:800;color:${c.color};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">${c.label}</div>
                  <div style="font-size:20px;font-weight:900;color:${c.color};font-family:'Outfit',sans-serif;">${c.valor}</div>
                </div>
            `).join('');
        }

        // Tabla
        const tbody = document.getElementById('factTableBody');
        if (!tbody) return;

        if (filtradas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="padding:40px;text-align:center;color:#9ca3af;font-family:'Outfit',sans-serif;font-size:14px;">No hay órdenes entregadas en el período seleccionado.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtradas.map(r => {
            const total      = _totalOrden(r);
            const equipoFull = [r.equipo, r.marca, r.modelo].filter(Boolean).join(' ');
            const tieneRecibo = !!r.nroRecibo;
            const badgeRecibo = tieneRecibo
                ? `<span style="background:#f0fdf4;color:#059669;border:1.5px solid #bbf7d0;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:800;white-space:nowrap;">✅ Recibo #${r.nroRecibo}</span>`
                : `<span style="background:#fffbeb;color:#d97706;border:1.5px solid #fde68a;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:800;white-space:nowrap;">⏳ Sin emitir</span>`;
            return `<tr style="border-bottom:1px solid #f3f4f6;transition:background 0.15s;" onmouseover="this.style.background='#f9fafb'" onmouseout="this.style.background='white'">
                <td style="padding:12px 14px;">
                  <input type="checkbox" class="fact-check" data-id="${r.id}" onchange="factOnCheck(this)"
                    style="width:16px;height:16px;accent-color:#1e4d8c;cursor:pointer;" ${_factSeleccionados.includes(r.id) ? 'checked' : ''}>
                </td>
                <td style="padding:12px 14px;font-family:'Outfit',sans-serif;font-size:13px;font-weight:700;color:#1e4d8c;white-space:nowrap;">${escaparHTML(r.orden || r.id.slice(-6))}</td>
                <td style="padding:12px 14px;font-family:'Outfit',sans-serif;font-size:13px;color:#6b7280;white-space:nowrap;">${_fechaStr(r)}</td>
                <td style="padding:12px 14px;font-family:'Outfit',sans-serif;font-size:13px;font-weight:600;color:#111827;">${escaparHTML(r.cliente || '—')}</td>
                <td style="padding:12px 14px;font-family:'Outfit',sans-serif;font-size:13px;color:#6b7280;">${escaparHTML(equipoFull || '—')}</td>
                <td style="padding:12px 14px;font-family:'Outfit',sans-serif;font-size:14px;font-weight:800;color:#111827;text-align:right;white-space:nowrap;">${_fmtMonto(total)}</td>
                <td style="padding:12px 14px;text-align:center;">${badgeRecibo}</td>
                <td style="padding:12px 14px;text-align:center;">
                  <button onclick="factVerRecibo('${r.id}')"
                    style="padding:7px 14px;background:${tieneRecibo ? '#f0fdf4' : 'linear-gradient(135deg,#1e4d8c,#0e2a5e)'};color:${tieneRecibo ? '#059669' : 'white'};border:${tieneRecibo ? '1.5px solid #bbf7d0' : 'none'};border-radius:8px;font-family:'Outfit',sans-serif;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
                    ${tieneRecibo ? '🔄 Reimprimir' : '🧾 Emitir'}
                  </button>
                </td>
              </tr>`;
        }).join('');

        // Sincronizar checkAll
        const checkAll = document.getElementById('factCheckAll');
        if (checkAll) checkAll.checked = false;
    };

    // ── Selección ────────────────────────────────────────────────────────────
    window.factOnCheck = function(el) {
        const id = el.dataset.id;
        if (el.checked) {
            if (!_factSeleccionados.includes(id)) _factSeleccionados.push(id);
        } else {
            _factSeleccionados = _factSeleccionados.filter(x => x !== id);
        }
        _actualizarBarraMultiple();
    };

    window.factToggleAll = function(checked) {
        _factSeleccionados = checked ? _factOrdenesVisibles.map(r => r.id) : [];
        document.querySelectorAll('.fact-check').forEach(cb => { cb.checked = checked; });
        _actualizarBarraMultiple();
    };

    window.factDeseleccionarTodo = function() {
        _factSeleccionados = [];
        document.querySelectorAll('.fact-check').forEach(cb => { cb.checked = false; });
        const checkAll = document.getElementById('factCheckAll');
        if (checkAll) checkAll.checked = false;
        _actualizarBarraMultiple();
    };

    function _actualizarBarraMultiple() {
        const barra  = document.getElementById('factBarraMultiple');
        const texto  = document.getElementById('factBarraTexto');
        const n      = _factSeleccionados.length;
        if (barra) barra.style.display = n > 0 ? 'flex' : 'none';
        if (texto) texto.textContent   = `${n} orden${n !== 1 ? 'es' : ''} seleccionada${n !== 1 ? 's' : ''}`;
    }

    // ── Generar recibo único ──────────────────────────────────────────────────
    window.factVerRecibo = function(id) {
        const r = [...(window.registros || []), ...(window.registrosArchivados || [])].find(x => x.id === id);
        if (!r) return;
        _factReciboActual = r;
        _mostrarPreviewRecibo(r);
    };

    window.factGenerarRecibosSeleccionados = function() {
        if (_factSeleccionados.length === 0) return;
        if (_factSeleccionados.length === 1) {
            factVerRecibo(_factSeleccionados[0]);
            return;
        }
        // Múltiples: generar PDF batch directo sin preview
        _generarPDFBatch(_factSeleccionados);
    };

    function _getConfPath() {
        const u = window.currentUser;
        return (u === 'Admin' || window.isUserAdmin) ? 'configuracion/admin' : 'usuarios_registrados/' + u;
    }

    function _mostrarPreviewRecibo(r) {
        const modal = document.getElementById('modalReciboPreview');
        const cont  = document.getElementById('reciboPreviewContenido');
        if (!modal || !cont) return;

        cont.innerHTML = '<div style="text-align:center;padding:30px;color:#9ca3af;font-family:\'Outfit\',sans-serif;">Cargando...</div>';
        modal.style.display = 'flex';

        window.db.ref(_getConfPath()).once('value').then(snap => {
            const conf = snap.val() || {};
            _renderPreviewConf(r, conf);
        }).catch(() => _renderPreviewConf(r, {}));
    }

    function _renderPreviewConf(r, conf) {
        const modal = document.getElementById('modalReciboPreview');
        const cont  = document.getElementById('reciboPreviewContenido');
        if (!modal || !cont) return;

        const tallerNombre = conf.nombreTaller || 'Mi Taller Web';
        const tallerSub    = conf.subtitulo    || 'Servicio Técnico';
        const tallerWapp   = conf.wappTicket   || '';
        const terminos     = conf.garantia     || '';
        const nroRecibo    = r.nroRecibo || ('REC-' + String(_siguienteNroRecibo()).padStart(4, '0'));

        const total      = _totalOrden(r);
        const sena       = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
        const saldoCob   = parseFloat(r.saldoCobrado) || 0;
        const descMonto  = parseFloat(r.descuentoMonto) || 0;
        const descEntrega = parseFloat(r.descuentoEntregaMonto) || 0;
        const equipoFull = [r.equipo, r.marca, r.modelo].filter(Boolean).join(' ');
        // OJO: no usar "|| total" acá — si no se cobró nada, sena+saldoCob da 0,
        // y en JS "0 || total" descarta el 0 por ser falsy y muestra el total
        // completo como si estuviera pagado. Bug real que mostraba "TOTAL
        // ABONADO" con el precio entero en órdenes "Entregado sin cobrar".
        const totalNeto      = Math.max(total - descEntrega, 0);
        const abonado        = Math.min(sena + saldoCob, totalNeto);
        const saldoPendiente = Math.max(totalNeto - abonado, 0);

        cont.innerHTML = `
          <div style="text-align:center;margin-bottom:18px;padding-bottom:16px;border-bottom:2px dashed #e5e7eb;">
            ${conf.logo ? `<img src="${logoSeguro(conf.logo)}" style="max-height:48px;max-width:150px;object-fit:contain;margin-bottom:10px;border-radius:6px;display:block;margin-left:auto;margin-right:auto;">` : ''}
            <div style="font-size:13px;font-weight:900;color:#111827;letter-spacing:0.5px;">${escaparHTML(tallerNombre)}</div>
            <div style="font-size:12px;color:#6b7280;margin-top:2px;">${escaparHTML(tallerSub)}</div>
            ${conf.direccion ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">📍 ${escaparHTML(conf.direccion)}</div>` : ''}
            ${tallerWapp ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">📱 ${escaparHTML(tallerWapp)}</div>` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:6px;">
            <div>
              <div style="font-size:10px;font-weight:800;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;">Comprobante</div>
              <div style="font-size:16px;font-weight:900;color:#1e4d8c;">${nroRecibo}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:10px;font-weight:800;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;">Fecha</div>
              <div style="font-size:14px;font-weight:700;color:#111827;">${_fechaStr(r)}</div>
            </div>
          </div>
          <div style="background:#f7f8fc;border-radius:10px;padding:14px 16px;margin-bottom:14px;">
            <div style="font-size:10px;font-weight:800;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Cliente</div>
            <div style="font-size:14px;font-weight:700;color:#111827;">${escaparHTML(r.cliente || '—')}</div>
            ${r.tel ? `<div style="font-size:12px;color:#6b7280;margin-top:2px;">📱 ${escaparHTML(r.tel)}</div>` : ''}
          </div>
          <div style="background:#f7f8fc;border-radius:10px;padding:14px 16px;margin-bottom:14px;">
            <div style="font-size:10px;font-weight:800;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Equipo</div>
            <div style="font-size:14px;font-weight:700;color:#111827;">${escaparHTML(equipoFull || '—')}</div>
            ${r.imei ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">IMEI: ${escaparHTML(r.imei)}</div>` : ''}
            ${r.falla ? `<div style="font-size:12px;color:#6b7280;margin-top:4px;">Falla: ${escaparHTML(r.falla)}</div>` : ''}
            ${r.notaReparacion ? `<div style="font-size:12px;color:#059669;margin-top:4px;font-weight:600;">Reparación: ${escaparHTML(r.notaReparacion)}</div>` : ''}
          </div>
          <div style="margin-bottom:14px;">
            <div style="font-size:10px;font-weight:800;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Detalle</div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:13px;color:#374151;font-weight:500;">Servicio técnico</span>
              <span style="font-size:13px;font-weight:700;color:#111827;">${_fmtMonto(parseFloat(r.precio) || 0)}</span>
            </div>
            ${descMonto > 0 ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:13px;color:#059669;font-weight:500;">Descuento${r.descuentoTipo === '%' ? ' ' + (r.descuentoValor||'') + '%' : ''}</span>
              <span style="font-size:13px;font-weight:700;color:#059669;">- ${_fmtMonto(descMonto)}</span>
            </div>` : ''}
            ${descEntrega > 0 ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:13px;color:#059669;font-weight:500;">Descuento al retirar${r.descuentoEntregaTipo === '%' ? ' ' + (r.descuentoEntregaValor||'') + '%' : ''}</span>
              <span style="font-size:13px;font-weight:700;color:#059669;">- ${_fmtMonto(descEntrega)}</span>
            </div>` : ''}
            ${sena > 0 ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:13px;color:#6b7280;font-weight:500;">Seña / Adelanto</span>
              <span style="font-size:13px;font-weight:600;color:#6b7280;">${_fmtMonto(sena)}</span>
            </div>` : ''}
            ${saldoCob > 0 ? `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f3f4f6;">
              <span style="font-size:13px;color:#6b7280;font-weight:500;">Pagó al retirar</span>
              <span style="font-size:13px;font-weight:600;color:#6b7280;">${_fmtMonto(saldoCob)}</span>
            </div>` : ''}
            <div style="display:flex;justify-content:space-between;padding:10px 0;margin-top:4px;">
              <span style="font-size:15px;font-weight:800;color:#111827;">TOTAL ABONADO</span>
              <span style="font-size:18px;font-weight:900;color:#059669;">${_fmtMonto(abonado)}</span>
            </div>
            ${saldoPendiente > 0 ? `<div style="display:flex;justify-content:space-between;padding:10px 12px;margin-top:4px;background:#fef2f2;border:1.5px solid #fecaca;border-radius:8px;">
              <span style="font-size:14px;font-weight:800;color:#b91c1c;">⚠️ SALDO PENDIENTE</span>
              <span style="font-size:16px;font-weight:900;color:#b91c1c;">${_fmtMonto(saldoPendiente)}</span>
            </div>` : ''}
          </div>
          ${r.vencimientoGarantia ? (() => {
              let diasTxt = '';
              try {
                  const fEntregaStr = _fechaEntregaDe(r);
                  if (fEntregaStr) {
                      const fEntrega = parseFechaAR(fEntregaStr);
                      const fVence   = parseFechaAR(r.vencimientoGarantia);
                      fEntrega.setHours(0,0,0,0); fVence.setHours(0,0,0,0);
                      const dias = Math.round((fVence - fEntrega) / 86400000);
                      if (dias > 0) diasTxt = dias + ' días — ';
                  }
              } catch(e) {}
              return `<div style="background:#ede9fe;border-radius:8px;padding:10px 12px;font-size:12px;font-weight:800;color:#5b21b6;margin-bottom:10px;">Garantía: ${diasTxt}válida hasta ${escaparHTML(r.vencimientoGarantia)}</div>`;
          })() : ''}
          ${terminos ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;font-size:11px;color:#92400e;line-height:1.5;margin-bottom:10px;">${escaparHTML(terminos)}</div>` : ''}
          <div style="text-align:center;font-size:10px;color:#d1d5db;padding-top:10px;border-top:1px dashed #e5e7eb;">Este comprobante no tiene validez fiscal.</div>
        `;

        // Guardar número en la orden si es nuevo
        _factNroRecibo = nroRecibo;
        if (!r.nroRecibo) {
            _guardarNroReciboEnOrden(r.id, nroRecibo);
        }

        modal.style.display = 'flex';
    }

    function _guardarNroReciboEnOrden(id, nro) {
        // Actualizar en Firebase y en el array local
        const pathActivo    = window.fbPathActivo();
        const pathArchivado = window.fbPathArchivado();

        const enActivos = (window.registros || []).find(x => x.id === id);
        const enArch    = (window.registrosArchivados || []).find(x => x.id === id);

        if (enActivos) {
            enActivos.nroRecibo = nro;
            window.db.ref(pathActivo).child(id).update({ nroRecibo: nro }).catch(() => {});
        } else if (enArch) {
            enArch.nroRecibo = nro;
            window.db.ref(pathArchivado).child(id).update({ nroRecibo: nro }).catch(() => {});
        }
    }

    window.cerrarModalRecibo = function() {
        const modal = document.getElementById('modalReciboPreview');
        if (modal) modal.style.display = 'none';
        _factReciboActual = null;
        _factNroRecibo    = null;
    };

    // ── Generar PDF de recibo ─────────────────────────────────────────────────
    function _buildPDFRecibo(r, nroRecibo, conf) {
        conf = conf || {};
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const pageW = 210;
        const margen = 20;
        const ancho  = pageW - margen * 2;
        let y = 20;

        const tallerNombre = conf.nombreTaller || 'Mi Taller Web';
        const tallerSub    = conf.subtitulo    || 'Servicio Técnico';
        const tallerWapp   = conf.wappTicket   || '';
        const terminos     = conf.garantia     || '';

        const total        = _totalOrden(r);
        const sena         = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
        const saldoCob     = parseFloat(r.saldoCobrado) || 0;
        const descMonto    = parseFloat(r.descuentoMonto) || 0;
        const descEntrega  = parseFloat(r.descuentoEntregaMonto) || 0;
        const precioEfectivoRecibo = Math.max(0, total - descEntrega);
        // Mismo bug corregido que en la vista previa: sin "|| precioEfectivoRecibo",
        // que descartaba un abonado real de $0 y mostraba el total como pagado.
        const totalAbonado    = Math.min(sena + saldoCob, precioEfectivoRecibo);
        const saldoPendientePDF = Math.max(precioEfectivoRecibo - totalAbonado, 0);
        const equipoFull = [r.equipo, r.marca, r.modelo].filter(Boolean).join(' ');

        // Header
        doc.setFillColor(6, 18, 42);
        doc.rect(0, 0, pageW, 38, 'F');
        let _hdrX = margen;
        if (conf.logo) { try { doc.addImage(conf.logo, 'PNG', margen, 9, 20, 20); _hdrX = margen + 25; } catch(e){} }
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16); doc.setFont('helvetica', 'bold');
        doc.text(tallerNombre, _hdrX, 16);
        doc.setFontSize(9); doc.setFont('helvetica', 'normal');
        doc.setTextColor(180, 190, 210);
        doc.text(tallerSub + (tallerWapp ? '  |  ' + tallerWapp : ''), _hdrX, 25);
        if (conf.direccion) doc.text(doc.splitTextToSize(conf.direccion, pageW - margen - 30 - _hdrX).slice(0, 2), _hdrX, 30.5);
        doc.setFontSize(11); doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text('RECIBO INTERNO', pageW - margen, 16, { align: 'right' });
        doc.setFontSize(9); doc.setFont('helvetica', 'normal');
        doc.setTextColor(180, 190, 210);
        doc.text(nroRecibo, pageW - margen, 25, { align: 'right' });
        doc.text(_fechaStr(r), pageW - margen, 32, { align: 'right' });

        y = 50;
        doc.setTextColor(17, 24, 39);

        // Sección Cliente
        doc.setFillColor(247, 248, 252);
        doc.roundedRect(margen, y, ancho, 28, 3, 3, 'F');
        doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(156, 163, 175);
        doc.text('CLIENTE', margen + 6, y + 7);
        doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(17, 24, 39);
        doc.text(r.cliente || '—', margen + 6, y + 15);
        if (r.tel) { doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(107, 114, 128); doc.text('Tel: ' + r.tel, margen + 6, y + 22); }
        y += 34;

        // Sección Equipo
        doc.setFillColor(247, 248, 252);
        doc.roundedRect(margen, y, ancho, r.falla ? 30 : 22, 3, 3, 'F');
        doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(156, 163, 175);
        doc.text('EQUIPO', margen + 6, y + 7);
        doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(17, 24, 39);
        doc.text(equipoFull || '—', margen + 6, y + 15);
        if (r.imei) { doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(107, 114, 128); doc.text('IMEI: ' + r.imei, margen + 6, y + 22); }
        if (r.falla) { doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(107, 114, 128); doc.text('Falla: ' + r.falla, margen + 6, y + (r.imei ? 28 : 22)); }
        y += (r.falla ? 36 : 28);

        // Detalle de precios
        doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(156, 163, 175);
        doc.text('DETALLE', margen, y + 6);
        y += 10;
        doc.setDrawColor(229, 231, 235);
        doc.line(margen, y, margen + ancho, y); y += 6;

        const precioBase = parseFloat(r.precio) || 0;
        const filas = [
            { label: 'Servicio técnico', monto: precioBase, color: [17, 24, 39] }
        ];
        if (descMonto > 0)   filas.push({ label: 'Descuento' + (r.descuentoTipo === '%' ? ' ' + (r.descuentoValor||'') + '%' : '') + (r.descuentoEfectivo ? ' (efectivo)' : ''), monto: -descMonto, color: [5, 150, 105] });
        if (descEntrega > 0) filas.push({ label: 'Descuento al retirar' + (r.descuentoEntregaTipo === '%' ? ' ' + (r.descuentoEntregaValor||'') + '%' : '') + (r.descuentoEfectivo ? ' (efectivo)' : ''), monto: -descEntrega, color: [5, 150, 105] });
        if (sena > 0)        filas.push({ label: 'Seña / Adelanto', monto: sena, color: [107, 114, 128] });
        if (saldoCob > 0)    filas.push({ label: 'Pagó al retirar', monto: saldoCob, color: [107, 114, 128] });

        filas.forEach(f => {
            doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.setTextColor(...f.color);
            doc.text(f.label, margen, y + 5);
            doc.setFont('helvetica', 'bold');
            const montoStr = f.monto < 0 ? '- ' + _fmtMonto(Math.abs(f.monto)) : _fmtMonto(f.monto);
            doc.text(montoStr, margen + ancho, y + 5, { align: 'right' });
            y += 8;
            doc.setDrawColor(243, 244, 246);
            doc.line(margen, y, margen + ancho, y);
            y += 3;
        });

        y += 4;
        doc.setFillColor(6, 18, 42);
        doc.roundedRect(margen, y, ancho, 14, 3, 3, 'F');
        doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(255, 255, 255);
        doc.text('TOTAL ABONADO', margen + 6, y + 9);
        doc.text(_fmtMonto(totalAbonado), margen + ancho - 6, y + 9, { align: 'right' });
        y += 20;

        // Saldo pendiente (ej: orden "Entregado sin cobrar" o cobro parcial)
        if (saldoPendientePDF > 0) {
            doc.setFillColor(254, 242, 242);
            doc.setDrawColor(252, 165, 165);
            doc.roundedRect(margen, y, ancho, 14, 3, 3, 'FD');
            doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(185, 28, 28);
            doc.text('SALDO PENDIENTE', margen + 6, y + 9);
            doc.text(_fmtMonto(saldoPendientePDF), margen + ancho - 6, y + 9, { align: 'right' });
            y += 20;
        }

        // Garantía (si la orden se entregó con garantía)
        if (r.vencimientoGarantia) {
            let diasGarantiaTxt = '';
            try {
                const fEntregaStr = _fechaEntregaDe(r);
                if (fEntregaStr) {
                    const fEntrega = parseFechaAR(fEntregaStr);
                    const fVence   = parseFechaAR(r.vencimientoGarantia);
                    fEntrega.setHours(0,0,0,0); fVence.setHours(0,0,0,0);
                    const dias = Math.round((fVence - fEntrega) / 86400000);
                    if (dias > 0) diasGarantiaTxt = dias + ' días — ';
                }
            } catch(e) {}
            doc.setFillColor(237, 233, 254);
            doc.roundedRect(margen, y, ancho, 14, 3, 3, 'F');
            doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(91, 33, 182);
            doc.text('Garantía: ' + diasGarantiaTxt + 'válida hasta ' + r.vencimientoGarantia, margen + 6, y + 9);
            y += 20;
        }

        // Términos
        if (terminos) {
            doc.setFontSize(8); doc.setFont('helvetica', 'normal');
            const lineas  = doc.splitTextToSize(terminos, ancho - 12);
            const altoBox = lineas.length * 5 + 10;
            doc.setFillColor(255, 251, 235);
            doc.roundedRect(margen, y, ancho, altoBox, 3, 3, 'F');
            doc.setTextColor(146, 64, 14);
            doc.text(lineas, margen + 6, y + 7);
            y += altoBox + 6;
        }

        // Pie
        doc.setFontSize(8); doc.setFont('helvetica', 'italic'); doc.setTextColor(209, 213, 219);
        doc.text('Este comprobante no tiene validez fiscal.', pageW / 2, y + 6, { align: 'center' });
        marcaEnPDF(doc, conf, pageW / 2, 291);

        return doc;
    }
    // Exponerla globalmente: el link público de seguimiento vive en otro bloque
    // de <script> aparte (fuera de este módulo de Facturación) y necesita poder
    // llamarla para generar el recibo desde ahí.
    window._buildPDFRecibo = _buildPDFRecibo;

    window.factDescargarReciboPDF = function() {
        const r = _factReciboActual;
        if (!r) return;
        if (typeof mostrarLoader === 'function') mostrarLoader('Generando PDF...');
        window.db.ref(_getConfPath()).once('value').then(snap => {
            const conf = snap.val() || {};
            if (typeof ocultarLoader === 'function') ocultarLoader();
            const nro = _factNroRecibo || r.nroRecibo || 'REC';
            try {
                const doc = _buildPDFRecibo(r, nro, conf);
                const nombre = `Recibo_${nro}_${(r.cliente || 'cliente').replace(/\s+/g, '_')}.pdf`;
                doc.save(nombre);
                if (typeof showToast === 'function') showToast('📄 PDF descargado ✅', '#059669');
            } catch(e) {
                alert('Error al generar el PDF: ' + e.message);
            }
        }).catch(e => {
            if (typeof ocultarLoader === 'function') ocultarLoader();
            alert('Error al leer configuración: ' + e.message);
        });
    };

    window.factEnviarReciboWapp = async function() {
        const r = _factReciboActual;
        if (!r) return;
        if (typeof mostrarLoader === 'function') mostrarLoader('Preparando...');
        try {
            const snap  = await window.db.ref(_getConfPath()).once('value');
            const conf  = snap.val() || {};
            if (typeof ocultarLoader === 'function') ocultarLoader();
            const nro    = _factNroRecibo || r.nroRecibo || 'REC';
            const taller = conf.nombreTaller || 'el taller';
            const total  = _fmtMonto(_totalOrden(r));
            const equipo = [r.equipo, r.marca, r.modelo].filter(Boolean).join(' ');
            const tel = numeroWhatsApp(r.tel);

            // Link permanente (mismo mecanismo que el seguimiento de la orden) donde
            // el cliente puede ver y descargar el recibo cuando quiera. Funciona igual
            // en celular y en PC, a diferencia de compartir el archivo directamente.
            const baseUrl = window.location.origin + window.location.pathname;
            const link = `${baseUrl}?id=${r.id}&u=${currentUser}`;

            window._waCustom = conf.plantillasWA || {};
            const wMsg = waRender('recibo', Object.assign(waVarsOrden(r, conf), { cliente: r.cliente || '', taller: taller, comprobante: nro, equipo: equipo, total: total, link: link }));

            const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(wMsg)}` : `https://wa.me/?text=${encodeURIComponent(wMsg)}`;
            window.open(url, '_blank');
        } catch(e) {
            if (typeof ocultarLoader === 'function') ocultarLoader();
        }
    };

    // ── PDF Batch (múltiples recibos en 1 PDF) ────────────────────────────────
    function _generarPDFBatch(ids) {
        if (typeof mostrarLoader === 'function') mostrarLoader('Generando recibos...');
        window.db.ref(_getConfPath()).once('value').then(snap => {
            const conf = snap.val() || {};
            if (typeof ocultarLoader === 'function') ocultarLoader();
            const allR = [...(window.registros || []), ...(window.registrosArchivados || [])];
            let count = 0;
            ids.forEach(id => {
                const r = allR.find(x => x.id === id);
                if (!r) return;
                const nro = r.nroRecibo || ('REC-' + String(_siguienteNroRecibo()).padStart(4, '0'));
                if (!r.nroRecibo) _guardarNroReciboEnOrden(r.id, nro);
                try {
                    const doc    = _buildPDFRecibo(r, nro, conf);
                    const nombre = `Recibo_${nro}_${(r.cliente || 'cliente').replace(/\s+/g, '_')}.pdf`;
                    doc.save(nombre);
                    count++;
                } catch(e) {}
            });
            if (count > 0 && typeof showToast === 'function') showToast(`📄 ${count} recibo${count !== 1 ? 's' : ''} generado${count !== 1 ? 's' : ''} ✅`, '#059669');
            factDeseleccionarTodo();
            renderTablaFacturacion();
        }).catch(() => {
            if (typeof ocultarLoader === 'function') ocultarLoader();
        });
    }
})();
