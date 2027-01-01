// stock.js — Pantalla de Stock: formulario, tabla, buscador y alertas de stock mínimo.
// index.html lo carga unos segundos después de entrar, o al abrir Stock (ver abrirStock).
// Los artículos (stockData), su carga (cargarStockData) y los descuentos por ventas y
// órdenes siguen en index.html: si este archivo falla, eso sigue andando.
(function () {
    'use strict';

    const ESTILOS = `
        body.dark-mode #stock-form-grid {
            background-color: var(--navy-900) !important;
            border-color: var(--navy-850) !important;
        }
        body.dark-mode #modalStockMinGlobal > div { background: var(--gray-900) !important; }
        body.dark-mode #modalConfigStockMin > div  { background: var(--gray-900) !important; }
        .stock-barra { display: flex; gap: 8px; margin-bottom: 15px; }
        .stock-barra .btn-main { flex: 1; margin: 0; }
        .stock-barra .btn-importar { flex-shrink: 0; margin: 0; }
        @media (min-width: 600px) { .stock-barra .btn-main { flex: 0 1 260px; } }
        #stockCupo { margin: -5px 0 12px; font-size: 13px; font-weight: 600; color: var(--gray-600); }
        body.dark-mode #stockCupo { color: var(--slate-200); }
        #stock-form-grid[hidden] { display: none !important; }
        /* Lista: una ficha por artículo, con la cantidad a la izquierda */
        .stock-filtros { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-bottom: 12px; font-family: 'Outfit', sans-serif; }
        .stock-filtros > label, .stock-filtros > button { display: flex; align-items: center; min-height: 38px; margin: 0; padding: 0 12px; border: 1px solid transparent; border-radius: 20px; box-sizing: border-box; font: 700 13px 'Outfit', sans-serif; letter-spacing: 0; text-transform: none; background: var(--gray-100); color: var(--gray-600); }
        .stock-filtros select { width: auto; margin: 0; padding: 8px 2px 8px 5px; border: none; background: none; font: inherit; color: inherit; cursor: pointer; }
        .stock-filtros option { background: white; color: var(--gray-900); }
        .stock-filtros > button { margin-left: auto; background: var(--red-50); color: #b91c1c; cursor: pointer; }
        .stock-filtros > button[aria-pressed="true"] { background: #b91c1c; color: white; }
        .stock-filtros [hidden] { display: none; }
        .stock-lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 10px; font-family: 'Outfit', sans-serif; }
        .stock-item { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) 40px; gap: 2px 12px; align-items: center; padding: 10px 4px 10px 10px; cursor: pointer; background: white; border: 1px solid var(--gray-200); border-radius: 14px; }
        .stock-cant { grid-row: 1 / 3; min-width: 50px; height: 50px; padding: 0 4px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 12px; background: #ecfdf5; color: #047857; font-size: 19px; font-weight: 800; line-height: 1; }
        .stock-cant small { margin-top: 3px; font-size: 10px; font-weight: 600; }
        .stock-cant.bajo { background: #fef2f2; color: #dc2626; }
        .stock-nombre { align-self: end; font-size: 15px; font-weight: 700; line-height: 1.25; color: var(--gray-900); overflow-wrap: anywhere; }
        button.stock-nombre { padding: 0; border: none; background: none; text-align: left; font-family: inherit; cursor: pointer; }
        .stock-datos { align-self: start; font-size: 13px; color: var(--gray-600); overflow-wrap: anywhere; }
        .stock-datos b { color: var(--gray-900); }
        .stock-datos span { display: inline-block; }
        .stock-datos span + span::before { content: '· '; }
        .stock-codigo { margin-top: 1px; font-size: 11px; }
        .stock-item.con-foto { column-gap: 8px; grid-template-columns: auto 50px minmax(0, 1fr) 40px; }
        .stock-foto { grid-row: 1 / 3; width: 50px; height: 50px; padding: 0; border: none; border-radius: 12px; overflow: hidden; background: var(--gray-100); }
        .stock-foto img, #stockFotoVista { display: block; width: 100%; height: 100%; object-fit: cover; }
        .stock-foto-carga { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
        .stock-foto-carga button { min-height: 40px; padding: 0 12px; border: 1px solid var(--gray-200); border-radius: 8px; background: white; font: 700 13px 'Outfit', sans-serif; color: var(--gray-900); cursor: pointer; }
        .stock-foto-carga #stockFotoVista { width: 56px; height: 56px; border-radius: 10px; }
        #stockFotoCupo { font-weight: 600; text-transform: none; }
        .ficha-sin-foto small { font-size: 12px; }
        .stock-foto-carga [hidden] { display: none !important; }
        body.dark-mode .stock-foto-carga button { background: var(--navy-850); border-color: var(--navy-850); color: var(--slate-50); }
        #fichaStockModal .modal-box { position: relative; width: min(380px, 92vw); max-height: 92vh; overflow-y: auto; box-sizing: border-box; padding: 16px; text-align: left; font-family: 'Outfit', sans-serif; }
        .ficha-foto { display: block; width: 100%; height: min(300px, 42vh); padding: 0; border: none; border-radius: 12px; overflow: hidden; background: var(--gray-100); cursor: pointer; }
        .ficha-foto img { display: block; width: 100%; height: 100%; object-fit: contain; }
        .ficha-sin-foto { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px 12px; border-radius: 12px; background: var(--gray-100); font-size: 14px; color: var(--gray-600); }
        .ficha-nombre { margin: 14px 0 10px; font-size: 18px; font-weight: 800; line-height: 1.25; color: var(--gray-900); overflow-wrap: anywhere; }
        .ficha-datos { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
        .ficha-datos div { min-width: 0; font-size: 16px; font-weight: 800; color: var(--gray-900); overflow-wrap: anywhere; }
        .ficha-datos small { display: block; margin-bottom: 1px; font-size: 12px; font-weight: 600; color: var(--gray-600); }
        .ficha-datos .bajo { color: #dc2626; }
        .ficha-chico { margin: 10px 0 0; font-size: 12px; color: var(--gray-600); overflow-wrap: anywhere; }
        .ficha-btns { display: flex; gap: 8px; margin-top: 16px; }
        .ficha-btns button { flex: 1; min-height: 44px; margin: 0; padding: 0 6px; border: none; border-radius: 10px; background: var(--gray-100); font: 700 14px 'Outfit', sans-serif; color: var(--gray-900); cursor: pointer; }
        .ficha-btns .editar { background: var(--navy-900); color: white; }
        .ficha-btns .borrar { color: var(--danger); }
        .ficha-cerrar { position: absolute; top: 22px; right: 22px; z-index: 1; width: 40px; height: 40px; padding: 0; border: none; border-radius: 50%; background: rgba(8,12,24,0.6); font-size: 18px; color: white; cursor: pointer; }
        body.dark-mode .ficha-foto, body.dark-mode .ficha-sin-foto, body.dark-mode .ficha-btns button { background: var(--navy-850); }
        body.dark-mode .ficha-nombre, body.dark-mode .ficha-datos div, body.dark-mode .ficha-btns button:not(.borrar) { color: var(--slate-50); }
        body.dark-mode .ficha-datos .bajo, body.dark-mode .ficha-btns .borrar { color: #fca5a5; }
        body.dark-mode .ficha-datos small, body.dark-mode .ficha-chico, body.dark-mode .ficha-sin-foto { color: var(--slate-200); }
        .stock-mas { grid-column: -2 / -1; grid-row: 1 / 3; width: 40px; height: 44px; padding: 0; border: none; border-radius: 8px; background: none; font-size: 22px; color: var(--gray-600); cursor: pointer; }
        .stock-mas:hover { background: var(--gray-100); }
        .stock-menu { position: absolute; right: 8px; top: calc(50% + 24px); z-index: 20; min-width: 200px; padding: 6px; background: white; border: 1px solid var(--gray-200); border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); }
        .stock-menu.arriba { top: auto; bottom: calc(50% + 24px); }
        .stock-menu button { display: block; width: 100%; min-height: 44px; padding: 0 12px; border: none; border-radius: 8px; background: none; text-align: left; font: 700 14px 'Outfit', sans-serif; color: var(--gray-900); cursor: pointer; }
        .stock-menu button:hover { background: var(--gray-100); }
        .stock-menu button.borrar { color: var(--danger); }
        .stock-vacio { grid-column: 1 / -1; margin: 0; padding: 24px 12px; text-align: center; font-size: 14px; color: var(--gray-600); }
        body.dark-mode .stock-item, body.dark-mode .stock-menu { background: var(--navy-900); border-color: var(--navy-850); }
        body.dark-mode .stock-nombre, body.dark-mode .stock-datos b, body.dark-mode .stock-menu button:not(.borrar) { color: var(--slate-50); }
        body.dark-mode .stock-datos, body.dark-mode .stock-mas, body.dark-mode .stock-vacio { color: var(--slate-200); }
        body.dark-mode .stock-filtros label { background: var(--navy-900); color: var(--slate-200); }
        body.dark-mode .stock-mas:hover, body.dark-mode .stock-menu button:hover { background: var(--navy-850); }
        body.dark-mode .stock-cant { background: rgba(16,185,129,0.15); color: #6ee7b7; }
        body.dark-mode .stock-cant.bajo { background: rgba(239,68,68,0.18); color: #fca5a5; }
        body.dark-mode .stock-menu button.borrar { color: #fca5a5; }
        @media (max-width: 799px) {
            /* Vista Lista en el celular: cantidad, nombre, foto y precio; el resto está al tocar el artículo */
            #page-stock[data-vista="lista"] .stock-lista { grid-template-columns: minmax(0, 1fr); gap: 0; border: 1px solid var(--gray-200); border-radius: 14px; }
            #page-stock[data-vista="lista"] .stock-item { grid-template-columns: 42px minmax(0, 1fr) auto auto 36px; column-gap: 8px; padding: 4px 2px 4px 8px; border: none; border-bottom: 1px solid var(--gray-200); border-radius: 0; background: none; }
            #page-stock[data-vista="lista"] .stock-item:last-child { border-bottom: none; }
            #page-stock[data-vista="lista"] .stock-item > *:not(.stock-menu) { grid-row: 1; align-self: center; }
            #page-stock[data-vista="lista"] .stock-cant { min-width: 0; height: 32px; border-radius: 8px; font-size: 15px; }
            #page-stock[data-vista="lista"] .stock-cant small, #page-stock[data-vista="lista"] .stock-codigo, #page-stock[data-vista="lista"] .stock-datos > span + span { display: none; }
            #page-stock[data-vista="lista"] .stock-nombre { grid-column: 2; font-size: 14px; }
            #page-stock[data-vista="lista"] .stock-foto { grid-column: 3; width: 34px; height: 34px; border-radius: 8px; }
            #page-stock[data-vista="lista"] .stock-datos { grid-column: 4; white-space: nowrap; }
            #page-stock[data-vista="lista"] .stock-mas { width: 36px; }
            body.dark-mode #page-stock[data-vista="lista"] .stock-lista, body.dark-mode #page-stock[data-vista="lista"] .stock-item { border-color: var(--navy-850); }
        }
        @media (min-width: 800px) {
            /* Vista Lista: un artículo por renglón, con los datos en columnas */
            #page-stock[data-vista="lista"] .stock-lista { grid-template-columns: minmax(0, 1fr); gap: 0; border: 1px solid var(--gray-200); border-radius: 14px; }
            #page-stock[data-vista="lista"] .stock-item { grid-template-columns: 74px 38px minmax(0, 1fr) auto 40px; column-gap: 12px; padding: 5px 6px 5px 10px; border: none; border-bottom: 1px solid var(--gray-200); border-radius: 0; background: none; }
            #page-stock[data-vista="lista"] .stock-item:last-child { border-bottom: none; }
            #page-stock[data-vista="lista"] .stock-item:hover { background: var(--gray-50); }
            #page-stock[data-vista="lista"] .stock-item > * { grid-row: 1; align-self: center; }
            #page-stock[data-vista="lista"] .stock-cant { flex-direction: row; gap: 4px; height: 32px; border-radius: 8px; font-size: 15px; }
            #page-stock[data-vista="lista"] .stock-cant small { margin: 0; }
            #page-stock[data-vista="lista"] .stock-foto { grid-column: 2; width: 38px; height: 38px; border-radius: 8px; }
            #page-stock[data-vista="lista"] .stock-nombre { grid-column: 3; }
            #page-stock[data-vista="lista"] .stock-datos { grid-column: 4; display: grid; grid-template-columns: 105px 135px 215px; gap: 12px; align-items: center; }
            #page-stock[data-vista="lista"] .stock-datos > span::before { content: none; }
            #page-stock[data-vista="lista"] .stock-codigo { margin: 0; }
            body.dark-mode #page-stock[data-vista="lista"] .stock-lista, body.dark-mode #page-stock[data-vista="lista"] .stock-item { border-color: var(--navy-850); }
            body.dark-mode #page-stock[data-vista="lista"] .stock-item:hover { background: var(--navy-900); }
        }
        @media (max-width: 599px) {
            /* Stock: mantener padding y gap propios */
            #stock-form-grid {
                padding: 16px !important;
                gap: 10px !important;
                background: var(--indigo-50) !important;
                border: 1px solid var(--indigo-100) !important;
                border-radius: 12px !important;
                margin-bottom: 20px !important;
                display: grid !important;
                grid-template-columns: 1fr 1fr 1fr !important;
            }
            #stock-form-grid input, #stock-form-grid select {
                font-size: 15px !important;
                padding: 11px 12px !important;
            }
            /* Artículo: fila completa */
            .stock-field-full  { grid-column: 1 / -1 !important; }
            /* Código: 2 cols, Cantidad: 1 col — misma fila */
            .stock-field-codigo{ grid-column: 1 / 3 !important; }
            .stock-field-cant  { grid-column: 3 / 4 !important; }
            /* Costo y Precio: 1 col cada uno + 1 col vacía para no estirar */
            .stock-field-half  { grid-column: span 1 !important; }
            #stock-form-grid div.full { grid-column: 1 / -1 !important; }
        }
    `;

    const CONTENIDO = `
     <h2 style="margin-top:0; display:flex; align-items:center; gap:10px;">📦 Control de Stock <span id="campana-stock" title="Configurar stock mínimo de alerta" onclick="abrirConfigStockMinimoGlobal()" style="cursor:pointer; font-size:22px; display:inline;">🔔</span></h2>
     <div style="margin-bottom: 15px; margin-top: 10px; display:flex; gap:8px; align-items:center;">
      <input type="text" id="search-stock" placeholder="🔎 Buscar repuesto en inventario..." onkeyup="renderStock()" style="flex:1; padding:12px; border-radius:8px; border:1px solid var(--gray-200); box-sizing: border-box; font-size:15px;">
      <button type="button" class="btn-scan-inline" onclick="abrirScanner('stock-buscar')" title="Escanear código de barras">📷 Scan</button>
     </div>
     <div class="stock-barra">
      <button type="button" id="btnNuevoStock" class="btn btn-main" onclick="nuevoStock()">➕ AGREGAR ARTÍCULO</button>
      <button type="button" onclick="abrirImportador('stock')" class="btn-importar">📥 Importar Excel</button>
     </div>
     <p id="stockCupo" hidden></p>
     <div class="form-grid" id="stock-form-grid" hidden>
      <input type="hidden" id="stockId">
      <input type="hidden" id="stockMinimo">
      <div class="stock-field-full">
       <label>Artículo/Repuesto</label><input type="text" id="stockNombre" placeholder="Ej: Módulo Samsung A10" inputmode="text" autocomplete="off" required>
      </div>
      <div class="stock-field-codigo">
       <label>Código de barras</label>
       <div style="display:flex; gap:6px; align-items:stretch;">
        <input type="text" id="stockCodigo" placeholder="Ej: 7798010922148" inputmode="text" autocomplete="off" style="letter-spacing:1px; flex:1; min-width:0;">
        <button type="button" class="btn-scan-inline" style="padding:0 10px; font-size:11px; flex-shrink:0;" onclick="abrirScanner('stock-codigo')" title="Escanear código">📷 Scan</button>
       </div>
      </div>
      <div class="stock-field-cant">
       <label>Cantidad (Und)</label><input type="number" id="stockCantidad" inputmode="decimal" placeholder="0" min="0" required>
      </div>
      <div class="stock-field-half">
       <label>Costo Unitario $</label><input type="text" id="stockCosto" inputmode="decimal" placeholder="0" oninput="formatInput(this)">
      </div>
      <div class="stock-field-half">
       <label>Precio Venta $</label><input type="text" id="stockPrecio" inputmode="decimal" placeholder="0" oninput="formatInput(this)">
      </div>
      <div class="stock-field-full">
       <label>Foto (opcional) <span id="stockFotoCupo"></span></label>
       <div class="stock-foto-carga">
        <img id="stockFotoVista" alt="Foto del artículo" hidden>
        <button type="button" onclick="pedirFotoStock('stockFotoCam')">📷 Cámara</button>
        <button type="button" onclick="pedirFotoStock('stockFotoGal')">🖼️ Galería</button>
        <button type="button" id="btnQuitarFotoStock" onclick="ponerFotoStock('')" hidden>Quitar foto</button>
        <input type="file" id="stockFotoCam" accept="image/*" capture="environment" style="display:none" onchange="elegirFotoStock(this)">
        <input type="file" id="stockFotoGal" accept="image/*" style="display:none" onchange="elegirFotoStock(this)">
       </div>
      </div>
      <div class="full" style="display: flex; gap:10px;">
       <button type="button" id="btnGuardarStock" class="btn btn-main" onclick="guardarStock()">GUARDAR ARTÍCULO</button>
       <button type="button" id="btnLimpiarStock" class="btn" onclick="cerrarFormStock()" style="background:var(--slate-400); color:white;">CERRAR</button>
      </div>
     </div>
     <div class="stock-filtros">
      <label>Ordenar: <select id="stockOrden" onchange="ordenarStock(this.value)">
       <option value="nombre">Nombre</option>
       <option value="cantidad">Menos stock</option>
       <option value="-cantidad">Más stock</option>
       <option value="-precioVenta">Más caro</option>
       <option value="precioVenta">Más barato</option>
       <option value="-costo">Mayor costo</option>
       <option value="costo">Menor costo</option>
      </select></label>
      ${botonesVista('stock')}
      <button type="button" id="btnPocoStock" onclick="verPocoStock()" aria-pressed="false" hidden></button>
     </div>
     <div class="stock-lista" id="bodyStock"></div>
    `;

    const MODAL_FICHA = `
   <div id="fichaStockModal" class="modal-overlay" onclick="if (event.target === this) cerrarFichaStock()">
    <div class="modal-box" role="dialog" aria-label="Artículo">
     <button type="button" class="ficha-cerrar" onclick="cerrarFichaStock()" aria-label="Cerrar">✕</button>
     <div id="fichaStockCuerpo"></div>
     <input type="file" id="fichaFotoCam" accept="image/*" capture="environment" style="display:none" onchange="agregarFotoFicha(this)">
     <input type="file" id="fichaFotoGal" accept="image/*" style="display:none" onchange="agregarFotoFicha(this)">
    </div>
   </div>
    `;

    const MODAL_BORRAR = `
   <div id="deleteStockModal" class="modal-overlay" style="z-index: 5500;">
    <div class="modal-box">
     <div style="font-size: 40px; margin-bottom: 10px;">🗑️</div>
     <p style="color: var(--danger); font-weight: bold; font-size: 18px; margin-top: 0;">¿Eliminar Artículo?</p>
     <p style="font-size: 14px; color: var(--gray-600); margin-bottom: 20px;">Este artículo se borrará de tu inventario. Esta acción no se puede deshacer.</p>
     <div style="display:flex; gap:10px; margin-top:20px;">
      <button onclick="document.getElementById('deleteStockModal').style.display='none'" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:bold; cursor:pointer;">CANCELAR</button>
      <button onclick="ejecutarBorradoStock()" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--danger); color:white; font-weight:bold; cursor:pointer;">SÍ, BORRAR</button>
     </div>
    </div>
   </div>
    `;

    let idStockParaBorrar = null;
    // Orden de la lista: el campo, con "-" adelante si va de mayor a menor.
    let ordenStock = 'nombre';
    let soloPocoStock = false;

    // Foto del formulario: '' (sin foto), el link de la ya guardada o la recién elegida (data:), que se sube al guardar.
    let fotoStock = '';
    const esFotoValida = (f) => /^(https:\/\/|data:image\/)/.test(f || '');
    function ponerFotoStock(foto) {
        fotoStock = foto;
        const vista = document.getElementById('stockFotoVista');
        vista.hidden = !foto;
        if (foto) vista.src = foto; else vista.removeAttribute('src');
        document.getElementById('btnQuitarFotoStock').hidden = !foto;
    }
    // Cuántos artículos pueden tener foto según el plan (_maxFotosStock, en index.html).
    // Los que ya tienen la conservan siempre, y cambiarla no suma.
    const articulosConFoto = () => stockData.filter(i => esFotoValida(i.foto)).length;
    const textoCupoFotos = () => _maxFotosStock() === Infinity ? '' : `${articulosConFoto()} de ${_maxFotosStock()} artículos con foto`;
    function hayLugarParaFoto(id) {
        return esFotoValida((stockData.find(x => x.id === id) || {}).foto) || articulosConFoto() < _maxFotosStock();
    }
    function avisoSinLugar() {
        const max = _maxFotosStock(), anual = window.LIMITES.fotosStock.anual;
        return `Tu plan permite ${max} ${max === 1 ? 'artículo' : 'artículos'} con foto y ya llegaste.` + (hayLugarParaArticulo() ? ' Podés seguir cargando artículos sin foto.' : '') +
            (anual > max ? ` Con el plan Anual son ${anual}.` : '');
    }
    // Cuántos artículos se pueden cargar según el plan (_maxArticulosStock, en index.html).
    // Si ya hay de más, no se pierde ninguno: solo no se pueden sumar nuevos.
    const hayLugarParaArticulo = () => stockData.length < _maxArticulosStock();
    function pedirFotoStock(campo) {
        const id = campo.startsWith('ficha') ? fichaStockDe : document.getElementById('stockId').value;
        if (!hayLugarParaFoto(id)) { showToast(avisoSinLugar(), "#f59e0b", 7000); return; }
        document.getElementById(campo).click();
    }
    function actualizarCupoFotosStock() {
        const max = _maxArticulosStock(), total = document.getElementById('stockCupo');
        total.hidden = max === Infinity;
        total.textContent = total.hidden ? '' : `${stockData.length} de ${max} ${max === 1 ? 'artículo' : 'artículos'} de tu plan`;
        const cupo = textoCupoFotos();
        document.getElementById('stockFotoCupo').textContent = cupo && '· ' + cupo;
        if (fichaStockDe) dibujarFichaStock();
    }
    // Se achica a 500 px: alcanza para reconocer el artículo y gasta poca cuota de fotos.
    function elegirFotoStock(input) {
        const archivo = input.files[0];
        input.value = '';
        if (archivo) comprimirImagen(archivo, 500, 0.7, ponerFotoStock);
    }
    function verFotoStock(id) {
        const item = stockData.find(x => x.id === id);
        if (item && esFotoValida(item.foto)) openViewer(item.foto);
    }

    async function guardarStock() {
        if(isClientMode) return;
        const id = document.getElementById('stockId').value;
        const n = document.getElementById('stockNombre').value.trim();
        const c = parseInt(document.getElementById('stockCantidad').value);
        const costo = parseMoney(document.getElementById('stockCosto').value);
        const precio = parseMoney(document.getElementById('stockPrecio').value);
        const minimo = parseInt(document.getElementById('stockMinimo').value) || 0;
        const codigo = (document.getElementById('stockCodigo').value || '').trim();

        if(!n || isNaN(c)) { showToast("Nombre y cantidad requeridos", "#dc2626"); return; }
        if (!id && !hayLugarParaArticulo()) { showToast(_avisoStockLleno(), '#f59e0b', 8000); return; }

        let foto = fotoStock, avisoFoto = '';
        if (foto.startsWith('data:') && !hayLugarParaFoto(id)) {
            // Se llenó mientras tanto, por ejemplo desde otro dispositivo.
            foto = '';
            avisoFoto = 'Artículo guardado sin la foto. ' + avisoSinLugar();
        } else if (foto.startsWith('data:')) {
            mostrarLoader("Subiendo foto...");
            foto = window.estaOnline === false ? null : await subirACloudinary(foto);
            if (!foto) {
                // El artículo se guarda igual, con la foto que ya tenía.
                foto = (stockData.find(x => x.id === id) || {}).foto || '';
                avisoFoto = "Artículo guardado, pero la foto no se pudo subir. Agregala cuando tengas internet.";
            }
        }
        const avisar = (msg) => avisoFoto ? showToast(avisoFoto, "#f59e0b", 6000) : showToast(msg, "#059669");

        const data = { nombre: n, cantidad: c, costo: costo, precioVenta: precio, stockMinimo: minimo, codigo: codigo, foto: foto || null };
        const pathStock = fbPathStock();
        const anterior = (stockData.find(x => x.id === id) || {}).foto;
        const noGuardado = (err) => {
            if (foto && foto !== anterior) borrarFotosNube([foto]);
            ocultarLoader();
            showToast(mensajeFirebaseAmigable(err), '#dc2626');
        };
        
        mostrarLoader("Guardando stock...");
        if(id) {
            db.ref(pathStock).child(id).update(data).then(() => { 
                const index = stockData.findIndex(x => x.id === id);
                if(index !== -1) stockData[index] = { id: id, ...data };
                cerrarFormStock();
                ocultarLoader(); 
                avisar("STOCK ACTUALIZADO"); 
                renderStock();
                if (anterior && anterior !== foto) borrarFotosNube([anterior]);
            }, noGuardado);
        } else {
            const nuevaRef = db.ref(pathStock).push();
            nuevaRef.set(data).then(() => { 
                // El listener child_added de Firebase ya pudo haber agregado el ítem (evento local optimista): upsert para no duplicar
                const idxNuevo = stockData.findIndex(x => x.id === nuevaRef.key);
                if (idxNuevo !== -1) stockData[idxNuevo] = { id: nuevaRef.key, ...data };
                else stockData.push({ id: nuevaRef.key, ...data });
                soloPocoStock = false; // para que se vea el artículo nuevo
                limpiarStock(); 
                ocultarLoader(); 
                avisar("ARTÍCULO CREADO"); if (typeof actualizarOnboarding === "function") actualizarOnboarding();
                renderStock();
            }, noGuardado);
        }
    }

    function limpiarStock() {
        document.getElementById('stockId').value = "";
        document.getElementById('stockNombre').value = "";
        document.getElementById('stockCantidad').value = "";
        document.getElementById('stockCosto').value = "";
        document.getElementById('stockPrecio').value = "";
        document.getElementById('stockMinimo').value = "";
        document.getElementById('stockCodigo').value = "";
        document.getElementById('search-stock').value = "";
        ponerFotoStock('');
        
        // Resetear botón de Guardar
        const btnGuardar = document.getElementById('btnGuardarStock');
        if (btnGuardar) {
            btnGuardar.innerText = "GUARDAR ARTÍCULO";
            btnGuardar.style.background = ""; 
        }
        // Resetear botón de Limpiar/Cancelar
        const btnLimpiar = document.getElementById('btnLimpiarStock');
        if (btnLimpiar) {
            btnLimpiar.innerText = "CERRAR";
        }
        document.getElementById('stockNombre').focus();
    }

    // El formulario está cerrado hasta que se toca Agregar o Editar.
    function verFormStock(ver) {
        document.getElementById('stock-form-grid').hidden = !ver;
        document.getElementById('btnNuevoStock').style.display = ver ? 'none' : '';
        actualizarCupoFotosStock();
    }
    function nuevoStock() {
        if (!hayLugarParaArticulo()) { showToast(_avisoStockLleno(), '#f59e0b', 8000); return; }
        verFormStock(true);
        document.getElementById('stockNombre').focus();
    }
    function cerrarFormStock() { limpiarStock(); verFormStock(false); renderStock(); }

    function editarStock(id) {
        const item = stockData.find(x => x.id === id); if(!item) return;
        verFormStock(true);
        document.getElementById('stockId').value = item.id;
        document.getElementById('stockNombre').value = item.nombre;
        document.getElementById('stockCantidad').value = item.cantidad;
        document.getElementById('stockCosto').value = item.costo ? mostrarMonto(item.costo) : "";
        document.getElementById('stockPrecio').value = item.precioVenta ? mostrarMonto(item.precioVenta) : "";
        document.getElementById('stockMinimo').value = item.stockMinimo || "";
        document.getElementById('stockCodigo').value = item.codigo || "";
        ponerFotoStock(esFotoValida(item.foto) ? item.foto : '');
        
        // Cambiar a modo Actualizar
        const btnGuardar = document.getElementById('btnGuardarStock');
        if (btnGuardar) {
            btnGuardar.innerText = "ACTUALIZAR ARTÍCULO";
            btnGuardar.style.background = "#f59e0b";
        }
        // Cambiar texto de Limpiar a Cancelar
        const btnLimpiar = document.getElementById('btnLimpiarStock');
        if (btnLimpiar) {
            btnLimpiar.innerText = "CANCELAR";
        }
        
        showToast("MODO EDICIÓN ✏️", "#f59e0b");
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function confirmarBorrarStock(id) {
        idStockParaBorrar = id;
        document.getElementById('deleteStockModal').style.display = 'flex';
    }

    function ejecutarBorradoStock() {
        if(!idStockParaBorrar) return;
        const pathStock = fbPathStock();
        
        const { foto } = stockData.find(item => item.id === idStockParaBorrar) || {};
        mostrarLoader("Eliminando...");
        db.ref(pathStock).child(idStockParaBorrar).remove().then(() => {
            if (foto) borrarFotosNube([foto]);
            stockData = stockData.filter(item => item.id !== idStockParaBorrar);
            idStockParaBorrar = null;
            document.getElementById('deleteStockModal').style.display = 'none';
            ocultarLoader();
            showToast("ARTÍCULO ELIMINADO", "#dc2626");
            renderStock();
        }).catch(err => {
            ocultarLoader();
            showToast(mensajeFirebaseAmigable(err), '#dc2626');
        });
    }

    function ordenarStock(orden) { ordenStock = orden; renderStock(); }
    function verPocoStock() { soloPocoStock = !soloPocoStock; renderStock(); }

    // Menú ⋮ de cada artículo: uno solo abierto a la vez.
    let menuStockDe = null; // artículo con el menú abierto
    function cerrarMenuStock() {
        menuStockDe = null;
        const menu = document.querySelector('.stock-menu');
        if (!menu) return;
        menu.parentElement.style.zIndex = '';
        menu.previousElementSibling.setAttribute('aria-expanded', 'false');
        menu.remove();
    }
    function menuStock(boton, id) {
        const estabaAbierto = boton.getAttribute('aria-expanded') === 'true';
        cerrarMenuStock();
        if (estabaAbierto) return;
        boton.insertAdjacentHTML('afterend', `<div class="stock-menu">
            <button type="button" onclick="editarStock('${id}')">✏️ Editar</button>
            <button type="button" onclick="abrirConfigStockMinimo('${id}')">🔔 Alerta de poco stock</button>
            <button type="button" class="borrar" onclick="confirmarBorrarStock('${id}')">🗑️ Borrar</button>
        </div>`);
        menuStockDe = id;
        boton.setAttribute('aria-expanded', 'true');
        boton.parentElement.style.zIndex = 30;
        const menu = boton.nextElementSibling;
        // Si abajo no entra, se abre para arriba.
        if (menu.getBoundingClientRect().bottom > window.innerHeight - 10) menu.classList.add('arriba');
    }
    document.addEventListener('click', (e) => { if (!e.target.closest('.stock-mas')) cerrarMenuStock(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cerrarMenuStock(); if (document.getElementById('viewerModal').style.display !== 'flex') cerrarFichaStock(); } });

    // Ficha del artículo: se abre al tocarlo en la lista.
    let fichaStockDe = null;
    function abrirFichaStock(id) {
        if (menuStockDe) return; // ese toque solo cierra el menú ⋮
        fichaStockDe = id;
        dibujarFichaStock();
        document.getElementById('fichaStockModal').style.display = 'flex';
    }
    function cerrarFichaStock() {
        fichaStockDe = null;
        document.getElementById('fichaStockModal').style.display = 'none';
    }
    function dibujarFichaStock() {
        const i = stockData.find(x => x.id === fichaStockDe);
        if (!i) { cerrarFichaStock(); return; }
        const chico = [];
        if (i.stockMinimo > 0) chico.push('Mínimo: ' + i.stockMinimo);
        if (i.codigo) chico.push('Código de barras: ' + escaparHTML(i.codigo));
        document.getElementById('fichaStockCuerpo').innerHTML = `
            ${esFotoValida(i.foto)
                ? `<button type="button" class="ficha-foto" onclick="verFotoStock('${i.id}')" aria-label="Ver la foto en grande"><img src="${escaparHTML(i.foto)}" alt=""></button>`
                : `<div class="ficha-sin-foto">Este artículo no tiene foto
                    <div class="stock-foto-carga">
                        <button type="button" onclick="pedirFotoStock('fichaFotoCam')">📷 Cámara</button>
                        <button type="button" onclick="pedirFotoStock('fichaFotoGal')">🖼️ Galería</button>
                    </div><small>${textoCupoFotos()}</small></div>`}
            <p class="ficha-nombre">${escaparHTML(i.nombre)}</p>
            <div class="ficha-datos">
                <div${esStockBajo(i) ? ' class="bajo"' : ''}><small>Stock</small>${i.cantidad}</div>
                <div><small>Venta</small>${i.precioVenta ? fmt.format(i.precioVenta) : '—'}</div>
                <div><small>Costo</small>${i.costo ? fmt.format(i.costo) : '—'}</div>
            </div>
            ${chico.length ? `<p class="ficha-chico">${chico.join(' · ')}</p>` : ''}
            <div class="ficha-btns">
                <button type="button" class="editar" onclick="cerrarFichaStock(); editarStock('${i.id}')">✏️ Editar</button>
                <button type="button" onclick="cerrarFichaStock(); abrirConfigStockMinimo('${i.id}')">🔔 Alerta</button>
                <button type="button" class="borrar" onclick="cerrarFichaStock(); confirmarBorrarStock('${i.id}')">🗑️ Borrar</button>
            </div>`;
    }
    // Foto elegida desde la ficha: se guarda en el momento.
    function agregarFotoFicha(input) {
        const archivo = input.files[0], id = fichaStockDe;
        input.value = '';
        if (!archivo || !id) return;
        if (!hayLugarParaFoto(id)) { showToast(avisoSinLugar(), "#f59e0b", 7000); return; }
        if (window.estaOnline === false) { showToast("Para agregar una foto necesitás internet.", "#f59e0b"); return; }
        comprimirImagen(archivo, 500, 0.7, async (b64) => {
            mostrarLoader("Subiendo foto...");
            const foto = await subirACloudinary(b64);
            if (!foto) { ocultarLoader(); showToast("No se pudo subir la foto. Probá de nuevo.", "#dc2626"); return; }
            try {
                await db.ref(fbPathStock()).child(id).update({ foto });
            } catch (err) {
                borrarFotosNube([foto]);
                ocultarLoader();
                showToast(mensajeFirebaseAmigable(err), '#dc2626');
                return;
            }
            const item = stockData.find(x => x.id === id);
            if (item) item.foto = foto;
            // Si estaba abierto en el formulario, que al guardar no la saque.
            if (document.getElementById('stockId').value === id && !fotoStock) ponerFotoStock(foto);
            ocultarLoader();
            showToast("FOTO GUARDADA", "#059669");
            renderStock();
        });
    }

    function renderStock() {
        actualizarCupoFotosStock();
        const bus = normalizarBusqueda(document.getElementById('search-stock').value);
        const body = document.getElementById('bodyStock');

        // Calcular stock bajo para la campana (usa mínimo global como fallback)
        const stockBajoItems = stockData.filter(i => esStockBajo(i));
        const campana = document.getElementById('campana-stock');
        if (campana) {
            if (stockBajoItems.length > 0) {
                campana.innerHTML = `🔔<sup style="background:var(--danger);color:white;border-radius:50%;padding:1px 5px;font-size:10px;font-weight:800;vertical-align:top;">${stockBajoItems.length}</sup>`;
                campana.title = `${stockBajoItems.length} artículo(s) con stock bajo — clic para configurar`;
            } else {
                campana.innerHTML = '🔔';
                campana.title = 'Configurar stock mínimo de alerta';
            }
        }

        if (!stockBajoItems.length) soloPocoStock = false;
        const btnPoco = document.getElementById('btnPocoStock');
        btnPoco.hidden = !stockBajoItems.length;
        btnPoco.textContent = `${soloPocoStock ? '✕' : '⚠️'} Poco stock (${stockBajoItems.length})`;
        btnPoco.setAttribute('aria-pressed', soloPocoStock);

        const campo = ordenStock.replace('-', '');
        const sentido = ordenStock[0] === '-' ? -1 : 1;
        const filtrados = (soloPocoStock ? stockBajoItems : stockData).filter(i => normalizarBusqueda(i.nombre).includes(bus));
        filtrados.sort((a, b) => (campo !== 'nombre' && ((a[campo] || 0) - (b[campo] || 0)) * sentido) || a.nombre.localeCompare(b.nombre));

        if (!filtrados.length) {
            body.innerHTML = `<p class="stock-vacio">${!stockData.length ? 'Todavía no hay artículos cargados.' : soloPocoStock ? 'Ningún artículo con poco stock coincide con la búsqueda.' : 'No se encontró ningún artículo.'}</p>`;
            return;
        }
        const menuDe = menuStockDe;
        body.innerHTML = filtrados.map(i => {
            const datos = [
                `<b>${i.precioVenta ? fmt.format(i.precioVenta) : 'Sin precio'}</b>`,
                i.costo ? 'Costo ' + fmt.format(i.costo) : 'Sin costo'
            ];
            const chico = [];
            if (i.stockMinimo > 0) chico.push('Mín. ' + i.stockMinimo);
            if (i.codigo) chico.push('Cód. ' + escaparHTML(i.codigo));
            const partes = (lista) => lista.map(t => `<span>${t}</span>`).join(' ');
            const conFoto = esFotoValida(i.foto);
            return `
                <div class="stock-item${conFoto ? ' con-foto' : ''}" onclick="if (!event.target.closest('.stock-mas, .stock-menu')) abrirFichaStock('${i.id}')">
                    <div class="stock-cant${esStockBajo(i) ? ' bajo' : ''}">${i.cantidad}<small>stock</small></div>
                    ${conFoto ? `<div class="stock-foto"><img src="${escaparHTML(i.foto)}" alt="" loading="lazy"></div>` : ''}
                    <button type="button" class="stock-nombre">${escaparHTML(i.nombre)}</button>
                    <div class="stock-datos">${partes(datos)}${chico.length ? `<div class="stock-codigo">${partes(chico)}</div>` : ''}</div>
                    <button type="button" class="stock-mas" data-id="${i.id}" onclick="menuStock(this, '${i.id}')" aria-label="Opciones de ${escaparHTML(i.nombre)}" aria-expanded="false">⋮</button>
                </div>`;
        }).join('');
        // La lista se redibuja sola al llegar cambios: si había un menú abierto, sigue abierto.
        menuStockDe = null;
        const botonMenu = menuDe && [...body.querySelectorAll('.stock-mas')].find(b => b.dataset.id === menuDe);
        if (botonMenu) menuStock(botonMenu, menuDe);
    }

    // ====== MODAL CONFIGURAR STOCK MÍNIMO GLOBAL ======
    // Carga el valor guardado en Firebase y permite cambiarlo para todos los artículos
    function abrirConfigStockMinimoGlobal() {
        const pathMin = fbPathPerfil() + '/stockMinimoGlobal';

        let modal = document.getElementById('modalStockMinGlobal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'modalStockMinGlobal';
            modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.82);z-index:15000;display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
            modal.innerHTML = `
              <div style="background:#fff;border-radius:22px;width:88%;max-width:360px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,0.5);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
                <div style="background:linear-gradient(135deg,var(--primary) 0%,var(--secondary) 100%);padding:28px 24px 22px;text-align:center;">
                  <div style="width:64px;height:64px;background:rgba(255,255,255,0.12);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:32px;box-shadow:0 4px 18px rgba(0,0,0,0.3);">🔔</div>
                  <h3 style="margin:0 0 6px;font-size:19px;font-weight:900;font-family:'Outfit',sans-serif;color:white;letter-spacing:-0.3px;">Stock Mínimo Global</h3>
                  <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.7);font-family:'Outfit',sans-serif;line-height:1.5;">Definí el número de unidades mínimas para <b style="color:white;">todos los artículos</b> del inventario.<br>Los que tengan un mínimo propio configurado lo usarán en su lugar.</p>
                </div>
                <div style="padding:22px 22px 8px;">
                  <label style="font-size:11px;font-weight:800;color:var(--gray-600);text-transform:uppercase;display:block;margin-bottom:10px;letter-spacing:0.5px;">Cantidad mínima de alerta</label>
                  <div style="display:flex;align-items:center;gap:12px;">
                    <button onclick="var v=parseInt(document.getElementById('inputStockMinGlobal').value)||0; if(v>0){document.getElementById('inputStockMinGlobal').value=v-1;}" style="width:44px;height:44px;border-radius:10px;border:1.5px solid var(--gray-200);background:var(--gray-50);font-size:22px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--gray-700);flex-shrink:0;">−</button>
                    <input type="number" id="inputStockMinGlobal" inputmode="decimal" min="0" placeholder="2" style="flex:1;padding:12px;border:1.5px solid var(--gray-200);border-radius:12px;font-size:28px;font-weight:900;box-sizing:border-box;font-family:'Outfit',sans-serif;text-align:center;color:var(--gray-900);">
                    <button onclick="var v=parseInt(document.getElementById('inputStockMinGlobal').value)||0; document.getElementById('inputStockMinGlobal').value=v+1;" style="width:44px;height:44px;border-radius:10px;border:1.5px solid var(--gray-200);background:var(--gray-50);font-size:22px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--gray-700);flex-shrink:0;">+</button>
                  </div>
                  <p style="margin:10px 0 0;font-size:12px;color:var(--slate-400);font-family:'Outfit',sans-serif;">Ponelo en <b>0</b> para desactivar las alertas de stock bajo globalmente.</p>
                </div>
                <div id="stockMinGlobalInfo" style="margin:0 22px 4px;padding:10px 12px;background:var(--blue-50);border-radius:10px;border:1px solid var(--blue-200);font-size:12px;color:var(--blue-700);font-family:'Outfit',sans-serif;display:none;"></div>
                <div style="padding:16px 22px 22px;display:flex;flex-direction:column;gap:9px;">
                  <button id="btnGuardarStockMinGlobal" style="width:100%;padding:15px;border:none;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;font-family:'Outfit',sans-serif;background:linear-gradient(135deg,var(--secondary),var(--navy-700));color:white;box-shadow:0 4px 18px rgba(30,77,140,0.4);transition:all 0.18s;letter-spacing:0.2px;">💾 GUARDAR PARA TODOS</button>
                  <button onclick="document.getElementById('modalStockMinGlobal').style.display='none'" style="width:100%;padding:11px;border:none;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;font-family:'Outfit',sans-serif;background:transparent;color:var(--gray-500);">Cancelar</button>
                </div>
              </div>`;
            document.body.appendChild(modal);
        }

        // Cargar valor actual de Firebase
        modal.style.display = 'flex';
        const input = document.getElementById('inputStockMinGlobal');
        const infoEl = document.getElementById('stockMinGlobalInfo');
        input.value = minimoGlobalStock();
        infoEl.style.display = 'none';

        db.ref(pathMin).once('value', snap => {
            const val = snap.val();
            if (val !== null && val !== undefined) {
                window._stockMinimoGlobal = val;
                input.value = val;
            }
            // Mostrar cuántos artículos se ven afectados
            const minimoActual = parseInt(input.value) || 2;
            const afectados = stockData.filter(i => !(i.stockMinimo > 0)).length;
            if (afectados > 0) {
                infoEl.style.display = 'block';
                infoEl.innerHTML = `ℹ️ Este valor se aplicará como alerta en <b>${afectados} artículo(s)</b> que no tienen mínimo personalizado.`;
            }
        });

        // Actualizar contador al cambiar el input
        input.oninput = function() {
            const afectados = stockData.filter(i => !(i.stockMinimo > 0)).length;
            if (afectados > 0) {
                infoEl.style.display = 'block';
                infoEl.innerHTML = `ℹ️ Este valor se aplicará como alerta en <b>${afectados} artículo(s)</b> que no tienen mínimo personalizado.`;
            }
        };

        document.getElementById('btnGuardarStockMinGlobal').onclick = function() {
            const nuevoMin = parseInt(input.value) || 0;
            mostrarLoader('Guardando configuración...');
            db.ref(pathMin).set(nuevoMin).then(() => {
                window._stockMinimoGlobal = nuevoMin;
                modal.style.display = 'none';
                ocultarLoader();
                showToast(nuevoMin === 0 ? '🔕 Alertas globales de stock bajo desactivadas' : `🔔 Stock mínimo global: ${nuevoMin} unidad${nuevoMin !== 1 ? 'es' : ''}`, '#1e4d8c');
                renderStock();
            }).catch(() => { ocultarLoader(); showToast('Error al guardar', '#dc2626'); });
        };
    }

    // ====== MODAL CONFIGURAR STOCK MÍNIMO INDIVIDUAL (botón 🔔 por fila) ======
    function abrirConfigStockMinimo(id) {
        const item = stockData.find(x => x.id === id);
        if (!item) return;
        const valorActual = item.stockMinimo > 0 ? item.stockMinimo : '';
        const nombre = item.nombre || '';
        const minimoGlobal = minimoGlobalStock();

        let modal = document.getElementById('modalConfigStockMin');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'modalConfigStockMin';
            modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.78);z-index:15000;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);';
            modal.innerHTML = `
              <div style="background:#fff;border-radius:20px;width:88%;max-width:340px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.45);animation:slideUpModal 0.22s cubic-bezier(.34,1.4,.64,1);">
                <div style="background:linear-gradient(135deg,var(--amber-100),var(--amber-200));text-align:center;padding:22px 20px 14px;font-size:42px;line-height:1;">🔔</div>
                <div style="padding:18px 22px 6px;">
                  <h3 style="margin:0 0 4px;font-size:17px;font-weight:900;font-family:'Outfit',sans-serif;color:var(--gray-900);letter-spacing:-0.3px;">Stock Mínimo Personalizado</h3>
                  <p id="configStockMinNombre" style="margin:0 0 4px;font-size:13px;color:var(--secondary);font-weight:700;font-family:'Outfit',sans-serif;"></p>
                  <p id="configStockMinGlobalInfo" style="margin:0 0 14px;font-size:11px;color:var(--gray-500);font-family:'Outfit',sans-serif;"></p>
                  <label style="font-size:11px;font-weight:800;color:var(--gray-600);text-transform:uppercase;display:block;margin-bottom:6px;">Mínimo para este artículo</label>
                  <input type="number" id="inputConfigStockMin" inputmode="decimal" min="0" placeholder="Usar el global" style="width:100%;padding:12px 14px;border:1.5px solid var(--gray-200);border-radius:10px;font-size:16px;font-weight:700;box-sizing:border-box;font-family:'Outfit',sans-serif;text-align:center;">
                  <p style="margin:8px 0 0;font-size:11px;color:var(--slate-400);font-family:'Outfit',sans-serif;">Dejalo vacío o en 0 para usar el mínimo global.</p>
                </div>
                <div style="padding:16px 22px 20px;display:flex;flex-direction:column;gap:9px;">
                  <button id="btnGuardarConfigStockMin" style="width:100%;padding:14px;border:none;border-radius:12px;font-size:14px;font-weight:800;cursor:pointer;font-family:'Outfit',sans-serif;background:linear-gradient(135deg,var(--warning),var(--amber-700));color:white;box-shadow:0 4px 14px rgba(217,119,6,0.3);transition:all 0.18s;">💾 GUARDAR</button>
                  <button onclick="document.getElementById('modalConfigStockMin').style.display='none'" style="width:100%;padding:11px;border:none;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;font-family:'Outfit',sans-serif;background:transparent;color:var(--gray-500);">Cancelar</button>
                </div>
              </div>`;
            document.body.appendChild(modal);
        }

        document.getElementById('configStockMinNombre').textContent = '📦 ' + nombre;
        document.getElementById('configStockMinGlobalInfo').textContent = (minimoGlobal === 0 ? 'Alertas globales desactivadas (mínimo global en 0)' : `Mínimo global actual: ${minimoGlobal} unidad${minimoGlobal !== 1 ? 'es' : ''}`);
        document.getElementById('inputConfigStockMin').value = valorActual;
        modal.style.display = 'flex';
        setTimeout(() => document.getElementById('inputConfigStockMin').focus(), 100);

        document.getElementById('btnGuardarConfigStockMin').onclick = function() {
            const nuevoMin = parseInt(document.getElementById('inputConfigStockMin').value) || 0;
            const pathStock = fbPathStock();
            mostrarLoader('Guardando...');
            db.ref(pathStock).child(id).update({ stockMinimo: nuevoMin }).then(() => {
                const idx = stockData.findIndex(x => x.id === id);
                if (idx !== -1) stockData[idx].stockMinimo = nuevoMin;
                modal.style.display = 'none';
                ocultarLoader();
                const msg = nuevoMin > 0 ? `🔔 Mínimo personalizado: ${nuevoMin}` : '🔔 Usando mínimo global';
                showToast(msg, '#d97706');
                renderStock();
            }).catch(() => { ocultarLoader(); showToast('Error al guardar', '#dc2626'); });
        };
    }

    // Cargar el mínimo global al iniciar stock
    // Devuelve el mínimo global (0 = alertas globales desactivadas). Sin configurar => 2.
    function minimoGlobalStock() {
        const v = window._stockMinimoGlobal;
        return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : 2;
    }
    // Un artículo está en stock bajo si su mínimo efectivo es > 0 y la cantidad lo alcanza.
    function esStockBajo(item) {
        const min = (item.stockMinimo != null && item.stockMinimo > 0) ? item.stockMinimo : minimoGlobalStock();
        return min > 0 && item.cantidad <= min;
    }

    function cargarStockMinimoGlobal() {
        const pathMin = fbPathPerfil() + '/stockMinimoGlobal';
        db.ref(pathMin).once('value', snap => {
            const val = snap.val();
            window._stockMinimoGlobal = (val !== null && val !== undefined) ? val : 2;
            if (document.getElementById('page-stock').style.display === 'block') renderStock();
        });
    }

    // Lo que usan los botones de la pantalla, el escáner e index.html.
    Object.assign(window, {
        guardarStock, limpiarStock, nuevoStock, cerrarFormStock, editarStock, confirmarBorrarStock, ejecutarBorradoStock,
        ordenarStock, verPocoStock, menuStock, ponerFotoStock, elegirFotoStock, verFotoStock,
        abrirFichaStock, cerrarFichaStock, agregarFotoFicha, pedirFotoStock, actualizarCupoFotosStock,
        renderStock, abrirConfigStockMinimoGlobal, abrirConfigStockMinimo, cargarStockMinimoGlobal
    });

    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    document.getElementById('page-stock').innerHTML = CONTENIDO;
    elegirVista('stock');
    document.body.insertAdjacentHTML('beforeend', MODAL_FICHA + MODAL_BORRAR);
    cargarStockMinimoGlobal();
    if (document.getElementById('page-stock').dataset.fallo) window.cargarStockData();
})();
