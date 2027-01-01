// presupuestos.js — Presupuestos: pantalla, lista, formulario, PDF y envío por WhatsApp.
// index.html lo carga unos segundos después de entrar, al abrir Presupuestos (ver
// abrirPresupuestos) o cuando el cliente abre el link de su presupuesto, que usa el mismo PDF.
// Quedan en index.html la página que ve el cliente, sus respuestas, presPathActivo y
// showPresPickerModal: si este archivo falla, eso y las órdenes siguen andando.

var presupuestosCache = [];
// Filtro de estado activo en la lista de presupuestos: 'Todos' | 'Pendiente' |
// 'Aprobado' | 'Rechazado' | 'Vencido'
var presFiltroEstado = 'Todos';
var presupuestoDescargado = false;
var presupuestoEditandoId = null;
var presItemCount = 0;

// Bind con addEventListener para garantizar scope correcto
document.addEventListener('click', function(e) {
    const t = e.target.closest('[data-pres-action]');
    if (!t) return;
    const action = t.getAttribute('data-pres-action');
    const id = t.getAttribute('data-pres-id');
    if (action === 'nuevo') abrirFormPresupuesto();
    if (action === 'cerrar') cerrarFormPresupuesto();
    if (action === 'guardar') guardarPresupuesto();
    if (action === 'agregar-item') agregarItemPresupuesto();
    if (action === 'editar') editarPresupuesto(id);
    if (action === 'eliminar') eliminarPresupuesto(id);
    if (action === 'pdf') generarPDFPresupuesto(id);
    if (action === 'quitar-item') quitarItemPresupuesto(id);
    if (action === 'crear-orden') crearOrdenDesdePresupuesto(id);
});

// Badges de la barra de arriba: funcionan como filtro por estado.
// Va en su PROPIO listener: el de arriba hace `return` cuando el clic no cae
// sobre un [data-pres-action], y los badges no tienen ese atributo.
document.addEventListener('click', function(e) {
    const chip = e.target.closest('[data-pres-filtro]');
    if (!chip) return;
    const f = chip.getAttribute('data-pres-filtro');
    // Tocar el filtro que ya está activo lo desactiva (vuelve a Todos).
    presFiltroEstado = (presFiltroEstado === f) ? 'Todos' : f;
    renderListaPresupuestos();
});
document.addEventListener('change', function(e) {
    const t = e.target.closest('[data-pres-estado]');
    if (!t) return;
    cambiarEstadoPresupuesto(t.getAttribute('data-pres-estado'), t.value);
});
document.addEventListener('input', function(e) {
    if (e.target.id === 'search-presupuesto') renderListaPresupuestos();
    if (e.target.closest('#pres-items-container')) calcTotalPresupuesto();
});

function cargarPresupuestos() {
    // El usuario ya está mirando la pantalla: limpiamos el contador del nav
    try { if (typeof _badgeNavPresupuesto === 'function') _badgeNavPresupuesto(0); } catch(e) {}
    try { if (typeof _pushHabilitarBotonUI === 'function') _pushHabilitarBotonUI(); } catch(e) {}
    // Si ya había dado permiso antes, refrescamos el token (silencioso).
    // Si todavía no decidió, se le muestra el botón 🔔 en vez de pedirle
    // el permiso sin que haya tocado nada (mejor UX y evita el bloqueo de iOS).
    try { activarAvisosPush(true); _pushHabilitarBotonUI(); } catch(e) {}
    if (presupuestoDescargado && presupuestosCache.length > 0) {
        // Ya tenemos los datos en memoria, solo renderizar
        document.getElementById('form-presupuesto-container').style.display = 'none';
        renderListaPresupuestos();
        return;
    }
    db.ref(presPathActivo()).orderByChild('timestamp').once('value', snap => {
        const v = snap.val() || {};
        presupuestosCache = Object.keys(v).map(k => ({ id: k, ...v[k] })).reverse();
        presupuestoDescargado = true;
        // Solo abrir el form vacío si no hay presupuestos aún (onboarding)
        if (presupuestosCache.length === 0) {
            abrirFormPresupuesto();
        } else {
            document.getElementById('form-presupuesto-container').style.display = 'none';
        }
        renderListaPresupuestos();

        // ── SINCRONIZACIÓN EN TIEMPO REAL DE PRESUPUESTOS ────────────────
        // Mismo patrón que órdenes y stock. Queda escuchando aunque el
        // usuario se vaya de esta pestaña — por eso el chequeo de arriba
        // (presupuestoDescargado) no vuelve a pisar el listener cada vez
        // que se re-entra a la pantalla, sigue siendo el mismo.
        const refPres = db.ref(presPathActivo());
        if (window._syncListenersPres) {
            try { window._syncListenersPres.forEach(fn => fn()); } catch(e) {}
        }
        window._syncListenersPres = [];
        let _syncListoPres = false;
        setTimeout(() => { _syncListoPres = true; }, 2000);

        const onCambioPres = childSnap => {
            if (!_syncListoPres) return;
            const id = childSnap.key;
            const data = childSnap.val();
            if (!data) return;
            const idx = presupuestosCache.findIndex(p => p.id === id);
            if (idx !== -1) presupuestosCache[idx] = { id, ...data };
            else presupuestosCache.unshift({ id, ...data }); // más nuevo primero, igual que el .reverse() inicial
            renderListaPresupuestos();
            showToast('🔄 Presupuestos actualizados', '#0ea5e9');
        };

        const onRemovidoPres = childSnap => {
            if (!_syncListoPres) return;
            presupuestosCache = presupuestosCache.filter(p => p.id !== childSnap.key);
            renderListaPresupuestos();
        };

        refPres.on('child_added',   onCambioPres);
        refPres.on('child_changed', onCambioPres);
        refPres.on('child_removed', onRemovidoPres);

        window._syncListenersPres = [
            () => refPres.off('child_added',   onCambioPres),
            () => refPres.off('child_changed', onCambioPres),
            () => refPres.off('child_removed', onRemovidoPres)
        ];
        // ─────────────────────────────────────────────────────────────────
    });
}

