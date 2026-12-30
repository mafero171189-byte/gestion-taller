// contabilidad.js — Contabilidad: ganancias, movimientos, gastos extra, Excel y caja del día.
// index.html lo carga unos segundos después de entrar, al abrir Contabilidad (ver
// abrirContabilidad) o con el botón Caja (ver abrirCaja). Las órdenes, los cobros y las listas en
// memoria (archivadosConta, gastosExtraCache) siguen en index.html: si este archivo falla, se
// puede seguir cobrando y vendiendo, y los números aparecen cuando vuelve a cargar.

let movimientosActuales = [];
let sortColConta = 'fechaRaw';
let sortAscConta = false;

function limpiarFiltroDia() { document.getElementById('inputDia').value = ""; }

function cargarDatosContabilidad() {
    // --- Descargar el archivo COMPLETO una sola vez por sesión ---
    // OJO: no usamos historialDescargado / registrosArchivados acá porque
    // el historial de Ventas los pisa con un solo mes.
    if (!contaDescargado) {
        // También se llama al guardar una orden o una venta: ahí no hay que tapar
        // la pantalla, y sin internet el archivo no llega nunca.
        const enPantalla = document.getElementById('page-contabilidad').style.display === 'block';
        if (window.colaLocal && colaLocal.sinRed()) {
            if (enPantalla) showToast('🔌 Sin internet no se pueden calcular las finanzas. Probá cuando vuelva la conexión.', '#f59e0b', 4000);
            return;
        }
        if (enPantalla) mostrarLoader("Calculando finanzas...");
        const pathArchivado = fbPathArchivado();
        
        obtenerArchivoCompleto().then(arr => {
            archivadosConta = arr;
            contaDescargado = true;
            ocultarLoader();
            cargarDatosContabilidad();
        }).catch(err => {
            ocultarLoader();
            showToast('⚠️ Error al cargar datos de contabilidad. Revisá tu conexión.', '#dc2626');
        });
        
        return; // Cortamos la ejecución acá para esperar a que Firebase traiga los datos
    }

    if (!gastosExtraDescargado) {
        db.ref(fbPathGastos()).once('value').then(snap => {
            const v = snap.val();
            gastosExtraCache = v ? Object.keys(v).map(k => ({id:k, ...v[k]})) : [];
            gastosExtraDescargado = true;
            cargarDatosContabilidad();
        }).catch(err => {
            gastosExtraDescargado = true; // no bloquear contabilidad si esto falla
            cargarDatosContabilidad();
        });
        return;
    }

    const mesObj = document.getElementById('selectMes');
    const diaObj = document.getElementById('inputDia');
    
    const mesFiltro = mesObj ? mesObj.value : (new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'));
    const diaFiltro = diaObj ? diaObj.value : "";
    
    let targetMonthStr = "";
    let targetYearStr = "";
    
    if (diaFiltro) {
        let dObj = new Date(diaFiltro + 'T12:00:00');
        targetMonthStr = String(dObj.getMonth() + 1).padStart(2, '0');
        targetYearStr = String(dObj.getFullYear());
    } else {
        // mesFiltro es "YYYY-MM" — año explícito, sin adivinanzas
        const partesMes = mesFiltro.split('-');
        targetYearStr  = partesMes[0];
        targetMonthStr = partesMes[1] ? partesMes[1].padStart(2, '0') : '01';
    }

    // Mes: el del día elegido, o el mes seleccionado. Las tarjetas siempre muestran el mes.
    const cMes = _calcConta('', targetMonthStr, targetYearStr);
    // Día: solo si hay un día específico elegido (caja del día + tabla del día)
    const cDia = diaFiltro ? _calcConta(diaFiltro, targetMonthStr, targetYearStr) : null;

    const _mesesNom = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    // Mismas tarjetas de siempre, para el período que se le pase (día o mes)
    const _statsHTML = (c) => {
        const { ingresosTotales, gastosRepuestos, gastosExtraTotal, gananciaNeta, porCobrar, desgloseHTML } = c;
        return `
            <div class="card-stats caja-success"><b>💵 INGRESOS COBRADOS</b><p style="color:var(--success);">${fmt.format(ingresosTotales)}</p><span class="stat-icon">💰</span>
                <div class="desg" style="font-size:11px; margin-top:10px; color:var(--gray-600); border-top:1px solid var(--slate-200); padding-top:5px;">
                    ${desgloseHTML}
                </div>
            </div>
            <div class="card-stats caja-warning"><b>⏳ SALDOS POR COBRAR</b><p style="color:var(--warning);">${fmt.format(porCobrar)}</p><span class="stat-icon">🕒</span></div>
            <div class="card-stats caja-danger"><b>📉 COSTOS DE REPUESTOS</b><p style="color:var(--danger);">${fmt.format(gastosRepuestos)}</p><span class="stat-icon">📦</span></div>
            <div class="card-stats caja-danger"><b>🧾 GASTOS EXTRA</b><p style="color:var(--danger);">${fmt.format(gastosExtraTotal)}</p><span class="stat-icon">🧾</span></div>
            <div class="card-stats caja-primary"><b>✅ GANANCIA NETA</b><p style="color:var(--primary);">${fmt.format(gananciaNeta)}</p><span class="stat-icon">📊</span></div>
        `;
    };

    // Tarjetas del DÍA (arriba): el día elegido, o hoy si no se eligió ninguno
    const _hoyD = new Date();
    const _hoyISO = _hoyD.getFullYear() + '-' + String(_hoyD.getMonth() + 1).padStart(2, '0') + '-' + String(_hoyD.getDate()).padStart(2, '0');
    const _diaCards = diaFiltro || _hoyISO;
    const cDiaCards = cDia || _calcConta(_hoyISO, String(_hoyD.getMonth() + 1).padStart(2, '0'), String(_hoyD.getFullYear()));
    const _pD = _diaCards.split('-');
    const _titDia = document.getElementById('stats-dia-titulo');
    if (_titDia) _titDia.innerHTML = '📆 ' + (_diaCards === _hoyISO ? 'Hoy' : 'Día') + ' ' + _pD[2] + '/' + _pD[1] + '/' + _pD[0];
    const _contDia = document.getElementById('stats-dia-container');
    if (_contDia) _contDia.innerHTML = _statsHTML(cDiaCards);
    // Si se mira otro mes (sin día elegido), las tarjetas de "Hoy" no aplican: se ocultan
    const _ocultarDia = !diaFiltro && (targetMonthStr !== String(_hoyD.getMonth() + 1).padStart(2, '0') || targetYearStr !== String(_hoyD.getFullYear()));
    if (_titDia) _titDia.style.display = _ocultarDia ? 'none' : '';
    if (_contDia) { if (_ocultarDia) _contDia.style.setProperty('display', 'none', 'important'); else { _contDia.style.removeProperty('display'); _contDia.style.display = 'grid'; } }

    // Tarjetas del MES (abajo)
    const _titStats = document.getElementById('stats-titulo');
    if (_titStats) _titStats.innerHTML = '📅 Resumen de ' + (_mesesNom[parseInt(targetMonthStr, 10) - 1] || '') + ' ' + targetYearStr;
    document.getElementById('stats-container').innerHTML = _statsHTML(cMes);

    // Tabla de movimientos: los del día si hay día elegido; si no, los del mes
    movimientosActuales = (cDia || cMes).movs;

    // Caja del día: solo cuando hay un día específico elegido (si la caja rápida está abierta en Gestión, no se toca)
    if (!_cajaModal) {
    // La caja sigue al filtro de día: al elegir un día se muestra también su caja
    if (diaFiltro) {
        const _dr = _cajaDraft;
        _cajaCalcDia(diaFiltro);
        if (_dr && _dr.dia === diaFiltro) _cajaDraft = _dr;
    } else { _cajaCtx = null; }
    renderCajaDia();
    }

    renderTablaContabilidad();
}

// Cálculo de un período (día o mes). Se usa dos veces: para el mes y para el día elegido.
// La lógica de cálculo es la misma de siempre; solo se movió acá adentro.
function _calcConta(diaFiltro, targetMonthStr, targetYearStr) {
    let ingresoEfectivo = 0, ingresoTransf = 0, ingresoTarjeta = 0;
    let ingresoDebito = 0, ingresoCredito = 0, ingresoMP = 0;
    // Rutea un ingreso al bucket correcto según el método de pago.
    // "Tarjeta" se mantiene por compatibilidad con registros viejos.
    function addIngreso(metodo, monto) {
        if (metodo === 'Transferencia') ingresoTransf += monto;
        else if (metodo === 'Tarjeta') ingresoTarjeta += monto;
        else if (metodo === 'Débito') ingresoDebito += monto;
        else if (metodo === 'Crédito') ingresoCredito += monto;
        else if (metodo === 'Mercado Pago') ingresoMP += monto;
        else ingresoEfectivo += monto;
    }
    let gastosRepuestos = 0, porCobrar = 0;
    let movsMap = {};

    let todasLasOrdenes = getOrdenesParaContabilidad();

    todasLasOrdenes.forEach(r => {
        let datePart = r.fecha ? r.fecha.split(/[, ]+/)[0].trim() : "";
        if (!datePart) return;
        let partes = _fechaConBarras(datePart).split('/');
        if (partes.length !== 3) return;
    
        let coincideIngreso = false;
        if (diaFiltro) {
            let df = diaFiltro.split('-'); 
            coincideIngreso = (partes[0].padStart(2,'0') === df[2] && partes[1].padStart(2,'0') === df[1] && partes[2] === df[0]);
        } else {
            coincideIngreso = (partes[1].padStart(2,'0') === targetMonthStr && partes[2] === targetYearStr);
        }

        let coincideSaldo = false;
        let coincideEntrega = false;
        let fechaSaldoRef = null;
        let estadoEntregado = null;
        // Incluir órdenes con saldo cobrado O entregadas sin cobrar
        // También incluir órdenes archivadas con descuento 100% (saldoCobrado=0 pero tienen Entregado en historial y precio>0)
        const tieneEntregadoEnHistorial = r.historialEstados && r.historialEstados.some(h => h.estado === 'Entregado');
        const esDescuentoTotal = r.archivado && !r.entregadoSinCobrar && tieneEntregadoEnHistorial && (parseFloat(r.precio) || 0) > 0 && (parseFloat(r.saldoCobrado) || 0) === 0 && (parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0) === 0;
        if (!r.esVentaRapida && r.historialEstados && (r.saldoCobrado > 0 || r.entregadoSinCobrar || esDescuentoTotal)) {
            // CORRECCIÓN CONTABILIDAD: Usamos el PRIMER 'Entregado' para que las garantías no muevan el ingreso de mes
            estadoEntregado = r.historialEstados.find(e => e.estado === 'Entregado');
            if (estadoEntregado) {

                const _matchFechaConta = (fStr) => {
                    let evP = _fechaConBarras(fStr).split(/[, ]+/)[0].trim().split('/');
                    if (evP.length !== 3) return false;
                    if (diaFiltro) {
                        let df = diaFiltro.split('-');
                        return (evP[0].padStart(2,'0') === df[2] && evP[1].padStart(2,'0') === df[1] && evP[2] === df[0]);
                    }
                    return (evP[1].padStart(2,'0') === targetMonthStr && evP[2] === targetYearStr);
                };
                // Fecha de entrega original (costo de repuesto, deuda pendiente)
                coincideEntrega = _matchFechaConta(estadoEntregado.fecha);
                // Fecha del cobro: si la orden se entregó sin cobrar y se pagó después,
                // el ingreso va al mes del pago (fechaCobroSaldo), no al de la entrega.
                fechaSaldoRef = (r.fechaCobroSaldo && !r.entregadoSinCobrar) ? r.fechaCobroSaldo : estadoEntregado.fecha;
                coincideSaldo = (fechaSaldoRef === estadoEntregado.fecha) ? coincideEntrega : _matchFechaConta(fechaSaldoRef);
            }
        }

        if (coincideIngreso || coincideSaldo || coincideEntrega) {
            if (!movsMap[r.id]) {
                let equipoCompleto = `${r.equipo || ''} ${r.marca || ''} ${r.modelo || ''}`.trim();
                movsMap[r.id] = { id: r.id, orden: r.orden, cliente: r.esVentaRapida ? (r.cliente && r.cliente !== 'Venta de Mostrador' ? r.cliente : 'Venta de Mostrador') : r.cliente, desc: new Set(), metodo: new Set(), cobros: [], ingreso: 0, egreso: 0, fechaRaw: r.fecha, esVentaRapida: r.esVentaRapida, equipo: equipoCompleto };
            }
        
            let mov = movsMap[r.id];

            // El costo de repuesto se computa siempre que la orden entre en el período
            // (por fecha de carga o de entrega), sin importar por cuál de las dos matcheó.
            if (!mov._costoRepuestoContado && (coincideIngreso || coincideEntrega)) {
                let costoRep = parseFloat(r.costoRepuesto) || 0;
                if (costoRep > 0) {
                    gastosRepuestos += costoRep;
                    mov.egreso += costoRep;
                    mov.desc.add('Repuesto');
                }
                mov._costoRepuestoContado = true;
            }

            if (coincideIngreso) {
                if (r.esVentaRapida) {
                    let pActual = parseFloat(r.precio) || 0;
                    if (pActual > 0) {
                        mov.ingreso += pActual;
                        mov.desc.add('Venta Directa');
                        mov.cobros.push({ que: 'Venta Directa', monto: pActual, fecha: r.fecha });
                        if(r.metodoPagoSena && r.metodoPagoSena !== '-') mov.metodo.add(r.metodoPagoSena);
                    
                        addIngreso(r.metodoPagoSena, pActual);
                    }
                } else {
                    let senaOrig = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
                    if (senaOrig > 0) {
                        mov.ingreso += senaOrig;
                        mov.desc.add('Seña');
                        mov.cobros.push({ que: 'Seña', monto: senaOrig, fecha: r.fecha });
                        if(r.metodoPagoSena && r.metodoPagoSena !== '-' && r.metodoPagoSena !== 'A Cotizar' && r.metodoPagoSena !== 'No pagó') mov.metodo.add(r.metodoPagoSena);
                    
                        addIngreso(r.metodoPagoSena, senaOrig);
                    }
                
                    let precioActual = parseFloat(r.precio) || 0;
                    if (precioActual > 0) {
                        let cobroAnterior = parseFloat(r.saldoCobrado) || 0;
                        let descMontoCont = parseFloat(r.descuentoMonto) || 0;
                        let descEntregaCont = parseFloat(r.descuentoEntregaMonto) || 0;
                        let precioEfectivoCont = descMontoCont > 0 ? Math.max(0, precioActual - descMontoCont) : precioActual;
                        let precioEfectivoContFinal = Math.max(0, precioEfectivoCont - descEntregaCont);
                        let s = precioEfectivoContFinal - (senaOrig + cobroAnterior);
                        // Solo va a "por cobrar" si hay deuda real Y el adelanto no cubrió el total.
                        const yaCubierto = (senaOrig + cobroAnterior) >= precioEfectivoContFinal;
                        if (s > 0 && !yaCubierto && (r.estado !== 'Entregado' || r.entregadoSinCobrar)) porCobrar += s;
                    }
                }
            }

            if (coincideSaldo) {
                let cobro = parseFloat(r.saldoCobrado) || 0;
                if (cobro > 0) {
                    mov.ingreso += cobro;
                    mov.desc.add('Saldo');
                    if(r.metodoPagoSaldo && r.metodoPagoSaldo !== '-') mov.metodo.add(r.metodoPagoSaldo);
                    mov.fechaRaw = fechaSaldoRef || estadoEntregado.fecha; 
                    mov.cobros.push({ que: 'Saldo', monto: cobro, fecha: mov.fechaRaw });
                
                    addIngreso(r.metodoPagoSaldo, cobro);
                } else if (r.entregadoSinCobrar) {
                    // Entregado sin cobrar: aparece en contabilidad como deuda pendiente
                    let precio = parseFloat(r.precio) || 0;
                    let senaOrig2 = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
                    let deuda = precio - senaOrig2;
                    mov.deudaPendiente = deuda > 0 ? deuda : 0;
                    mov.fechaRaw = estadoEntregado.fecha;
                    mov.desc.add('⚠️ Deuda Pendiente');
                } else if (esDescuentoTotal) {
                    // Cobrado con descuento 100%: ingreso $0, se muestra como Descuento Total
                    mov.fechaRaw = fechaSaldoRef || estadoEntregado.fecha;
                    mov.desc.add('🏷️ Descuento Total (100%)');
                    if (r.metodoPagoSaldo && r.metodoPagoSaldo !== '-') mov.metodo.add(r.metodoPagoSaldo);
                    else if (r.metodoPagoSena && r.metodoPagoSena !== '-') mov.metodo.add(r.metodoPagoSena);
                }
            }
        }
    });

    // Gastos extra manuales (alquiler, insumos, etc.) del período seleccionado
    let gastosExtraTotal = 0;
    let gastosExtraDelPeriodo = [];
    gastosExtraCache.forEach(g => {
        let datePartG = g.fecha ? g.fecha.split(/[, ]+/)[0].trim() : "";
        if (!datePartG) return;
        let partesG = _fechaConBarras(datePartG).split('/');
        if (partesG.length !== 3) return;

        let coincideG = false;
        if (diaFiltro) {
            let dfG = diaFiltro.split('-');
            coincideG = (partesG[0].padStart(2,'0') === dfG[2] && partesG[1].padStart(2,'0') === dfG[1] && partesG[2] === dfG[0]);
        } else {
            coincideG = (partesG[1].padStart(2,'0') === targetMonthStr && partesG[2] === targetYearStr);
        }
        if (!coincideG) return;

        const montoG = parseFloat(g.monto) || 0;
        gastosExtraTotal += montoG;
        gastosExtraDelPeriodo.push({
            id: g.id, orden: '—', cliente: g.concepto || 'Gasto extra',
            descStr: '🧾 Gasto Extra', metodoStr: g.metodo || 'Efectivo',
            ingreso: 0, egreso: montoG, fechaRaw: g.fecha,
            esVentaRapida: false, equipo: '', deudaPendiente: 0, esGastoExtra: true
        });
    });

    let ingresosTotales = ingresoEfectivo + ingresoTransf + ingresoTarjeta + ingresoDebito + ingresoCredito + ingresoMP;
    let gananciaNeta = ingresosTotales - gastosRepuestos - gastosExtraTotal;
    // Desglose: siempre EF y TR; los demás solo si tienen monto, para no recargar la tarjeta
    let desgloseParts = [`EF: <b>${fmt.format(ingresoEfectivo)}</b>`, `TR: <b>${fmt.format(ingresoTransf)}</b>`];
    if (ingresoDebito > 0) desgloseParts.push(`DB: <b>${fmt.format(ingresoDebito)}</b>`);
    if (ingresoCredito > 0) desgloseParts.push(`CR: <b>${fmt.format(ingresoCredito)}</b>`);
    if (ingresoMP > 0) desgloseParts.push(`MP: <b>${fmt.format(ingresoMP)}</b>`);
    if (ingresoTarjeta > 0) desgloseParts.push(`TJ: <b>${fmt.format(ingresoTarjeta)}</b>`);
    let desgloseHTML = desgloseParts.join(' | ');

    const movs = Object.values(movsMap).filter(m =>
        m.ingreso > 0 ||
        m.egreso > 0 ||
        (m.deudaPendiente || 0) > 0 ||
        m.desc.has('🏷️ Descuento Total (100%)')
    ).map(m => {
        const r = getRegistro(m.id);
        let metodoDetallado = m.metodo.size > 0 ? Array.from(m.metodo).join(' / ') : 'Efectivo';
    
        if (r && !m.esVentaRapida) {
            let senaVal = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
            let saldoVal = parseFloat(r.saldoCobrado) || 0;
            let partes = [];
            if (senaVal > 0) partes.push(`Seña: $${senaVal.toLocaleString()} (${r.metodoPagoSena || 'S/D'})`);
            if (saldoVal > 0) partes.push(`Saldo: $${saldoVal.toLocaleString()} (${r.metodoPagoSaldo || 'S/D'})`);
            if (partes.length > 0) metodoDetallado = partes.join(' + ');
        }

        return {
            id: m.id, orden: m.orden, cliente: m.cliente, 
            descStr: Array.from(m.desc).join(' + '), cobros: m.cobros,
            metodoStr: metodoDetallado,
            ingreso: m.ingreso, egreso: m.egreso, fechaRaw: m.fechaRaw,
            esVentaRapida: m.esVentaRapida, equipo: m.equipo,
            deudaPendiente: m.deudaPendiente || 0
        };
    }).concat(gastosExtraDelPeriodo);
    const gastosEfectivo = gastosExtraDelPeriodo.filter(g => (g.metodoStr || 'Efectivo') === 'Efectivo').reduce((t, g) => t + g.egreso, 0);
    return { ingresoEfectivo, ingresoTransf, ingresoTarjeta, ingresoDebito, ingresoCredito, ingresoMP,
             ingresosTotales, gastosRepuestos, gastosExtraTotal, gananciaNeta, porCobrar, desgloseHTML, gastosEfectivo, movs };
}

// ═══════════ CAJA DEL DÍA ═══════════
// Guarda por día: efectivo al abrir, efectivo contado al cerrar y un resumen del cierre.
// Nodo: cajas_diarias/{YYYY-MM-DD}  (usuarios: cajas_diarias_usuarios/{wa}/{YYYY-MM-DD})
var _cajaCtx = null, cajasCache = {}, cajasDescargado = false;

// ═══ Caja rápida (modal en Gestión) ═══
var _cajaModal = false;
function _cajaHoyISO() {
    const h = new Date();
    return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
}
// Asegura que estén cargados los datos que usa Contabilidad (una sola vez por sesión)
function _cajaDatosListos(cb) {
    if (!contaDescargado) {
        mostrarLoader('Cargando caja...');
        db.ref(fbPathArchivado()).once('value').then(function (snap) {
            const v = snap.val();
            archivadosConta = v ? Object.keys(v).map(function (k) { return Object.assign({ id: k }, v[k]); }) : [];
            contaDescargado = true; ocultarLoader(); _cajaDatosListos(cb);
        }).catch(function () { ocultarLoader(); showToast('⚠️ No se pudo cargar la caja. Revisá tu conexión.', '#dc2626'); });
        return;
    }
    if (!gastosExtraDescargado) {
        db.ref(fbPathGastos()).once('value').then(function (snap) {
            const v = snap.val();
            gastosExtraCache = v ? Object.keys(v).map(function (k) { return Object.assign({ id: k }, v[k]); }) : [];
            gastosExtraDescargado = true; _cajaDatosListos(cb);
        }).catch(function () { gastosExtraDescargado = true; _cajaDatosListos(cb); });
        return;
    }
    cb();
}
function _cajaCalcDia(dia) {
    const p = dia.split('-');
    const c = _calcConta(dia, p[1], p[0]);
    _cajaCtx = {
        dia: dia,
        ingresoEfectivo: c.ingresoEfectivo, ingresoTransf: c.ingresoTransf, ingresoTarjeta: c.ingresoTarjeta,
        ingresoDebito: c.ingresoDebito, ingresoCredito: c.ingresoCredito, ingresoMP: c.ingresoMP,
        ingresosTotales: c.ingresosTotales, gastosRepuestos: c.gastosRepuestos, gastosExtraTotal: c.gastosExtraTotal,
        gananciaNeta: c.gananciaNeta, gastosEfectivo: c.gastosEfectivo
    };
    _cajaDraft = null;
}
function cajaModalElegirDia(dia) { _cajaCalcDia(dia); renderCajaDia(); }
function cerrarCajaRapida() {
    document.getElementById('modalCajaDia').style.display = 'none';
    _cajaModal = false; _cajaCtx = null; _cajaDraft = null;
    document.body.style.overflow = '';
}
// Acceso rápido desde Gestión: abre la caja de hoy en una ventana, sin salir de Gestión
function abrirCajaRapida() {
    _cajaDatosListos(function () {
        // Evita ids duplicados con el panel de Contabilidad
        const pc = document.getElementById('caja-dia-panel'); if (pc) { pc.innerHTML = ''; pc.style.display = 'none'; }
        _cajaModal = true;
        _cajaCalcDia(_cajaHoyISO());
        document.getElementById('modalCajaDia').style.display = 'flex';
        document.body.style.overflow = 'hidden';
        renderCajaDia();
    });
}

function irCajaHoy() {
    // Si la caja ya está a la vista, el mismo botón la oculta (vuelve al mes)
    const _pan = document.getElementById('caja-dia-panel');
    if (_cajaCtx && _pan && _pan.style.display !== 'none') { cajaVolverAlMes(); return; }
    const h = new Date();
    const hoy = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
    const inp = document.getElementById('inputDia');
    if (inp && !inp.value) inp.value = hoy;
    cargarDatosContabilidad();
    setTimeout(function () { const p = document.getElementById('caja-dia-panel'); if (p && p.scrollIntoView) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250);
}

function _cajaEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function _cajaFechaAR(dia) { const p = String(dia).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

function renderCajaDia() {
    const panel = document.getElementById(_cajaModal ? 'cajaDiaModalBody' : 'caja-dia-panel');
    if (!panel) return;
    if (!_cajaCtx) { _cajaDraft = null; panel.style.display = 'none'; panel.innerHTML = ''; return; }
    if (!cajasDescargado) {
        panel.style.display = 'block';
        panel.innerHTML = '<div style="padding:16px; text-align:center; color:var(--gray-600); font-weight:700;">Cargando caja del día…</div>';
        db.ref(fbPathCajas()).once('value').then(function (snap) {
            cajasCache = snap.val() || {};
            cajasDescargado = true;
            renderCajaDia();
        }).catch(function () {
            cajasDescargado = true;
            renderCajaDia();
        });
        return;
    }
    const c = _cajaCtx;
    const g = cajasCache[c.dia] || {};
    const cerrada = !!g.cerrada;
    // Sugerencia de apertura: el efectivo contado al cerrar la última caja anterior
    let sugerida = null;
    Object.keys(cajasCache).filter(function (k) { return k < c.dia && cajasCache[k] && cajasCache[k].contado != null; }).sort().slice(-1).forEach(function (k) { sugerida = { dia: k, monto: cajasCache[k].contado }; });
    // Borrador sin guardar (lo que se está tipeando) tiene prioridad para recalcular en vivo
    const dr = (_cajaDraft && _cajaDraft.dia === c.dia && !cerrada) ? _cajaDraft : null;
    const apertura = dr && dr.apertura !== undefined ? dr.apertura : ((g.apertura != null) ? g.apertura : null);
    const aperturaNum = apertura != null ? apertura : 0;
    const descRep = dr && dr.descRep !== undefined ? dr.descRep : !!g.descontarRepuestos;
    const repEnCaja = descRep ? c.gastosRepuestos : 0;
    const esperado = aperturaNum + c.ingresoEfectivo - c.gastosEfectivo - repEnCaja;
    const otrosCobros = c.ingresosTotales - c.ingresoEfectivo;
    const contado = dr && dr.contado !== undefined ? dr.contado : ((g.contado != null) ? g.contado : null);
    const dif = contado != null ? contado - esperado : null;
    const dis = cerrada ? 'disabled' : '';
    const box = 'background:var(--gray-50); border:1px solid var(--gray-200); border-radius:10px; padding:10px 12px;';
    const lbl = 'font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; letter-spacing:.4px; display:block; margin-bottom:4px;';
    const inpS = 'width:100%; padding:10px; border:1.5px solid var(--gray-200); border-radius:8px; font-size:16px; font-weight:800; box-sizing:border-box; font-family:inherit;' + (cerrada ? 'opacity:.7;' : '');
    const fila = function (t, v, color, bold) { return '<div style="display:flex; justify-content:space-between; gap:10px; padding:5px 0;' + (bold ? 'border-top:1.5px solid var(--gray-200); margin-top:4px; padding-top:8px; font-weight:900; font-size:16px;' : 'font-size:14px;') + '"><span>' + t + '</span><b style="color:' + (color || 'inherit') + ';">' + v + '</b></div>'; };
    let difHTML = '';
    if (dif != null) {
        const col = dif === 0 ? 'var(--success)' : (dif > 0 ? '#0369a1' : 'var(--danger)');
        const txt = dif === 0 ? '✅ La caja cuadra' : (dif > 0 ? '⬆️ Sobrante: ' + fmt.format(dif) : '⬇️ Faltante: ' + fmt.format(Math.abs(dif)));
        difHTML = '<div style="margin-top:8px; padding:9px 12px; border-radius:8px; font-weight:900; color:' + col + '; border:1.5px solid ' + col + ';">' + txt + '</div>';
    }
    // Últimas cajas
    const hist = Object.keys(cajasCache).sort().reverse().slice(0, 10).map(function (k) {
        const h = cajasCache[k] || {};
        const d = h.contado != null && h.esperado != null ? h.contado - h.esperado : null;
        return '<tr onclick="' + 'cajaBuscarDia(\'' + k + '\')' + '" style="cursor:pointer;' + (k === c.dia ? 'background:var(--gray-100);' : '') + '">'
            + '<td style="padding:6px 4px;">' + _cajaFechaAR(k) + '</td>'
            + '<td style="padding:6px 4px;">' + (h.cerrada ? '🔒 Cerrada' : '🟢 Abierta') + '</td>'
            + '<td style="padding:6px 4px; text-align:right;">' + fmt.format(h.apertura || 0) + '</td>'
            + '<td style="padding:6px 4px; text-align:right;">' + (h.contado != null ? fmt.format(h.contado) : '—') + '</td>'
            + '<td style="padding:6px 4px; text-align:right; color:' + (d == null ? 'inherit' : d === 0 ? 'var(--success)' : d > 0 ? '#0369a1' : 'var(--danger)') + ';">' + (d == null ? '—' : (d > 0 ? '+' : '') + fmt.format(d)) + '</td>'
            + '<td style="padding:6px 4px; text-align:right; font-weight:800;">' + (h.ganancia != null ? fmt.format(h.ganancia) : '—') + '</td></tr>';
    }).join('');
    const histHTML = hist ? '<details style="margin-top:12px;"><summary style="cursor:pointer; font-weight:800; font-size:13px; color:var(--gray-600);">📅 Últimas cajas (tocá una para verla)</summary><div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse; font-size:12px; margin-top:6px;"><thead><tr style="text-align:left; color:var(--gray-600);"><th style="padding:4px;">Día</th><th style="padding:4px;">Estado</th><th style="padding:4px; text-align:right;">Abrió</th><th style="padding:4px; text-align:right;">Contó</th><th style="padding:4px; text-align:right;">Dif.</th><th style="padding:4px; text-align:right;">Ganancia</th></tr></thead><tbody>' + hist + '</tbody></table></div></details>' : '';

    panel.style.display = 'block';
    panel.innerHTML =
        '<div class="caja-panel" style="position:relative; background:var(--gray-100); border:2px solid #0f766e; border-radius:16px; padding:16px; margin-bottom:' + (_cajaModal ? '0' : '20px') + ';">'
        + ('<button type="button" onclick="' + (_cajaModal ? 'cerrarCajaRapida()' : 'cajaVolverAlMes()') + '" aria-label="Cerrar" title="' + (_cajaModal ? 'Cerrar' : 'Cerrar la caja y volver al resumen del mes') + '" style="position:absolute; top:10px; right:10px; width:34px; height:34px; border-radius:50%; border:none; background:rgba(15,23,42,0.08); color:#334155; font-size:18px; line-height:1; cursor:pointer; display:flex; align-items:center; justify-content:center; padding:0; z-index:2;">✕</button>')
        + '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">'
        +   '<h3 style="margin:0; font-size:18px; padding-right:40px;">🏦 Caja del día ' + _cajaFechaAR(c.dia) + '</h3>'
        +   '<div style="display:flex; align-items:center; gap:8px;">'
        +     '<span style="font-size:12px; font-weight:900; padding:4px 12px; border-radius:20px; ' + (cerrada ? 'background:#fee2e2; color:#991b1b;' : 'background:#d1fae5; color:#065f46;') + '">' + (cerrada ? '🔒 CERRADA' : '🟢 ABIERTA') + '</span>'
        +     ''
        +   '</div>'
        + '</div>'
        + '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin:-4px 0 12px;"><label for="cajaBuscarDia" style="font-size:12px; font-weight:800; color:var(--gray-600);">🔎 Buscar otro día:</label>'
        +   '<input type="date" id="cajaBuscarDia" value="' + _cajaEsc(c.dia) + '" onchange="cajaBuscarDia(this.value)" style="padding:7px 10px; border:1.5px solid var(--gray-200); border-radius:8px; font-size:14px; font-weight:700; font-family:inherit; background:#fff;"></div>'
        + '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:12px;">'
        +   '<div style="' + box + '"><label style="' + lbl + '" for="cajaApertura">💵 Efectivo al abrir el día</label>'
        +     '<input type="text" inputmode="decimal" id="cajaApertura" placeholder="Ej: 20000" value="' + (dr && dr.aperturaTxt !== undefined ? _cajaEsc(dr.aperturaTxt) : (apertura != null ? mostrarMonto(apertura) : '')) + '" oninput="formatInput(this); cajaRecalc()" style="' + inpS + '" ' + dis + '>'
        +     (sugerida && apertura == null && !cerrada ? '<button type="button" onclick="document.getElementById(\'cajaApertura\').value=mostrarMonto(' + sugerida.monto + ')" style="margin-top:6px; border:none; background:none; color:#0f766e; font-weight:800; font-size:12px; cursor:pointer; padding:0;">↩ Usar cierre del ' + _cajaFechaAR(sugerida.dia) + ' (' + fmt.format(sugerida.monto) + ')</button>' : '')
        +   '</div>'
        +   '<div style="' + box + '"><label style="' + lbl + '" for="cajaContado">🧮 Efectivo contado al cerrar</label>'
        +     '<input type="text" inputmode="decimal" id="cajaContado" placeholder="Lo que hay en la caja" value="' + (dr && dr.contadoTxt !== undefined ? _cajaEsc(dr.contadoTxt) : (contado != null ? mostrarMonto(contado) : '')) + '" oninput="formatInput(this); cajaRecalc()" style="' + inpS + '" ' + dis + '>'
        +   '</div>'
        + '</div>'
        + '<div style="' + box + ' margin-top:12px;">'
        +   fila('Efectivo al abrir', fmt.format(aperturaNum))
        +   fila('+ Cobros en efectivo del día', fmt.format(c.ingresoEfectivo), 'var(--success)')
        +   fila('− Gastos pagados en efectivo', fmt.format(c.gastosEfectivo), 'var(--danger)')
        +   (descRep ? fila('− Repuestos pagados en efectivo', fmt.format(c.gastosRepuestos), 'var(--danger)') : '')
        +   fila('= Efectivo que debería haber', fmt.format(esperado), '#0f766e', true)
        +   (contado != null ? fila('Efectivo contado', fmt.format(contado)) : '')
        +   difHTML
        + '</div>'
        + '<div style="' + box + ' margin-top:12px;">'
        +   '<div style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; letter-spacing:.4px; margin-bottom:4px;">📊 Resultado del día</div>'
        +   fila('Cobrado en total', fmt.format(c.ingresosTotales))
        +   '<div style="font-size:12px; color:var(--gray-600); margin:-2px 0 4px;">Efectivo ' + fmt.format(c.ingresoEfectivo) + ' · Otros medios (transf., tarjeta, MP) ' + fmt.format(otrosCobros) + '</div>'
        +   fila('− Costo de repuestos', fmt.format(c.gastosRepuestos), 'var(--danger)')
        +   fila('− Gastos extra', fmt.format(c.gastosExtraTotal), 'var(--danger)')
        +   fila('= Ganancia del día', fmt.format(c.gananciaNeta), c.gananciaNeta >= 0 ? 'var(--primary)' : 'var(--danger)', true)
        + '</div>'
        + '<label style="display:flex; align-items:center; gap:8px; margin-top:12px; font-size:13px; font-weight:700; cursor:' + (cerrada ? 'default' : 'pointer') + ';"><input type="checkbox" id="cajaDescRep" ' + (descRep ? 'checked ' : '') + dis + ' onchange="cajaRecalc()" style="width:18px; height:18px; accent-color:#0f766e;"> Descontar del efectivo los repuestos del día (los pagué con plata de la caja)</label>'
        + '<div style="margin-top:12px;"><label style="' + lbl + '" for="cajaNota">📝 Nota (opcional)</label>'
        +   '<input type="text" id="cajaNota" maxlength="200" placeholder="Ej: retiro para pagar proveedor" value="' + _cajaEsc(dr && dr.notaTxt !== undefined ? dr.notaTxt : (g.nota || '')) + '" style="' + inpS + ' font-size:14px; font-weight:600;" ' + dis + '></div>'
        + '<div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">'
        +   (cerrada
              ? '<button class="btn" style="background:var(--warning); color:white; flex:1; min-width:140px;" onclick="reabrirCajaDia()">🔓 REABRIR CAJA</button>'
              : '<button class="btn" style="background:var(--secondary); color:white; flex:1; min-width:140px;" onclick="guardarCajaDia(false)">💾 GUARDAR</button>'
                + '<button class="btn" style="background:#0f766e; color:white; flex:1; min-width:140px;" onclick="guardarCajaDia(true)">🔒 CERRAR CAJA</button>')
        + '</div>'
        + histHTML
        + '</div>';
}

var _cajaDraft = null, _cajaConfirmCb = null;
function cajaConfirmAbrir(titulo, okTxt, html, cb) {
    document.getElementById('cajaConfirmHead').textContent = titulo;
    document.getElementById('cajaConfirmBody').innerHTML = html;
    document.getElementById('cajaConfirmOk').textContent = okTxt;
    _cajaConfirmCb = cb;
    document.getElementById('modalCajaConfirm').style.display = 'flex';
}
function cajaConfirmCancelar() { _cajaConfirmCb = null; document.getElementById('modalCajaConfirm').style.display = 'none'; }
function cajaConfirmAceptar() {
    const cb = _cajaConfirmCb; _cajaConfirmCb = null;
    document.getElementById('modalCajaConfirm').style.display = 'none';
    if (cb) cb();
}
// Oculta la caja y vuelve al resumen del mes
function cajaVolverAlMes() { _cajaDraft = null; limpiarFiltroDia(); cargarDatosContabilidad(); }
// Buscar la caja de cualquier día desde adentro de la caja (Contabilidad o ventana de Gestión)
function cajaBuscarDia(v) {
    if (!v) return;
    if (_cajaModal) { cajaModalElegirDia(v); return; }
    const inp = document.getElementById('inputDia'); if (inp) inp.value = v;
    cargarDatosContabilidad();
}
function cajaRecalc() {
    if (!_cajaCtx) return;
    const a = document.getElementById('cajaApertura'), k = document.getElementById('cajaContado');
    const nota = document.getElementById('cajaNota');
    _cajaDraft = { dia: _cajaCtx.dia, aperturaTxt: a.value, contadoTxt: k.value, notaTxt: nota ? nota.value : '',
        apertura: a.value.trim() === '' ? null : parseMoney(a.value), contado: k.value.trim() === '' ? null : parseMoney(k.value),
        descRep: !!(document.getElementById('cajaDescRep') && document.getElementById('cajaDescRep').checked) };
    const foco = document.activeElement && document.activeElement.id;
    const cursor = foco === a.id || foco === k.id ? document.activeElement.selectionStart : null;
    renderCajaDia();
    if (foco) { const el = document.getElementById(foco); if (el) { el.focus(); try { const c = cursor === null ? el.value.length : cursor; el.setSelectionRange(c, c); } catch (e) {} } }
}

function guardarCajaDia(cerrar, forzado) {
    const c = _cajaCtx; if (!c) return;
    const apRaw = document.getElementById('cajaApertura').value.trim();
    const ctRaw = document.getElementById('cajaContado').value.trim();
    const ap = apRaw === '' ? 0 : parseMoney(apRaw);
    const ct = ctRaw === '' ? null : parseMoney(ctRaw);
    if (cerrar && ct == null) { showToast('⚠️ Para cerrar, ingresá el efectivo contado', '#f59e0b'); return; }
    const descRep = !!(document.getElementById('cajaDescRep') && document.getElementById('cajaDescRep').checked);
    const esperado = ap + c.ingresoEfectivo - c.gastosEfectivo - (descRep ? c.gastosRepuestos : 0);
    const data = {
        apertura: ap, contado: ct, nota: (document.getElementById('cajaNota').value || '').trim().slice(0, 200),
        cerrada: !!cerrar, esperado: esperado, descontarRepuestos: descRep,
        ingresoEfectivo: c.ingresoEfectivo, ingresosTotales: c.ingresosTotales, gastosEfectivo: c.gastosEfectivo,
        gastosRepuestos: c.gastosRepuestos, gastosExtra: c.gastosExtraTotal, ganancia: c.gananciaNeta,
        ts: Date.now()
    };
    if (ct == null) delete data.contado;
    if (cerrar && !forzado) {
        const dif = ct - esperado;
        const col = dif === 0 ? '#059669' : (dif > 0 ? '#0369a1' : '#dc2626');
        const txt = dif === 0 ? '✅ La caja cuadra' : (dif > 0 ? '⬆️ Sobrante de ' + fmt.format(dif) : '⬇️ Faltante de ' + fmt.format(Math.abs(dif)));
        const fl = function (t, v, b) { return '<div style="display:flex;justify-content:space-between;padding:6px 0;font-size:14px;' + (b ? 'font-weight:900;border-top:1.5px solid #e2e8f0;margin-top:4px;padding-top:9px;' : '') + '"><span>' + t + '</span><b>' + v + '</b></div>'; };
        cajaConfirmAbrir('🔒 Cerrar la caja del ' + _cajaFechaAR(c.dia), 'Cerrar caja',
            fl('Efectivo que debería haber', fmt.format(esperado)) + fl('Efectivo contado', fmt.format(ct)) +
            '<div style="margin-top:10px;padding:10px 12px;border-radius:10px;font-weight:900;text-align:center;color:' + col + ';border:1.5px solid ' + col + ';">' + txt + '</div>' +
            '<div style="margin-top:12px;font-size:12px;color:#64748b;">Después podés reabrirla si necesitás corregir algo.</div>',
            function () { guardarCajaDia(true, true); });
        return;
    }
    mostrarLoader('Guardando caja...');
    db.ref(fbPathCajas()).child(c.dia).set(data).then(function () {
        cajasCache[c.dia] = data;
        _cajaDraft = null;
        ocultarLoader();
        showToast(cerrar ? '🔒 Caja cerrada' : '💾 Caja guardada', '#0f766e');
        renderCajaDia();
    }).catch(function (err) {
        ocultarLoader();
        showToast('⚠️ Error al guardar la caja: ' + err.message, '#dc2626');
    });
}

function reabrirCajaDia(forzado) {
    const c = _cajaCtx; if (!c) return;
    if (!forzado) {
        cajaConfirmAbrir('🔓 Reabrir la caja del ' + _cajaFechaAR(c.dia), 'Reabrir',
            '<div style="font-size:14px;line-height:1.5;">La caja vuelve a quedar abierta y vas a poder editar la apertura, el efectivo contado y la nota.</div>',
            function () { reabrirCajaDia(true); });
        return;
    }
    mostrarLoader('Reabriendo...');
    db.ref(fbPathCajas()).child(c.dia).child('cerrada').set(false).then(function () {
        if (cajasCache[c.dia]) cajasCache[c.dia].cerrada = false;
        ocultarLoader();
        renderCajaDia();
    }).catch(function (err) {
        ocultarLoader();
        showToast('⚠️ Error: ' + err.message, '#dc2626');
    });
}

function ordenarConta(col) {
    if (sortColConta === col) {
        sortAscConta = !sortAscConta;
    } else {
        sortColConta = col;
        sortAscConta = true;
    }
    renderTablaContabilidad();
}

// Borrar el gasto, anular el movimiento o cobrar la deuda.
function botonMovimiento(v) {
    return v.esGastoExtra ? `<button onclick="eliminarGastoExtra('${v.id}')" style="background:white; color:var(--danger); border:1px solid var(--danger); padding:6px; border-radius:6px; cursor:pointer;" title="Eliminar Gasto">🗑️ Borrar</button>` : (!v.deudaPendiente ? `<button onclick="eliminarMovimiento('${v.id}', '${v.descStr}')" style="background:white; color:var(--danger); border:1px solid var(--danger); padding:6px; border-radius:6px; cursor:pointer;" title="Eliminar Movimiento">🗑️ Anular</button>` : `<button onclick="cobrarDeudaPendiente('${v.id}')" style="background:var(--green-600); color:white; border:none; padding:6px 10px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px;">💰 Cobrar</button>`);
}

// ═══ Movimientos en el celular: renglones agrupados por día ═══
// Mismo ancho que cambia Fichas o Lista en las otras pantallas. En la computadora queda la tabla.
const contaAngosta = matchMedia('(max-width: 799px)');
contaAngosta.addEventListener('change', () => renderTablaContabilidad());
const CONTA_TANDA = 10;
let contaVistos = CONTA_TANDA, contaFiltro = '', contaAbierto = null;

function verMasMovimientos() {
    contaVistos += CONTA_TANDA;
    renderTablaContabilidad();
}

// Se guarda cuál está abierto porque la lista se redibuja sola. El renglón lo abre el navegador
// después de este toque: acá todavía está como antes.
function abrirMovimiento(fila) {
    contaAbierto = fila.open ? null : fila.dataset.clave;
    document.querySelectorAll('#contabilidad-diaria .mov[open]').forEach(f => { if (f !== fila) f.open = false; });
}

function movimientosPorDia(movs, busqueda) {
    // Al cambiar de período o de búsqueda se empieza otra vez por los últimos.
    const filtro = [document.getElementById('selectMes').value, document.getElementById('inputDia').value, busqueda].join('|');
    if (filtro !== contaFiltro) { contaFiltro = filtro; contaVistos = CONTA_TANDA; contaAbierto = null; }

    const titulo = '<h3 class="mov-titulo">📋 Detalle de Movimientos Financieros</h3>';
    if (!movs.length) return titulo + '<p style="color:var(--gray-600); font-style:italic;">No se encontraron movimientos.</p>';

    const diaDe = (fecha) => { const d = parseFechaAR(fecha); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    // La seña y el saldo van cada uno en el día en que entraron: así el total de cada día coincide
    // con las tarjetas y la caja. El repuesto y la deuda van una sola vez, en el día del movimiento.
    const dias = new Map();
    movs.forEach(m => {
        const propio = diaDe(m.fechaRaw), partes = new Map();
        const parte = (dia, fecha) => {
            if (!partes.has(dia)) partes.set(dia, { m, dia, fecha, entro: 0, que: [], principal: dia === propio });
            return partes.get(dia);
        };
        (m.cobros || []).forEach(c => { const p = parte(diaDe(c.fecha), c.fecha); p.entro += c.monto; p.que.push(c.que); });
        const deCobros = (m.cobros || []).map(c => c.que), resto = m.descStr.split(' + ').filter(q => !deCobros.includes(q));
        if (resto.length || !partes.size) {
            const p = parte(propio, m.fechaRaw);
            p.que = resto.concat(p.que);
        }
        partes.forEach(p => { if (!dias.has(p.dia)) dias.set(p.dia, []); dias.get(p.dia).push(p); });
    });

    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const ayer = new Date(hoy); ayer.setDate(ayer.getDate() - 1);
    const nombre = (dia) => dia === hoy.getTime() ? 'Hoy' : dia === ayer.getTime() ? 'Ayer' : new Date(dia).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
    const total = [...dias.values()].reduce((n, filas) => n + filas.length, 0);
    let html = titulo, vistos = 0;
    for (const dia of [...dias.keys()].sort((a, b) => b - a)) {
        if (vistos >= contaVistos) break;   // siempre días enteros, para que el total cierre con lo que se ve
        const filas = dias.get(dia).sort((a, b) => parseFechaAR(b.fecha) - parseFechaAR(a.fecha));
        html += `<div class="mov-dia"><span>${nombre(dia)}</span><span>Entró ${fmt.format(filas.reduce((t, p) => t + p.entro, 0))}</span></div>` + filas.map(filaMovimiento).join('');
        vistos += filas.length;
    }
    if (vistos < total) html += `<button type="button" class="mov-mas" onclick="verMasMovimientos()">Ver más (quedan ${total - vistos})</button>`;
    return html;
}

function filaMovimiento(p) {
    const m = p.m, clave = m.id + '|' + p.dia, egreso = p.principal ? m.egreso : 0, debe = p.principal ? m.deudaPendiente : 0;
    const hora = ((p.fecha || '').split(',')[1] || '').trim().split(':').slice(0, 2).join(':');
    const ganancia = m.ingreso - m.egreso;
    const monto = p.entro > 0 ? `<b class="entra">+${fmt.format(p.entro)}</b>`
        : debe > 0 ? `<b class="debe">${fmt.format(debe)}</b>`
        : egreso > 0 ? `<b class="sale">-${fmt.format(egreso)}</b>` : `<b>${fmt.format(0)}</b>`;
    const abajo = debe > 0 ? (p.entro > 0 ? 'debe ' + fmt.format(debe) : 'sin cobrar') : p.entro > 0 && egreso > 0 ? 'repuesto -' + fmt.format(egreso) : '';
    const dato = (nombre, valor) => valor ? `<p><span>${nombre}</span><b>${valor}</b></p>` : '';
    return `<details class="mov" ${contaAbierto === clave ? 'open' : ''} data-clave="${escaparHTML(clave)}">
        <summary onclick="abrirMovimiento(this.parentElement)"><span class="mov-quien"><b>${escaparHTML(m.cliente)}</b><small>${m.esGastoExtra ? '' : escaparHTML(m.orden) + ' · '}${escaparHTML(p.que.join(' + '))}</small></span>
        <span class="mov-monto">${monto}<small>${abajo}</small></span></summary>
        <div class="mov-detalle">${dato('Equipo', escaparHTML(m.equipo))}${dato('Hora', escaparHTML(hora))}${dato('Método', m.metodoStr === '-' || (debe > 0 && !m.ingreso) ? '' : escaparHTML(m.metodoStr))}
        ${p.entro !== m.ingreso ? dato('Cobrado en total', fmt.format(m.ingreso)) : ''}${m.egreso > 0 && !m.esGastoExtra ? dato('Repuesto', '-' + fmt.format(m.egreso)) : ''}
        ${m.esGastoExtra || m.deudaPendiente > 0 ? '' : dato('Ganancia', fmt.format(ganancia))}${botonMovimiento(m)}</div>
    </details>`;
}

function renderTablaContabilidad() {
    let bus = document.getElementById('search-conta').value.toLowerCase();
    let arr = [...movimientosActuales];
    
    if (bus) {
        arr = arr.filter(m => 
            (m.cliente||'').toLowerCase().includes(bus) ||
            String(m.orden).toLowerCase().includes(bus) ||
            (m.descStr||'').toLowerCase().includes(bus) ||
            (m.metodoStr||'').toLowerCase().includes(bus) ||
            (m.equipo||'').toLowerCase().includes(bus)
        );
    }

    arr = arr.map(v => ({ ...v, ganancia: (v.deudaPendiente > 0 ? null : (v.ingreso || 0) - (v.egreso || 0)) }));

    arr.sort((a, b) => {
        let valA = a[sortColConta];
        let valB = b[sortColConta];

        if (sortColConta === 'fechaRaw') {
            valA = parseFechaAR(a.fechaRaw).getTime();
            valB = parseFechaAR(b.fechaRaw).getTime();
        } else if (sortColConta === 'ganancia') {
            valA = a.ganancia ?? -Infinity;
            valB = b.ganancia ?? -Infinity;
        } else if (sortColConta === 'orden') {
            valA = parseInt(String(a.orden).replace(/\D/g,'')) || 0;
            valB = parseInt(String(b.orden).replace(/\D/g,'')) || 0;
        } else if (sortColConta === 'cliente' || sortColConta === 'descStr' || sortColConta === 'metodoStr') {
            valA = (valA || '').toLowerCase();
            valB = (valB || '').toLowerCase();
        }

        if (valA < valB) return sortAscConta ? -1 : 1;
        if (valA > valB) return sortAscConta ? 1 : -1;
        return 0;
    });

    if (contaAngosta.matches) {
        document.getElementById('contabilidad-diaria').innerHTML = movimientosPorDia(arr, bus);
        return;
    }

    let listHtml = `<h3 style="margin-top:0px; border-bottom:2px solid var(--gray-200); padding-bottom:10px;">📋 Detalle de Movimientos Financieros</h3>`;
    
    if(arr.length === 0) {
        listHtml += `<p style="color:var(--gray-600); font-style:italic;">No se encontraron movimientos.</p>`;
    } else {
        listHtml += `<div class="table-wrapper" style="overflow-x:auto;"><table style="width:100%; min-width:750px;">
            <thead>
                <tr>
                    <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarConta('fechaRaw')"><span style="display:inline-flex;align-items:center;gap:4px;">Fecha <span style="font-size:11px;">${sortColConta==='fechaRaw' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarConta('orden')"><span style="display:inline-flex;align-items:center;gap:4px;">Orden <span style="font-size:11px;">${sortColConta==='orden' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarConta('cliente')"><span style="display:inline-flex;align-items:center;gap:4px;">Cliente / Venta <span style="font-size:11px;">${sortColConta==='cliente' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarConta('descStr')"><span style="display:inline-flex;align-items:center;gap:4px;">Concepto <span style="font-size:11px;">${sortColConta==='descStr' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarConta('metodoStr')"><span style="display:inline-flex;align-items:center;gap:4px;">Método <span style="font-size:11px;">${sortColConta==='metodoStr' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; color:var(--success); white-space:nowrap;" onclick="ordenarConta('ingreso')"><span style="display:inline-flex;align-items:center;gap:4px;">Ingreso <span style="font-size:11px;">${sortColConta==='ingreso' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; color:var(--danger); white-space:nowrap;" onclick="ordenarConta('egreso')"><span style="display:inline-flex;align-items:center;gap:4px;">Egreso <span style="font-size:11px;">${sortColConta==='egreso' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="cursor:pointer; color:var(--gray-900); font-weight:800; white-space:nowrap;" onclick="ordenarConta('ganancia')"><span style="display:inline-flex;align-items:center;gap:4px;">Ganancia <span style="font-size:11px;">${sortColConta==='ganancia' ? (sortAscConta?'⬆️':'⬇️'):'↕️'}</span></span></th>
                    <th style="white-space:nowrap;">Acción</th>
                </tr>
            </thead><tbody>`;
        
        arr.forEach(v => {
            let badgeMetodo = v.metodoStr === '-' ? '<span style="color:var(--gray-500); font-weight:bold;">-</span>' : `<span class="badge-metodo bm-${(v.metodoStr.split(' / ')[0] || 'efectivo').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,'-')}">${v.metodoStr}</span>`;
            let ordenTxt = v.esVentaRapida ? `<span style="color:var(--purple-700); font-weight:bold;">${v.orden}</span>` : v.orden;
            
            let fechaDisplay = v.fechaRaw ? v.fechaRaw : '-';
            
            let ingresoCell = v.ingreso > 0
                ? `<b style="color:var(--success);">+${fmt.format(v.ingreso)}</b>`
                : (v.deudaPendiente > 0
                    ? `<b style="color:var(--amber-500);">⚠️ ${fmt.format(v.deudaPendiente)}</b><br><span style="font-size:10px; color:var(--gray-500);">SIN COBRAR</span>`
                    : '<span style="color:var(--gray-200);">-</span>');
            listHtml += `<tr class="tabla-contabilidad-row" ${v.deudaPendiente > 0 ? 'style="background:var(--amber-25) !important;"' : ''}>
                <td style="color:var(--gray-600); font-size:12px;">${fechaDisplay}</td>
                <td><b>${ordenTxt}</b></td>
                <td>${escaparHTML(v.cliente)}</td>
                <td style="color:var(--gray-600); font-size:13px;">${v.descStr}</td>
                <td>${v.deudaPendiente > 0 ? '<span style="color:var(--gray-500); font-weight:bold;">—</span>' : badgeMetodo}</td>
                <td>${ingresoCell}</td>
                <td>${v.egreso > 0 ? `<b style="color:var(--danger);">-${fmt.format(v.egreso)}</b>` : '<span style="color:var(--gray-200);">-</span>'}</td>
                <td>${(() => {
                    if (v.deudaPendiente > 0) return '<span style="color:var(--gray-500);">—</span>';
                    const gan = (v.ingreso || 0) - (v.egreso || 0);
                    if (gan > 0) return `<b style="color:var(--green-600);">+${fmt.format(gan)}</b>`;
                    if (gan < 0) return `<b style="color:var(--danger);">${fmt.format(gan)}</b>`;
                    return '<span style="color:var(--gray-500);">$0</span>';
                })()}</td>
                <td class="action-btns">${botonMovimiento(v)}</td>
            </tr>`;
        });
        listHtml += `</tbody></table></div>`;
    }
    document.getElementById('contabilidad-diaria').innerHTML = listHtml;
}

function eliminarMovimiento(idOrden, descAgrupada) {
    // Mostrar modal de confirmación visual
    document.getElementById('revertirDescTexto').innerText = descAgrupada;
    const modal = document.getElementById('modalRevertirMov');
    modal.style.display = 'flex';
    document.getElementById('btnRevertirConfirmar').onclick = function() {
        modal.style.display = 'none';
        _ejecutarEliminarMovimiento(idOrden, descAgrupada);
    };
}

function _ejecutarEliminarMovimiento(idOrden, descAgrupada) {
    const r = getRegistro(idOrden);
    if(!r) return;

    mostrarLoader("Anulando movimientos...");
    const pathActivo = fbPathActivo();
    const pathArchivado = fbPathArchivado();
    const nodoActualizar = (r.archivado === true) ? pathArchivado : pathActivo;

    if (r.esVentaRapida) {
        db.ref(nodoActualizar).child(idOrden).remove().then(() => {
            const pathStock = fbPathStock();

            // Multi-ítem: usar itemsVenta JSON
            let stockPromesas = [];
            if (r.itemsVenta) {
                try {
                    const items = JSON.parse(r.itemsVenta);
                    stockPromesas = items.map(item =>
                        db.ref(pathStock).child(item.stockId).child('cantidad')
                            .transaction(c => (c || 0) + item.cantidad)
                    );
                } catch(e) {}
            }
            // Fallback a campo legacy (1 ítem)
            if (stockPromesas.length === 0) {
                const cantRestaurar = parseInt(r.cantVendida) || 1;
                if (r.stockId) {
                    stockPromesas = [db.ref(pathStock).child(r.stockId).child('cantidad')
                        .transaction(c => (c || 0) + cantRestaurar)];
                } else {
                    // Fallback por nombre
                    stockPromesas = [db.ref(pathStock).once('value').then(snap => {
                        const st = snap.val();
                        if (st) {
                            const k = Object.keys(st).find(k => st[k].nombre === r.modelo);
                            if (k) return db.ref(pathStock).child(k).child('cantidad')
                                .transaction(c => (c || 0) + cantRestaurar);
                        }
                    })];
                }
            }

            Promise.all(stockPromesas).then(() => {
                borrarIndice(idOrden); // limpia índice de búsqueda + copia pública del cliente
                registros = registros.filter(x => x.id !== idOrden);
                registrosArchivados = registrosArchivados.filter(x => x.id !== idOrden);
                contaBorrarDeCache(idOrden);
                ocultarLoader();
                showToast("Venta Anulada (Stock repuesto)", "#dc2626");
                cargarDatosContabilidad();
                window.cargarStockData();
            }).catch(err => {
                // La orden ya se borró: avisamos que el stock puede haber quedado sin reponer
                borrarIndice(idOrden);
                registros = registros.filter(x => x.id !== idOrden);
                registrosArchivados = registrosArchivados.filter(x => x.id !== idOrden);
                contaBorrarDeCache(idOrden);
                ocultarLoader();
                showToast("⚠️ Venta anulada, pero revisá el stock manualmente", "#f59e0b");
                cargarDatosContabilidad();
                window.cargarStockData();
            });
        }).catch(err => {
            ocultarLoader();
            showToast(mensajeFirebaseAmigable(err), "#dc2626");
        });
        return;
    }

    let updates = {};
    if (descAgrupada.includes('Seña')) {
        updates.senaOriginal = 0;
        updates.sena = r.saldoCobrado || 0; 
        updates.metodoPagoSena = '';
    }
    if (descAgrupada.includes('Saldo')) {
        updates.saldoCobrado = 0;
        updates.sena = r.senaOriginal || r.sena || 0;
        updates.metodoPagoSaldo = '';
    }
    if (descAgrupada.includes('Repuesto')) {
        updates.costoRepuesto = 0;
    }

    db.ref(nodoActualizar).child(idOrden).update(updates).then(() => {
        Object.assign(r, updates);
        ocultarLoader();
        showToast("Movimientos Financieros Anulados", "#dc2626");
        cargarDatosContabilidad();
    }).catch(err => {
        ocultarLoader();
        showToast(mensajeFirebaseAmigable(err), "#dc2626");
    });
}

// ── Gastos Extra (egresos manuales sin orden asociada) ─────────────────────
function abrirModalGastoExtra() {
    const hoy = new Date();
    const hoyStr = hoy.getFullYear() + '-' + String(hoy.getMonth()+1).padStart(2,'0') + '-' + String(hoy.getDate()).padStart(2,'0');
    document.getElementById('gastoExtraConcepto').value = '';
    document.getElementById('gastoExtraMonto').value = '';
    document.getElementById('gastoExtraFecha').value = hoyStr;
    document.getElementById('gastoExtraMetodo').value = 'Efectivo';
    document.getElementById('modalGastoExtra').style.display = 'flex';
}

function cerrarModalGastoExtra() {
    document.getElementById('modalGastoExtra').style.display = 'none';
}

function guardarGastoExtra() {
    const concepto = (document.getElementById('gastoExtraConcepto').value || '').trim();
    const monto = parseMoney(document.getElementById('gastoExtraMonto').value);
    const fechaInput = document.getElementById('gastoExtraFecha').value;
    const metodo = document.getElementById('gastoExtraMetodo').value;

    if (!concepto) { showToast('⚠️ Ingresá un concepto para el gasto', '#dc2626'); return; }
    if (monto <= 0) { showToast('⚠️ Ingresá un monto válido', '#dc2626'); return; }
    if (!fechaInput) { showToast('⚠️ Elegí una fecha', '#dc2626'); return; }

    const [y, m, d] = fechaInput.split('-');
    const fechaAR = `${d}/${m}/${y}`;

    mostrarLoader('Guardando gasto...');
    db.ref(fbPathGastos()).push({ concepto, monto, fecha: fechaAR, metodo, ts: Date.now() }).then((ref) => {
        gastosExtraCache.push({ id: ref.key, concepto, monto, fecha: fechaAR, metodo });
        ocultarLoader();
        cerrarModalGastoExtra();
        showToast('🧾 Gasto registrado', '#dc2626');
        cargarDatosContabilidad();
    }).catch(err => {
        ocultarLoader();
        showToast('⚠️ Error al guardar el gasto: ' + err.message, '#dc2626');
    });
}

function eliminarGastoExtra(id) {
    if (!confirm('¿Eliminar este gasto extra?')) return;
    mostrarLoader('Eliminando...');
    db.ref(fbPathGastos()).child(id).remove().then(() => {
        gastosExtraCache = gastosExtraCache.filter(g => g.id !== id);
        ocultarLoader();
        showToast('Gasto eliminado', '#dc2626');
        cargarDatosContabilidad();
    }).catch(err => {
        ocultarLoader();
        showToast('⚠️ Error al eliminar: ' + err.message, '#dc2626');
    });
}

function exportarExcel() {
    if (isClientMode) return;
    const mesObj = document.getElementById('selectMes');
    const diaObj = document.getElementById('inputDia');
    const mesFiltro = mesObj ? mesObj.options[mesObj.selectedIndex].text : "Mensual";
    const diaFiltro = diaObj ? diaObj.value : "";
    let archivoNombre = `Contabilidad_${diaFiltro || mesFiltro}.csv`;

    const m = mesObj ? mesObj.value : (new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'));
    const d = diaFiltro;

    let targetMonthStr = "", targetYearStr = "";
    if (d) {
        let dObj = new Date(d + 'T12:00:00');
        targetMonthStr = String(dObj.getMonth() + 1).padStart(2, '0');
        targetYearStr = String(dObj.getFullYear());
    } else {
        const partesMesEx = m.split('-');
        targetYearStr  = partesMesEx[0];
        targetMonthStr = partesMesEx[1] ? partesMesEx[1].padStart(2, '0') : '01';
    }

    const mapaOrdenes = {};

    const coincideFecha = (fechaStr) => {
        if (!fechaStr) return false;
        let p = _fechaConBarras(fechaStr).split(',')[0].trim().split('/');
        if (p.length !== 3) return false;
        if (d) {
            let df = d.split('-');
            return (p[0].padStart(2,'0') === df[2] && p[1].padStart(2,'0') === df[1] && p[2] === df[0]);
        }
        return (p[1].padStart(2,'0') === targetMonthStr && p[2] === targetYearStr);
    };

    let todasLasOrdenes = getOrdenesParaContabilidad();

    todasLasOrdenes.forEach(r => {
        let equipoCompleto = `${r.equipo || ''} ${r.marca || ''} ${r.modelo || ''}`.trim();
        let datePart = r.fecha ? r.fecha.split(',')[0].trim() : "";
        let horaIngreso = r.fecha && r.fecha.split(',')[1] ? r.fecha.split(',')[1].trim() : '';
        let senaOrig = parseFloat(r.senaOriginal !== undefined ? r.senaOriginal : r.sena) || 0;
        let costoRep = parseFloat(r.costoRepuesto) || 0;

        let fechaEntrega = '', horaEntrega = '', cobroSaldo = 0, metodoSaldo = '';
        let fechaCobroExp = '';
        let fechaEntregaOrig = '';
        if (r.estado === 'Entregado' && !r.esVentaRapida && r.historialEstados) {
            // CORRECCIÓN EXCEL: Usamos el PRIMER 'Entregado' para mantener la fecha original de cobro
            let ent = r.historialEstados.find(e => e.estado === 'Entregado');
            if (ent) {

                fechaEntrega = ent.fecha.split(',')[0].trim();
                horaEntrega = ent.fecha.split(',')[1] ? ent.fecha.split(',')[1].trim() : '';
                fechaEntregaOrig = ent.fecha;
                // Si se cobró después de entregar, el ingreso va a la fecha del cobro
                fechaCobroExp = (r.fechaCobroSaldo && !r.entregadoSinCobrar) ? r.fechaCobroSaldo : ent.fecha;
                cobroSaldo = parseFloat(r.saldoCobrado) || 0;
                metodoSaldo = r.metodoPagoSaldo || 'Efectivo';
            }
        }

        const conicideIngreso = coincideFecha(r.fecha);
        const coincideEntregaExp = fechaEntregaOrig ? coincideFecha(fechaEntregaOrig) : false;
        const coincidesaldo = fechaCobroExp ? (fechaCobroExp === fechaEntregaOrig ? coincideEntregaExp : coincideFecha(fechaCobroExp)) : false;

        // Entró solo por la entrega (se cobró en otro período): solo si hay costo de repuesto que mostrar
        if (!conicideIngreso && !coincidesaldo && !(coincideEntregaExp && costoRep > 0)) return;

        if (!mapaOrdenes[r.id]) {
            mapaOrdenes[r.id] = {
                orden: r.orden,
                cliente: r.esVentaRapida ? equipoCompleto : (r.cliente || '-'),
                equipo: r.esVentaRapida ? '-' : equipoCompleto,
                fechaIngreso: datePart,
                horaIngreso: horaIngreso,
                fechaEntrega: '',
                conceptos: [],
                metodos: new Set(),
                totalCobrado: 0,
                costoRepuesto: 0
            };
        }

        const entrada = mapaOrdenes[r.id];

        // El costo de repuesto se computa una sola vez por orden, entre o no
        // por fecha de carga, y tanto en reparaciones como en ventas rápidas.
        if (costoRep > 0 && !entrada._costoRepContado && (conicideIngreso || coincideEntregaExp || !fechaEntregaOrig)) {
            entrada.costoRepuesto += costoRep;
            entrada._costoRepContado = true;
        }

        if (conicideIngreso) {
            if (r.esVentaRapida) {
                let pActual = parseFloat(r.precio) || 0;
                entrada.conceptos.push('Venta Directa');
                if (r.metodoPagoSena) entrada.metodos.add(r.metodoPagoSena);
                entrada.totalCobrado += pActual;
            } else {
                if (senaOrig > 0) {
                    entrada.conceptos.push('Seña');
                    if (r.metodoPagoSena && r.metodoPagoSena !== 'A Cotizar' && r.metodoPagoSena !== 'No pagó') entrada.metodos.add(r.metodoPagoSena);
                    entrada.totalCobrado += senaOrig;
                }
            }
        }

        if (coincidesaldo && cobroSaldo > 0) {
            entrada.conceptos.push('Saldo');
            if (metodoSaldo) entrada.metodos.add(metodoSaldo);
            entrada.totalCobrado += cobroSaldo;
            entrada.fechaEntrega = fechaCobroExp ? fechaCobroExp.split(',')[0].trim() : fechaEntrega;
        }
    });

    if (Object.keys(mapaOrdenes).length === 0 && (!gastosExtraCache || gastosExtraCache.every(g => !coincideFecha(g.fecha)))) {
        showToast("No hay movimientos para exportar", "#f59e0b");
        return;
    }

    let filas = [["Orden","Cliente","Equipo","Fecha Ingreso","Fecha Entrega","Concepto","Metodo de Pago","Total Cobrado","Costo Repuesto","Ganancia Neta"]];

    Object.values(mapaOrdenes).forEach(e => {
        let conceptoStr = [...new Set(e.conceptos)].join(' + ') || '-';
        let metodoStr = e.metodos.size > 0 ? [...e.metodos].join(' / ') : 'Efectivo';
        let gananciaNeta = e.totalCobrado - e.costoRepuesto;
        filas.push([
            e.orden,
            e.cliente,
            e.equipo,
            e.fechaIngreso,
            e.fechaEntrega || '-',
            conceptoStr,
            metodoStr,
            e.totalCobrado,
            e.costoRepuesto > 0 ? -e.costoRepuesto : 0,
            gananciaNeta
        ]);
    });

    (gastosExtraCache || []).forEach(g => {
        if (!coincideFecha(g.fecha)) return;
        const monto = parseFloat(g.monto) || 0;
        filas.push([
            '—',
            g.concepto || 'Gasto extra',
            '-',
            g.fecha,
            '-',
            '🧾 Gasto Extra',
            g.metodo || 'Efectivo',
            0,
            -monto,
            -monto
        ]);
    });

    const csvLines = filas.map(fila =>
        fila.map(cel => `"${String(cel).replace(/"/g, '""')}"`).join(',')
    ).join('\r\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    a.download = archivoNombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch(e) {} }, 2000);
    showToast("✅ EXCEL DESCARGADO", "#059669");
}

// ── Pantalla ─────────────────────────────────────────────────────────────────
(function () {
    const ESTILOS = `
        .card-stats { background: white; padding: 22px; border-radius: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.06); text-align: left; position: relative; overflow: hidden; border: 1.5px solid #f3f0eb; transition: transform 0.3s, background-color 0.3s, border-color 0.3s; }
        .card-stats:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(0,0,0,0.1); }
        .card-stats b { font-size: 11px; color: var(--gray-500); text-transform: uppercase; font-weight: 800; display: block; margin-bottom: 5px; letter-spacing: 0.6px; transition: color 0.3s; font-family: 'Outfit', sans-serif; }
        .card-stats p { font-size: 32px; font-weight: 900; margin: 0; transition: color 0.3s; font-family: 'Outfit', sans-serif; }
        .stat-icon { position: absolute; right: 15px; top: 50%; transform: translateY(-50%); font-size: 45px; opacity: 0.08; }
        /* Tarjetas de Contabilidad (día y mes): compactas */
        .conta-grid { display:grid !important; grid-template-columns:repeat(5, minmax(0,1fr)) !important; gap:12px !important; margin-bottom:18px !important; }
        .conta-grid .card-stats { padding:14px 14px 12px !important; min-height:0 !important; border-radius:14px; }
        .conta-grid .card-stats > b { font-size:10.5px; margin-bottom:4px; line-height:1.3; }
        .conta-grid .card-stats p { font-size:clamp(18px, 2.1vw, 26px) !important; white-space:nowrap; }
        .conta-grid .stat-icon { font-size:30px; right:10px; }
        .conta-grid .desg { margin-top:6px !important; padding-top:4px !important; line-height:1.5; }
        .conta-grid .desg b { display:inline !important; font-size:11px !important; color:inherit !important; text-transform:none !important; letter-spacing:0 !important; margin:0 !important; white-space:nowrap; }
        @media (max-width: 900px) {
            .conta-grid { grid-template-columns:repeat(2, minmax(0,1fr)) !important; gap:8px !important; margin-bottom:14px !important; }
            .conta-grid .card-stats:first-child { grid-column:1 / -1; }
            .conta-grid .card-stats { padding:10px 12px 9px !important; border-bottom-width:3px !important; }
            .conta-grid .card-stats p { font-size:21px !important; }
            .conta-grid .card-stats:hover { transform:none; }
            .conta-grid .stat-icon { display:none; }
        }
        
        .caja-success { border-bottom: 4px solid var(--green-500); }
        .caja-warning { border-bottom: 4px solid var(--amber-500); }
        .caja-danger { border-bottom: 4px solid var(--red-500); }
        .caja-primary { border-bottom: 4px solid var(--secondary); }
        /* Movimientos agrupados por día (celular) */
        .mov-titulo { margin: 0; padding-bottom: 10px; border-bottom: 2px solid var(--gray-200); }
        .mov-dia { display: flex; justify-content: space-between; gap: 10px; margin-top: 10px; padding: 6px 10px; border-radius: 8px; background: var(--gray-100); font-size: 13px; font-weight: 700; color: var(--gray-900); }
        .mov { border-bottom: 1px solid var(--gray-200); }
        .mov summary { display: flex; justify-content: space-between; gap: 10px; padding: 9px 2px; list-style: none; cursor: pointer; }
        .mov summary::-webkit-details-marker { display: none; }
        .mov summary span { min-width: 0; }
        .mov summary b { display: block; font-size: 15px; line-height: 1.25; color: var(--gray-900); overflow-wrap: anywhere; }
        .mov summary small { display: block; font-size: 12px; line-height: 1.35; color: var(--gray-600); overflow-wrap: anywhere; }
        .mov summary .mov-monto { flex: none; text-align: right; white-space: nowrap; }
        .mov .mov-monto .entra { color: #047857; }
        .mov .mov-monto .sale { color: #dc2626; }
        .mov .mov-monto .debe { color: #b45309; }
        .mov-detalle { margin-bottom: 9px; padding: 9px 12px; border-radius: 10px; background: var(--gray-100); font-size: 13px; }
        .mov-detalle p { display: flex; justify-content: space-between; gap: 12px; margin: 0; padding: 3px 0; color: var(--gray-600); }
        .mov-detalle p b { text-align: right; color: var(--gray-900); overflow-wrap: anywhere; }
        .mov-detalle button { width: 100%; min-height: 40px; margin: 8px 0 0; font-family: inherit; }
        .mov-mas { width: 100%; min-height: 44px; margin-top: 12px; border: 1.5px solid var(--gray-200); border-radius: 10px; background: none; font: 700 14px 'Outfit', sans-serif; color: var(--gray-900); cursor: pointer; }
        body.dark-mode .mov-dia, body.dark-mode .mov-detalle { background: var(--navy-850); }
        body.dark-mode .mov, body.dark-mode .mov-mas { border-color: var(--navy-850); }
        body.dark-mode .mov-dia, body.dark-mode .mov summary b, body.dark-mode .mov-detalle p b, body.dark-mode .mov-mas { color: var(--slate-50); }
        body.dark-mode .mov summary small, body.dark-mode .mov-detalle p { color: var(--slate-200); }
        body.dark-mode .mov .mov-monto .entra { color: #34d399; }
        body.dark-mode .mov .mov-monto .sale { color: #f87171; }
        body.dark-mode .mov .mov-monto .debe { color: #fbbf24; }
        .badge-metodo { padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; display: inline-block; white-space: nowrap; transition: background-color 0.3s, color 0.3s; font-family: 'Outfit', sans-serif; letter-spacing: 0.2px; }
        .bm-efectivo { background: var(--green-100); color: var(--green-800); }
        .bm-transferencia { background: #dbeafe; color: #1e3a8a; }
        .bm-tarjeta { background: var(--amber-100); color: var(--amber-800); }
        .bm-debito { background: #e0e7ff; color: #3730a3; }
        .bm-credito { background: #fae8ff; color: #86198f; }
        .bm-mercado-pago { background: #cffafe; color: #155e75; }
        body.dark-mode .card-stats {
            background-color: var(--navy-900) !important;
            border-color: var(--navy-850) !important;
        }
        body.dark-mode .caja-panel { background-color: var(--navy-880) !important; border-color: #0f766e !important; color: var(--slate-100) !important; }
        body.dark-mode .caja-panel h3 { color: var(--slate-50) !important; }
        body.dark-mode .caja-panel label, body.dark-mode .caja-panel summary, body.dark-mode .caja-panel th { color: var(--slate-400) !important; }
        body.dark-mode .caja-panel label[for="cajaApertura"], body.dark-mode .caja-panel label[for="cajaContado"] { color: var(--slate-200) !important; }
        body.dark-mode .caja-panel > label { color: var(--slate-100) !important; }
        body.dark-mode .caja-panel b[style*="var(--primary)"] { color: #34d399 !important; }
        body.dark-mode .caja-panel b[style*="#0f766e"] { color: #2dd4bf !important; }
        body.dark-mode .caja-panel button[aria-label="Cerrar"] { background: rgba(255,255,255,0.12) !important; color: var(--slate-100) !important; }
        body.dark-mode .caja-panel tr[style*="background:var(--gray-100)"] { background: var(--navy-850) !important; }
        body.dark-mode .caja-panel button[onclick*="cajaApertura"] { color: #2dd4bf !important; }
        body.dark-mode .badge-metodo.bm-efectivo { background-color: #052e16 !important; color: var(--green-300) !important; }
        body.dark-mode .badge-metodo.bm-transferencia { background-color: #0c1a4d !important; color: var(--blue-300) !important; }
        body.dark-mode .badge-metodo.bm-tarjeta { background-color: #431407 !important; color: #fdba74 !important; }
        body.dark-mode .badge-metodo.bm-debito { background-color: #1e1b4b !important; color: #a5b4fc !important; }
        body.dark-mode .badge-metodo.bm-credito { background-color: #4a044e !important; color: #f0abfc !important; }
        body.dark-mode .badge-metodo.bm-mercado-pago { background-color: #083344 !important; color: #67e8f9 !important; }
    `;

    const CONTENIDO = `
     <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 25px; flex-wrap: wrap; gap: 10px; border-bottom: 1px solid var(--gray-200); padding-bottom: 15px;">
      <h2 style="margin:0; color:var(--gray-900); font-size:24px;">💰 Resumen Financiero</h2>
      <div style="display:flex; gap:10px; flex-wrap: wrap; align-items: center; background: var(--gray-50); padding: 10px 15px; border-radius: 12px; border: 1px solid var(--gray-200);">
       <label style="margin:0; font-size:13px; font-weight:bold; color:var(--gray-600);">Mes:</label> <select id="selectMes" onchange="limpiarFiltroDia(); cargarDatosContabilidad()" style="padding:8px; border-radius:8px; border:1px solid var(--gray-200); outline:none; font-weight:bold; color:var(--gray-900);"></select> <label style="margin:0; font-size:13px; margin-left:10px; font-weight:bold; color:var(--gray-600);">Día Específico:</label> <input type="date" id="inputDia" onchange="cargarDatosContabilidad()" style="padding:8px; border-radius:8px; border:1px solid var(--gray-200); outline:none; font-weight:bold; color:var(--gray-900);">
       <button class="btn" style="background: #27ae60; color:white; font-size:12px; padding:8px 15px; margin-left: 5px; box-shadow: 0 2px 5px rgba(39, 174, 96, 0.3);" onclick="exportarExcel()">📊 DESCARGAR EXCEL</button>
       <button class="btn" style="background: var(--danger); color:white; font-size:12px; padding:8px 15px; margin-left: 5px; box-shadow: 0 2px 5px rgba(220,38,38,0.3);" onclick="abrirModalGastoExtra()">🧾 ANOTAR GASTO</button>
       <button class="btn" style="background: #0f766e; color:white; font-size:12px; padding:8px 15px; margin-left: 5px; box-shadow: 0 2px 5px rgba(15,118,110,0.3);" onclick="irCajaHoy()">🏦 CAJA DEL DÍA</button>
      </div>
     </div>
     <div id="caja-dia-panel" style="display:none;"></div>
     <div id="stats-dia-titulo" style="font-size:14px; font-weight:800; color:var(--gray-600); margin:0 0 10px;"></div>
     <div id="stats-dia-container" class="conta-grid" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:20px; margin-bottom: 26px;"></div>
     <div id="stats-titulo" style="font-size:14px; font-weight:800; color:var(--gray-600); margin:0 0 10px; text-transform:none;"></div>
     <div id="stats-container" class="conta-grid" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:20px; margin-bottom: 20px;"></div>
     <div style="margin-bottom: 15px;">
      <input type="text" id="search-conta" placeholder="🔎 Buscar movimiento por Orden, Cliente, Concepto o Método..." oninput="_debounced('conta', renderTablaContabilidad)" style="width:100%; padding:12px; border-radius:8px; border:1px solid var(--gray-200); box-sizing: border-box; font-size:15px;">
     </div>
     <div id="contabilidad-diaria"></div>
    `;

    const MODALES = `
    <div id="modalCajaDia" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.82);z-index:15200;display:none;align-items:flex-start;justify-content:center;backdrop-filter:blur(6px);overflow-y:auto;padding:16px 0;box-sizing:border-box;" onclick="if(event.target===this)cerrarCajaRapida()">
      <div id="cajaDiaModalBody" style="background:var(--gray-50,#f8fafc);border-radius:20px;width:94%;max-width:520px;margin:auto;box-shadow:0 30px 80px rgba(0,0,0,0.45);padding:14px;box-sizing:border-box;"></div>
    </div>
    <div id="modalCajaConfirm" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.82);z-index:15500;display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);" onclick="if(event.target===this)cajaConfirmCancelar()">
      <div style="background:white;border-radius:20px;width:92%;max-width:400px;max-height:90vh;overflow-y:auto;box-shadow:0 30px 80px rgba(0,0,0,0.45);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
        <div id="cajaConfirmHead" style="background:linear-gradient(135deg,#0f766e,#115e59);padding:18px 22px;border-radius:20px 20px 0 0;color:white;font-family:'Outfit',sans-serif;font-size:17px;font-weight:800;"></div>
        <div id="cajaConfirmBody" style="padding:20px 22px 8px;color:#1e293b;"></div>
        <div style="display:flex;gap:10px;padding:14px 22px 22px;">
          <button type="button" onclick="cajaConfirmCancelar()" style="flex:1;padding:13px;border:none;border-radius:12px;background:#e2e8f0;color:#334155;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;">Cancelar</button>
          <button type="button" id="cajaConfirmOk" onclick="cajaConfirmAceptar()" style="flex:1;padding:13px;border:none;border-radius:12px;background:#0f766e;color:white;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;"></button>
        </div>
      </div>
    </div>
    <div id="modalGastoExtra" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.82);z-index:15000;display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);">
      <div style="background:white;border-radius:20px;width:92%;max-width:420px;max-height:90vh;overflow-y:auto;box-shadow:0 30px 80px rgba(0,0,0,0.45);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
        <div style="background:linear-gradient(135deg,var(--danger),#991b1b);padding:18px 22px;border-radius:20px 20px 0 0;display:flex;justify-content:space-between;align-items:center;">
          <div style="color:white;font-family:'Outfit',sans-serif;font-size:16px;font-weight:800;">🧾 Anotar Gasto Extra</div>
          <button onclick="cerrarModalGastoExtra()" style="background:rgba(255,255,255,0.1);border:none;color:white;width:30px;height:30px;border-radius:50%;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;">✕</button>
        </div>
        <div style="padding:22px 24px;display:flex;flex-direction:column;gap:14px;">
          <div>
            <label style="font-size:12px;font-weight:700;color:var(--gray-600);">Concepto</label>
            <input type="text" id="gastoExtraConcepto" placeholder="Ej: Alquiler, insumos, luz..." style="width:100%;padding:12px;border-radius:8px;border:1.5px solid var(--gray-200);box-sizing:border-box;margin-top:4px;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:700;color:var(--gray-600);">Monto</label>
            <input type="text" autocomplete="off" id="gastoExtraMonto" oninput="formatInput(this)" inputmode="decimal" placeholder="0" style="width:100%;padding:12px;border-radius:8px;border:1.5px solid var(--gray-200);box-sizing:border-box;margin-top:4px;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:700;color:var(--gray-600);">Fecha</label>
            <input type="date" id="gastoExtraFecha" style="width:100%;padding:12px;border-radius:8px;border:1.5px solid var(--gray-200);box-sizing:border-box;margin-top:4px;">
          </div>
          <div>
            <label style="font-size:12px;font-weight:700;color:var(--gray-600);">Método de pago</label>
            <select id="gastoExtraMetodo" style="width:100%;padding:12px;border-radius:8px;border:1.5px solid var(--gray-200);box-sizing:border-box;margin-top:4px;">
              <option>Efectivo</option>
              <option>Transferencia</option>
              <option>Débito</option>
              <option>Crédito</option>
              <option>Mercado Pago</option>
            </select>
          </div>
        </div>
        <div style="padding:16px 22px 20px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--gray-100);">
          <button onclick="guardarGastoExtra()" style="width:100%;padding:14px;background:linear-gradient(135deg,var(--danger),#991b1b);color:white;border:none;border-radius:12px;font-family:'Outfit',sans-serif;font-size:14px;font-weight:800;cursor:pointer;">💾 GUARDAR GASTO</button>
          <button onclick="cerrarModalGastoExtra()" style="width:100%;padding:11px;background:transparent;color:var(--gray-500);border:none;border-radius:12px;font-family:'Outfit',sans-serif;font-size:13px;font-weight:700;cursor:pointer;">Cancelar</button>
        </div>
      </div>
    </div>
    `;

    const pagina = document.getElementById('page-contabilidad');
    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    pagina.innerHTML = CONTENIDO;
    document.body.insertAdjacentHTML('beforeend', MODALES);

    const selectMes = document.getElementById('selectMes');
    if(selectMes) {
        const hoyInit = new Date();
        // Generar últimos 24 meses con value="YYYY-MM" para que el año sea explícito
        for (let i = 0; i < 24; i++) {
            const d = new Date(hoyInit.getFullYear(), hoyInit.getMonth() - i, 1);
            const yyyy = d.getFullYear();
            const mm = d.getMonth();
            const opt = document.createElement('option');
            opt.value = yyyy + '-' + String(mm + 1).padStart(2, '0');
            opt.text = mesesNombres[mm] + ' ' + yyyy;
            if (i === 0) opt.selected = true;
            selectMes.appendChild(opt);
        }
    }

    if (pagina.dataset.fallo) cargarDatosContabilidad();
})();
