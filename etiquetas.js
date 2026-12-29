// etiquetas.js — Etiqueta chica con QR para impresora térmica (se pega en el equipo).
// index.html lo carga recién cuando alguien toca "Etiqueta para el equipo" (abrirEtiqueta).
// Usa las funciones y datos globales de index.html (db, fbPathPerfil, showToast, QRCode…).
(function () {
    'use strict';

    // Las térmicas comunes imprimen 8 puntos por mm (203 dpi). Los cuadraditos del QR miden
    // siempre puntos enteros: si no, salen borrosos y el celular no los lee.
    const PUNTOS_MM = 8;
    const PX_MM = PUNTOS_MM * 3;
    const LETRA = 'Arial, Helvetica, sans-serif';

    // En los rollos continuos la impresora no llega a los bordes del papel.
    const ROLLOS = { r58: { ancho: 58, alto: 40, margen: 5 }, r80: { ancho: 80, alto: 45, margen: 4 } };

    function limitar(v, min, max, defecto) {
        const n = parseFloat(String(v || '').replace(',', '.'));
        return n > 0 ? Math.min(max, Math.max(min, n)) : defecto;
    }

    function medidas(cfg) {
        if (ROLLOS[cfg.medida]) return ROLLOS[cfg.medida];
        const m = /^(\d+)x(\d+)$/.exec(cfg.medida || '');
        if (m) return { ancho: +m[1], alto: +m[2], margen: 1.5 };
        if (cfg.medida === 'otra') return { ancho: limitar(cfg.ancho, 20, 110, 50), alto: limitar(cfg.alto, 20, 150, 30), margen: 1.5 };
        return { ancho: 50, alto: 30, margen: 1.5 };
    }

    function matrizQR(texto, nivel) {
        const q = new QRCode(document.createElement('div'), { text: texto, width: 64, height: 64, correctLevel: QRCode.CorrectLevel[nivel] });
        return q._oQRCode;
    }

    // El QR más grande que entra en "lado" mm, con cuadraditos de puntos enteros.
    function elegirQR(texto, lado) {
        const armar = (nivel) => {
            const q = matrizQR(texto, nivel), n = q.getModuleCount();
            return { q: q, n: n, puntos: Math.floor(lado * PUNTOS_MM / n + 0.001) };
        };
        let r = armar('M');
        if (r.puntos < 3) { const l = armar('L'); if (l.puntos > r.puntos) r = l; }
        r.puntos = Math.max(2, r.puntos);
        r.lado = r.n * r.puntos / PUNTOS_MM;
        return r;
    }

    function dibujar(datos, m) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(m.ancho * PX_MM);
        canvas.height = Math.round(m.alto * PX_MM);
        const c = canvas.getContext('2d');
        c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = '#000'; c.textBaseline = 'alphabetic';

        const izq = m.margen, arriba = Math.min(m.margen, 2), ancho = m.ancho - 2 * izq, abajo = m.alto - arriba;
        const angosta = ancho < 30;                         // QR arriba y texto abajo
        const esc = Math.min(1.5, Math.max(0.75, Math.min(ancho / 47, (abajo - arriba) / 27)));
        const qr = elegirQR(datos.link, angosta ? Math.min(ancho, (abajo - arriba) * 0.6) : Math.min(ancho * 0.5, (abajo - arriba) * 0.75));

        const p = qr.puntos * PX_MM / PUNTOS_MM;
        const qx = Math.round((angosta ? izq + (ancho - qr.lado) / 2 : izq) * PX_MM), qy = Math.round(arriba * PX_MM);
        for (let f = 0; f < qr.n; f++) for (let k = 0; k < qr.n; k++) {
            if (qr.q.isDark(f, k)) c.fillRect(qx + k * p, qy + f * p, p, p);
        }

        const fuente = (mm, negrita) => { c.font = (negrita ? 'bold ' : '') + (mm * PX_MM) + 'px ' + LETRA; };
        const mide = (t) => c.measureText(t).width / PX_MM;
        const recortar = (t, w) => {
            if (mide(t) <= w) return t;
            while (t && mide(t + '…') > w) t = t.slice(0, -1);
            return t.trim() + '…';
        };
        function renglones(texto, w, max) {
            const out = []; let actual = '';
            for (const pal of texto.split(/\s+/)) {
                const prueba = actual ? actual + ' ' + pal : pal;
                if (!actual || mide(prueba) <= w) { actual = prueba; continue; }
                out.push(actual); actual = pal;
            }
            if (actual) out.push(actual);
            if (out.length > max) out.splice(max - 1, out.length, out.slice(max - 1).join(' '));
            return out.map(t => recortar(t, w));
        }
        // Escribe hasta "max" renglones sin pasarse de "tope" y devuelve dónde sigue.
        function escribir(texto, x, y, w, mm, negrita, max, tope) {
            texto = String(texto || '').replace(/\s+/g, ' ').trim();
            const alto = mm * 1.18, entran = Math.min(max, Math.floor((tope - y) / alto + 0.01));
            if (!texto || entran < 1) return y;
            fuente(mm, negrita);
            for (const t of renglones(texto, w, entran)) { c.fillText(t, x * PX_MM, (y + mm * 0.88) * PX_MM); y += alto; }
            return y;
        }

        const finQR = arriba + qr.lado, chico = 2.3 * esc;
        const pie = abajo - chico * 1.18;                   // último renglón: fecha y taller
        let x = izq, w = ancho, y = finQR + 1, tope = pie;
        if (!angosta) { x = izq + qr.lado + 2; w = ancho - qr.lado - 2; y = arriba; tope = finQR; }

        let mmOrden = 5.6 * esc;
        fuente(mmOrden, true);
        const sobra = mide(datos.orden) / w;
        if (sobra > 1) mmOrden = Math.max(2.6, mmOrden / sobra);
        y = escribir(datos.orden, x, y, w, mmOrden, true, 1, tope);
        y = escribir(datos.cliente, x, y, w, 3 * esc, true, 2, tope);
        y = escribir(datos.equipo, x, y, w, 2.7 * esc, false, angosta ? 2 : 3, tope);
        if (!angosta) y = finQR + 0.8;
        escribir(datos.falla, izq, y, ancho, 2.7 * esc, true, 3, pie);

        fuente(chico, false);
        c.fillText(datos.fecha, izq * PX_MM, (pie + chico * 0.88) * PX_MM);
        const libre = ancho - mide(datos.fecha) - 2;
        if (datos.taller && libre > 8) {
            c.textAlign = 'right';
            c.fillText(recortar(datos.taller, libre), (izq + ancho) * PX_MM, (pie + chico * 0.88) * PX_MM);
        }
        return canvas;
    }

    // ── Pantalla ────────────────────────────────────────────────────────
    let caja = null, datos = null, cfg = null, archivo = null;
    const el = (id) => document.getElementById(id);

    function armarPantalla() {
        const css = document.createElement('style');
        css.textContent = `
#etiquetaOverlay{position:fixed;inset:0;background:#525659;z-index:100000;overflow:auto;font-family:'Outfit',sans-serif}
#etiquetaOverlay .eti-bar{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:12px;background:#1e293b}
#etiquetaOverlay .eti-bar button{width:auto;margin:0;padding:12px;border:none;border-radius:10px;font:bold 14px 'Outfit',sans-serif;color:#fff;cursor:pointer}
#etiquetaOverlay .eti-medida{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:16px 12px 0;color:#fff;font-size:14px}
#etiquetaOverlay .eti-medida select,#etiquetaOverlay .eti-medida input{width:auto;margin:0;padding:9px;border:none;border-radius:8px;background:#fff;color:#111;font-size:16px}
#etiquetaOverlay .eti-medida input{width:70px}
#etiquetaOverlay .eti-medida label{margin:0;color:#fff}
#etiquetaOverlay .eti-hoja{padding:20px 16px;text-align:center}
#etiquetaOverlay img{display:inline-block;max-width:100%;height:auto;background:#fff;box-shadow:0 4px 20px rgba(0,0,0,.4)}
#etiquetaOverlay .eti-ayuda{max-width:460px;margin:0 auto;padding:0 18px 30px;color:#e2e8f0;font-size:13px;line-height:1.5;text-align:center}
@media print{
body.printing-etiqueta{min-height:0!important;height:auto!important;background:#fff!important}
body.printing-etiqueta>*{display:none!important}
body.printing-etiqueta>#etiquetaOverlay{display:block!important;position:static!important;background:#fff!important;overflow:visible!important}
body.printing-etiqueta .eti-bar,body.printing-etiqueta .eti-medida,body.printing-etiqueta .eti-ayuda{display:none!important}
body.printing-etiqueta .eti-hoja{padding:0!important;line-height:0;text-align:left;overflow:hidden}
body.printing-etiqueta #etiquetaOverlay img{display:block!important;max-width:none!important;box-shadow:none!important}
}`;
        document.head.appendChild(css);
        caja = document.createElement('div');
        caja.id = 'etiquetaOverlay';
        caja.innerHTML = `
<div class="eti-bar">
 <button type="button" id="etiImprimir" style="background:#2563eb">🖨️ Imprimir</button>
 <button type="button" id="etiImagen" style="background:#0f766e">🖼️ Enviar imagen</button>
 <button type="button" id="etiCerrar" style="background:#475569">✕ Cerrar</button>
</div>
<div class="eti-medida">
 <label for="etiMedida">Medida</label><select id="etiMedida"></select>
 <span id="etiOtra"><input id="etiAncho" type="number" inputmode="decimal" min="20" max="110" aria-label="Ancho en mm"> x <input id="etiAlto" type="number" inputmode="decimal" min="20" max="150" aria-label="Alto en mm"> mm</span>
</div>
<div class="eti-hoja"><img id="etiImg" alt="Etiqueta de la orden"></div>
<div class="eti-ayuda">Al imprimir, elegí tu impresora térmica, el mismo tamaño de papel y escala 100%.<br>Si tu impresora se maneja con su propia app en el celular, tocá "Enviar imagen" y abrila desde ahí.</div>`;
        document.body.appendChild(caja);
        el('etiMedida').innerHTML = el('confImpMedida').innerHTML;   // las mismas medidas que en Mi Perfil
        el('etiImprimir').addEventListener('click', imprimirEtiqueta);
        el('etiImagen').addEventListener('click', enviarImagen);
        el('etiCerrar').addEventListener('click', () => { caja.style.display = 'none'; });
        ['etiMedida', 'etiAncho', 'etiAlto'].forEach(id => el(id).addEventListener('change', cambiarMedida));
    }

    function mostrar() {
        const m = medidas(cfg);
        el('etiOtra').style.display = cfg.medida === 'otra' ? '' : 'none';
        const canvas = dibujar(datos, m), img = el('etiImg');
        img.src = canvas.toDataURL('image/png');
        img.style.width = Math.min(m.ancho * 7, 460) + 'px';
        archivo = null;
        canvas.toBlob(b => { archivo = new File([b], 'Etiqueta-' + datos.nro + '.png', { type: 'image/png' }); }, 'image/png');
    }

    function cambiarMedida() {
        cfg.medida = el('etiMedida').value;
        const m = medidas({ medida: 'otra', ancho: el('etiAncho').value, alto: el('etiAlto').value });
        el('etiAncho').value = cfg.ancho = m.ancho;
        el('etiAlto').value = cfg.alto = m.alto;
        mostrar();
        db.ref(fbPathPerfil() + '/impresion').update({ medida: cfg.medida, ancho: cfg.ancho, alto: cfg.alto })
            .catch(() => showToast('No se pudo guardar la medida. La próxima vez elegila de nuevo.', '#f59e0b', 3000));
    }

    function imprimirEtiqueta() {
        const m = medidas(cfg), hoja = document.createElement('style');
        // La imagen va apenas más baja que el papel: si no, algunas impresoras sacan una etiqueta en blanco.
        hoja.textContent = '@media print{@page{size:' + m.ancho + 'mm ' + m.alto + 'mm;margin:0}html{background:#fff!important}'
            + 'body.printing-etiqueta .eti-hoja{width:' + m.ancho + 'mm!important;height:' + (m.alto - 0.5) + 'mm!important}'
            + 'body.printing-etiqueta #etiquetaOverlay img{width:' + m.ancho + 'mm!important;height:' + m.alto + 'mm!important}}';
        document.head.appendChild(hoja);
        document.body.classList.add('printing-etiqueta');
        const limpiar = () => {
            window.removeEventListener('afterprint', limpiar);
            document.body.classList.remove('printing-etiqueta');
            hoja.remove();
        };
        window.addEventListener('afterprint', limpiar);
        setTimeout(() => { try { window.print(); } catch (e) { limpiar(); } }, 60);
    }

    function enviarImagen() {
        if (!archivo) return;
        const tactil = window.matchMedia && matchMedia('(pointer: coarse)').matches;
        if (tactil && navigator.canShare && navigator.canShare({ files: [archivo] })) {
            navigator.share({ files: [archivo] }).catch(() => {});
            return;
        }
        const a = document.createElement('a'), url = URL.createObjectURL(archivo);
        a.href = url; a.download = archivo.name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    window._abrirEtiqueta = function (r, conf, link) {
        if (typeof QRCode === 'undefined') throw new Error('Falta la librería del QR');
        if (!caja) armarPantalla();
        const nro = String(r.orden || '').replace('ORD-', '');
        datos = {
            link: link, nro: nro, orden: 'N° ' + nro, cliente: r.cliente,
            // "Smartphone" se omite si hay modelo: en la etiqueta el lugar vale oro.
            equipo: [r.modelo && /^(smartphone|celular)$/i.test(r.equipo || '') ? '' : r.equipo, r.marca, r.modelo].filter(Boolean).join(' '),
            falla: String(r.falla || '').replace(/\s*\+\s*$/, ''),
            fecha: String(r.fecha || '').split(',')[0], taller: conf.nombreTaller || ''
        };
        cfg = Object.assign({ medida: '50x30', ancho: 50, alto: 30 }, conf.impresion);
        el('etiMedida').value = cfg.medida;
        if (!el('etiMedida').value) el('etiMedida').value = cfg.medida = '50x30';
        el('etiAncho').value = cfg.ancho; el('etiAlto').value = cfg.alto;
        mostrar();
        caja.style.display = 'block';
        caja.scrollTop = 0;
    };
})();