function renderListaPresupuestos() {
    const q = (document.getElementById('search-presupuesto')?.value || '').toLowerCase();
    const lista = document.getElementById('lista-presupuestos');
    if (!lista) return;
    let items = presupuestosCache;
    // Stats bar — además de contar, cada badge funciona como FILTRO.
    const statsBar = document.getElementById('pres-stats-bar');
    if (statsBar && presupuestosCache.length) {
        const hoy = new Date(); hoy.setHours(0,0,0,0);
        let pendiente = 0, aprobado = 0, rechazado = 0, vencido = 0;
        presupuestosCache.forEach(p => {
            const est = p.estado || 'Pendiente';
            if (est === 'Aprobado') aprobado++;
            else if (est === 'Rechazado') rechazado++;
            else pendiente++;
            if (p.vencimiento) { const vd = new Date(p.vencimiento + 'T00:00:00'); if (vd < hoy && est !== 'Rechazado') vencido++; }
        });
        const activo = presFiltroEstado;
        const badge = (label, count, bg, color, filtro) => {
            if (count <= 0 && filtro !== 'Todos') return '';
            const sel = activo === filtro;
            return `<span data-pres-filtro="${filtro}" style="background:${sel ? color : bg}; color:${sel ? '#fff' : color}; border:2px solid ${sel ? color : 'transparent'}; border-radius:20px; padding:5px 12px; font-size:12px; font-weight:800; cursor:pointer; user-select:none;">${label}${count !== null ? ' ' + count : ''}</span>`;
        };
        statsBar.innerHTML =
            badge('📋 Todos', presupuestosCache.length, 'var(--slate-100)', 'var(--slate-600)', 'Todos')
            + badge('🕐 Pendientes', pendiente, '#fef3c7', '#92400e', 'Pendiente')
            + badge('✅ Aprobados', aprobado, '#d1fae5', '#065f46', 'Aprobado')
            + badge('❌ Rechazados', rechazado, '#fee2e2', '#991b1b', 'Rechazado')
            + (vencido ? badge('⏰ Vencidos', vencido, '#fee2e2', '#dc2626', 'Vencido') : '');
        statsBar.style.display = 'flex';
    } else if (statsBar) { statsBar.style.display = 'none'; }

    // Filtro por estado (los badges de arriba)
    if (presFiltroEstado && presFiltroEstado !== 'Todos') {
        const hoyF = new Date(); hoyF.setHours(0,0,0,0);
        if (presFiltroEstado === 'Vencido') {
            items = items.filter(p => {
                if (!p.vencimiento) return false;
                const vd = new Date(p.vencimiento + 'T00:00:00');
                return vd < hoyF && (p.estado || 'Pendiente') !== 'Rechazado';
            });
        } else {
            items = items.filter(p => (p.estado || 'Pendiente') === presFiltroEstado);
        }
    }

    if (q) items = items.filter(p =>
        (p.nro || '').toLowerCase().includes(q) ||
        (p.cliente || '').toLowerCase().includes(q) ||
        (p.equipo || '').toLowerCase().includes(q)
    );
    if (!items.length) {
        const hayFiltro = (presFiltroEstado && presFiltroEstado !== 'Todos') || q;
        lista.innerHTML = hayFiltro
            ? '<p style="text-align:center; color:var(--slate-400); padding:30px;">No hay presupuestos que coincidan con el filtro.</p>'
            : '<p style="text-align:center; color:var(--slate-400); padding:30px;">No hay presupuestos guardados.</p>';
        return;
    }
    lista.innerHTML = items.map(p => {
        const totalBruto = (p.items || []).reduce((s, i) => s + (parseFloat(i.precio) || 0) * (parseInt(i.cantidad) || 1), 0);
        const descMontoCarta = parseFloat(p.descuentoMonto) || 0;
        const total = descMontoCarta > 0 ? Math.max(0, totalBruto - descMontoCarta) : totalBruto;
        const tieneDescCarta = descMontoCarta > 0 && totalBruto > 0;
        const estado = ['Aprobado', 'Rechazado'].includes(p.estado) ? p.estado : 'Pendiente';
        // Etiqueta del descuento: tipo + si es por efectivo
        const descuento = (p.descuentoTipo === '%' ? `-${escaparHTML(p.descuentoValor || '')}%` : `-${fmt.format(descMontoCarta)}`) + (p.descuentoEfectivo ? ' 💵' : '');
        const datos = [`N° ${escaparHTML(p.nro || '-')}`, escaparHTML(p.fecha || '')];
        if (p.vencimiento) {
            const hoy = new Date(); hoy.setHours(0,0,0,0);
            const venc = new Date(p.vencimiento + 'T00:00:00');
            const faltan = Math.round((venc - hoy) / 86400000);
            datos.push(faltan < 0 ? '<b class="vencido">⏰ Vencido</b>'
                : faltan === 0 ? '<b>⏰ Vence hoy</b>'
                : faltan <= 3 ? `<b>⏰ Vence en ${faltan}d</b>`
                : `Válido hasta ${venc.toLocaleDateString(_localeActual)}`);
        }
        // Cuándo y quién lo aprobó o rechazó
        let respuesta = '';
        const f = new Date(p.respuestaClienteFecha);
        if (estado !== 'Pendiente' && p.respuestaClienteFecha && !isNaN(f.getTime())) {
            respuesta = `<div class="pres-respuesta">${estado} ${p.respuestaOrigen === 'taller' ? 'en el taller' : 'por el cliente'} el ${f.toLocaleDateString(_localeActual)} ${f.toLocaleTimeString(_localeActual, {hour:'2-digit', minute:'2-digit'})}</div>`;
        }
        const boton = (accion, titulo, texto, clase = '') => `<button type="button" data-pres-action="${accion}" data-pres-id="${p.id}" class="${clase}" title="${titulo}" aria-label="${titulo}">${texto}</button>`;
        const opcion = (valor, icono) => `<option value="${valor}"${estado === valor ? ' selected' : ''}>${icono} ${valor}</option>`;
        const abierta = filaAbierta === String(p.id);
        return `<div class="pres-item ${estado.toLowerCase()}${abierta ? ' abierta' : ''}" data-fila="${p.id}" onclick="abrirFila(this, event)">
            <div class="pres-datos">${datos.filter(Boolean).map(d => `<span>${d}</span>`).join(' ')}</div>
            <div class="pres-quien"><b>${escaparHTML(p.cliente || '-')}</b><div>${escaparHTML([p.equipo, p.marca, p.modelo].filter(Boolean).join(' ') || '-')}</div>${respuesta}</div>
            <div class="pres-total">${fmt.format(total)}${tieneDescCarta ? `<div><s>${fmt.format(totalBruto)}</s> ${descuento}</div>` : ''}</div>
            <select data-pres-estado="${p.id}" aria-label="Estado del presupuesto">${opcion('Pendiente', '🕐')}${opcion('Aprobado', '✅')}${opcion('Rechazado', '❌')}</select>
            ${estado === 'Aprobado' ? boton('crear-orden', 'Crear la orden', '▶ CREAR ORDEN', 'crear') : ''}
            <div class="pres-btns">${boton('editar', 'Editar', '✏️')}${boton('pdf', 'PDF', '🖨️ PDF')}${boton('eliminar', 'Eliminar', '🗑️')}</div>
            <button type="button" class="fila-mas" aria-label="Ver más" aria-expanded="${abierta}">⌄</button>
        </div>`;
    }).join('');
}

function abrirFormPresupuesto() {
    presupuestoEditandoId = null;
    presItemCount = 0;
    document.getElementById('form-presupuesto-titulo').textContent = '📝 Nuevo Presupuesto';
    // FIX: restaurar texto del botón al cancelar/guardar
    const btnGuardarPresReset = document.querySelector('[data-pres-action="guardar"]');
    if (btnGuardarPresReset) btnGuardarPresReset.innerHTML = '💾 GUARDAR PRESUPUESTO';
    document.getElementById('pres-nro').value = '';
    document.getElementById('pres-fecha').value = new Date().toLocaleDateString(_localeActual);
    autoNroPresupuesto(); // assign number immediately on open
    document.getElementById('pres-cliente').value = '';
    document.getElementById('pres-tel').value = '';
    document.getElementById('pres-equipo').value = 'Smartphone';
    document.getElementById('pres-equipo-display').textContent = '📱 Smartphone';
    document.getElementById('pres-marca').value = 'Samsung';
    document.getElementById('pres-marca-display').textContent = 'Samsung';
    document.getElementById('pres-modelo').value = '';
    document.getElementById('pres-descripcion').value = '';
    document.getElementById('pres-obs').value = '';
    document.getElementById('pres-vencimiento').value = '';
    document.getElementById('pres-items-container').innerHTML = '';
    document.getElementById('pres-total-display').textContent = '$0';
    if (document.getElementById('pres-descuento')) {
        document.getElementById('pres-descuento').value = '';
        document.getElementById('pres-descuento-tipo').value = '%';
        document.getElementById('pres-descuento-total-wrap').style.display = 'none';
        if (document.getElementById('pres-descuento-efectivo')) document.getElementById('pres-descuento-efectivo').checked = false;
    }
    agregarItemPresupuesto();
    document.getElementById('form-presupuesto-container').style.display = 'block';
}

function cerrarFormPresupuesto() {
    presupuestoEditandoId = null;
    document.getElementById('form-presupuesto-container').style.display = 'none';
    // Dejar el form limpio y listo para la próxima apertura
    setTimeout(() => {
        presItemCount = 0;
        document.getElementById('form-presupuesto-titulo').textContent = '📝 Nuevo Presupuesto';
        const btnReset = document.querySelector('[data-pres-action="guardar"]');
        if (btnReset) btnReset.innerHTML = '💾 GUARDAR PRESUPUESTO';
        document.getElementById('pres-nro').value = '';
        document.getElementById('pres-fecha').value = new Date().toLocaleDateString(_localeActual);
        document.getElementById('pres-cliente').value = '';
        document.getElementById('pres-tel').value = '';
        document.getElementById('pres-equipo').value = 'Smartphone';
        document.getElementById('pres-equipo-display').textContent = '📱 Smartphone';
        document.getElementById('pres-marca').value = 'Samsung';
        document.getElementById('pres-marca-display').textContent = 'Samsung';
        document.getElementById('pres-modelo').value = '';
        document.getElementById('pres-descripcion').value = '';
        document.getElementById('pres-obs').value = '';
        document.getElementById('pres-vencimiento').value = '';
        document.getElementById('pres-items-container').innerHTML = '';
        document.getElementById('pres-total-display').textContent = '$0';
        if (document.getElementById('pres-descuento')) {
            document.getElementById('pres-descuento').value = '';
            document.getElementById('pres-descuento-tipo').value = '%';
            document.getElementById('pres-descuento-total-wrap').style.display = 'none';
            if (document.getElementById('pres-descuento-efectivo')) document.getElementById('pres-descuento-efectivo').checked = false;
        }
        autoNroPresupuesto();
        agregarItemPresupuesto();
    }, 50);
}

function autoNroPresupuesto() {
    const nroInput = document.getElementById('pres-nro');
    if (nroInput.value) return;
    // Calculate next sequential number from existing presupuestos (min 348)
    const BASE = isUserAdmin ? 348 : 100;
    let maxNro = BASE - 1;
    presupuestosCache.forEach(p => {
        const n = parseInt(String(p.nro || '').replace(/\D/g, ''));
        if (!isNaN(n) && n > maxNro) maxNro = n;
    });
    nroInput.value = String(maxNro + 1);
}

// ── Buscador de stock para armar presupuestos ────────────────────────────────
// Trae nombre y precio de venta de un artículo del inventario y lo carga como
// ítem del presupuesto, así no hay que escribirlo a mano cada vez.
// NO descuenta stock: un presupuesto es solo una cotización. El descuento real
// sigue ocurriendo cuando la orden se marca como Reparado.
function hidePresStockAutocomplete() {
    setTimeout(() => {
        const listDiv = document.getElementById('pres-stock-autocomplete');
        if (listDiv) listDiv.style.display = 'none';
    }, 200);
}

function filtrarStockPresupuesto() {
    const input = document.getElementById('pres-buscar-stock');
    const listDiv = document.getElementById('pres-stock-autocomplete');
    if (!input || !listDiv) return;

    // Si el stock todavía no se cargó (el usuario nunca entró a la pestaña Stock)
    if (typeof stockData !== 'undefined' && stockData.length === 0 && typeof window.cargarStockData === 'function') {
        window.cargarStockData();
    }

    const val = normalizarBusqueda(input.value.trim());
    listDiv.innerHTML = '';
    if (!val) { listDiv.style.display = 'none'; return; }
    if (typeof stockData === 'undefined' || !Array.isArray(stockData)) { listDiv.style.display = 'none'; return; }

    // A diferencia de la venta rápida, acá SÍ mostramos los que están sin stock:
    // se puede cotizar un repuesto que todavía hay que pedir.
    const filtrados = stockData.filter(item =>
        normalizarBusqueda(item.nombre || '').includes(val) ||
        normalizarBusqueda(String(item.codigo || '')).includes(val)
    ).slice(0, 12);

    if (filtrados.length === 0) {
        listDiv.innerHTML = '<div style="color:var(--slate-400); font-style:italic; cursor:default;">Sin resultados en tu stock</div>';
        listDiv.style.display = 'block';
        return;
    }

    filtrados.forEach(item => {
        const disp = parseInt(item.cantidad) || 0;
        const etiquetaStock = disp > 0
            ? '<span style="color:var(--green-600); font-weight:700;">Disp: ' + disp + '</span>'
            : '<span style="color:var(--danger); font-weight:700;">Sin stock</span>';
        const div = document.createElement('div');
        div.innerHTML = '<b>' + escaparHTML(item.nombre || '') + '</b>'
            + '<span style="float:right; font-weight:700;">' + etiquetaStock
            + ' | ' + fmt.format(parseFloat(item.precioVenta) || 0) + '</span>';
        div.onmousedown = function() {
            input.value = '';
            listDiv.style.display = 'none';
            agregarItemPresupuestoDesdeStock(item);
        };
        listDiv.appendChild(div);
    });
    listDiv.style.display = 'block';
}

