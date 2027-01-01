// Demo de Mi Taller Web: este script corre ANTES que toda la app.
// build.js arma demo.html con el index.html real y reemplaza Firebase por la base
// de mentira de acá abajo. La demo NO se conecta a Firebase ni a ningún servidor:
// los datos son inventados y viven en la pestaña (sessionStorage) hasta que se cierra.
(function () {
    'use strict';
    var USUARIO = 'demo';
    var CLAVE_DB = 'mtw_demo_db';
    var qs = new URLSearchParams(location.search);
    var esVistaCliente = !!((qs.get('id') || qs.get('presid')) && qs.get('u'));

    // ── Memoria propia ──────────────────────────────────────────────────
    // La demo comparte dominio con la app real: sin esto pisaría la sesión y el
    // caché de un taller que ya usa el sistema en este mismo navegador.
    var sesionReal = null;
    try { sesionReal = window.sessionStorage; } catch (e) {}
    function memoria(inicial) {
        var m = new Map(Object.entries(inicial || {}));
        return {
            getItem: function (k) { k = String(k); return m.has(k) ? m.get(k) : null; },
            setItem: function (k, v) { m.set(String(k), String(v)); },
            removeItem: function (k) { m.delete(String(k)); },
            clear: function () { m.clear(); },
            key: function (i) { return Array.from(m.keys())[i] || null; },
            get length() { return m.size; }
        };
    }
    var local = memoria(esVistaCliente ? {} : { st_login_wa: USUARIO, st_session_recordada: '1' });
    var sesion = memoria({ st_landing_skipped: 'true' });
    try {
        Object.defineProperty(window, 'localStorage', { configurable: true, value: local });
        Object.defineProperty(window, 'sessionStorage', { configurable: true, value: sesion });
    } catch (e) {}
    if (window.localStorage !== local || window.sessionStorage !== sesion) {
        // Navegador que no deja aislar la memoria: mejor no mostrar la demo que tocar datos reales.
        location.replace('/');
        throw new Error('Demo no disponible en este navegador');
    }
    function leerGuardado(k) { try { return sesionReal.getItem(k); } catch (e) { return null; } }
    function guardar(k, v) { try { sesionReal.setItem(k, v); } catch (e) {} }

    // ── País: la demo muestra la moneda de quien la mira ────────────────
    // "tasa" es solo para que los precios inventados se vean creíbles.
    var TASAS = { AR: 1450, MX: 18, CO: 4000, CL: 950, UY: 40, PE: 3.7, VE: 300, BO: 10, PY: 7300, EC: 1, GT: 7.7, DO: 62, ES: 0.9 };
    function detectarPais() {
        var p = (qs.get('pais') || '').toUpperCase();
        if (TASAS[p]) return p;
        var z = '';
        try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
        var zonas = [
            [/Argentina|Buenos_Aires/, 'AR'], [/Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana/, 'MX'],
            [/Bogota/, 'CO'], [/Santiago|Punta_Arenas|Coyhaique/, 'CL'], [/Montevideo/, 'UY'], [/Lima/, 'PE'], [/Caracas/, 'VE'], [/La_Paz/, 'BO'],
            [/Asuncion/, 'PY'], [/Guayaquil|Galapagos/, 'EC'], [/Guatemala/, 'GT'], [/Santo_Domingo/, 'DO'], [/Madrid|Canary|Ceuta/, 'ES']
        ];
        for (var i = 0; i < zonas.length; i++) if (zonas[i][0].test(z)) return zonas[i][1];
        var reg = ((navigator.language || '').split('-')[1] || '').toUpperCase();
        return TASAS[reg] ? reg : 'AR';
    }
    var PAIS = detectarPais();
    // Pasa dólares a la moneda local, redondeado a dos cifras (45.000, 850, 12…)
    function $(usd) {
        var n = usd * TASAS[PAIS];
        if (n < 10) return Math.max(1, Math.round(n));
        var p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
        return Math.round(n / p) * p;
    }

    // ── Datos inventados ────────────────────────────────────────────────
    function dos(n) { return String(n).padStart(2, '0'); }
    function haceDias(dias, hora, min) {
        var ahora = new Date(), d = new Date(ahora);
        d.setDate(d.getDate() - dias);
        d.setHours(hora, min || 0, 0, 0);
        return d > ahora ? new Date(ahora.getTime() - 60000) : d;
    }
    function dia(d) { return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
    function fechaHora(d) { return dia(d) + ', ' + dos(d.getHours()) + ':' + dos(d.getMinutes()) + ':00'; }
    function iso(d) { return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }

    function crearDatos() {
        var activas = {}, archivadas = {}, publico = {}, indices = {}, n = 100;
        // [cliente, marca, modelo, falla, precio, seña, repuesto, estado, días desde el ingreso, días desde la entrega]
        var ordenes = [
            ['Marcos Ledesma', 'Samsung', 'Galaxy A32', 'Cambio de batería', 30, 0, 11, 'Entregado', 26, 24],
            ['Valentina Ríos', 'Apple', 'iPhone 11', 'Pantalla rota', 85, 30, 42, 'Entregado', 22, 20],
            ['Hernán Paz', 'Motorola', 'Moto G32', 'No carga', 28, 0, 8, 'Entregado', 19, 17],
            ['Lucía Ferrer', 'Xiaomi', 'Redmi Note 12', 'Pantalla rota', 60, 20, 28, 'Entregado', 15, 13],
            ['Pablo Quiroga', 'Samsung', 'Galaxy S21', 'Tapa trasera rota', 45, 15, 16, 'Entregado', 12, 10],
            ['Camila Soto', 'Apple', 'iPhone 12', 'Cambio de batería', 55, 0, 22, 'Entregado', 9, 7],
            ['Diego Navarro', 'Motorola', 'Edge 30', 'No enciende', 70, 25, 24, 'Entregado', 7, 4],
            ['Rocío Medina', 'Samsung', 'Galaxy A54', 'Cámara borrosa', 48, 0, 18, 'Entregado', 5, 2],
            ['Tomás Aguirre', 'Xiaomi', 'Poco X5', 'Pin de carga flojo', 30, 10, 6, 'Entregado', 3, 0],
            ['Sofía Beltrán', 'Apple', 'iPhone XR', 'No carga', 35, 0, 9, 'Entregado', 2, 0],
            ['Julián Cabrera', 'Samsung', 'Galaxy A14', 'Se apaga solo', 40, 0, 0, 'Garantía', 6],
            ['Andrea Molina', 'Motorola', 'Moto G84', 'Pantalla rota', 65, 25, 30, 'Reparado', 4],
            ['Franco Ibarra', 'Xiaomi', 'Redmi 10', 'Se mojó', 0, 0, 0, 'No reparado', 3],
            ['Natalia Vega', 'Apple', 'iPhone 13', 'Pantalla rota', 140, 60, 75, 'Reparado', 2],
            ['Gustavo Roldán', 'Samsung', 'Galaxy S22', 'Cambio de batería', 50, 0, 0, 'En reparación', 1],
            ['Paula Giménez', 'Motorola', 'Moto G54', 'No tiene sonido', 0, 0, 0, 'Pendiente', 1],
            ['Ezequiel Funes', 'Xiaomi', 'Redmi Note 13', 'Pantalla rota', 62, 30, 0, 'Esperando repuesto', 0],
            ['Mariana Costa', 'Apple', 'iPhone 14', 'Vidrio trasero roto', 95, 40, 0, 'Pendiente', 0]
        ];
        ordenes.forEach(function (o, i) {
            n++;
            var id = '-0demo' + dos(i + 1), entregada = o[7] === 'Entregado';
            var ingreso = haceDias(o[8], 9 + (i * 3) % 8, (i * 17) % 60), precio = o[4] ? $(o[4]) : 0, sena = o[5] ? $(o[5]) : 0;
            var historial = [{ estado: 'Pendiente', fecha: fechaHora(ingreso) }];
            var r = {
                orden: 'ORD-' + n, ordenNum: n, cliente: o[0], tel: '5555 01' + dos(i + 10), equipo: 'Smartphone', marca: o[1], modelo: o[2],
                color: ['Negro', 'Azul', 'Blanco'][i % 3], imei: '', pin: '', precio: precio, sena: sena, senaOriginal: sena,
                costoRepuesto: o[6] ? $(o[6]) : 0, metodoPagoSena: sena ? ['Efectivo', 'Transferencia'][i % 2] : (precio ? 'No pagó' : 'A Cotizar'),
                falla: o[3], obs: '', notaInterna: '', saldoCobrado: 0, metodoPagoSaldo: '', estado: o[7], esVentaRapida: false,
                archivado: entregada, fecha: fechaHora(ingreso), descuentoMonto: 0, descuentoTipo: '%', descuentoValor: 0
            };
            if (o[7] !== 'Pendiente') historial.push({ estado: entregada ? 'Reparado' : o[7], fecha: fechaHora(haceDias(entregada ? o[9] + 1 : Math.max(0, o[8] - 1), 17, i)) });
            if (entregada) {
                var ent = haceDias(o[9], 10 + i % 7, (i * 13) % 60);
                historial.push({ estado: 'Entregado', fecha: fechaHora(ent) });
                r.saldoCobrado = precio - sena;
                r.metodoPagoSaldo = ['Efectivo', 'Transferencia', 'Débito'][i % 3];
                r.fechaEntrega = fechaHora(ent);
            }
            r.historialEstados = historial;
            (entregada ? archivadas : activas)[id] = r;
            indices[id] = {
                cliente: r.cliente.toLowerCase(), modelo: r.modelo.toLowerCase(), equipo: 'smartphone', marca: r.marca.toLowerCase(),
                tel: r.tel.replace(/\D/g, ''), orden: String(n), falla: r.falla.toLowerCase(), archivado: entregada, fecha: r.fecha, fechaEntrega: r.fechaEntrega || ''
            };
            var p = {};
            ['estado', 'senaOriginal', 'sena', 'saldoCobrado', 'precio', 'orden', 'modelo', 'marca', 'equipo', 'color', 'fecha', 'falla', 'cliente', 'archivado', 'tel', 'metodoPagoSena', 'fechaEntrega']
                .forEach(function (k) { if (r[k] !== undefined) p[k] = r[k]; });
            publico[id] = p;
        });

        // Fotos de muestra de algunos artículos, dibujadas.
        var dibujo = function (fondo, d) {
            return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 40 40"><rect width="40" height="40" fill="' + fondo + '"/>' + d + '</svg>');
        };
        var fotosStock = {
            'Batería iPhone 12': dibujo('#e2e8f0', '<rect x="13" y="7" width="14" height="27" rx="2" fill="#1e293b"/><rect x="17" y="4" width="6" height="4" fill="#d97706"/><rect x="16" y="13" width="8" height="2" fill="#fff"/>'),
            'Funda silicona': dibujo('#fce7f3', '<rect x="12" y="5" width="16" height="30" rx="3.5" fill="#db2777"/><rect x="14" y="7" width="6" height="7" rx="2" fill="#831843"/>'),
            'Auriculares Bluetooth': dibujo('#dbeafe', '<path d="M10 23v-3a10 10 0 0 1 20 0v3" fill="none" stroke="#1e293b" stroke-width="2.5"/><rect x="7" y="21" width="6" height="10" rx="2.5" fill="#1e293b"/><rect x="27" y="21" width="6" height="10" rx="2.5" fill="#1e293b"/>')
        };
        // [nombre, cantidad, costo, venta, mínimo]
        var stock = {};
        [['Módulo Samsung A54', 3, 32, 65, 2], ['Módulo iPhone 11', 2, 42, 85, 2], ['Módulo Redmi Note 12', 4, 28, 60, 2], ['Batería iPhone 12', 5, 22, 55, 2],
            ['Batería Samsung S22', 1, 18, 50, 2], ['Pin de carga tipo C', 14, 3, 12, 5], ['Funda silicona', 26, 1.5, 6, 8], ['Vidrio templado', 38, 0.8, 5, 10],
            ['Cargador 20W', 9, 6, 15, 4], ['Cable USB-C', 3, 2, 7, 5], ['Auriculares Bluetooth', 6, 9, 22, 3]
        ].forEach(function (s, i) {
            stock['-0stock' + dos(i + 1)] = { nombre: s[0], cantidad: s[1], costo: $(s[2]), precioVenta: $(s[3]), stockMinimo: s[4], codigo: i % 3 ? '20000000000' + dos(i + 10) : '' };
            if (fotosStock[s[0]]) stock['-0stock' + dos(i + 1)].foto = fotosStock[s[0]];
        });

        [[11, 'Funda silicona', 1], [6, 'Cargador 20W', 1], [3, 'Vidrio templado', 2], [0, 'Auriculares Bluetooth', 1]].forEach(function (v, i) {
            n++;
            var id = Object.keys(stock).find(function (k) { return stock[k].nombre === v[1]; }), a = stock[id], total = a.precioVenta * v[2];
            activas['-0venta' + dos(i + 1)] = {
                orden: 'VTA-' + n, ordenNum: n, cliente: 'Venta de Mostrador', modelo: v[2] + 'x ' + v[1], tel: '0', falla: 'Venta Directa', precio: total, sena: total,
                senaOriginal: total, metodoPagoSena: ['Efectivo', 'Débito'][i % 2], costoRepuesto: a.costo * v[2], cantItems: v[2], cantVendida: v[2], stockId: id,
                itemsVenta: JSON.stringify([{ nombre: v[1], precioUni: a.precioVenta, costoUni: a.costo, cantidad: v[2], stockId: id }]),
                estado: 'Entregado', esVentaRapida: true, archivado: false, fecha: fechaHora(haceDias(v[0], 12, 20 + i))
            };
        });

        var pres = {}, vence = new Date(Date.now() + 7 * 864e5);
        [['Carolina Duarte', 'Samsung', 'Galaxy S23', 'Aprobado', 5, [['Módulo original', 180], ['Mano de obra', 25]]],
            ['Ignacio Peralta', 'Apple', 'iPhone 12', 'Rechazado', 3, [['Placa: reparación', 120]]],
            ['Florencia Acosta', 'Xiaomi', 'Redmi Note 11', 'Pendiente', 0, [['Módulo con marco', 48], ['Mano de obra', 15]]]
        ].forEach(function (x, i) {
            var f = haceDias(x[4], 11, 5 * i);
            pres['-0pres' + dos(i + 1)] = {
                nro: 'PRES-' + dos(i + 1), fecha: iso(f), cliente: x[0], tel: '5555 02' + dos(i + 10), equipo: 'Smartphone', marca: x[1], modelo: x[2],
                descripcion: '', obs: '', vencimiento: iso(vence), descuentoValor: 0, descuentoTipo: '%', descuentoMonto: 0, descuentoEfectivo: false,
                items: x[5].map(function (it) { return { descripcion: it[0], precio: $(it[1]), cantidad: 1 }; }), estado: x[3], timestamp: f.getTime()
            };
        });

        var gastos = {};
        [['Alquiler del local', 120, 14], ['Internet', 18, 10], ['Insumos de limpieza', 7, 4]].forEach(function (g, i) {
            var d = haceDias(g[2], 10);
            gastos['-0gasto' + (i + 1)] = { concepto: g[0], monto: $(g[1]), fecha: dos(d.getDate()) + '/' + dos(d.getMonth() + 1) + '/' + d.getFullYear(), metodo: 'Transferencia', ts: d.getTime() };
        });

        var perfil = { nombreTaller: 'Taller Demo', subtitulo: 'Reparación de celulares', direccion: 'Av. San Martín 1234', garantia: 'Garantía de 30 días sobre el repuesto y la mano de obra.' };
        var datos = {
            usuarios_registrados: {}, perfil_publico: {}, reparaciones_usuarios: {}, reparaciones_archivadas_usuarios: {}, seguimiento_publico: {},
            indices: {}, stock_usuarios: {}, presupuestos_usuarios: {}, gastos_extra_usuarios: {},
            configuracion: { sistema: { diasPrueba: 15 } }
        };
        datos.usuarios_registrados[USUARIO] = Object.assign({
            whatsapp: USUARIO, pais: PAIS, estado: 'activo', tipoLicencia: 'permanente', planTipo: 'anual', fechaAlta: fechaHora(haceDias(60, 10)),
            fechaExpiracion: Date.now() + 300 * 864e5
        }, perfil);
        datos.perfil_publico[USUARIO] = Object.assign({ pais: PAIS }, perfil);
        datos.reparaciones_usuarios[USUARIO] = activas;
        datos.reparaciones_archivadas_usuarios[USUARIO] = archivadas;
        datos.seguimiento_publico[USUARIO] = publico;
        datos.indices[USUARIO] = indices;
        datos.stock_usuarios[USUARIO] = stock;
        datos.presupuestos_usuarios[USUARIO] = pres;
        datos.gastos_extra_usuarios[USUARIO] = gastos;
        return datos;
    }

    // ── Base de datos de mentira (misma forma de uso que Firebase) ──────
    var raiz;
    try { raiz = JSON.parse(leerGuardado(CLAVE_DB)); } catch (e) {}
    if (!raiz || typeof raiz !== 'object') { raiz = crearDatos(); guardar(CLAVE_DB, JSON.stringify(raiz)); }

    var oyentes = [];
    function partes(p) { return String(p || '').split('/').filter(Boolean); }
    function copia(v) { return v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)); }
    function limpiar(v) { // Firebase no guarda null ni ramas vacías
        if (v === undefined || v === null) return null;
        if (typeof v !== 'object') return v;
        if (v['.sv'] === 'timestamp') return Date.now();
        if (Array.isArray(v)) return v.length ? v.map(limpiar) : null;
        var r = {}, hay = false;
        Object.keys(v).forEach(function (k) { var x = limpiar(v[k]); if (x !== null) { r[k] = x; hay = true; } });
        return hay ? r : null;
    }
    function leer(ruta) {
        if (ruta === '.info/connected') return true;
        var v = raiz, p = partes(ruta);
        for (var i = 0; i < p.length; i++) { if (v === null || typeof v !== 'object') return null; v = v[p[i]]; if (v === undefined) return null; }
        return v;
    }
    function escribir(ruta, valor) {
        var p = partes(ruta), v = limpiar(copia(valor));
        if (!p.length) { raiz = v || {}; return; }
        var cadena = [raiz], o = raiz;
        for (var i = 0; i < p.length - 1; i++) {
            if (o[p[i]] === null || typeof o[p[i]] !== 'object') { if (v === null) return; o[p[i]] = {}; }
            o = o[p[i]]; cadena.push(o);
        }
        if (v !== null) { o[p[p.length - 1]] = v; return; }
        delete o[p[p.length - 1]];
        for (i = cadena.length - 1; i > 0 && !Object.keys(cadena[i]).length; i--) delete cadena[i - 1][p[i - 1]];
    }
    function hijos(v) {
        if (v === null || typeof v !== 'object') return [];
        return Object.keys(v).filter(function (k) { return v[k] !== null; }).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }).map(function (k) { return [k, v[k]]; });
    }
    function Foto(clave, valor, ruta, orden) { this.key = clave; this._v = valor === undefined ? null : valor; this._r = ruta; this._o = orden; }
    Foto.prototype = {
        val: function () {
            if (this._v === null || typeof this._v !== 'object' || Array.isArray(this._v)) return copia(this._v);
            var r = {}; hijos(this._v).forEach(function (h) { r[h[0]] = h[1]; }); return copia(r);
        },
        exists: function () { return this._v !== null; },
        forEach: function (fn) { var s = this; return (this._o || hijos(this._v)).some(function (h) { return fn(new Foto(h[0], h[1], s._r + '/' + h[0])) === true; }); },
        child: function (p) { var v = this._v; partes(p).forEach(function (k) { v = v && typeof v === 'object' && v[k] !== undefined ? v[k] : null; }); return new Foto(partes(p).pop(), v, this._r + '/' + p); },
        hasChild: function (p) { return this.child(p).exists(); },
        hasChildren: function () { return hijos(this._v).length > 0; },
        numChildren: function () { return hijos(this._v).length; },
        toJSON: function () { return this.val(); },
        get ref() { return new Ref(this._r); }
    };
    function avisar() {
        guardar(CLAVE_DB, JSON.stringify(raiz));
        if (canal && taller) canal.postMessage({ taller: taller, db: raiz, de: yo });
        revisarOyentes();
    }
    function revisarOyentes() {
        oyentes.slice().forEach(function (o) {
            var ahora = o.ref._foto(), texto = JSON.stringify(ahora._v);
            if (o.previo !== undefined && texto === o.previo) return;
            var antes = o.previo === undefined ? {} : (JSON.parse(o.previo) || {});
            o.previo = texto;
            if (o.evento === 'value') return emitir(o, ahora);
            var hs = hijos(ahora._v), claves = {};
            hs.forEach(function (h) {
                claves[h[0]] = 1;
                var f = new Foto(h[0], h[1], o.ref._ruta + '/' + h[0]);
                if (antes[h[0]] === undefined) { if (o.evento === 'child_added') emitir(o, f); }
                else if (o.evento === 'child_changed' && JSON.stringify(antes[h[0]]) !== JSON.stringify(h[1])) emitir(o, f);
            });
            if (o.evento === 'child_removed') Object.keys(antes).forEach(function (k) { if (!claves[k]) emitir(o, new Foto(k, antes[k], o.ref._ruta + '/' + k)); });
        });
    }
    function emitir(o, foto) {
        foto = new Foto(foto.key, copia(foto._v), foto._r, foto._o);
        setTimeout(function () { if (oyentes.indexOf(o) !== -1) o.fn(foto); }, 0);
    }
    // El cliente (en la ventanita) y el taller comparten la misma base: cuando uno escribe, el otro se entera.
    window.addEventListener('storage', function (e) {
        if (e.key !== CLAVE_DB || !e.newValue) return;
        try { raiz = JSON.parse(e.newValue); revisarOyentes(); } catch (err) {}
    });

    // Si el link del cliente se abre en otra pestaña, le pide los datos a la pestaña del taller
    // y sigue sus cambios. Si el taller ya se cerró, muestra los datos inventados de siempre.
    var pestanaCliente = esVistaCliente && window.top === window.self;
    var yo = Math.random().toString(36).slice(2), taller = esVistaCliente ? null : yo, canal = null, listo = null;
    try { if (!esVistaCliente || pestanaCliente) canal = new BroadcastChannel('mtw_demo'); } catch (e) {}
    if (canal) {
        var alEstarListo = function () {};
        canal.onmessage = function (e) {
            var m = e.data || {};
            if (m.hola) { if (!esVistaCliente) canal.postMessage({ taller: yo, db: raiz, de: yo }); return; }
            if (!m.db || m.de === yo) return;
            if (pestanaCliente && !taller) taller = m.taller; // sigue siempre al mismo taller
            if (m.taller !== taller) return;
            raiz = m.db;
            guardar(CLAVE_DB, JSON.stringify(raiz));
            alEstarListo();
            revisarOyentes();
        };
        if (pestanaCliente) {
            listo = new Promise(function (ok) { alEstarListo = ok; setTimeout(ok, 500); });
            canal.postMessage({ hola: true });
        }
    }
    function cuandoEsteListo(fn) { if (listo) listo.then(fn); else fn(); }

    var contador = 0;
    function claveNueva() {
        var L = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz', t = Date.now(), s = '', c = ++contador, z = '';
        for (var i = 0; i < 8; i++) { s = L[t % 64] + s; t = Math.floor(t / 64); }
        for (i = 0; i < 4; i++) { z = L[c % 64] + z; c = Math.floor(c / 64); }
        for (i = 0; i < 8; i++) z += L[Math.floor(Math.random() * 64)];
        return '-' + s.slice(1) + z;
    }
    function Ref(ruta, q) { this._ruta = partes(ruta).join('/'); this._q = q || {}; }
    function consulta(r, extra) { return new Ref(r._ruta, Object.assign({}, r._q, extra)); }
    Ref.prototype = {
        get key() { return partes(this._ruta).pop() || null; },
        get ref() { return new Ref(this._ruta); },
        get root() { return new Ref(''); },
        get parent() { var p = partes(this._ruta); return p.length ? new Ref(p.slice(0, -1).join('/')) : null; },
        toString: function () { return 'demo://' + this._ruta; },
        child: function (p) { return new Ref(this._ruta + '/' + p); },
        _foto: function () {
            var v = leer(this._ruta), q = this._q;
            if (!Object.keys(q).length) return new Foto(this.key, v, this._ruta);
            var campo = function (h) { return q.por ? new Foto(h[0], h[1], '').child(q.por)._v : h[0]; };
            var hs = hijos(v);
            if (q.por) hs.sort(function (a, b) { var x = campo(a), y = campo(b); return x === y ? 0 : x === null ? -1 : y === null ? 1 : x < y ? -1 : 1; });
            if ('igual' in q) hs = hs.filter(function (h) { return campo(h) === q.igual; });
            if ('desde' in q) hs = hs.filter(function (h) { var c = campo(h); return c !== null && c >= q.desde; });
            if ('hasta' in q) hs = hs.filter(function (h) { var c = campo(h); return c !== null && c <= q.hasta; });
            if (q.ultimos) hs = hs.slice(-q.ultimos);
            if (q.primeros) hs = hs.slice(0, q.primeros);
            var r = {}; hs.forEach(function (h) { r[h[0]] = h[1]; });
            return new Foto(this.key, hs.length ? r : null, this._ruta, hs);
        },
        orderByChild: function (c) { return consulta(this, { por: c }); },
        orderByKey: function () { return consulta(this, {}); },
        limitToLast: function (n) { return consulta(this, { ultimos: n }); },
        limitToFirst: function (n) { return consulta(this, { primeros: n }); },
        equalTo: function (v) { return consulta(this, { igual: v }); },
        startAt: function (v) { return consulta(this, { desde: v }); },
        endAt: function (v) { return consulta(this, { hasta: v }); },
        once: function (ev, fn) {
            var self = this;
            return new Promise(function (ok) {
                cuandoEsteListo(function () {
                    setTimeout(function () { var f = self._foto(); f = new Foto(f.key, copia(f._v), f._r, f._o && copia(f._o)); ok(f); if (typeof fn === 'function') fn(f); }, 0);
                });
            });
        },
        get: function () { return this.once('value'); },
        on: function (ev, fn) {
            var o = { ref: this, evento: ev, fn: fn, previo: undefined };
            cuandoEsteListo(function () {
                if (ev !== 'value' && ev !== 'child_added') o.previo = JSON.stringify(o.ref._foto()._v);
                oyentes.push(o);
                if (ev === 'value' || ev === 'child_added') revisarOyentes();
            });
            return fn;
        },
        off: function (ev, fn) {
            var ruta = this._ruta;
            oyentes = oyentes.filter(function (o) { return !(o.ref._ruta === ruta && (!ev || o.evento === ev) && (!fn || o.fn === fn)); });
        },
        set: function (v, fin) { escribir(this._ruta, v); avisar(); if (typeof fin === 'function') setTimeout(fin, 0, null); return Promise.resolve(); },
        update: function (cambios, fin) {
            var base = this._ruta;
            Object.keys(cambios || {}).forEach(function (k) { escribir(base + '/' + k, cambios[k]); });
            avisar(); if (typeof fin === 'function') setTimeout(fin, 0, null);
            return Promise.resolve();
        },
        remove: function (fin) { return this.set(null, fin); },
        push: function (v) {
            var r = this.child(claveNueva()), p = v === undefined ? Promise.resolve() : r.set(v);
            var limpio = new Ref(r._ruta);
            r.then = function (a, b) { return p.then(function () { return limpio; }).then(a, b); };
            r.catch = function (b) { return p.catch(b); };
            return r;
        },
        transaction: function (fn, fin) {
            var nuevo = fn(copia(leer(this._ruta))), hecho = nuevo !== undefined;
            if (hecho) { escribir(this._ruta, nuevo); avisar(); }
            var f = this._foto();
            if (typeof fin === 'function') setTimeout(fin, 0, null, hecho, f);
            return Promise.resolve({ committed: hecho, snapshot: f });
        },
        onDisconnect: function () { var n = function () { return Promise.resolve(); }; return { set: n, update: n, remove: n, cancel: n }; }
    };

    function noDisponible() {
        var e = new Error('Esta opción no está disponible en la demo.');
        e.code = 'demo/no-disponible';
        return Promise.reject(e);
    }
    var usuario = esVistaCliente ? null : {
        uid: 'demo', email: USUARIO + '@mitallerweb.com', isAnonymous: false, emailVerified: true,
        getIdToken: function () { return Promise.resolve('demo'); }, reload: function () { return Promise.resolve(); },
        updateEmail: noDisponible, updatePassword: noDisponible, delete: noDisponible, reauthenticateWithCredential: noDisponible
    };
    var auth = {
        currentUser: usuario,
        onAuthStateChanged: function (fn) { var vivo = true; setTimeout(function () { if (vivo) fn(usuario); }, 0); return function () { vivo = false; }; },
        setPersistence: function () { return Promise.resolve(); },
        signOut: function () { return Promise.resolve(); },
        signInWithEmailAndPassword: noDisponible, createUserWithEmailAndPassword: noDisponible, sendPasswordResetEmail: noDisponible,
        verifyPasswordResetCode: noDisponible, confirmPasswordReset: noDisponible
    };
    var base = { ref: function (r) { return new Ref(r || ''); }, goOnline: function () {}, goOffline: function () {} };
    var fb = { apps: [], initializeApp: function () { var a = { auth: fb.auth, database: fb.database }; fb.apps.push(a); return a; } };
    fb.auth = function () { return auth; };
    fb.auth.Auth = { Persistence: { LOCAL: 'local', SESSION: 'session', NONE: 'none' } };
    fb.auth.EmailAuthProvider = { credential: function () { return {}; } };
    fb.database = function () { return base; };
    fb.database.ServerValue = { TIMESTAMP: { '.sv': 'timestamp' }, increment: function () { throw new Error('increment no está en la demo'); } };
    fb.messaging = function () { return { getToken: noDisponible, onMessage: function () {} }; }; // sin isSupported: la app no ofrece avisos push
    window.firebase = fb;

    // ── Nada sale de la demo ────────────────────────────────────────────
    window.fetch = function (url, op) {
        // Las fotos se quedan en la pestaña en vez de subirse a la nube.
        if (/cloudinary\.com\/.*\/upload/.test(String(url)) && op && op.body && op.body.get) {
            var f = op.body.get('file');
            if (typeof f === 'string') return Promise.resolve(new Response(JSON.stringify({ secure_url: f }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }
        return Promise.reject(new TypeError('La demo no se conecta a internet'));
    };
    if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register = function () { return new Promise(function () {}); }; } catch (e) {} }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); e.stopImmediatePropagation(); });

    // Los WhatsApp no se mandan: se muestra cómo le llegaría el mensaje al cliente.
    var abrir = window.open;
    window.open = function (url) {
        if (/(whatsapp\.com|wa\.me)/.test(String(url || ''))) {
            var t = ''; try { t = new URL(url).searchParams.get('text') || ''; } catch (e) {}
            if (window._demoMostrarWhatsApp) window._demoMostrarWhatsApp(t);
            return { closed: false, focus: function () {}, close: function () {} };
        }
        return abrir.apply(window, arguments);
    };

    window._demo = {
        cliente: esVistaCliente, pais: PAIS,
        reiniciar: function () { try { sesionReal.removeItem(CLAVE_DB); } catch (e) {} location.reload(); },
        visto: function (k) { var v = leerGuardado('mtw_demo_' + k); guardar('mtw_demo_' + k, '1'); return !!v; }
    };
})();
