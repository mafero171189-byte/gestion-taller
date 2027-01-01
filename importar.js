// importar.js — Importar stock y clientes desde Excel o CSV.
// index.html lo carga recién cuando alguien toca "Importar" (abrirImportador).
// Usa las funciones y datos globales de index.html (db, fbPathStock, stockData…).
(function () {
    'use strict';

    const MAX_FILAS = 5000;
    const MAX_MB = 10;

    // SheetJS lee .xlsx, .xls, .ods y .csv. El hash asegura que el archivo sea el original.
    const LIB_URLS = [
        'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
        'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'
    ];
    const LIB_HASH = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';

    // Los sinónimos van en orden de preferencia: si hay "Celular" y "Teléfono", gana el primero.
    const TIPOS = {
        stock: {
            titulo: '📦 Importar stock',
            unidad: ['artículo', 'artículos'],
            campos: [
                { id: 'nombre', label: 'Artículo', obligatorio: true, sin: ['articulo', 'producto', 'repuesto', 'nombre', 'descripcion', 'detalle', 'item', 'nombre del articulo', 'nombre del producto', 'name', 'product'] },
                { id: 'codigo', label: 'Código de barras', sin: ['codigo de barras', 'cod barras', 'codigo barras', 'cod de barras', 'ean', 'barcode', 'codigo', 'cod', 'sku', 'codigo de producto', 'codigo del producto', 'codigo producto', 'codigo de articulo', 'codigo del articulo', 'codigo articulo'] },
                { id: 'cantidad', label: 'Cantidad', sin: ['cantidad', 'stock', 'stock actual', 'existencia', 'existencias', 'unidades', 'cant', 'und', 'disponible', 'inventario', 'cantidad und', 'quantity', 'qty'] },
                { id: 'costo', label: 'Costo', sin: ['costo', 'costo unitario', 'precio costo', 'precio de costo', 'precio compra', 'precio de compra', 'compra', 'cost'] },
                { id: 'precioVenta', label: 'Precio de venta', sin: ['precio venta', 'precio de venta', 'precio al publico', 'precio publico', 'pvp', 'venta', 'precio', 'precio unitario', 'precio lista', 'precio de lista', 'price'] },
                { id: 'stockMinimo', label: 'Stock mínimo', sin: ['stock minimo', 'cantidad minima', 'minimo', 'stock min', 'min'] }
            ],
            ejemplo: [
                ['Artículo', 'Código de barras', 'Cantidad', 'Costo', 'Precio de venta', 'Stock mínimo'],
                ['Módulo Samsung A10', '7798010922148', 5, 15000, 28000, 2],
                ['Batería iPhone 11', '', 3, 12000, 25000, 1]
            ]
        },
        clientes: {
            titulo: '👤 Importar clientes',
            unidad: ['cliente', 'clientes'],
            campos: [
                { id: 'nombre', label: 'Nombre', obligatorio: true, sin: ['nombre y apellido', 'nombre completo', 'cliente', 'nombre', 'razon social', 'nombre del cliente', 'contacto', 'first name', 'given name', 'name'] },
                { id: 'apellido', label: 'Apellido (si va aparte)', sin: ['apellido', 'apellidos', 'last name', 'family name'] },
                { id: 'tel', label: 'WhatsApp', sin: ['whatsapp', 'celular', 'movil', 'cel', 'telefono', 'tel', 'wsp', 'telefono celular', 'numero de telefono', 'numero', 'phone 1 value', 'phone', 'mobile'] }
            ],
            ejemplo: [
                ['Nombre', 'WhatsApp'],
                ['Juan Pérez', ''],
                ['María Gómez', '']
            ]
        }
    };

    // Estado de la importación abierta (una sola a la vez)
    let E = null;

    // ── LECTURA DEL ARCHIVO ─────────────────────────────────────────────────
    // Corre en un Worker: un archivo pesado o dañado no congela ni afecta la app.
    function codigoWorker() {
        self.onmessage = function (ev) {
            const X = self.XLSX, d = ev.data;
            try {
                if (d.plantilla) {
                    const h = X.utils.aoa_to_sheet(d.plantilla);
                    h['!cols'] = d.plantilla[0].map(function (t) { return { wch: Math.max(16, t.length + 4) }; });
                    const l = X.utils.book_new();
                    X.utils.book_append_sheet(l, h, 'Datos');
                    self.postMessage({ archivo: X.write(l, { type: 'array', bookType: 'xlsx' }) });
                    return;
                }
                // raw: los números de un CSV quedan como texto, porque "1.500" acá es mil quinientos
                const libro = X.read(d.texto !== undefined ? d.texto : d.datos,
                    { type: d.texto !== undefined ? 'string' : 'array', raw: true, cellHTML: false, cellFormula: false });
                const hojas = libro.SheetNames.map(function (nombre) {
                    const ws = libro.Sheets[nombre] || {}, filas = [];
                    Object.keys(ws).forEach(function (ref) {
                        if (ref[0] === '!') return;
                        const c = ws[ref];
                        if (!c || c.v === undefined || c.v === null || c.t === 'e' || c.t === 'b' || c.t === 'z') return;
                        const p = X.utils.decode_cell(ref);
                        if (p.c > 59) return;
                        const v = c.t === 'n' ? { n: c.v, w: c.w || '' } : String(c.v);
                        if (typeof v === 'string' && !v.trim()) return;
                        (filas[p.r] || (filas[p.r] = [])) [p.c] = v;
                    });
                    const llenas = [];
                    filas.forEach(function (f, i) { llenas.push({ nro: i + 1, celdas: f }); });
                    return { nombre: nombre, filas: llenas };
                }).filter(function (h) { return h.filas.length > 0; });
                self.postMessage({ hojas: hojas });
            } catch (e) {
                self.postMessage({ error: String((e && e.message) || e) });
            }
        };
    }

    let _workerUrl = null;
    function obtenerWorkerUrl() {
        if (_workerUrl) return _workerUrl;
        const bajar = i => fetch(LIB_URLS[i], { integrity: LIB_HASH })
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
            .catch(e => { if (i + 1 < LIB_URLS.length) return bajar(i + 1); throw e; });
        _workerUrl = bajar(0).then(lib => URL.createObjectURL(
            new Blob([lib, '\n;(', codigoWorker.toString(), ')();'], { type: 'text/javascript' })
        )).catch(() => {
            _workerUrl = null;
            throw new Error('No se pudo cargar el lector de Excel. Revisá tu internet y probá de nuevo.');
        });
        return _workerUrl;
    }

    function pedirAlWorker(mensaje) {
        return obtenerWorkerUrl().then(url => new Promise((resolve, reject) => {
            const w = new Worker(url);
            const fin = (fn, v) => { clearTimeout(t); w.terminate(); fn(v); };
            const noSeLee = 'No se pudo leer el archivo. Abrilo en Excel, guardalo como .xlsx y probá de nuevo.';
            const t = setTimeout(() => fin(reject, new Error('El archivo tardó demasiado en abrirse. Dividilo en partes más chicas.')), 45000);
            w.onmessage = e => e.data.error
                ? fin(reject, new Error(/password/i.test(e.data.error) ? 'El archivo tiene contraseña. Guardalo sin contraseña y probá de nuevo.' : noSeLee))
                : fin(resolve, e.data);
            w.onerror = () => fin(reject, new Error(noSeLee));
            w.postMessage(mensaje);
        }));
    }

    function leerArchivo(archivo) {
        if (archivo.size > MAX_MB * 1024 * 1024) return Promise.reject(new Error('El archivo pesa más de ' + MAX_MB + ' MB. Dividilo en partes más chicas.'));
        return archivo.arrayBuffer().then(buf => {
            const b = new Uint8Array(buf);
            const esExcel = (b[0] === 0x50 && b[1] === 0x4B) || (b[0] === 0xD0 && b[1] === 0xCF);
            if (esExcel) return pedirAlWorker({ datos: b });
            // CSV (o HTML con extensión .xls): Excel en español suele guardar en Windows-1252
            let texto;
            if (b[0] === 0xFF && b[1] === 0xFE) texto = new TextDecoder('utf-16le').decode(b);
            else {
                try { texto = new TextDecoder('utf-8', { fatal: true }).decode(b); }
                catch (e) { texto = new TextDecoder('windows-1252').decode(b); }
            }
            if (!texto.trim() || texto.indexOf('\u0000') !== -1) throw new Error('El archivo está vacío o no es una planilla.');
            return pedirAlWorker({ texto: texto });
        });
    }

    // ── VALORES DE LAS CELDAS ───────────────────────────────────────────────
    const DANADO = /^\d+([.,]\d+)?E\+\d+$/i; // "7,79E+12": Excel perdió los dígitos al guardar el CSV

    function aTexto(c) {
        if (c === undefined || c === null) return '';
        return (typeof c === 'object' ? String(c.n) : c).replace(/[\u0000-\u001f\u007f\u00a0\s]+/g, ' ').trim();
    }
    function aCodigo(c) {
        // Un código guardado como número puede mostrar ceros adelante: vale lo que se ve
        if (c && typeof c === 'object' && /^\d+$/.test(c.w)) return c.w;
        return aTexto(c);
    }
    // null = no es un número
    function aNumero(c) {
        if (c && typeof c === 'object') return Math.round(c.n * 100) / 100;
        const m = aTexto(c).match(/^[^\d-]*(-?)\s*(\d[\d.,\s]*)\D*$/);
        if (!m) return null;
        const n = parseMoney(m[2].replace(/\s/g, '').replace(/[.,]+$/, ''));
        return m[1] ? -n : n;
    }

    // ── COLUMNAS ────────────────────────────────────────────────────────────
    const limpiarTitulo = s => normalizarBusqueda(s).replace(/[^a-z0-9ñ]+/g, ' ').trim();

    function puntaje(titulo, campo) {
        const i = campo.sin.indexOf(titulo);
        if (i !== -1) return 200 - i;
        let mejor = 0;
        campo.sin.forEach(s => { if ((' ' + titulo + ' ').includes(' ' + s + ' ')) mejor = Math.max(mejor, s.length); });
        return mejor;
    }

    function detectarColumnas(celdas, campos) {
        const pares = [];
        (celdas || []).forEach((c, col) => {
            if (typeof c !== 'string' || c.length > 40) return;
            const t = limpiarTitulo(c);
            if (t) campos.forEach(f => { const p = puntaje(t, f); if (p) pares.push({ f: f.id, col, p }); });
        });
        pares.sort((a, b) => b.p - a.p);
        const mapa = {}, usadas = new Set();
        let exactas = 0;
        pares.forEach(x => {
            if (mapa[x.f] !== undefined || usadas.has(x.col)) return;
            mapa[x.f] = x.col; usadas.add(x.col);
            if (x.p > 100) exactas++;
        });
        return { mapa, exactas, total: Object.keys(mapa).length };
    }

    function elegirHoja(i) {
        const filas = E.hojas[i].filas, campos = TIPOS[E.tipo].campos;
        let mejor = null;
        filas.slice(0, 15).forEach((f, pos) => {
            const d = detectarColumnas(f.celdas, campos);
            if (d.exactas > 0 && (!mejor || d.total > mejor.total)) mejor = { ...d, pos };
        });
        E.hoja = i;
        E.filaTitulos = mejor ? mejor.pos : -1;
        E.mapa = mejor ? mejor.mapa : {};
        E.datos = filas.slice(E.filaTitulos + 1);
        const titulos = mejor ? filas[mejor.pos].celdas : [];
        let ancho = 0;
        filas.forEach(f => { ancho = Math.max(ancho, f.celdas.length); });
        E.columnas = [];
        for (let c = 0; c < ancho; c++) {
            const ej = E.datos.find(f => f.celdas[c] !== undefined);
            const titulo = aTexto(titulos[c]);
            if (!titulo && !ej) continue;
            const letra = c < 26 ? String.fromCharCode(65 + c) : 'A' + String.fromCharCode(39 + c);
            E.columnas.push({ col: c, texto: titulo || ('Columna ' + letra + ' (' + aTexto(ej.celdas[c]).slice(0, 25) + ')') });
        }
        return mejor ? mejor.total : 0;
    }

    // ── COMPARAR CON LO QUE YA HAY ──────────────────────────────────────────
    const clave = s => normalizarBusqueda(s).replace(/\s+/g, ' ').trim();

    // Mismo artículo: mismo código. Si a alguno le falta el código, mismo nombre.
    function registroDeStock() {
        const codigos = new Set(), nombres = new Set(), sinCodigo = new Set();
        return {
            tiene: a => {
                const n = clave(a.nombre), c = clave(a.codigo);
                return c ? (codigos.has(c) || sinCodigo.has(n)) : nombres.has(n);
            },
            sumar: a => {
                const n = clave(a.nombre), c = clave(a.codigo);
                nombres.add(n);
                if (c) codigos.add(c); else sinCodigo.add(n);
            }
        };
    }
    // Mismo cliente: mismo nombre y mismo teléfono (los últimos 8 dígitos). Sin teléfono, mismo nombre.
    function registroDeClientes() {
        const vistos = new Map();
        const cola = t => String(t || '').replace(/\D/g, '').slice(-8);
        return {
            tiene: c => {
                const tels = vistos.get(clave(c.nombre));
                return !!tels && (!cola(c.tel) || tels.has(cola(c.tel)));
            },
            sumar: c => {
                const n = clave(c.nombre);
                if (!vistos.has(n)) vistos.set(n, new Set());
                if (cola(c.tel)) vistos.get(n).add(cola(c.tel));
            }
        };
    }

    function cargarExistentes(tipo) {
        const ruta = tipo === 'stock' ? fbPathStock() : fbPathIndice();
        return db.ref(ruta).once('value').then(snap => {
            const items = Object.values(snap.val() || {}).filter(x => x && typeof x === 'object');
            if (tipo === 'stock') return items;
            return items.map(x => ({ nombre: x.cliente, tel: x.tel }))
                .concat(registros.filter(r => !r.esVentaRapida).map(r => ({ nombre: r.cliente, tel: r.tel })))
                .filter(x => x.nombre);
        });
    }

    // ── ANALIZAR LAS FILAS ──────────────────────────────────────────────────
    function leerFilaStock(celda, avisos) {
        const nombre = aTexto(celda('nombre'));
        if (!nombre) return { error: 'falta el nombre' };
        if (nombre.length > 200) return { error: 'el nombre es demasiado largo' };
        let codigo = aCodigo(celda('codigo'));
        if (DANADO.test(codigo) || codigo.length > 60) { avisos.push('el código de barras no se pudo leer y queda vacío'); codigo = ''; }
        const numero = (id, texto) => {
            if (!aTexto(celda(id))) return 0;
            const n = aNumero(celda(id));
            if (n === null) { avisos.push(texto + ' "' + aTexto(celda(id)).slice(0, 20) + '" no es un número y queda en 0'); return 0; }
            return n;
        };
        const dato = {
            nombre, codigo,
            cantidad: numero('cantidad', 'la cantidad'),
            costo: numero('costo', 'el costo'),
            precioVenta: numero('precioVenta', 'el precio'),
            stockMinimo: numero('stockMinimo', 'el stock mínimo')
        };
        if (dato.cantidad < 0 || dato.costo < 0 || dato.precioVenta < 0 || dato.stockMinimo < 0) return { error: 'tiene números negativos' };
        if (!Number.isInteger(dato.cantidad) || !Number.isInteger(dato.stockMinimo)) return { error: 'la cantidad tiene decimales' };
        return { dato };
    }

    function leerFilaCliente(celda, avisos) {
        const nombre = [aTexto(celda('nombre')), aTexto(celda('apellido'))].filter(Boolean).join(' ');
        if (!nombre) return { error: 'falta el nombre' };
        if (nombre.length > 120) return { error: 'el nombre es demasiado largo' };
        const crudo = aCodigo(celda('tel'));
        let tel = '';
        if (crudo) {
            const digitos = crudo.replace(/\D/g, '').length;
            if (DANADO.test(crudo) || digitos < 6 || digitos > 15) {
                avisos.push('el teléfono "' + crudo.slice(0, 25) + '" no se entiende y queda vacío');
            } else {
                tel = crudo;
                if (!verTelefono(tel).valido) avisos.push('revisá el teléfono "' + tel + '" de ' + nombre);
            }
        }
        return { dato: { nombre, tel } };
    }

    // El teléfono se guarda como está escrito: la app le agrega el código de país
    // al mandar el WhatsApp. Acá solo se muestra cómo va a quedar.
    function verTelefono(tel) {
        if (typeof window.normalizarWhatsApp !== 'function') return { texto: tel, valido: true };
        const r = window.normalizarWhatsApp(tel, window._paisActual);
        return { texto: r.valido ? '+' + r.numero : tel, valido: r.valido };
    }

    function analizar() {
        const existentes = E.tipo === 'stock' ? registroDeStock() : registroDeClientes();
        const enArchivo = E.tipo === 'stock' ? registroDeStock() : registroDeClientes();
        E.existentes.forEach(existentes.sumar);
        const r = { nuevos: [], yaEstan: 0, repetidos: [], errores: [], avisos: [] };
        E.datos.forEach(f => {
            const celda = id => E.mapa[id] === undefined ? undefined : f.celdas[E.mapa[id]];
            if (TIPOS[E.tipo].campos.every(c => !aTexto(celda(c.id)))) return;
            const avisos = [];
            const x = E.tipo === 'stock' ? leerFilaStock(celda, avisos) : leerFilaCliente(celda, avisos);
            if (x.error) { r.errores.push('Fila ' + f.nro + ': ' + x.error); return; }
            if (existentes.tiene(x.dato)) { r.yaEstan++; return; }
            if (enArchivo.tiene(x.dato)) { r.repetidos.push('Fila ' + f.nro + ': ' + x.dato.nombre); return; }
            enArchivo.sumar(x.dato);
            r.nuevos.push(x.dato);
            avisos.forEach(a => r.avisos.push('Fila ' + f.nro + ': ' + a));
        });
        // Con tope de artículos en el plan, entran los primeros hasta completarlo.
        const lugar = E.tipo === 'stock' ? Math.max(0, _maxArticulosStock() - E.existentes.length) : Infinity;
        r.sinLugar = Math.max(0, r.nuevos.length - lugar);
        if (r.sinLugar) r.nuevos = r.nuevos.slice(0, lugar);
        E.resultado = r;
    }

    // ── PANTALLAS ───────────────────────────────────────────────────────────
    const h = s => escaparHTML(String(s));
    const contar = n => n + ' ' + TIPOS[E.tipo].unidad[n === 1 ? 0 : 1];
    const caja = () => document.getElementById('importarCaja');
    const alTocar = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };

    function pintar(cuerpo) {
        caja().innerHTML = '<div class="imp-cab"><b>' + TIPOS[E.tipo].titulo + '</b><button type="button" id="impCerrar" aria-label="Cerrar">✕</button></div>' + cuerpo;
        alTocar('impCerrar', cerrar);
    }

    function crearModal() {
        if (document.getElementById('importarModal')) return;
        const st = document.createElement('style');
        st.textContent = `
            #importarModal .modal-box { width:min(560px,94vw); max-width:94vw; max-height:90vh; overflow-y:auto; text-align:left; padding:20px; box-sizing:border-box; color:var(--gray-900); }
            #importarModal .imp-cab { display:flex; justify-content:space-between; align-items:center; font-size:18px; margin-bottom:12px; }
            #importarModal .imp-cab button { width:auto; margin:0; padding:4px 10px; border:none; background:none; font-size:18px; cursor:pointer; color:var(--gray-600); }
            #importarModal p { font-size:14px; line-height:1.5; margin:0 0 12px; color:var(--gray-600); }
            #importarModal .imp-btn { display:block; width:100%; margin:8px 0 0; padding:13px; border-radius:8px; border:none; font-size:14px; font-weight:800; cursor:pointer; box-sizing:border-box; text-align:center; }
            #importarModal .imp-si { background:var(--secondary); color:white; }
            #importarModal .imp-no { background:var(--gray-100); color:var(--gray-600); }
            #importarModal .imp-btn:disabled { opacity:.5; cursor:not-allowed; }
            #importarModal .imp-col { display:flex; align-items:center; gap:10px; margin-bottom:6px; font-size:13px; }
            #importarModal .imp-col label { flex:0 0 38%; margin:0; }
            #importarModal .imp-col select { flex:1; min-width:0; margin:0; padding:8px; }
            #importarModal .imp-res { font-size:14px; margin:12px 0; line-height:1.7; }
            #importarModal details { font-size:12.5px; color:var(--gray-600); margin:2px 0 6px; }
            #importarModal summary { cursor:pointer; }
            #importarModal .imp-tabla { overflow-x:auto; margin:10px 0; }
            #importarModal table { width:100%; min-width:0; font-size:12.5px; border-collapse:collapse; }
            #importarModal th, #importarModal td { padding:6px 8px; text-align:left; border-bottom:1px solid var(--gray-200); }
            #importarModal .imp-error { color:var(--danger); font-weight:700; }
            body.dark-mode #importarModal .modal-box { background:var(--gray-900); color:var(--gray-100); }
            body.dark-mode #importarModal p, body.dark-mode #importarModal details { color:var(--gray-300); }`;
        document.head.appendChild(st);
        const m = document.createElement('div');
        m.id = 'importarModal';
        m.className = 'modal-overlay';
        m.style.zIndex = '5600';
        m.innerHTML = '<div class="modal-box" id="importarCaja" role="dialog" aria-modal="true"></div>';
        document.body.appendChild(m);
    }

    function cerrar() {
        if (E && E.guardando) return;
        document.getElementById('importarModal').style.display = 'none';
        E = null;
    }

    function pantallaInicio(error) {
        const deStock = E.tipo === 'stock';
        pintar(
            '<p>Elegí tu archivo de Excel o CSV. ' + (deStock
                ? 'Alcanza con una columna con el nombre del artículo. También podés traer código, cantidad, costo y precio.'
                : 'Alcanza con una columna con el nombre. También podés traer el WhatsApp. Después te aparecen al escribir el nombre en una orden nueva.') +
            '</p><p><b>Lo que ya tenés cargado no se toca.</b> Antes de guardar vas a ver qué se va a sumar.</p>' +
            (error ? '<p class="imp-error" role="alert">' + h(error) + '</p>' : '') +
            '<input type="file" id="impArchivo" accept=".xlsx,.xls,.csv,.ods" style="display:none;">' +
            '<button type="button" class="imp-btn imp-si" id="impElegir">📂 ELEGIR ARCHIVO</button>' +
            '<button type="button" class="imp-btn imp-no" id="impPlantilla">Descargar planilla de ejemplo</button>');
        const input = document.getElementById('impArchivo');
        alTocar('impElegir', () => input.click());
        input.addEventListener('change', () => { if (input.files[0]) procesar(input.files[0]); });
        alTocar('impPlantilla', bajarPlantilla);
    }

    function bajarPlantilla() {
        const btn = document.getElementById('impPlantilla'), tipo = E.tipo;
        btn.disabled = true;
        pedirAlWorker({ plantilla: TIPOS[tipo].ejemplo }).then(r => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([r.archivo], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
            a.download = 'Ejemplo_' + tipo + '.xlsx';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }).catch(e => showToast(e.message, '#dc2626', 4000)).then(() => { btn.disabled = false; });
    }

    // Sin conexión, Firebase deja la lectura esperando para siempre: mejor avisar.
    function hayConexion() {
        return new Promise(resolve => {
            const ref = db.ref('.info/connected');
            const fin = v => { clearTimeout(t); ref.off('value', cb); resolve(v); };
            const t = setTimeout(() => fin(false), 6000);
            const cb = s => { if (s.val() === true) setTimeout(() => fin(true), 0); };
            ref.on('value', cb);
        });
    }

    function procesar(archivo) {
        const yo = E;
        pintar('<p>⏳ Leyendo ' + h(archivo.name) + '…</p>');
        Promise.all([
            leerArchivo(archivo),
            hayConexion().then(si => {
                if (!si) throw new Error('No hay conexión a internet. Probá de nuevo cuando vuelva.');
                return cargarExistentes(yo.tipo);
            })
        ]).then(([libro, existentes]) => {
            if (E !== yo) return; // se cerró mientras leía
            if (!libro.hojas.length) throw new Error('El archivo está vacío.');
            E.hojas = libro.hojas;
            E.existentes = existentes;
            // Arranca en la hoja que tenga más columnas reconocidas
            let mejor = 0, max = -1;
            E.hojas.forEach((x, i) => { const n = elegirHoja(i); if (n > max) { max = n; mejor = i; } });
            elegirHoja(mejor);
            pantallaRevision();
        }).catch(e => {
            if (E !== yo) return;
            pantallaInicio(e.code ? mensajeFirebaseAmigable(e) : e.message);
        });
    }

    function lista(titulo, items) {
        if (!items.length) return '';
        return '<details><summary>' + titulo + '</summary>' + items.slice(0, 50).map(h).join('<br>') +
            (items.length > 50 ? '<br>… y ' + (items.length - 50) + ' más' : '') + '</details>';
    }

    function pantallaRevision() {
        const campos = TIPOS[E.tipo].campos;
        const opciones = sel => '<option value="">No importar</option>' + E.columnas.map(c =>
            '<option value="' + c.col + '"' + (c.col === sel ? ' selected' : '') + '>' + h(c.texto) + '</option>').join('');
        const sinNombre = E.mapa.nombre === undefined;
        const muchas = E.datos.length > MAX_FILAS;
        let html = '';
        if (E.hojas.length > 1) {
            html += '<div class="imp-col"><label for="impHoja"><b>Hoja del Excel</b></label><select id="impHoja">' +
                E.hojas.map((x, i) => '<option value="' + i + '"' + (i === E.hoja ? ' selected' : '') + '>' + h(x.nombre) + '</option>').join('') + '</select></div>';
        }
        html += '<p style="margin-bottom:8px;">Revisá de qué columna sale cada dato:</p>' + campos.map(c =>
            '<div class="imp-col"><label for="impC_' + c.id + '">' + c.label + (c.obligatorio ? ' *' : '') + '</label><select id="impC_' + c.id + '">' + opciones(E.mapa[c.id]) + '</select></div>').join('');

        let nuevos = 0;
        if (muchas) {
            html += '<p class="imp-error" role="alert">La hoja tiene ' + E.datos.length + ' filas y el máximo es ' + MAX_FILAS + ' por vez. Dividila en varios archivos.</p>';
        } else if (sinNombre) {
            html += '<p class="imp-error" role="alert">Elegí qué columna tiene el nombre para seguir.</p>';
        } else {
            analizar();
            const r = E.resultado, usados = campos.filter(c => E.mapa[c.id] !== undefined && c.id !== 'apellido');
            nuevos = r.nuevos.length;
            html += '<div class="imp-res" id="impResumen">✅ <b>' + contar(nuevos) + '</b> para sumar' +
                (r.yaEstan ? '<br>⏭️ ' + r.yaEstan + ' ya ' + (r.yaEstan === 1 ? 'está cargado' : 'están cargados') + ' y no se ' + (r.yaEstan === 1 ? 'toca' : 'tocan') : '') + '</div>' +
                (r.sinLugar ? '<p class="imp-error" role="alert">' + contar(r.sinLugar) + ' no ' + (r.sinLugar === 1 ? 'entra' : 'entran') + ': tu plan permite ' + contar(_maxArticulosStock()) + ' en el stock y ya tenés ' + E.existentes.length + '.' +
                    (nuevos ? ' Se ' + (nuevos === 1 ? 'suma el primero' : 'suman los primeros ' + nuevos) + ' del archivo.' : '') + '</p>' : '') +
                lista('🔁 Repetidos en el archivo, entra el primero: ' + r.repetidos.length, r.repetidos) +
                lista('⚠️ Filas que no se pueden importar: ' + r.errores.length, r.errores) +
                lista('ℹ️ Datos para revisar: ' + r.avisos.length, r.avisos);
            if (nuevos) {
                const mostrar = (d, id) => d[id] === '' ? '—'
                    : id === 'costo' || id === 'precioVenta' ? fmt.format(d[id])
                    : id === 'tel' ? verTelefono(d.tel).texto : d[id];
                html += '<div class="imp-tabla"><table><thead><tr>' + usados.map(c => '<th>' + c.label + '</th>').join('') + '</tr></thead><tbody>' +
                    r.nuevos.slice(0, 5).map(d => '<tr>' + usados.map(c => '<td>' + h(mostrar(d, c.id)) + '</td>').join('') + '</tr>').join('') +
                    '</tbody></table></div>' + (nuevos > 5 ? '<p style="font-size:12px;">Se muestran los primeros 5.</p>' : '');
            }
        }
        html += '<button type="button" class="imp-btn imp-si" id="impGuardar"' + (nuevos ? '' : ' disabled') + '>' + (nuevos ? 'IMPORTAR ' + contar(nuevos).toUpperCase() : 'NADA PARA IMPORTAR') + '</button>' +
            '<button type="button" class="imp-btn imp-no" id="impOtro">Elegir otro archivo</button>';
        pintar(html);

        const hoja = document.getElementById('impHoja');
        if (hoja) hoja.addEventListener('change', () => { elegirHoja(Number(hoja.value)); pantallaRevision(); });
        campos.forEach(c => {
            const s = document.getElementById('impC_' + c.id);
            s.addEventListener('change', () => {
                if (s.value === '') delete E.mapa[c.id]; else E.mapa[c.id] = Number(s.value);
                pantallaRevision();
                document.getElementById('impC_' + c.id).focus();
            });
        });
        alTocar('impGuardar', guardar);
        alTocar('impOtro', () => pantallaInicio());
    }

    // ── GUARDAR ─────────────────────────────────────────────────────────────
    // Una sola escritura: se guarda todo o no se guarda nada.
    function escribir(cambios) {
        if (E.tipo === 'clientes') cambios[fbPathPerfil() + '/clientesImportados'] = Date.now();
        let t;
        const demora = new Promise((_, rej) => { t = setTimeout(() => rej({ demora: true }), 40000); });
        return Promise.race([db.ref().update(cambios), demora]).finally(() => clearTimeout(t));
    }

    function refrescar() {
        if (E.tipo === 'stock') {
            if (typeof window.cargarStockData === 'function') window.cargarStockData();
        } else {
            _invalidarCacheIndiceClientes();
            _marcaClientesImportados = null;
            _indiceBusquedaCache = null;
        }
    }

    function falla(e, volver) {
        E.guardando = false;
        refrescar();
        if (e && e.demora) {
            pintar('<p class="imp-error" role="alert">La conexión está muy lenta y todavía no se pudo confirmar.</p><p>Dejá la app abierta: se termina de guardar sola cuando vuelva internet. Antes de importar de nuevo, fijate si ya aparece cargado.</p><button type="button" class="imp-btn imp-no" id="impListo">CERRAR</button>');
            alTocar('impListo', cerrar);
            return;
        }
        volver();
        showToast(mensajeFirebaseAmigable(e), '#dc2626', 4000);
    }

    function guardar() {
        if (E.guardando) return;
        if (E.usuario !== currentUser) { cerrar(); return; }
        const esStock = E.tipo === 'stock', ruta = esStock ? fbPathStock() : fbPathIndice();
        const cambios = {}, rutas = [], fecha = new Date().toLocaleDateString('es-AR');
        E.resultado.nuevos.forEach(d => {
            const r = ruta + '/' + (esStock ? '' : 'cli_') + db.ref(ruta).push().key;
            rutas.push(r);
            // Los clientes van en el índice que ya usa el buscador de la orden nueva
            cambios[r] = esStock ? d : { cliente: d.nombre.toLowerCase(), nombre: d.nombre, tel: d.tel, archivado: false, importado: true, fecha };
        });
        E.guardando = true;
        pintar('<p>⏳ Guardando ' + contar(rutas.length) + '… No cierres la app.</p>');
        escribir(cambios).then(() => {
            E.guardando = false;
            refrescar();
            pantallaFinal(rutas);
        }).catch(e => falla(e, pantallaRevision));
    }

    function pantallaFinal(rutas) {
        pintar('<p style="font-size:16px;" role="status">✅ <b>Listo, se importaron ' + contar(rutas.length) + '.</b></p>' +
            (E.tipo === 'clientes' ? '<p>Cuando cargues una orden, escribí las primeras letras del nombre y elegilo de la lista.</p>' : '') +
            '<button type="button" class="imp-btn imp-si" id="impListo">LISTO</button>' +
            '<button type="button" class="imp-btn imp-no" id="impDeshacer">Me equivoqué, deshacer</button>');
        alTocar('impListo', cerrar);
        alTocar('impDeshacer', () => {
            const cambios = {}, cuantos = contar(rutas.length);
            rutas.forEach(r => { cambios[r] = null; });
            E.guardando = true;
            pintar('<p>⏳ Deshaciendo…</p>');
            escribir(cambios).then(() => {
                E.guardando = false;
                refrescar();
                showToast('Se quitaron ' + cuantos, '#059669', 3000);
                pantallaInicio();
            }).catch(e => falla(e, () => pantallaFinal(rutas)));
        });
    }

    window._abrirImportador = function (tipo) {
        if (isClientMode || !currentUser || !TIPOS[tipo]) return;
        crearModal();
        E = { tipo, usuario: currentUser, guardando: false };
        pantallaInicio();
        document.getElementById('importarModal').style.display = 'flex';
    };
})();