function agregarItemPresupuestoDesdeStock(item) {
    if (!item) return;
    const nombre = item.nombre || '';
    const precio = parseFloat(item.precioVenta) || 0;

    // Si ese artículo ya está cargado en el presupuesto, sumamos cantidad en vez
    // de repetir la línea.
    const inputs = document.querySelectorAll('[id^="pres-item-desc-"]');
    for (const inp of inputs) {
        if ((inp.value || '').trim().toLowerCase() === nombre.trim().toLowerCase()) {
            const idx = inp.id.split('-').pop();
            const cantEl = document.getElementById('pres-item-cant-' + idx);
            if (cantEl) {
                cantEl.value = (parseInt(cantEl.value) || 1) + 1;
                calcTotalPresupuesto();
                showToast('➕ ' + nombre + ' (x' + cantEl.value + ')', '#059669');
                return;
            }
        }
    }

    agregarItemPresupuesto(nombre, precio, 1);
    showToast('✅ Agregado: ' + nombre, '#059669');
}

function agregarItemPresupuesto(desc = '', precio = '', cant = 1) {
    presItemCount++;
    const idx = presItemCount;
    const div = document.createElement('div');
    div.id = 'pres-item-' + idx;
    div.style.cssText = 'display:grid; grid-template-columns:1fr 90px 60px 36px; gap:6px; margin-bottom:6px; align-items:center;';
    div.innerHTML = `
        <input type="text" placeholder="Descripción del trabajo/repuesto" value="${escaparHTML(desc)}" id="pres-item-desc-${idx}" style="padding:9px 10px; border:1.5px solid var(--slate-200); border-radius:8px; font-size:13px; font-family:inherit;">
        <input type="text" placeholder="Precio" value="${mostrarMonto(precio)}" id="pres-item-precio-${idx}" inputmode="decimal" data-negativo oninput="formatInput(this)" style="padding:9px 10px; border:1.5px solid var(--slate-200); border-radius:8px; font-size:13px; text-align:right; font-family:inherit;">
        <input type="number" min="1" value="${cant}" id="pres-item-cant-${idx}" inputmode="numeric" style="padding:9px 8px; border:1.5px solid var(--slate-200); border-radius:8px; font-size:13px; text-align:center; font-family:inherit;">
        <button type="button" data-pres-action="quitar-item" data-pres-id="${idx}" style="background:var(--red-100); color:var(--danger); border:none; border-radius:8px; padding:8px; font-size:14px; cursor:pointer; line-height:1;">✕</button>`;
    document.getElementById('pres-items-container').appendChild(div);
    calcTotalPresupuesto();
}

function quitarItemPresupuesto(idx) {
    const el = document.getElementById('pres-item-' + idx);
    if (el) el.remove();
    calcTotalPresupuesto();
}

function calcTotalPresupuesto() {
    let total = 0;
    document.querySelectorAll('[id^="pres-item-precio-"]').forEach(input => {
        const idx = input.id.split('-').pop();
        const cant = parseInt(document.getElementById('pres-item-cant-' + idx)?.value) || 1;
        total += parseMoney(input.value) * cant;
    });
    const disp = document.getElementById('pres-total-display');
    if (disp) disp.textContent = fmt.format(total);

    // Descuento
    const descInput = document.getElementById('pres-descuento');
    const descTipo = document.getElementById('pres-descuento-tipo')?.value || '%';
    const descVal = parseMoney(descInput?.value) || 0;
    const wrap = document.getElementById('pres-descuento-total-wrap');
    const netoEl = document.getElementById('pres-total-neto');
    const ahorraEl = document.getElementById('pres-descuento-ahorra');
    if (wrap) {
        if (total > 0 && descVal > 0) {
            const descMonto = descTipo === '%' ? total * descVal / 100 : descVal;
            const neto = Math.max(0, total - descMonto);
            wrap.style.display = 'block';
            netoEl.textContent = fmt.format(neto);
            ahorraEl.textContent = 'Ahorra ' + fmt.format(descMonto) + (descTipo === '%' ? ' (' + descVal + '%)' : '');
            const leyEf = document.getElementById('pres-descuento-efectivo-leyenda');
            if (leyEf) leyEf.style.display = document.getElementById('pres-descuento-efectivo')?.checked ? 'block' : 'none';
        } else {
            wrap.style.display = 'none';
        }
    }
}

function recolectarItemsPresupuesto() {
    const items = [];
    document.querySelectorAll('[id^="pres-item-desc-"]').forEach(input => {
        const idx = input.id.split('-').pop();
        const desc = input.value.trim();
        const precio = parseMoney(document.getElementById('pres-item-precio-' + idx)?.value);
        const cant = parseInt(document.getElementById('pres-item-cant-' + idx)?.value) || 1;
        if (desc || precio) items.push({ descripcion: desc, precio, cantidad: cant });
    });
    return items;
}

function guardarPresupuesto() {
    const cliente = document.getElementById('pres-cliente').value.trim();
    if (!cliente) { showToast('⚠️ Ingresá el nombre del cliente', '#f59e0b'); return; }
    autoNroPresupuesto();
    const items = recolectarItemsPresupuesto();
    if (!items.length) { showToast('⚠️ Agregá al menos un ítem', '#f59e0b'); return; }
    const totalBruto = items.reduce((s, i) => s + (parseFloat(i.precio) || 0) * (parseInt(i.cantidad) || 1), 0);
    const descuentoValPres = parseMoney(document.getElementById('pres-descuento')?.value) || 0;
    const descuentoTipoPres = document.getElementById('pres-descuento-tipo')?.value || '%';
    const descuentoMontoPres = descuentoTipoPres === '%' ? totalBruto * descuentoValPres / 100 : descuentoValPres;
    const data = {
        nro: document.getElementById('pres-nro').value,
        fecha: document.getElementById('pres-fecha').value,
        cliente,
        tel: document.getElementById('pres-tel').value.trim(),
        equipo: document.getElementById('pres-equipo').value.trim(),
        marca: document.getElementById('pres-marca').value.trim(),
        modelo: document.getElementById('pres-modelo').value.trim(),
        descripcion: document.getElementById('pres-descripcion').value.trim(),
        obs: document.getElementById('pres-obs').value.trim(),
        vencimiento: document.getElementById('pres-vencimiento').value || '',
        items,
        descuentoValor: descuentoValPres,
        descuentoTipo: descuentoTipoPres,
        descuentoMonto: descuentoMontoPres,
        descuentoEfectivo: document.getElementById('pres-descuento-efectivo')?.checked ? true : false,
        estado: 'Pendiente',
        timestamp: Date.now()
    };
    mostrarLoader('Guardando presupuesto...');
    const path = presPathActivo();
    const ref = presupuestoEditandoId ? db.ref(path).child(presupuestoEditandoId) : db.ref(path).push();
    if (presupuestoEditandoId) {
        const existing = presupuestosCache.find(p => p.id === presupuestoEditandoId);
        if (existing) { data.estado = existing.estado || 'Pendiente'; data.timestamp = existing.timestamp || Date.now(); }
    }
    ref.set(data).then(() => {
        ocultarLoader();
        showToast(presupuestoEditandoId ? '✅ Presupuesto actualizado' : '✅ Presupuesto guardado', '#059669');
        // Primero recargar el cache desde Firebase, y recién después resetear el form
        // para que autoNroPresupuesto() calcule el siguiente número con datos frescos
        if (window.colaLocal && colaLocal.sinRed()) {
            // Sin internet no se puede recargar la lista: la actualizamos acá.
            presupuestosCache = [{ id: ref.key, ...data }].concat(presupuestosCache.filter(p => p.id !== ref.key));
            renderListaPresupuestos();
            cerrarFormPresupuesto();
            return;
        }
        db.ref(presPathActivo()).orderByChild('timestamp').once('value', snap => {
            const v = snap.val() || {};
            presupuestosCache = Object.keys(v).map(k => ({ id: k, ...v[k] })).reverse();
            renderListaPresupuestos();
            cerrarFormPresupuesto();
        });
    }).catch(() => { ocultarLoader(); showToast('❌ Error al guardar', '#dc2626'); });
}

