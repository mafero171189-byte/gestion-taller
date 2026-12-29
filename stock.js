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
        #stock-form-grid[hidden] { display: none !important; }
        @media (max-width: 599px) {
            /* Lista: cada artículo es una ficha, sin deslizar al costado */
            #tablaStock { display: block; min-width: 0 !important; }
            #tablaStock tbody { display: block; }
            #tablaStock thead { display: block; }
            #tablaStock thead tr { display: flex; justify-content: space-between; gap: 4px; background: var(--gray-50); border-radius: 8px; }
            #tablaStock th { padding: 10px 5px; letter-spacing: 0; background: none; }
            #tablaStock th.solo-pc, #tablaStock td.solo-pc { display: none; }
            #tablaStock tbody tr { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px 8px; padding: 12px 6px; }
            #tablaStock tbody td { padding: 0; border: none; background: none !important; }
            #tablaStock td:nth-child(1) { grid-column: 1 / 3; font-size: 15px; }
            #tablaStock td.action-btns { grid-column: 3; grid-row: 1; justify-content: flex-end; }
            #tablaStock td[data-t]::before { content: attr(data-t); display: block; font-size: 11px; font-weight: 700; color: var(--gray-600); }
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
      <div class="full" style="display: flex; gap:10px;">
       <button type="button" id="btnGuardarStock" class="btn btn-main" onclick="guardarStock()">GUARDAR ARTÍCULO</button>
       <button type="button" id="btnLimpiarStock" class="btn" onclick="cerrarFormStock()" style="background:var(--slate-400); color:white;">CERRAR</button>
      </div>
     </div>
     <div class="table-wrapper" style="overflow-x:auto;">
      <table id="tablaStock" style="width: 100%; min-width:600px;">
       <thead>
        <tr>
         <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarStock('nombre')">Artículo <span id="stockOrdenIcono-nombre" style="font-size:11px;">⬆️</span></th>
         <th class="solo-pc">Cód. Barras</th>
         <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarStock('cantidad')">Stock <span id="stockOrdenIcono-cantidad" style="font-size:11px;">↕️</span></th>
         <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarStock('costo')">Costo <span id="stockOrdenIcono-costo" style="font-size:11px;">↕️</span></th>
         <th style="cursor:pointer; white-space:nowrap;" onclick="ordenarStock('precioVenta')">Venta <span id="stockOrdenIcono-precioVenta" style="font-size:11px;">↕️</span></th>
         <th class="solo-pc">Acciones</th>
        </tr>
       </thead>
       <tbody id="bodyStock"></tbody>
      </table>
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
    // Orden de la tabla: 'nombre' (A-Z) o una columna de números (mayor a menor
    // al elegirla, con clic de nuevo invierte).
    let sortColStock = 'nombre';
    let sortAscStock = true;

    function guardarStock() {
        if(isClientMode) return;
        const id = document.getElementById('stockId').value;
        const n = document.getElementById('stockNombre').value.trim();
        const c = parseInt(document.getElementById('stockCantidad').value);
        const costo = parseMoney(document.getElementById('stockCosto').value);
        const precio = parseMoney(document.getElementById('stockPrecio').value);
        const minimo = parseInt(document.getElementById('stockMinimo').value) || 0;
        const codigo = (document.getElementById('stockCodigo').value || '').trim();

        if(!n || isNaN(c)) { showToast("Nombre y cantidad requeridos", "#dc2626"); return; }

        const data = { nombre: n, cantidad: c, costo: costo, precioVenta: precio, stockMinimo: minimo, codigo: codigo };
        const pathStock = fbPathStock();
        
        mostrarLoader("Guardando stock...");
        if(id) {
            db.ref(pathStock).child(id).update(data).then(() => { 
                const index = stockData.findIndex(x => x.id === id);
                if(index !== -1) stockData[index] = { id: id, ...data };
                cerrarFormStock();
                ocultarLoader(); 
                showToast("STOCK ACTUALIZADO", "#059669"); 
                renderStock();
            }).catch(err => {
                ocultarLoader();
                showToast(mensajeFirebaseAmigable(err), '#dc2626');
            });
        } else {
            const nuevaRef = db.ref(pathStock).push();
            nuevaRef.set(data).then(() => { 
                // El listener child_added de Firebase ya pudo haber agregado el ítem (evento local optimista): upsert para no duplicar
                const idxNuevo = stockData.findIndex(x => x.id === nuevaRef.key);
                if (idxNuevo !== -1) stockData[idxNuevo] = { id: nuevaRef.key, ...data };
                else stockData.push({ id: nuevaRef.key, ...data });
                limpiarStock(); 
                ocultarLoader(); 
                showToast("ARTÍCULO CREADO", "#059669"); if (typeof actualizarOnboarding === "function") actualizarOnboarding();
                renderStock();
            }).catch(err => {
                ocultarLoader();
                showToast(mensajeFirebaseAmigable(err), '#dc2626');
            });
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

    // El formulario está cerrado hasta que se toca Agregar o ✏️.
    function verFormStock(ver) {
        document.getElementById('stock-form-grid').hidden = !ver;
        document.getElementById('btnNuevoStock').style.display = ver ? 'none' : '';
    }
    function nuevoStock() { verFormStock(true); document.getElementById('stockNombre').focus(); }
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
        
        mostrarLoader("Eliminando...");
        db.ref(pathStock).child(idStockParaBorrar).remove().then(() => {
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

    // Clic en un encabezado de la tabla de Stock. Si ya está ordenando por esa
    // columna, invierte la dirección; si cambia de columna, arranca con el
    // sentido que tiene más sentido para cada una (nombre: A-Z, cantidad:
    // mayor a menor).
    function ordenarStock(col) {
        if (sortColStock === col) {
            sortAscStock = !sortAscStock;
        } else {
            sortColStock = col;
            sortAscStock = (col === 'nombre'); // nombre arranca A-Z, el resto arranca mayor→menor
        }
        renderStock();
    }

    function renderStock() {
        const bus = normalizarBusqueda(document.getElementById('search-stock').value);
        const body = document.getElementById('bodyStock');
        body.innerHTML = "";

        const filtrados = stockData.filter(i => normalizarBusqueda(i.nombre).includes(bus));
        filtrados.sort((a,b) => {
            if (sortColStock === 'nombre') {
                return sortAscStock ? a.nombre.localeCompare(b.nombre) : b.nombre.localeCompare(a.nombre);
            }
            const valA = a[sortColStock] || 0;
            const valB = b[sortColStock] || 0;
            return sortAscStock ? (valA - valB) : (valB - valA);
        });

        const cols = ['nombre', 'cantidad', 'costo', 'precioVenta'];
        cols.forEach(c => {
            const icon = document.getElementById('stockOrdenIcono-' + c);
            if (icon) icon.textContent = sortColStock === c ? (sortAscStock ? '⬆️' : '⬇️') : '↕️';
        });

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

        let filas = "";
        filtrados.forEach(i => {
            const esBajo = esStockBajo(i);
            const colorCant = esBajo ? 'color:#dc2626; font-weight:bold;' : 'color:#059669; font-weight:bold;';
            const badgeBajo = esBajo
                ? `<span style="display:inline-block;background:var(--red-50);color:var(--danger);border:1px solid var(--red-300);border-radius:5px;font-size:10px;font-weight:800;padding:1px 6px;margin-left:6px;">⚠️ BAJO</span>`
                : '';
            const minimoTexto = (i.stockMinimo > 0) ? `<div style="font-size:10px;color:var(--gray-500);margin-top:2px;">mín: ${i.stockMinimo}</div>` : '';
            filas += `
                <tr style="border-bottom:2px solid #cbd5e1;${esBajo ? 'background:rgba(220,38,38,0.04);' : ''}">
                    <td><b>${escaparHTML(i.nombre)}</b>${badgeBajo}</td>
                    <td class="solo-pc" style="font-size:11px; color:var(--gray-600); font-family:monospace; letter-spacing:0.5px;">${i.codigo ? escaparHTML(i.codigo) : '<span style="color:var(--gray-300);">—</span>'}</td>
                    <td data-t="Stock" style="${colorCant}">${i.cantidad}${minimoTexto}</td>
                    <td data-t="Costo">${fmt.format(i.costo || 0)}</td>
                    <td data-t="Venta"><b>${fmt.format(i.precioVenta || 0)}</b></td>
                    <td class="action-btns">
                        <button onclick="abrirConfigStockMinimo('${i.id}')" title="Configurar stock mínimo de alerta" style="color:var(--warning);">🔔</button>
                        <button onclick="editarStock('${i.id}')" style="color:var(--secondary);">✏️</button>
                        <button onclick="confirmarBorrarStock('${i.id}')" style="color:var(--danger);">❌</button>
                    </td>
                </tr>
            `;
        });
        body.innerHTML = filas;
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
        guardarStock, limpiarStock, nuevoStock, cerrarFormStock, editarStock, confirmarBorrarStock, ejecutarBorradoStock, ordenarStock,
        renderStock, abrirConfigStockMinimoGlobal, abrirConfigStockMinimo, cargarStockMinimoGlobal
    });

    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    document.getElementById('page-stock').innerHTML = CONTENIDO;
    document.body.insertAdjacentHTML('beforeend', MODAL_BORRAR);
    cargarStockMinimoGlobal();
    if (document.getElementById('page-stock').dataset.fallo) window.cargarStockData();
})();
