// facturar.js — Factura electrónica con ARCA (Argentina).
// index.html lo carga recién cuando alguien toca "Factura ARCA" o abre Mi Perfil > Facturación ARCA.
// Usa las funciones y datos globales de index.html (firebase, db, showToast, jsPDF, _qrDataUrl…).
// El pedido a ARCA lo hace el servidor (functions/arca/). Acá no hay ningún dato secreto.
(function () {
    'use strict';

    const TIPOS = {
        1: ['FACTURA', 'A', '01'], 6: ['FACTURA', 'B', '06'], 11: ['FACTURA', 'C', '11'],
        3: ['NOTA DE CRÉDITO', 'A', '03'], 8: ['NOTA DE CRÉDITO', 'B', '08'], 13: ['NOTA DE CRÉDITO', 'C', '13']
    };
    const COND_CLIENTE = { 5: 'Consumidor final', 6: 'Monotributista', 1: 'Responsable inscripto', 4: 'Exento', 13: 'Monotributista social', 16: 'Monotributo trabajador promovido' };
    const COND_TALLER = { monotributo: 'Responsable Monotributo', inscripto: 'IVA Responsable Inscripto', exento: 'IVA Sujeto Exento' };

    const quien = () => isUserAdmin ? 'Admin' : currentUser;
    const plata = (centavos) => '$ ' + (centavos / 100).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fecha = (f) => f ? f.slice(6, 8) + '/' + f.slice(4, 6) + '/' + f.slice(0, 4) : '';
    const numero = (c) => String(c.pto).padStart(5, '0') + '-' + String(c.numero).padStart(8, '0');
    const nombreTipo = (c) => TIPOS[c.tipo][0] + ' ' + TIPOS[c.tipo][1];

    async function pedir(accion, datos) {
        const usr = firebase.auth().currentUser;
        if (!usr) throw new Error('Iniciá sesión de nuevo.');
        const tk = await usr.getIdToken();
        let r;
        try {
            r = await fetch('/arca/' + accion, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'Authorization': 'Bearer ' + tk },
                body: JSON.stringify(Object.assign({ usuario: quien() }, datos))
            });
        } catch (e) { throw new Error(accion === 'facturar' || accion === 'anular' ? 'Se cortó la conexión. Esperá dos minutos y tocá de nuevo: no se va a duplicar.' : 'No hay conexión. Probá de nuevo.'); }
        const d = await r.json().catch(() => null);
        if (!r.ok || !d) throw new Error((d && d.error) || 'El servidor no contestó bien. Probá de nuevo.');
        return d;
    }

    // ── Ventana ──
    function el(tag, props, hijos) {
        const e = document.createElement(tag);
        for (const k in (props || {})) {
            if (k === 'style') e.style.cssText = props[k];
            else if (k in e) e[k] = props[k];
            else e.setAttribute(k, props[k]);
        }
        (hijos || []).forEach(h => h && e.append(h));
        return e;
    }
    function ventana(titulo, ancho) {
        const viejo = document.getElementById('arcaOverlay');
        if (viejo) viejo.remove();
        const cuerpo = el('div', { id: 'arcaCuerpo' });
        const ov = el('div', { id: 'arcaOverlay', className: 'modal-overlay', style: 'display:flex; z-index:20000;' }, [
            el('div', { className: 'modal-box', role: 'dialog', ariaModal: 'true', ariaLabel: titulo, style: 'max-width:' + (ancho || 380) + 'px; width:94%; max-height:90vh; overflow:auto; text-align:left;' }, [
                el('p', { textContent: titulo, style: 'font-size:16px; font-weight:bold; margin:0 0 14px; text-align:center;' }),
                cuerpo,
                el('button', { id: 'arcaCerrar', type: 'button', textContent: 'Cerrar', style: 'display:block; margin:14px auto 0; width:auto; border:none; background:none; color:var(--gray-600); cursor:pointer; font-size:13px;', onclick: () => ov.remove() })
            ])
        ]);
        document.body.appendChild(ov);
        return cuerpo;
    }
    // Pregunta con el diseño de la app. Devuelve true si la persona acepta.
    // op: { icono, titulo, puntos: [[icono, texto]], si, no, color }
    function preguntar(op) {
        return new Promise(listo => {
            const antes = document.activeElement;
            const fin = (r) => { document.removeEventListener('keydown', tecla, true); ov.remove(); if (antes && antes.isConnected) antes.focus(); listo(r); };
            const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fin(false); } };
            const bt = (id, t, estilo, r) => el('button', { id: id, type: 'button', textContent: t, onclick: () => fin(r), style: 'flex:1; margin:0; padding:13px 8px; border:none; border-radius:12px; font-weight:800; font-size:14px; cursor:pointer; font-family:inherit;' + estilo });
            const no = bt('arcaNo', op.no || 'Cancelar', 'background:#e2e8f0; color:#334155;', false);
            const ov = el('div', { id: 'arcaPregunta', style: 'position:fixed; inset:0; z-index:20500; display:flex; align-items:center; justify-content:center; background:rgba(8,12,24,.82); backdrop-filter:blur(6px); font-family:Outfit,sans-serif;', onclick: (e) => { if (e.target === ov) fin(false); } }, [
                el('div', { role: 'alertdialog', ariaModal: 'true', ariaLabel: op.titulo, style: 'background:#fff; border-radius:20px; width:92%; max-width:380px; max-height:90vh; overflow:auto; box-shadow:0 30px 80px rgba(0,0,0,.45); animation:slideUpModal .22s cubic-bezier(.34,1.4,.64,1); text-align:left;' }, [
                    el('div', { style: 'background:' + op.color + '; padding:20px 22px 16px; border-radius:20px 20px 0 0; color:#fff; text-align:center;' }, [
                        el('div', { textContent: op.icono, style: 'width:58px; height:58px; margin:0 auto 10px; border-radius:50%; background:rgba(255,255,255,.18); font-size:28px; line-height:58px;' }),
                        el('div', { textContent: op.titulo, style: 'font-size:18px; font-weight:800; line-height:1.25;' })
                    ]),
                    el('div', { style: 'padding:18px 20px 4px;' }, op.puntos.map(p => el('div', { style: 'display:flex; gap:11px; margin-bottom:13px; font-size:14px; line-height:1.45; color:#334155;' }, [
                        el('span', { textContent: p[0], style: 'flex:0 0 22px; font-size:17px; line-height:1.2; text-align:center;' }), el('span', { textContent: p[1] })
                    ]))),
                    el('div', { style: 'display:flex; gap:10px; padding:8px 20px 20px;' }, op.si ? [no, bt('arcaSi', op.si, 'background:' + op.color + '; color:#fff;', true)] : [bt('arcaSi', 'Listo', 'background:' + op.color + '; color:#fff;', true)])
                ])
            ]);
            document.addEventListener('keydown', tecla, true);
            document.body.appendChild(ov);
            (op.si ? no : document.getElementById('arcaSi')).focus();
        });
    }
    const ROJO = 'linear-gradient(135deg,#dc2626,#991b1b)', VERDE = 'linear-gradient(135deg,#0f766e,#115e59)';

    // Cuántas facturas van en el mes, según el plan. Sin límite no muestra nada.
    function contador(c) {
        if (!c || c.tope < 0) return null;
        const quedan = Math.max(0, c.tope - c.usadas);
        const poco = quedan <= Math.max(1, Math.ceil(c.tope * 0.2));
        const color = !quedan ? '#b91c1c' : poco ? '#b45309' : '#0f766e';
        const texto = !c.tope ? 'Tu plan no incluye facturas.' : !quedan ? 'Llegaste a las ' + c.tope + ' facturas de este mes.'
            : 'Facturas de este mes: ' + c.usadas + ' de ' + c.tope + (poco ? '. Te ' + (quedan === 1 ? 'queda 1.' : 'quedan ' + quedan + '.') : '');
        return el('div', { id: 'arcaCupo', style: 'margin:0 0 12px; padding:10px 12px; border-radius:10px; border:1.5px solid ' + color + '; font-size:13px; line-height:1.4; font-weight:700; color:' + color + ';' }, [
            texto,
            el('div', { style: 'height:6px; margin-top:7px; border-radius:3px; background:#e2e8f0; overflow:hidden;' }, [el('div', { style: 'height:100%; border-radius:3px; background:' + color + '; width:' + (c.tope ? Math.min(100, c.usadas / c.tope * 100) : 100) + '%;' })]),
            !quedan ? el('div', { textContent: (c.tope ? 'El 1 del mes que viene vas a poder hacer más. ' : '') + 'Las que ya hiciste las podés ver y anular igual.' + (c.plan === 'anual' ? '' : ' Para hacer más, mirá los planes en 💳 Suscripción.'), style: 'margin-top:8px; font-weight:500;' }) : null
        ]);
    }
    const nota = (t, color) => el('p', { textContent: t, style: 'font-size:13px; line-height:1.45; margin:0 0 10px; color:' + (color || 'var(--gray-600)') + ';' });
    const boton = (t, color, fn, id) => el('button', { id: id || '', type: 'button', textContent: t, onclick: fn, style: 'width:100%; margin:0 0 8px; padding:12px 13px; border:none; border-radius:10px; background:' + color + '; color:#fff; font-weight:bold; font-size:14px; cursor:pointer;' });
    function campo(texto, id, props, opciones) {
        const inp = el(opciones ? 'select' : 'input', Object.assign({ id: id, autocomplete: 'off', style: 'width:100%; margin-bottom:10px;' }, opciones ? {} : { type: 'text' }));
        (opciones || []).forEach(o => inp.append(el('option', { value: o[0], textContent: o[1] })));
        Object.assign(inp, props || {});
        return el('div', { id: id + 'Caja' }, [el('label', { textContent: texto, htmlFor: id }), inp]);
    }
    const v = (id) => document.getElementById(id).value.trim();
    const avisoPrueba = (amb) => amb === 'real' ? null
        : el('div', { textContent: '🧪 Modo prueba: la factura no tiene validez ni queda registrada en ARCA.', style: 'background:#fef3c7; border:1.5px solid #f59e0b; border-radius:10px; padding:9px 11px; font-size:12.5px; font-weight:700; color:#92400e; margin-bottom:12px; line-height:1.4;' });

    // Muestra el error en la ventana y traba el botón mientras se espera.
    async function conEspera(btn, texto, tarea) {
        const antes = btn.textContent;
        btn.disabled = true; btn.textContent = texto; btn.style.opacity = '.7';
        let err = document.getElementById('arcaError');
        if (err) err.remove();
        try { return await tarea(); }
        catch (e) {
            err = nota('⚠️ ' + e.message, '#dc2626'); err.id = 'arcaError'; err.setAttribute('role', 'alert');
            btn.before(err);
        } finally { btn.disabled = false; btn.textContent = antes; btn.style.opacity = ''; }
    }

    // ── Facturar una orden ──
    async function abrirFacturar(r, conf) {
        const caja = ventana('🧾 Factura ARCA');
        caja.append(nota('Buscando…'));
        let d;
        try { d = await pedir('orden', { orden: r.id }); }
        catch (e) { caja.replaceChildren(nota('⚠️ ' + e.message, '#dc2626')); return; }
        if (d.falta) {
            showToast('Primero completá estos datos', '#f59e0b', 3500);
            return abrirPanel();
        }
        const vigente = d.comprobantes.find(c => !c.nota && !c.anulada && c.estado === 'ok');
        if (vigente) return mostrar(caja, vigente, r, conf);
        formulario(caja, d, r, conf);
    }

    function formulario(caja, d, r, conf) {
        const num = (x) => parseFloat(x) || 0;
        const total = Math.max(0, num(r.precio) - num(r.descuentoMonto) - num(r.descuentoEntregaMonto));
        const equipo = [r.equipo, r.marca, r.modelo].filter(Boolean).join(' ');
        const detalle = r.esVentaRapida ? (r.falla || 'Venta') : ('Reparación ' + equipo + (r.falla ? ' - ' + r.falla : '')).trim();
        const anuladas = d.comprobantes.filter(c => c.estado === 'ok');
        const btn = boton('🧾 HACER LA FACTURA', '#0f766e', () => {
            const importe = leerImporte(v('arcaImporte'));
            const cond = v('arcaCond');
            const doc = v('arcaDoc').replace(/\D/g, '');
            conEspera(btn, 'Pidiendo la factura a ARCA…', async () => {
                if (!(importe > 0)) throw new Error('Poné el importe.');
                if (cond !== '5' && doc.length !== 11) throw new Error('Poné el CUIT del cliente (11 números).');
                const res = await pedir('facturar', {
                    orden: r.id, importe: importe, condicion: Number(cond), documento: doc,
                    cliente: v('arcaCliente'), detalle: v('arcaDetalle'), venta: !!r.esVentaRapida
                });
                if (res.repetida) showToast('Esta orden ya tenía factura', '#f59e0b', 3500);
                await mostrar(caja, res.comprobante, r, conf);
                // Aviso cuando queda poco: a la quinta parte del plan y en las últimas tres.
                const q = res.cupo && res.cupo.tope >= 0 ? res.cupo.tope - res.cupo.usadas : -1;
                if (q >= 0 && (q <= 3 || q === Math.ceil(res.cupo.tope * 0.2))) showToast(q ? 'Te ' + (q === 1 ? 'queda 1 factura' : 'quedan ' + q + ' facturas') + ' este mes' : 'Era la última factura de este mes de tu plan', '#b45309', 4500);
            });
        }, 'arcaEmitir');
        caja.replaceChildren(...[
            avisoPrueba(d.ambiente),
            contador(d.cupo),
            campo('Importe total ($)', 'arcaImporte', { value: total ? String(total).replace('.', ',') : '', inputMode: 'decimal' }),
            campo('Qué se factura', 'arcaDetalle', { value: detalle, maxLength: 300 }),
            campo('Cliente', 'arcaCliente', { value: r.cliente || '', maxLength: 120 }),
            campo('El cliente es', 'arcaCond', {}, [5, 6, 1, 4].map(k => [k, COND_CLIENTE[k]])),
            campo('DNI o CUIT (opcional)', 'arcaDoc', { inputMode: 'numeric', maxLength: 13 }),
            btn,
            anuladas.length ? el('div', { style: 'margin-top:8px;' }, [nota('Comprobantes anteriores de esta orden:')].concat(anuladas.map(c =>
                boton(nombreTipo(c) + ' ' + numero(c), 'var(--gray-600)', () => mostrar(caja, c, r, conf))))) : null
        ].filter(Boolean));
        if (d.cupo && d.cupo.tope >= 0 && d.cupo.usadas >= d.cupo.tope) { btn.disabled = true; btn.style.opacity = '.45'; btn.style.cursor = 'not-allowed'; }
        document.getElementById('arcaCond').onchange = (e) => {
            document.querySelector('#arcaDocCaja label').textContent = e.target.value === '5' ? 'DNI o CUIT (opcional)' : 'CUIT del cliente';
        };
    }

    // Acepta 50000 / 50.000 / 50.000,50 / 50000.50
    function leerImporte(t) {
        t = t.replace(/[^\d.,]/g, '');
        if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
        else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
        return /^\d+(\.\d+)?$/.test(t) ? Math.round(parseFloat(t) * 100) / 100 : 0;
    }

    async function mostrar(caja, c, r, conf) {
        const blob = await armarPDF(c, conf);
        const archivo = (nombreTipo(c) + '-' + numero(c)).replace(/ /g, '-').replace(/É/g, 'E') + '.pdf';
        const bajar = () => {
            const url = URL.createObjectURL(blob);
            el('a', { href: url, download: archivo }).click();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
        };
        const btnAnular = boton('Anular esta factura', '#b91c1c', async () => {
            if (!await preguntar({ icono: '🧾', titulo: '¿Anular la ' + nombreTipo(c) + ' ' + numero(c) + '?', color: ROJO, si: 'Anular', puntos: [
                ['📝', 'Una factura no se borra: se hace una nota de crédito por el total, ' + plata(c.importe) + '.'],
                ['⚠️', 'Una vez hecha, no se puede deshacer.']
            ] })) return;
            conEspera(btnAnular, 'Pidiendo la nota de crédito…', async () => {
                const res = await pedir('anular', { id: c.id });
                showToast('Factura anulada ✅', '#059669');
                await mostrar(caja, res.comprobante, r, conf);
            });
        }, 'arcaAnular');
        caja.replaceChildren(...[
            avisoPrueba(c.ambiente),
            el('div', { id: 'arcaListo', style: 'background:#ecfdf5; border:1.5px solid #10b981; border-radius:10px; padding:11px; margin-bottom:12px; font-size:14px; line-height:1.5; color:#065f46;' }, [
                el('b', { textContent: '✅ ' + nombreTipo(c) + ' ' + numero(c) }), el('br'),
                plata(c.importe) + ' · ' + fecha(c.fecha), el('br'), 'CAE ' + c.cae
            ]),
            c.anulada ? nota('Esta factura está anulada con una nota de crédito.', '#b91c1c') : null,
            c.avisos ? nota('Aviso de ARCA: ' + c.avisos, '#92400e') : null,
            boton('👁️ Ver / Imprimir', 'var(--secondary)', () => abrirImpresionPDF(blob, numero(c)), 'arcaVer'),
            boton('📲 Mandar al cliente', 'var(--wapp)', async () => {
                const f = new File([blob], archivo, { type: 'application/pdf' });
                if (navigator.canShare && navigator.canShare({ files: [f] })) {
                    try { await navigator.share({ files: [f] }); } catch (e) { /* la persona canceló */ }
                    return;
                }
                bajar();
                showToast('Se descargó la factura: adjuntala en el chat del cliente', '#059669', 4000);
            }, 'arcaCompartir'),
            boton('⬇️ Descargar', 'var(--gray-600)', bajar, 'arcaBajar'),
            !c.nota && !c.anulada ? btnAnular : null
        ].filter(Boolean));
    }

    // ── PDF ──
    function datosQR(c) {
        const q = { ver: 1, fecha: c.fecha.slice(0, 4) + '-' + c.fecha.slice(4, 6) + '-' + c.fecha.slice(6, 8), cuit: Number(c.cuit), ptoVta: c.pto, tipoCmp: c.tipo, nroCmp: c.numero, importe: c.importe / 100, moneda: 'PES', ctz: 1 };
        if (c.doc_tipo !== 99) { q.tipoDocRec = c.doc_tipo; q.nroDocRec = Number(c.doc_nro); }
        q.tipoCodAut = 'E'; q.codAut = Number(c.cae);
        return 'https://www.arca.gob.ar/fe/qr/?p=' + btoa(JSON.stringify(q));
    }

    async function armarPDF(c, conf) {
        if (typeof window.jspdf === 'undefined') throw new Error('No se pudo armar el PDF. Revisá tu internet.');
        const qr = await _qrDataUrl(datosQR(c));
        const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
        const e = c.emisor, t = TIPOS[c.tipo], izq = 14, der = 196, medio = 105;
        const escribir = (s, x, y, tam, negrita, op) => { doc.setFont('helvetica', negrita ? 'bold' : 'normal'); doc.setFontSize(tam); doc.text(s, x, y, op || {}); };
        const par = (nombre, valor, x, y, ancho) => {
            escribir(nombre + ': ', x, y, 9, true);
            const w = doc.getTextWidth(nombre + ': ');
            doc.setFont('helvetica', 'normal');
            const l = doc.splitTextToSize(String(valor || '-'), ancho - w).slice(0, 2);
            doc.text(l, x + w, y);
            return y + 5 * l.length;
        };
        doc.setDrawColor(60); doc.setTextColor(20);
        doc.rect(izq, 14, der - izq, 46); doc.line(medio, 30, medio, 60);
        doc.setFillColor(255, 255, 255); doc.rect(medio - 8, 14, 16, 16, 'FD');
        escribir(t[1], medio, 23, 22, true, { align: 'center' });
        escribir('COD. ' + t[2], medio, 28, 7, true, { align: 'center' });

        escribir(doc.splitTextToSize((conf && conf.nombreTaller) || e.razon, 74).slice(0, 2), izq + 4, 22, 13, true);
        let y = par('Razón social', e.razon, izq + 4, 37, 82);
        y = par('Domicilio', e.domicilio, izq + 4, y, 82);
        par('Condición frente al IVA', COND_TALLER[e.condicion], izq + 4, y, 82);

        escribir(t[0], medio + 12, 22, t[0].length > 8 ? 13 : 16, true);
        escribir('ORIGINAL', der - 4, 22, 8, false, { align: 'right' });
        escribir('N° ' + numero(c), medio + 12, 29, 11, true);
        y = par('Fecha de emisión', fecha(c.fecha), medio + 4, 37, 82);
        y = par('CUIT', c.cuit, medio + 4, y, 82);
        y = par('Ingresos Brutos', e.iibb, medio + 4, y, 82);
        par('Inicio de actividades', e.inicio, medio + 4, y, 82);

        doc.rect(izq, 62, der - izq, 24);
        par('Cliente', c.cliente || 'Consumidor final', izq + 4, 69, 110);
        par('Condición frente al IVA', COND_CLIENTE[c.cond_iva], izq + 4, 80, 110);
        par(c.doc_tipo === 80 ? 'CUIT' : 'DNI', c.doc_tipo === 99 ? '-' : c.doc_nro, 140, 69, 52);
        par('Condición de venta', 'Contado', 140, 80, 52);
        if (c.concepto !== 1) par('Período facturado', fecha(c.fecha) + ' al ' + fecha(c.fecha) + '   Vencimiento de pago: ' + fecha(c.fecha), izq + 4, 92, 180);

        doc.setFillColor(235, 235, 235); doc.rect(izq, 97, der - izq, 8, 'FD');
        escribir('Cant.', izq + 4, 102.4, 9, true); escribir('Descripción', izq + 20, 102.4, 9, true);
        const discrimina = t[1] === 'A';
        escribir(discrimina ? 'Subtotal sin IVA' : 'Subtotal', der - 4, 102.4, 9, true, { align: 'right' });
        const lineas = doc.setFont('helvetica', 'normal').setFontSize(9.5).splitTextToSize(c.detalle, 112);
        doc.text('1', izq + 4, 112); doc.text(lineas, izq + 20, 112);
        doc.text(plata(discrimina ? c.neto : c.importe), der - 4, 112, { align: 'right' });

        y = Math.max(150, 118 + lineas.length * 5);
        doc.line(izq, y, der, y); y += 8;
        if (discrimina) {
            escribir('Importe neto gravado: ' + plata(c.neto), der - 4, y, 10, false, { align: 'right' }); y += 6;
            escribir('IVA 21%: ' + plata(c.iva), der - 4, y, 10, false, { align: 'right' }); y += 6;
        }
        escribir('Importe total: ' + plata(c.importe), der - 4, y, 13, true, { align: 'right' });
        if (t[1] === 'B') {
            escribir('Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)', izq + 4, y + 8, 8.5, true);
            escribir('IVA contenido: ' + plata(c.iva) + '    Otros impuestos nacionales indirectos: ' + plata(0), izq + 4, y + 13, 8.5);
        }

        if (qr) doc.addImage(qr, 'PNG', izq, 238, 34, 34);
        escribir('Comprobante autorizado', izq + 40, 250, 11, true);
        escribir('CAE N°: ' + c.cae, der - 4, 250, 10, true, { align: 'right' });
        escribir('Vencimiento del CAE: ' + fecha(c.cae_vto), der - 4, 256, 10, false, { align: 'right' });
        if (c.ambiente !== 'real') {
            doc.setTextColor(200, 30, 30);
            escribir('PRUEBA - SIN VALIDEZ FISCAL', medio, 135, 26, true, { align: 'center' });
            escribir('Comprobante de prueba: no es una factura.', izq + 40, 262, 10, true);
        }
        return doc.output('blob');
    }

    // ── Configuración: cada taller carga su certificado y sus datos ──
    const PASOS = {
        prueba: [
            'Entrá a WSASS en la página de ARCA y tocá "Nuevo Certificado".',
            'En el nombre simbólico escribí mitallerweb, pegá el pedido y tocá "Crear DN y Obtener Certificado".',
            'Copiá el certificado que aparece y pegalo acá abajo.',
            'En WSASS tocá "Crear autorización a servicio" y elegí mitallerweb, tu CUIT y el servicio wsfe.'
        ],
        real: [
            'En la página de ARCA abrí "Administración de Certificados Digitales". Si no la ves, agregala desde "Administrador de Relaciones".',
            'Tocá "Agregar alias", escribí mitallerweb y subí el archivo del pedido.',
            'Entrá en "Ver" al lado del alias, descargá el certificado y cargalo acá abajo.',
            'En "Administrador de Relaciones" tocá "Nueva Relación", elegí ARCA, WebServices, "Facturación Electrónica" y en representante elegí el certificado mitallerweb.',
            'En "Administración de puntos de venta y domicilios" creá un punto de venta para Web Services. El que usás en la página de ARCA no sirve.'
        ]
    };
    const titulo = (t) => el('p', { textContent: t, style: 'font-weight:800; font-size:14px; margin:16px 0 8px;' });

    async function abrirPanel() {
        const caja = ventana('🧾 Facturación ARCA', 460);
        caja.append(nota('Cargando…'));
        try { await recargar(caja); }
        catch (e) { caja.replaceChildren(nota('⚠️ ' + e.message, '#dc2626')); }
    }
    async function recargar(caja) {
        const [p, activa] = await Promise.all([pedir('panel', {}), db.ref(fbPathPerfil() + '/arca').once('value')]);
        pintarPanel(caja, p, activa.val() === true);
    }

    function pintarPanel(caja, p, activa) {
        const area = 'width:100%; height:110px; font-family:monospace; font-size:11px; margin-bottom:8px;';
        const btnPedido = boton(p.pedido ? 'Crear un pedido nuevo' : p.vence ? 'Cambiar el certificado' : '1. Crear el pedido de certificado', p.pedido || p.vence ? 'var(--gray-600)' : '#0f766e', async () => {
            if (p.pedido && !await preguntar({ icono: '📄', titulo: '¿Crear un pedido nuevo?', color: VERDE, si: 'Crear', puntos: [['⚠️', 'El pedido anterior deja de servir. Si ya lo subiste a ARCA, vas a tener que subir el nuevo.']] })) return;
            conEspera(btnPedido, 'Creando…', async () => { await pedir('pedido', { cuit: v('arcaMiCuit') }); await recargar(caja); });
        }, 'arcaPedido');
        const btnCert = boton('3. Guardar el certificado', '#0f766e', () => conEspera(btnCert, 'Guardando…', async () => {
            await pedir('certificado', { certificado: v('arcaCert') });
            showToast('Certificado guardado ✅', '#059669');
            await recargar(caja);
        }), 'arcaGuardarCert');
        const archivo = el('input', { id: 'arcaCertArchivo', type: 'file', ariaLabel: 'Cargar el archivo del certificado', style: 'width:100%; font-size:12px; margin-bottom:8px;' });
        archivo.onchange = async () => { if (archivo.files[0]) document.getElementById('arcaCert').value = await archivo.files[0].text(); };
        const btnDatos = boton('Guardar mis datos', '#0f766e', () => conEspera(btnDatos, 'Guardando…', async () => {
            const datos = {};
            ['pto', 'condicion', 'razon', 'domicilio', 'iibb', 'inicio'].forEach(k => { datos[k] = v('arcaT_' + k); });
            await pedir('datos', datos);
            // Desde acá le aparece el botón "Factura ARCA" junto al ticket.
            await activarArca(true);
            showToast('Datos guardados ✅', '#059669');
            await recargar(caja);
        }), 'arcaGuardarDatos');
        const btnProbar = boton('Probar la conexión (no emite nada)', 'var(--secondary)', () => conEspera(btnProbar, 'Probando…', async () => {
            const r = await pedir('probar', {});
            const ok = nota('✅ ARCA aceptó la conexión. Última factura de ese punto de venta: ' + r.ultima + '.', '#059669');
            ok.id = 'arcaError'; btnProbar.before(ok);
        }), 'arcaProbar');
        const btnActivar = boton(activa ? '⏸️ Desactivar la facturación' : '▶️ Activar la facturación', activa ? 'var(--gray-600)' : '#0f766e', () => conEspera(btnActivar, 'Guardando…', async () => {
            await activarArca(!activa);
            showToast(activa ? 'Facturación desactivada. Tus datos quedan guardados.' : 'Facturación activada ✅', '#059669', 3500);
            await recargar(caja);
        }), 'arcaActivar');
        const btnQuitar = boton('🗑️ Quitar mi CUIT y mis datos', '#b91c1c', async () => {
            if (!await preguntar({ icono: '🗑️', titulo: '¿Quitar tu CUIT y tus datos?', color: ROJO, si: 'Sí, quitar', puntos: [
                ['🔑', 'Se borran de la app tu CUIT, tu certificado y los datos de tu taller para facturar.'],
                ['🧾', 'Las facturas que ya hiciste siguen valiendo en ARCA, pero no vas a poder verlas ni anularlas desde la app.'],
                ['🔄', 'Para volver a facturar vas a tener que sacar otro certificado.']
            ] })) return;
            conEspera(btnQuitar, 'Quitando…', async () => {
                await pedir('quitar', {});
                await activarArca(false);
                await recargar(caja);
                preguntar({ icono: '✅', titulo: 'Listo, se quitó tu CUIT', color: VERDE, puntos: [
                    ['🔒', 'Ya no queda guardado tu certificado ni tus datos para facturar.'],
                    ['📋', 'Tus órdenes siguen como siempre, sin el botón "Factura ARCA".']
                ] });
            });
        }, 'arcaQuitar');
        const d = p.datos || {};
        const soloMono = p.ambiente === 'real';

        caja.replaceChildren(...[
            p.ambiente === 'real' ? nota('Las facturas salen con tu CUIT, valen y quedan registradas en ARCA.', '#b91c1c') : avisoPrueba('prueba'),
            el('a', { id: 'arcaGuia', href: 'guia-arca.html', target: '_blank', rel: 'noopener', textContent: '📖 Ver la guía paso a paso', style: 'display:block; text-align:center; padding:11px; margin-bottom:10px; border:1.5px solid #1d4ed8; border-radius:10px; color:#1d4ed8; background:#eff6ff; font-weight:800; font-size:14px; text-decoration:none;' }),
            soloMono ? nota('Por ahora es solo para monotributistas (factura C). Responsables inscriptos: próximamente.', '#92400e') : null,
            p.vence ? contador(p.cupo) : null,
            titulo('Tu certificado de ARCA'),
            p.vence ? nota('✅ Cargado. Vence el ' + new Date(p.vence).toLocaleDateString('es-AR') + '.', '#059669') : null,
            campo('Tu CUIT', 'arcaMiCuit', { value: p.cuit || '', inputMode: 'numeric', maxLength: 13 }),
            btnPedido,
            ...(p.pedido ? [
                nota('2. Llevá este pedido a la página de ARCA:'),
                el('ol', { style: 'font-size:13px; line-height:1.5; margin:0 0 10px; padding-left:20px; color:var(--gray-600);' }, PASOS[p.ambiente].map(t => el('li', { textContent: t }))),
                el('textarea', { id: 'arcaCsr', readOnly: true, value: p.pedido, ariaLabel: 'Pedido de certificado', style: area }),
                boton('📋 Copiar el pedido', 'var(--gray-600)', () => navigator.clipboard.writeText(p.pedido).then(() => showToast('Copiado ✅', '#059669'), () => document.getElementById('arcaCsr').select())),
                boton('⬇️ Descargar el pedido', 'var(--gray-600)', () => {
                    const url = URL.createObjectURL(new Blob([p.pedido], { type: 'application/pkcs10' }));
                    el('a', { href: url, download: 'mitallerweb.csr' }).click();
                    setTimeout(() => URL.revokeObjectURL(url), 30000);
                }, 'arcaBajarCsr'),
                el('textarea', { id: 'arcaCert', ariaLabel: 'Certificado', placeholder: 'Pegá acá el certificado (-----BEGIN CERTIFICATE-----…) o cargá el archivo', style: area }),
                archivo, btnCert
            ] : []),
            ...(p.vence ? [
                titulo('Datos de tu taller'),
                nota('Salen impresos en la factura.'),
                campo('Punto de venta', 'arcaT_pto', { inputMode: 'numeric', value: d.pto || '1' }),
                campo('Condición', 'arcaT_condicion', {}, [['monotributo', 'Monotributo (factura C)'], ['inscripto', 'Responsable inscripto (A o B)'], ['exento', 'Exento (factura C)']]),
                campo('Nombre o razón social', 'arcaT_razon', { maxLength: 120, value: d.razon || '' }),
                campo('Domicilio comercial', 'arcaT_domicilio', { maxLength: 160, value: d.domicilio || '' }),
                campo('Ingresos Brutos', 'arcaT_iibb', { maxLength: 30, value: d.iibb || '' }),
                campo('Inicio de actividades', 'arcaT_inicio', { placeholder: 'dd/mm/aaaa', maxLength: 10, value: d.inicio || '' }),
                btnDatos, p.datos ? btnProbar : null
            ] : []),
            ...(p.cargado || activa ? [
                titulo('Dejar de usarla'),
                nota('Desactivar esconde el botón de tus órdenes y guarda todo. Quitar borra tu CUIT y tu certificado.'),
                activa || p.datos ? btnActivar : null,
                p.cargado ? btnQuitar : null
            ] : [])
        ].filter(Boolean));
        if (p.vence && soloMono) document.querySelectorAll('#arcaT_condicion option').forEach(o => {
            if (o.value !== 'monotributo') { o.disabled = true; o.textContent += ' - próximamente'; }
        });
        if (p.vence && d.condicion) document.getElementById('arcaT_condicion').value = d.condicion;
    }

    window._abrirFacturar = abrirFacturar;
    window._abrirPanelArca = abrirPanel;
})();