function editarPresupuesto(id) {
    const p = presupuestosCache.find(x => x.id === id);
    if (!p) return;
    presupuestoEditandoId = id;
    presItemCount = 0;
    document.getElementById('form-presupuesto-titulo').textContent = '✏️ Editar Presupuesto';
    // FIX: cambiar texto del botón a "ACTUALIZAR" cuando se edita
    const btnGuardarPres = document.querySelector('[data-pres-action="guardar"]');
    if (btnGuardarPres) btnGuardarPres.innerHTML = '💾 ACTUALIZAR PRESUPUESTO';
    document.getElementById('pres-nro').value = p.nro || '';
    document.getElementById('pres-fecha').value = p.fecha || '';
    document.getElementById('pres-cliente').value = p.cliente || '';
    document.getElementById('pres-tel').value = p.tel || '';
    document.getElementById('pres-equipo').value = p.equipo || 'Smartphone';
    document.getElementById('pres-equipo-display').textContent = (function(){
        const map = {'Smartphone':'📱 Smartphone','Tablet':'📳 Tablet','PC/Notebook':'💻 PC/Notebook','Consola':'🎮 Consola','Otro':'🔧 Otro'};
        return map[p.equipo] || p.equipo || '📱 Smartphone';
    })();
    document.getElementById('pres-marca').value = p.marca || 'Samsung';
    document.getElementById('pres-marca-display').textContent = p.marca || 'Samsung';
    document.getElementById('pres-modelo').value = p.modelo || '';
    document.getElementById('pres-descripcion').value = p.descripcion || '';
    document.getElementById('pres-obs').value = p.obs || '';
    document.getElementById('pres-vencimiento').value = p.vencimiento || '';
    document.getElementById('pres-items-container').innerHTML = '';
    (p.items || []).forEach(i => agregarItemPresupuesto(i.descripcion || '', i.precio || '', i.cantidad || 1));
    // Restaurar descuento
    if (document.getElementById('pres-descuento')) {
        const dTipo = p.descuentoTipo || '$';
        const dValor = p.descuentoValor || 0;
        document.getElementById('pres-descuento-tipo').value = dTipo;
        document.getElementById('pres-descuento').value = dValor > 0 ? mostrarMonto(dValor) : '';
        if (document.getElementById('pres-descuento-efectivo')) {
            document.getElementById('pres-descuento-efectivo').checked = p.descuentoEfectivo ? true : false;
        }
        calcTotalPresupuesto();
    }
    document.getElementById('form-presupuesto-container').style.display = 'block';
}

function eliminarPresupuesto(id) {
    const p = presupuestosCache.find(x => x.id === id);
    const modal = document.getElementById('modalEliminarPresupuesto');
    const info = document.getElementById('elimPresInfo');
    if (info && p) {
        info.innerHTML = `<b>${p.cliente || 'Sin nombre'}</b><br><span style="font-size:12px;color:var(--slate-400);">N° ${p.nro || '-'} · ${p.fecha || ''}</span>`;
    }
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('btnConfirmarElimPres').onclick = function() {
            modal.style.display = 'none';
            db.ref(presPathActivo()).child(id).remove().then(() => {
                showToast('🗑️ Presupuesto eliminado', '#6b7280');
                presupuestoDescargado = false;
                cargarPresupuestos();
            });
        };
        document.getElementById('btnCancelarElimPres').onclick = function() {
            modal.style.display = 'none';
        };
    }
}

function cambiarEstadoPresupuesto(id, estado) {
    if (!estado) return;
    // Guardamos también CUÁNDO se cambió, para poder mostrarlo y filtrar por eso.
    // Si vuelve a Pendiente, limpiamos la fecha (ya no hay respuesta).
    const cambios = { estado };
    if (estado === 'Pendiente') {
        cambios.respuestaClienteFecha = null;
        cambios.respuestaOrigen = null;
    } else {
        cambios.respuestaClienteFecha = Date.now();
        cambios.respuestaOrigen = 'taller';
    }
    db.ref(presPathActivo()).child(id).update(cambios).then(() => {
        showToast('Estado: ' + estado, estado === 'Aprobado' ? '#059669' : estado === 'Rechazado' ? '#dc2626' : '#d97706');
        // Actualizar el cache en memoria para que el botón CREAR ORDEN aparezca/desaparezca
        const pInCache = presupuestosCache.find(x => x.id === id);
        if (pInCache) {
            pInCache.estado = estado;
            pInCache.respuestaClienteFecha = cambios.respuestaClienteFecha;
            pInCache.respuestaOrigen = cambios.respuestaOrigen;
        }
        renderListaPresupuestos();
    });
}

function crearOrdenDesdePresupuesto(id) {
    const p = presupuestosCache.find(x => x.id === id);
    if (!p) return;
    // Armar descripción de falla desde items + descripción del presupuesto
    const itemsStr = (p.items || []).map(i => i.descripcion).filter(Boolean).join(' + ');
    const fallaFinal = itemsStr || p.descripcion || '';
    // Calcular precio bruto y descuento del presupuesto
    const items = p.items || [];
    const totalBruto = items.reduce((s, i) => s + (parseFloat(i.precio) || 0) * (parseInt(i.cantidad) || 1), 0);
    const descuentoMonto = parseFloat(p.descuentoMonto) || 0;
    const totalFinal = descuentoMonto > 0 ? Math.max(0, totalBruto - descuentoMonto) : totalBruto;
    // Navegar a gestión y pre-rellenar
    showPage('gestion');
    setTimeout(function() {
        clickLimpiar(true);
        document.getElementById('cliente').value = p.cliente || '';
        document.getElementById('tel').value = p.tel || '';
        document.getElementById('equipo').value = p.equipo || 'Smartphone';
        document.getElementById('marca').value = p.marca || 'Samsung';
        if (typeof syncPickerDisplay === 'function') { syncPickerDisplay('equipo'); syncPickerDisplay('marca'); }
        document.getElementById('modelo').value = p.modelo || '';
        document.getElementById('falla').value = fallaFinal;
        document.getElementById('obs').value = p.obs || '';
        if (p.descripcion && p.descripcion !== fallaFinal) {
            document.getElementById('obs').value = (p.obs ? p.obs + ' | ' : '') + p.descripcion;
        }
        // Cargar precio final ya con descuento aplicado.
        // Si hay descuento cargado vale totalFinal aunque dé 0 (descuento del 100%);
        // el fallback a totalBruto es solo para presupuestos sin descuento.
        const precioBase = descuentoMonto > 0 ? totalFinal : totalBruto;
        if (precioBase > 0) {
            const precioEl = document.getElementById('precio');
            if (precioEl) {
                precioEl.value = mostrarMonto(precioBase);
            }
        }
        // Disparar autoOrden para asignar número
        if (typeof autoOrden === 'function') autoOrden();
        if (typeof saveDraft === 'function') saveDraft();
        showToast('✅ Datos del presupuesto cargados en la orden', '#059669');
    }, 200);
}

function generarPDFPresupuesto(id) {
    const p = presupuestosCache.find(x => x.id === id);
    if (!p) return;
    mostrarLoader('Generando PDF...');
    const confPath = fbPathPerfil();
    db.ref(confPath).once('value', snap => {
        const conf = snap.val() || {};
        ocultarLoader();
        const blob = _buildPDFPresupuestoBlob(p, conf);
        if (!blob) { showToast('❌ Error al generar PDF', '#dc2626'); return; }
        const fileName = 'Presupuesto-' + (p.nro || id) + '.pdf';
        const url = URL.createObjectURL(blob);
        const modal = document.getElementById('modalPDFPresupuesto');
        const btnVer  = document.getElementById('btnPresPDFVer');
        const btnWapp = document.getElementById('btnPresPDFWhatsapp');

        btnVer.onclick = () => {
            window.open(url, '_blank');
            modal.style.display = 'none';
        };
        btnWapp.style.display = 'block';
        btnWapp.onclick = () => {
            modal.style.display = 'none';
            enviarWappPresupuesto(id);
        };
        modal.style.display = 'flex';
    });
}

function _buildPDFPresupuestoCore(p, conf) {
    const { jsPDF } = window.jspdf;
    const nombreTaller = conf.nombreTaller || 'Servicio Técnico';
    const subtitulo = conf.subtitulo || '';
    const wapp = conf.wappTicket || '';
    const items = p.items || [];
    const totalBruto = items.reduce((s, i) => s + (parseFloat(i.precio) || 0) * (parseInt(i.cantidad) || 1), 0);
    const descuentoMontoPDF = parseFloat(p.descuentoMonto) || 0;
    const total = descuentoMontoPDF > 0 ? Math.max(0, totalBruto - descuentoMontoPDF) : totalBruto;
    const fmtARS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0 });
    const equipoStr = [p.equipo, p.marca, p.modelo].filter(Boolean).join(' ');
    const limpio = (v) => { const s = String(v == null ? '' : v).trim(); return (!s || s === '-') ? '' : s; };

    // Hoja A4 REAL (210x297mm). Antes se creaba una hoja de alto "a medida"
    // (format:[210, altoReal]) y los visores de PDF del celular no la ajustan al
    // ancho: la mostraban más ancha que la pantalla y se comía toda la columna
    // derecha (Cliente, Problema, TOTAL). Con A4 estándar entra siempre completo,
    // y si el contenido es largo se agrega una hoja más en vez de cortarse.
    const W = 210, H = 297, M = 16, L = M, R = W - M, C = W / 2, LIMITE = H - 16;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let y = 0;

    // Si lo que sigue no entra en la hoja, abre una nueva
    const ensure = (alto) => { if (y + alto > LIMITE) { doc.addPage(); y = M; } };

    // Título de sección con línea separadora arriba
    const seccion = (titulo) => {
        ensure(16);
        doc.setLineWidth(0.4); doc.setDrawColor(232, 236, 240);
        doc.line(L, y, R, y); y += 5;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(148, 163, 184);
        doc.text(titulo, L, y + 3); y += 9;
    };

    // ── HEADER azul oscuro ──
    const anchoTxt = conf.logo ? (R - (L + 32)) : (W - 2 * M);
    let hy = conf.logo ? 17 : 14;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    const dir = conf.direccion ? doc.splitTextToSize(conf.direccion, anchoTxt).slice(0, 2) : [];
    const altoBase = conf.logo ? 42 : 32;
    const altoH = dir.length ? Math.max(altoBase, hy + 8 + (subtitulo ? 6 : 0) + dir.length * 5 + (wapp ? 5 : 0)) : altoBase;
    doc.setFillColor(6, 18, 42); doc.rect(0, 0, W, altoH, 'F');
    if (conf.logo) { try { doc.addImage(conf.logo, 'PNG', L, 8, 24, 24); } catch(e) {} }
    doc.setTextColor(255, 255, 255);
    const txtX = conf.logo ? (L + 32) : C;
    const algn = conf.logo ? 'left' : 'center';
    doc.setFont('helvetica', 'bold'); doc.setFontSize(conf.logo ? 18 : 22);
    doc.text(doc.splitTextToSize(nombreTaller, anchoTxt)[0], txtX, hy, { align: algn }); hy += 8;
    if (subtitulo) { doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(180, 200, 220); doc.text(doc.splitTextToSize(subtitulo, anchoTxt)[0], txtX, hy, { align: algn }); hy += 6; }
    if (dir.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(180, 200, 220); doc.text(dir, txtX, hy, { align: algn, lineHeightFactor: 1.4 }); hy += dir.length * 5; }
    if (wapp) { doc.setFontSize(10); doc.setTextColor(180, 200, 220); doc.text('WhatsApp: ' + wapp, txtX, hy, { align: algn }); }

    // ── SECCIÓN NRO ──
    const altoNro = 26;
    y = altoH;
    doc.setFillColor(248, 250, 252); doc.rect(0, y, W, altoNro, 'F');
    doc.setTextColor(148, 163, 184); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text('Presupuesto', C, y + 7, { align: 'center' });
    doc.setDrawColor(220, 225, 235); doc.setLineWidth(0.4);
    doc.line(C - 24, y + 9.5, C + 24, y + 9.5);
    doc.setTextColor(6, 18, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(24);
    doc.text('#' + (p.nro || ''), C, y + 18, { align: 'center' });
    if (p.fecha) { doc.setTextColor(148, 163, 184); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(String(p.fecha), C, y + 23, { align: 'center' }); }
    y += altoNro + 5;

    // ── SECCIÓN DATOS ──
    // Label a la izquierda y valor pegado al margen derecho. Si el valor no entra
    // en una sola línea, se parte y queda alineado a la izquierda de su columna
    // (así el "Problema" largo siempre sale entero y no se pisa con el label).
    const colX = L + 34;
    const dataRow = (label, value) => {
        const v = limpio(value);
        if (!v) return;
        const lines = doc.splitTextToSize(v, R - colX);
        ensure(lines.length * 5.5 + 3);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(148, 163, 184);
        doc.text(label, L, y);
        doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 41, 59);
        if (lines.length > 1) doc.text(lines, colX, y, { align: 'left' });
        else doc.text(lines, R, y, { align: 'right' });
        y += lines.length * 5.5 + 2;
    };
    seccion('Datos');
    dataRow('Cliente', p.cliente);
    dataRow('Equipo', equipoStr);
    dataRow('Problema', p.descripcion);
    y += 2;

    // ── SECCIÓN ITEMS ──
    seccion('Detalle del presupuesto');
    const anchoItem = R - L - 42;   // deja 42mm fijos para el importe de la derecha
    items.forEach((item, idx) => {
        const cant = parseInt(item.cantidad) || 1;
        const subtotal = (parseFloat(item.precio) || 0) * cant;
        const desc = limpio(item.descripcion) || '-';
        const labelItem = cant > 1 ? desc + ' x' + cant : desc;
        const itemLines = doc.splitTextToSize(labelItem, anchoItem);
        ensure(itemLines.length * 5.5 + 4);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(30, 41, 59);
        doc.text(itemLines, L, y);
        doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 77, 140);
        doc.text(fmtARS.format(subtotal), R, y, { align: 'right' });
        y += itemLines.length * 5.5 + 3;
        if (idx < items.length - 1) { doc.setLineWidth(0.2); doc.setDrawColor(241, 245, 249); doc.line(L, y - 1.5, R, y - 1.5); }
    });

    // Bloque de totales: que no quede partido entre dos hojas
    ensure(descuentoMontoPDF > 0 ? 42 : 22);

    y += 2;
    doc.setLineWidth(0.6); doc.setDrawColor(30, 77, 140); doc.line(L, y, R, y); y += 2.5;

    if (descuentoMontoPDF > 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(100, 116, 139);
        doc.text('Subtotal', L, y + 5);
        doc.text(fmtARS.format(totalBruto), R, y + 5, { align: 'right' });
        y += 8;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(220, 38, 38);
        const dLabelPDF = (p.descuentoTipo === '%'
            ? 'Descuento ' + (p.descuentoValor || '') + '%'
            : 'Descuento')
            + (p.descuentoEfectivo ? ' (efectivo)' : '');
        doc.text(dLabelPDF, L, y + 5);
        doc.text('- ' + fmtARS.format(descuentoMontoPDF), R, y + 5, { align: 'right' });
        y += 8;
        doc.setLineWidth(0.4); doc.setDrawColor(220, 38, 38); doc.line(L, y, R, y); y += 2.5;
    }

    // Fila TOTAL
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(30, 41, 59);
    doc.text('TOTAL', L, y + 7);
    doc.setFontSize(19); doc.setTextColor(30, 77, 140);
    doc.text(fmtARS.format(total), R, y + 7, { align: 'right' });
    y += 15;

    if (descuentoMontoPDF > 0 && p.descuentoEfectivo) {
        doc.setFont('helvetica', 'italic'); doc.setFontSize(10.5); doc.setTextColor(180, 83, 9);
        const notaEfec = '* Precio final de ' + fmtARS.format(total) + ' válido únicamente con pago en efectivo.';
        const notaLines = doc.splitTextToSize(notaEfec, R - L);
        ensure(notaLines.length * 5.5 + 4);
        doc.text(notaLines, L, y);
        y += notaLines.length * 5.5 + 4;
    }

    // ── VÁLIDO HASTA ──
    if (p.vencimiento) {
        const fechaVenc = new Date(p.vencimiento + 'T00:00:00').toLocaleDateString(_localeActual);
        ensure(14);
        doc.setLineWidth(0.4); doc.setDrawColor(232, 236, 240);
        doc.line(L, y, R, y); y += 6;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(148, 163, 184);
        doc.text('Válido hasta', L, y);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(217, 119, 6);
        doc.text(fechaVenc, R, y, { align: 'right' });
        y += 8;
    }

    // ── OBSERVACIONES ──
    const obsTxt = limpio(p.obs);
    if (obsTxt) {
        seccion('Observaciones');
        const oLines = doc.splitTextToSize(obsTxt, R - L);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(71, 85, 105);
        oLines.forEach(linea => { ensure(6); doc.text(linea, L, y); y += 5.5; });
        y += 4;
    }

    // ── PIE ──
    ensure(16);
    y += 3;
    doc.setLineWidth(0.4); doc.setDrawColor(232, 236, 240);
    doc.line(L, y, R, y); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(148, 163, 184);
    doc.text('Ante cualquier consulta, comunicate con el taller', C, y, { align: 'center' }); y += 5;
    doc.text('Presupuesto generado por Mi Taller Web', C, y, { align: 'center' });

    return doc.output('blob');
}


function _buildPDFPresupuestoBlob(p, conf) {
    try { return _buildPDFPresupuestoCore(p, conf); } catch(e) { return null; }
}


function enviarWappPresupuesto(id) {
    const p = presupuestosCache.find(x => x.id === id);
    if (!p) return;

    const num = numeroWhatsApp(p.tel);
    if (!num) { showToast('⚠️ Este presupuesto no tiene número de WhatsApp', '#f59e0b'); return; }

    mostrarLoader('Generando PDF...');
    const confPath = fbPathPerfil();
    db.ref(confPath).once('value', snap => {
        const conf = snap.val() || {};
        ocultarLoader();

        // Build PDF blob and open share modal
        const pdfBlob = _buildPDFPresupuestoBlob(p, conf);
        const fileName = 'Presupuesto-' + (p.nro || id) + '.pdf';
        const items = p.items || [];
        const total = items.reduce((s, i) => s + (parseFloat(i.precio) || 0) * (parseInt(i.cantidad) || 1), 0);
        const nombreTaller = conf.nombreTaller || 'nuestro taller';
        const equipoStr = [p.equipo, p.marca, p.modelo].filter(Boolean).join(' ');
        const baseUrl = window.location.origin + window.location.pathname;
        const presLink = `${baseUrl}?presid=${id}&u=${currentUser}`;
        const descMontoPres = parseFloat(p.descuentoMonto) || 0;
        const totalConDesc = descMontoPres > 0 ? Math.max(0, total - descMontoPres) : total;
        const precioTxtPres = descMontoPres > 0
            ? '💰 Precio: ' + fmt.format(total)
              + '\n🏷️ ' + (p.descuentoTipo === '%' ? 'Descuento ' + (p.descuentoValor || '') + '%' : 'Descuento')
              + (p.descuentoEfectivo ? ' (pago en efectivo)' : '') + ': -' + fmt.format(descMontoPres)
              + '\n✅ *TOTAL A PAGAR: ' + fmt.format(totalConDesc) + '*'
              + (p.descuentoEfectivo ? '\n⚠️ _Precio válido únicamente con pago en efectivo._' : '')
            : '💰 *TOTAL: ' + fmt.format(total) + '*';
        window._waCustom = conf.plantillasWA || {};
        const msj = waRender('presupuesto', {
            cliente: p.cliente || '',
            taller: nombreTaller,
            nro: p.nro || '',
            fecha: p.fecha || '',
            equipo: equipoStr,
            descripcion: p.descripcion || '',
            precio: precioTxtPres,
            vencimiento: p.vencimiento ? new Date(p.vencimiento + 'T00:00:00').toLocaleDateString(_localeActual) : '',
            observaciones: p.obs || '',
            link: presLink
        });

        // Open WhatsApp directly to the client number
        window.open('https://api.whatsapp.com/send?phone=' + num + '&text=' + encodeURIComponent(msj), '_blank');
    });
}

// Picker helpers for presupuesto equipo/marca
// Marcas compartidas por tipo (mismo criterio que el picker de órdenes)
var MARCAS_PRES_POR_EQUIPO = {
    'Smartphone': [
        { value: 'Apple',    label: 'Apple' },
        { value: 'Huawei',   label: 'Huawei' },
        { value: 'LG',       label: 'LG' },
        { value: 'Motorola', label: 'Motorola' },
        { value: 'Nokia',    label: 'Nokia' },
        { value: 'Nubia',    label: 'Nubia' },
        { value: 'Oppo',     label: 'Oppo' },
        { value: 'Samsung',  label: 'Samsung' },
        { value: 'TCL',      label: 'TCL' },
        { value: 'Xiaomi',   label: 'Xiaomi' },
        { value: 'ZTE',      label: 'ZTE' },
        { value: '__otra__', label: 'Otra' },
    ],
    'Tablet': [
        { value: 'Alcatel',        label: 'Alcatel' },
        { value: 'Apple',          label: 'Apple (iPad)' },
        { value: 'Banghó',         label: 'Banghó' },
        { value: 'BGH / Positivo BGH', label: 'BGH / Positivo BGH' },
        { value: 'EXO',            label: 'EXO' },
        { value: 'Gadnic',         label: 'Gadnic' },
        { value: 'Honor',          label: 'Honor' },
        { value: 'Huawei',         label: 'Huawei' },
        { value: 'Lenovo',         label: 'Lenovo' },
        { value: 'Motorola',       label: 'Motorola' },
        { value: 'Noblex',         label: 'Noblex' },
        { value: 'PCBOX',          label: 'PCBOX' },
        { value: 'Philco',         label: 'Philco' },
        { value: 'Samsung',        label: 'Samsung (Galaxy Tab)' },
        { value: 'TCL',            label: 'TCL' },
        { value: 'Xiaomi',         label: 'Xiaomi' },
        { value: '__otra__', label: 'Otra' },
    ],
    'PC/Notebook': [
        { value: 'Acer',           label: 'Acer' },
        { value: 'Apple',          label: 'Apple' },
        { value: 'Asus',           label: 'Asus' },
        { value: 'Banghó',         label: 'Banghó' },
        { value: 'Coradir',        label: 'Coradir' },
        { value: 'CX',             label: 'CX' },
        { value: 'Dell',           label: 'Dell' },
        { value: 'EXO',            label: 'EXO' },
        { value: 'Gadnic',         label: 'Gadnic' },
        { value: 'Gigabyte',       label: 'Gigabyte' },
        { value: 'HP',             label: 'HP' },
        { value: 'Lenovo',         label: 'Lenovo' },
        { value: 'LG',             label: 'LG' },
        { value: 'MSI',            label: 'MSI' },
        { value: 'PCBOX',          label: 'PCBOX' },
        { value: 'Positivo BGH',   label: 'Positivo BGH' },
        { value: 'Samsung',        label: 'Samsung' },
        { value: 'Toshiba',        label: 'Toshiba' },
        { value: '__otra__', label: 'Otra' },
    ],
    'Consola': [
        { value: 'PlayStation (PS1)',  label: 'PlayStation (PS1)' },
        { value: 'PlayStation 2 (PS2)',label: 'PlayStation 2 (PS2)' },
        { value: 'PlayStation 3 (PS3)',label: 'PlayStation 3 (PS3)' },
        { value: 'PlayStation 4',      label: 'PlayStation 4' },
        { value: 'PlayStation 5',      label: 'PlayStation 5' },
        { value: 'PlayStation Portable (PSP)', label: 'PlayStation Portable (PSP)' },
        { value: 'Xbox 360',           label: 'Xbox 360' },
        { value: 'Xbox One',           label: 'Xbox One' },
        { value: 'Xbox Series S',      label: 'Xbox Series S' },
        { value: 'Xbox Series X',      label: 'Xbox Series X' },
        { value: '__otra__', label: 'Otra' },
    ],
    'Otro': [
        { value: '__otra__', label: 'Otra' },
    ]
};

function openPresPickerEquipo() {
    const currentVal = document.getElementById('pres-equipo').value;
    const options = [
        { value: 'Smartphone', label: '📱 Smartphone' },
        { value: 'Tablet',     label: '📳 Tablet' },
        { value: 'PC/Notebook',label: '💻 PC/Notebook' },
        { value: 'Consola',    label: '🎮 Consola' },
        { value: 'Otro',       label: '🔧 Otro' },
    ];
    showPresPickerModal('Tipo de equipo', options, currentVal, function(val, label) {
        document.getElementById('pres-equipo').value = val;
        document.getElementById('pres-equipo-display').textContent = label;
        // Resetear marca al primer valor del nuevo listado
        const nuevasMarcas = _getPresMarcastParaEquipo(val);
        const primeraM = nuevasMarcas[0];
        if (primeraM) {
            document.getElementById('pres-marca').value = primeraM.value;
            document.getElementById('pres-marca-display').textContent = primeraM.label;
        }
    }, document.getElementById('pres-equipo-btn'), false);
}

function openPresPickerMarca() {
    const equipo = document.getElementById('pres-equipo').value || 'Smartphone';
    const currentVal = document.getElementById('pres-marca').value;
    const options = _getPresMarcastParaEquipo(equipo);
    showPresPickerModal('Marca del equipo', options, currentVal, function(val, label) {
        document.getElementById('pres-marca').value = val;
        document.getElementById('pres-marca-display').textContent = label;
    }, document.getElementById('pres-marca-btn'), true);
}

// Combina predefinidas + custom para presupuesto (comparte localStorage con órdenes)
function _getPresMarcastParaEquipo(equipo) {
    var predefinidas = MARCAS_PRES_POR_EQUIPO[equipo] || MARCAS_PRES_POR_EQUIPO['Smartphone'];
    var key = 'marcas_custom_' + equipo.replace(/\W/g,'_');
    var customArr = [];
    try { customArr = JSON.parse(localStorage.getItem(key)) || []; } catch(e) {}
    var custom = customArr.map(function(m) { return { value: m, label: m, custom: true }; });
    var sinOtra = predefinidas.filter(function(o) { return o.value !== '__otra__'; });
    var otra = predefinidas.filter(function(o) { return o.value === '__otra__'; });
    return sinOtra.concat(custom).concat(otra);
}

// ── Pantalla ─────────────────────────────────────────────────────────────────
(function () {
    const pagina = document.getElementById('page-presupuesto');
    if (!pagina) return; // en el link del cliente no hay pantalla: solo hace falta el PDF

    const ESTILOS = `
        body.dark-mode #form-presupuesto-container {
            background-color: var(--navy-900) !important;
            border-color: var(--navy-850) !important;
        }
        /* Lista: una ficha chica por presupuesto o, en la vista Lista, un renglón */
        .pres-barra { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
        #lista-presupuestos { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 10px; font-family: 'Outfit', sans-serif; }
        #lista-presupuestos > p { grid-column: 1 / -1; }
        .pres-item { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'quien quien total' 'datos datos datos' 'estado btns btns' 'crear crear crear'; gap: 4px 10px; align-items: center; align-content: start; padding: 11px 8px 7px 14px; background: white; border: 1px solid var(--gray-200); border-radius: 14px; }
        .pres-datos { grid-area: datos; font-size: 12px; color: var(--gray-600); }
        .pres-datos span { display: inline-block; }
        .pres-datos span + span::before { content: '· '; }
        .pres-datos b { color: #b45309; }
        .pres-datos .vencido { color: #dc2626; }
        .pres-quien { grid-area: quien; align-self: start; font-size: 13px; color: var(--gray-600); overflow-wrap: anywhere; }
        .pres-quien b { font-size: 15px; color: var(--gray-900); }
        .pres-respuesta { font-size: 12px; font-weight: 700; color: #047857; }
        .rechazado .pres-respuesta { color: #dc2626; }
        .pres-total { grid-area: total; align-self: start; padding-right: 6px; font-size: 15px; font-weight: 800; text-align: right; white-space: nowrap; color: var(--gray-900); }
        .pres-total div { font-size: 11px; font-weight: 600; color: var(--gray-600); }
        .pres-item select { grid-area: estado; justify-self: start; width: auto; min-height: 34px; margin: 0; padding: 0 10px; border: none; border-radius: 20px; font: 700 13px 'Outfit', sans-serif; background: #fef3c7; color: #92400e; cursor: pointer; }
        .pres-item.aprobado select { background: #d1fae5; color: #065f46; }
        .pres-item.rechazado select { background: #fee2e2; color: #991b1b; }
        .pres-item option { background: white; color: var(--gray-900); }
        .pres-btns { grid-area: btns; display: flex; justify-content: flex-end; align-items: center; }
        .pres-btns button { min-width: 38px; min-height: 36px; margin: 0; padding: 0 8px; border: none; border-radius: 8px; background: none; font: 700 13px 'Outfit', sans-serif; white-space: nowrap; color: var(--gray-600); cursor: pointer; }
        .pres-btns button:hover { background: var(--gray-100); }
        .pres-item .crear { grid-area: crear; min-height: 36px; margin: 0 6px 4px 0; padding: 0 12px; border: none; border-radius: 8px; background: #047857; color: white; font: 700 12px 'Outfit', sans-serif; white-space: nowrap; cursor: pointer; }
        .pres-item .crear:hover { background: #065f46; }
        @media (max-width: 799px) {
            #page-presupuesto[data-vista="lista"] #lista-presupuestos { grid-template-columns: minmax(0, 1fr); gap: 0; border: 1px solid var(--gray-200); border-radius: 14px; }
            #page-presupuesto[data-vista="lista"] .pres-item { position: relative; padding: 8px 40px 8px 12px; border: none; border-bottom: 1px solid var(--gray-200); border-radius: 0; background: none; cursor: pointer; }
            #page-presupuesto[data-vista="lista"] .pres-item:last-child { border-bottom: none; }
            #page-presupuesto[data-vista="lista"] .pres-item.abierta { background: var(--gray-50); }
            body.dark-mode #page-presupuesto[data-vista="lista"] #lista-presupuestos, body.dark-mode #page-presupuesto[data-vista="lista"] .pres-item { border-color: var(--navy-850); }
            body.dark-mode #page-presupuesto[data-vista="lista"] .pres-item.abierta { background: var(--navy-900); }
            #page-presupuesto[data-vista="lista"] .pres-item:not(.abierta) { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'quien total' 'quien estado'; gap: 0 10px; }
            #page-presupuesto[data-vista="lista"] .pres-item:not(.abierta) :is(.pres-datos, .pres-respuesta, .pres-btns, .crear, .pres-total div) { display: none; }
            #page-presupuesto[data-vista="lista"] .pres-item:not(.abierta) .pres-quien > * { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
            #page-presupuesto[data-vista="lista"] .pres-item:not(.abierta) select { justify-self: end; min-height: 0; height: 20px; padding: 0 8px; font-size: 11px !important; appearance: none; pointer-events: none; }
            #page-presupuesto[data-vista="lista"] .pres-item .pres-total { padding-right: 0; }
            #page-presupuesto[data-vista="lista"] .pres-item.abierta .pres-btns { margin-right: -30px; }
        }
        @media (min-width: 800px) {
            #page-presupuesto[data-vista="lista"] #lista-presupuestos { grid-template-columns: minmax(0, 1fr); gap: 0; border: 1px solid var(--gray-200); border-radius: 14px; }
            #page-presupuesto[data-vista="lista"] .pres-item { grid-template-columns: 125px minmax(0, 1fr) auto 115px 130px 135px; grid-template-areas: 'datos quien crear total estado btns'; column-gap: 14px; padding: 7px 8px 7px 14px; border: none; border-bottom: 1px solid var(--gray-200); border-radius: 0; background: none; }
            #page-presupuesto[data-vista="lista"] .pres-item:last-child { border-bottom: none; }
            #page-presupuesto[data-vista="lista"] .pres-item:hover { background: var(--gray-50); }
            #page-presupuesto[data-vista="lista"] .crear { margin: 0; }
            #page-presupuesto[data-vista="lista"] .pres-datos span { display: block; }
            #page-presupuesto[data-vista="lista"] .pres-datos span::before { content: none; }
            #page-presupuesto[data-vista="lista"] .pres-datos span:first-child { font-size: 13px; font-weight: 700; }
            #page-presupuesto[data-vista="lista"] .pres-quien, #page-presupuesto[data-vista="lista"] .pres-total { align-self: center; }
            body.dark-mode #page-presupuesto[data-vista="lista"] #lista-presupuestos, body.dark-mode #page-presupuesto[data-vista="lista"] .pres-item { border-color: var(--navy-850); }
            body.dark-mode #page-presupuesto[data-vista="lista"] .pres-item:hover { background: var(--navy-900); }
        }
        body.dark-mode .pres-item select { color: #fcd34d !important; }
        body.dark-mode .pres-item.aprobado select { color: #6ee7b7 !important; }
        body.dark-mode .pres-item.rechazado select { color: #fca5a5 !important; }
        body.dark-mode .pres-item { background: var(--navy-900); border-color: var(--navy-850); }
        body.dark-mode .pres-quien b, body.dark-mode .pres-total { color: var(--slate-50); }
        body.dark-mode .pres-quien, body.dark-mode .pres-datos, body.dark-mode .pres-total div, body.dark-mode .pres-btns button { color: var(--slate-200); }
        body.dark-mode .pres-datos b { color: #fbbf24; }
        body.dark-mode .pres-datos .vencido, body.dark-mode .rechazado .pres-respuesta { color: #fca5a5; }
        body.dark-mode .pres-respuesta { color: #6ee7b7; }
        body.dark-mode .pres-btns button:hover { background: var(--navy-850); }
        /* Dark mode: input descuento dentro del recuadro rojo */
        body.dark-mode #pres-descuento {
            background-color: var(--navy-deep) !important;
            color: var(--slate-50) !important;
        }
        @media (max-width: 599px) {
            /* Presupuesto form: 2 columnas en mobile */
            .pres-form-grid {
                display: grid !important;
                grid-template-columns: 1fr 1fr !important;
                gap: 12px !important;
                background: white !important;
                padding: 16px !important;
                border: 1px solid var(--indigo-100) !important;
                border-radius: 12px !important;
                margin-bottom: 16px !important;
            }
            .pres-form-grid .full {
                grid-column: 1 / -1 !important;
            }
            /* Nro + Fecha: una col cada uno */
            /* Cliente: full */
            .pres-form-grid div:has(#pres-cliente) { grid-column: 1 / -1 !important; }
            /* WhatsApp: full */
            .pres-form-grid div:has(#pres-tel)     { grid-column: 1 / -1 !important; }
            /* Modelo: full */
            .pres-form-grid div:has(#pres-modelo)  { grid-column: 1 / -1 !important; }
            .pres-form-grid label {
                font-size: 11px !important;
                font-weight: 800 !important;
                color: var(--secondary) !important;
                letter-spacing: 0.5px !important;
                text-transform: uppercase !important;
                margin-bottom: 6px !important;
                display: block !important;
            }
            .pres-form-grid input,
            .pres-form-grid textarea {
                font-size: 15px !important;
                padding: 12px 13px !important;
                border-radius: 10px !important;
                border: 1.5px solid var(--slate-200) !important;
                width: 100% !important;
                box-sizing: border-box !important;
            }
            .pres-form-grid .custom-picker-btn {
                font-size: 15px !important;
                padding: 12px 13px !important;
                border-radius: 10px !important;
                min-height: 48px !important;
            }
        }
        @media (min-width: 600px) {
            /* Presupuesto form: 3 columnas fijas, descripción ocupa fila completa */
            .pres-form-grid {
                grid-template-columns: repeat(3, 1fr) !important;
            }
            .pres-form-grid .full {
                grid-column: 1 / -1 !important;
            }
        }
    `;

    const CONTENIDO = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; flex-wrap:wrap; gap:10px;">
        <h2 style="margin:0; font-size:22px;">📋 Presupuestos</h2>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button id="btn-activar-push" onclick="activarAvisosPush(false)" style="display:none; align-items:center; gap:6px; background:var(--slate-100); color:var(--slate-600); border:1.5px dashed var(--slate-300); border-radius:10px; padding:9px 14px; font-size:12.5px; font-weight:800; cursor:pointer;">🔔 Activar avisos</button>
          <button onclick="abrirFormPresupuesto()" style="background:linear-gradient(135deg,var(--secondary),#2d63b8); color:white; border:none; border-radius:10px; padding:10px 18px; font-size:13px; font-weight:800; cursor:pointer; box-shadow:0 2px 8px rgba(30,77,140,0.3);">+ NUEVO PRESUPUESTO</button>
        </div>
      </div>
      <div id="form-presupuesto-container" style="background:var(--slate-50); border:1.5px solid var(--slate-200); border-radius:14px; padding:18px; margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h3 id="form-presupuesto-titulo" style="margin:0; font-size:16px; color:var(--secondary);">📝 Nuevo Presupuesto</h3>
        </div>
        <div class="form-grid pres-form-grid">
          <div><label>N° Presupuesto</label><input type="text" id="pres-nro" readonly style="background:var(--slate-100);"></div>
          <div><label>Fecha</label><input type="text" id="pres-fecha" readonly style="background:var(--slate-100);"></div>
          <div><label>Cliente</label><input type="text" id="pres-cliente" placeholder="Nombre del cliente"></div>
          <div><label>WhatsApp</label>
            <div class="tel-fila">
              <input type="tel" inputmode="tel" id="pres-tel" placeholder="549...">
              <button type="button" class="btn-agenda" onclick="elegirDeAgenda(this, 'pres-')" title="Elegir de la agenda" aria-label="Elegir de la agenda" hidden></button>
            </div>
          </div>
          <div style="position:relative;">
            <label>Equipo / Dispositivo</label>
            <div class="custom-picker-btn" id="pres-equipo-btn" onclick="openPresPickerEquipo()">
              <span id="pres-equipo-display">📱 Smartphone</span>
              <span class="picker-chevron">›</span>
            </div>
            <input type="hidden" id="pres-equipo" value="Smartphone">
          </div>
          <div style="position:relative;">
            <label>Marca</label>
            <div class="custom-picker-btn" id="pres-marca-btn" onclick="openPresPickerMarca()">
              <span id="pres-marca-display">Samsung</span>
              <span class="picker-chevron">›</span>
            </div>
            <input type="hidden" id="pres-marca" value="Samsung">
          </div>
          <div><label>Modelo</label><input type="text" id="pres-modelo" placeholder="Ej: A54, iPhone 14..."></div>
          <div class="full"><label>Descripción del problema</label><textarea id="pres-descripcion" rows="3" placeholder="Describí el problema o lo que solicita el cliente..." style="width:100%; padding:10px; border:1.5px solid var(--slate-200); border-radius:8px; font-family:inherit; font-size:14px; resize:vertical; box-sizing:border-box;"></textarea></div>
        </div>
        <div style="margin:14px 0 8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="font-weight:700; color:var(--gray-700); margin:0;">&#128295; Trabajos / Repuestos</label>
            <button type="button" data-pres-action="agregar-item" style="background:var(--secondary); color:white; border:none; border-radius:8px; padding:6px 14px; font-size:12px; font-weight:700; cursor:pointer;">+ AGREGAR ÍTEM</button>
          </div>
          <div style="position:relative; margin-bottom:10px;">
            <input type="text" id="pres-buscar-stock" autocomplete="off"
              oninput="_debounced('stockPres', filtrarStockPresupuesto)" onblur="hidePresStockAutocomplete()" onfocus="filtrarStockPresupuesto()"
              placeholder="🔍 Buscar en mi stock (opcional)..."
              style="width:100%; padding:10px 12px; border:1.5px dashed var(--indigo-200); border-radius:8px; font-size:13px; font-family:inherit; background:var(--indigo-25); box-sizing:border-box;">
            <div id="pres-stock-autocomplete" class="autocomplete-list" style="width:100%;"></div>
          </div>
          <div id="pres-items-container"></div>
          <div style="background:var(--secondary); color:white; border-radius:10px; padding:12px 16px; text-align:right; margin-top:10px; font-size:16px; font-weight:800;">TOTAL: <span id="pres-total-display">$0</span></div>
          <div style="margin-top:10px;">
           <label style="font-size:12px; color:var(--danger); font-weight:700; display:block; margin-bottom:5px;">🏷️ Descuento (opcional)</label>
           <!-- Fila: [select+input] [💵 checkbox] [Válido hasta] -->
           <div style="display:flex; gap:8px; align-items:stretch; flex-wrap:wrap;">
            <div style="display:flex; gap:0; align-items:stretch; border:1.5px solid var(--red-300); border-radius:8px; overflow:hidden; background:var(--red-25); flex:1; min-width:120px; max-width:260px;">
             <select id="pres-descuento-tipo" onchange="calcTotalPresupuesto()" style="width:56px; min-width:56px; flex-shrink:0; padding:10px 6px; border:none; border-right:1.5px solid var(--red-300); background:var(--red-150); color:var(--danger); font-weight:800; font-size:15px; cursor:pointer; text-align:center; -webkit-appearance:auto; appearance:auto;">
              <option value="%">%</option>
              <option value="$">$</option>
             </select>
             <input type="text" id="pres-descuento" placeholder="Ej: 5000" oninput="formatInput(this); calcTotalPresupuesto()" data-tipo="pres-descuento-tipo" inputmode="decimal" style="flex:1; padding:10px 10px; border:none; background:var(--red-25); font-size:15px; font-family:inherit; outline:none; min-width:0;">
            </div>
            <div style="display:flex; align-items:center; gap:6px; padding:8px 12px; background:var(--orange-50); border-radius:8px; border:1.5px solid var(--orange-200); cursor:pointer; flex-shrink:0;" onclick="document.getElementById('pres-descuento-efectivo').click()" title="Descuento por pago en efectivo">
             <input type="checkbox" id="pres-descuento-efectivo" onchange="calcTotalPresupuesto()" style="width:17px; height:17px; accent-color:var(--warning); cursor:pointer; flex-shrink:0;" onclick="event.stopPropagation()">
             <span style="font-size:18px; line-height:1; pointer-events:none;">💵</span>
            </div>
            <div style="flex:1; min-width:130px;">
             <label style="font-size:11px; color:var(--slate-500); font-weight:700; text-transform:uppercase; letter-spacing:.4px; display:block; margin-bottom:4px;">Válido hasta</label>
             <input type="date" id="pres-vencimiento" style="width:100%; padding:10px; border:1.5px solid var(--slate-200); border-radius:8px; font-family:inherit; font-size:14px; box-sizing:border-box; background:white; color:var(--slate-850); cursor:pointer;">
            </div>
           </div>
           <div id="pres-descuento-total-wrap" style="display:none; margin-top:8px; background:var(--green-75); border-radius:8px; padding:10px 14px; border:1.5px solid var(--green-300);">
            <div style="font-size:11px; color:var(--green-700); font-weight:700; text-transform:uppercase; letter-spacing:.5px;">Total con descuento</div>
            <div id="pres-total-neto" style="font-size:20px; font-weight:900; color:var(--green-700); margin-top:2px;">$0</div>
            <div id="pres-descuento-ahorra" style="font-size:12px; color:var(--gray-600); margin-top:2px;"></div>
            <div id="pres-descuento-efectivo-leyenda" style="display:none; margin-top:6px; font-size:11px; font-weight:800; color:var(--orange-700,#c2410c); background:var(--orange-50); border:1px solid var(--orange-200); border-radius:6px; padding:3px 8px; width:fit-content;">💵 Precio con descuento por pago en efectivo</div>
           </div>
          </div>
        </div>
        <div style="margin-top:10px;">
          <label>Observaciones</label>
          <textarea id="pres-obs" rows="2" placeholder="Condiciones, garantía, notas..." style="width:100%; padding:10px; border:1.5px solid var(--slate-200); border-radius:8px; font-family:inherit; font-size:14px; resize:vertical; box-sizing:border-box; margin-top:4px;"></textarea>
        </div>
        <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
          <button type="button" data-pres-action="guardar" class="btn btn-main" style="flex:2; min-width:140px;">&#128190; GUARDAR PRESUPUESTO</button>
          <button type="button" data-pres-action="cerrar" class="btn" style="flex:1; min-width:100px; background:var(--slate-400); color:white;">CANCELAR</button>
        </div>
      </div>
      <div class="pres-barra">
       <div id="pres-stats-bar" style="display:none; gap:8px; flex-wrap:wrap;"></div>
       ${botonesVista('presupuesto')}
      </div>
      <div style="margin-bottom:12px;">
        <input type="text" id="search-presupuesto" placeholder="&#128269; Buscar por N°, cliente o equipo..." style="width:100%; padding:12px; border-radius:8px; border:1.5px solid var(--slate-200); box-sizing:border-box; font-size:15px;">
      </div>
      <div id="lista-presupuestos">
        <p style="text-align:center; color:var(--slate-400); padding:30px;">No hay presupuestos guardados.</p>
      </div>
    `;

    const MODALES = `
   <div id="modalPDFPresupuesto" class="modal-overlay" style="display:none;">
    <div class="modal-box" style="max-width:320px;">
     <p style="font-size:16px; font-weight:bold; margin-bottom:18px;">📋 Presupuesto PDF — ¿Qué querés hacer?</p>
     <div style="display:flex; flex-direction:column; gap:10px;">
      <button id="btnPresPDFVer" style="padding:13px; border:none; border-radius:10px; background:var(--secondary); color:white; font-weight:bold; font-size:14px; cursor:pointer;">👁️ Ver presupuesto</button>
      <button id="btnPresPDFWhatsapp" style="padding:13px; border:none; border-radius:10px; background:var(--wapp); color:white; font-weight:bold; font-size:14px; cursor:pointer; display:none;">📲 Enviar por WhatsApp</button>
     </div>
     <button onclick="document.getElementById('modalPDFPresupuesto').style.display='none'" style="margin-top:14px; border:none; background:none; color:var(--gray-600); cursor:pointer; font-size:13px;">Cerrar</button>
    </div>
   </div>
<div id="modalEliminarPresupuesto" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.78);z-index:15000;display:none;align-items:center;justify-content:center;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);">
  <div style="background:#fff;border-radius:20px;width:88%;max-width:340px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.45);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
    <div style="background:linear-gradient(135deg,var(--red-50),var(--red-100));text-align:center;padding:24px 20px 14px;font-size:44px;line-height:1;">🗑️</div>
    <div style="padding:18px 22px 6px;">
      <h3 style="margin:0 0 8px;font-size:17px;font-weight:900;font-family:'Outfit',sans-serif;color:var(--gray-900);letter-spacing:-0.3px;">¿Eliminar presupuesto?</h3>
      <div id="elimPresInfo" style="font-size:13.5px;color:var(--gray-600);font-family:'Outfit',sans-serif;line-height:1.55;font-weight:500;margin-bottom:4px;"></div>
      <p style="margin:8px 0 0;font-size:12px;color:var(--slate-400);font-family:'Outfit',sans-serif;">Esta acción no se puede deshacer.</p>
    </div>
    <div style="padding:16px 22px 20px;display:flex;flex-direction:column;gap:9px;">
      <button id="btnConfirmarElimPres" style="width:100%;padding:14px;border:none;border-radius:12px;font-size:14px;font-weight:800;cursor:pointer;font-family:'Outfit',sans-serif;background:linear-gradient(135deg,var(--danger),var(--red-700));color:white;box-shadow:0 4px 14px rgba(220,38,38,0.3);transition:all 0.18s;">SÍ, ELIMINAR</button>
      <button id="btnCancelarElimPres" style="width:100%;padding:11px;border:none;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;font-family:'Outfit',sans-serif;background:transparent;color:var(--gray-500);">Cancelar</button>
    </div>
  </div>
</div>
    `;

    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    pagina.innerHTML = CONTENIDO;
    document.body.insertAdjacentHTML('beforeend', MODALES);

    // Lo que index.html les hace al abrir a los campos de una orden.
    document.getElementById('pres-tel').placeholder = document.getElementById('tel').placeholder;
    window._ponerBotonesAgenda();
    if (window.innerWidth >= 600) ['pres-equipo-btn', 'pres-marca-btn'].forEach(id => document.getElementById(id).setAttribute('tabindex', '0'));
    if (pagina.dataset.fallo) cargarPresupuestos();
})();
