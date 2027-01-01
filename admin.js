// admin.js — Panel de admin: Licencias, Mantenimiento y Programas extras.
// index.html lo carga solo con la cuenta de admin, al entrar o al abrir una de esas secciones
// (ver abrirPanelAdmin). Los talleres nunca lo bajan: si algo falla acá, ellos siguen trabajando.

// ── Pantallas ────────────────────────────────────────────────────────────────
// Van primero porque el código de más abajo usa sus botones.
(function () {
    const ESTILOS = `
        .badge-licencia { display:inline-flex; align-items:center; gap:5px; padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800; letter-spacing:0.5px; white-space:nowrap; }
        .lic-prueba { background:var(--amber-100); color:var(--amber-800); border:1.5px solid var(--amber-300); }
        .lic-permanente { background:var(--green-100); color:var(--green-800); border:1.5px solid var(--green-250); }
        .lic-expirada { background:var(--red-100); color:var(--red-800); border:1.5px solid var(--red-300); }
        .lic-suspendida { background:var(--gray-100); color:var(--gray-600); border:1.5px solid var(--gray-200); }
        .dias-restantes { font-size:11px; color:var(--amber-800); font-weight:600; }
        .dias-criticos { color:var(--danger); font-weight:800; animation: pulseAlerta 1.5s infinite; }
        body.dark-mode .badge-licencia { filter: brightness(0.85); }
        /* Dark mode: Programas Extras — fondos claros que dejaban texto blanco invisible */
        body.dark-mode #page-extras .pex-card { background-color: var(--navy-880); border-color: var(--navy-850); }
        body.dark-mode #page-extras .pex-card > summary { color: var(--blue-300); }
        body.dark-mode #page-extras .pex-body label { color: var(--blue-300) !important; }
        body.dark-mode #page-extras .pex-h { color: var(--slate-200); border-top-color: var(--navy-850); }
        body.dark-mode #page-extras .pex-img .pex-star { background: var(--navy-900); border-color: var(--navy-850); color: var(--blue-300); }
        body.dark-mode #page-extras .pex-img .pex-star.on { background: #44321a; border-color: #f59e0b; color: #fbbf24; }
        body.dark-mode #page-extras .pex-tag { background: #1e3a8a; color: #bfdbfe; }
        body.dark-mode #page-extras .pex-tag.lic { background: #44321a; color: #fbbf24; }
        body.dark-mode #page-extras .pex-tag.off { background: var(--navy-850); color: var(--slate-200); }
        body.dark-mode #page-extras .card-form [style*="color:var(--blue-700)"] { color: var(--blue-300) !important; }
/* Talleres: en la computadora es una tabla; en el celular, renglones que se abren al tocarlos (ver abrirFila en index.html) */
#licBarra, .solo-cel { display: none; }
@media (max-width: 799px) {
  .solo-cel { display: inline; }
  .solo-pc, #licTabla thead { display: none; }
  #licBarra { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; color: var(--gray-600); }
  #licBarra select { width: auto; margin: 0; padding: 8px 10px; font-size: 14px; font-weight: 700; }
  #licTabla table { display: block; min-width: 0; }
  #licTabla tbody { display: block; }
  #licTabla tr { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 8px; align-items: center; padding: 10px 40px 10px 12px; border-bottom: 1px solid var(--gray-200); cursor: pointer; }
  #licTabla tr:last-child { border-bottom: none; }
  #licTabla tr.abierta { background: var(--gray-50); }
  #licTabla tr.lic-vacia { display: block; padding: 0; cursor: default; }
  #licTabla tr:not(.lic-vacia) td { display: contents; }
  #licTabla .lic-wa { font-size: 16px !important; order: 1; overflow-wrap: anywhere; }
  #licTabla .badge-licencia { order: 2; padding: 3px 10px; letter-spacing: 0; }
  #licTabla .lic-vence { order: 3; grid-column: 1 / -1; }
  #licTabla .lic-vence div { display: inline; font-size: 14px !important; }
  #licTabla .lic-mas { order: 4; grid-column: 1 / -1; }
  #licTabla .dias-criticos { animation: none; }
  #licTabla .lic-mas div { font-size: 13px !important; line-height: 1.45; overflow-wrap: anywhere; color: var(--gray-600) !important; }
  #licTabla .lic-mas .lic-dato { display: inline-block; margin: 0 12px 0 0 !important; }
  #licTabla .lic-btns { order: 5; grid-column: 1 / -1; gap: 6px !important; margin: 6px -28px 2px 0; }
  #licTabla .lic-btns button { flex: 1; min-width: 0; min-height: 46px; margin: 0; padding: 6px 2px !important; }
  #licTabla .lic-btns :is([title="Suspender"], [title="Reactivar"]) { order: 1; }
  #licTabla .lic-btns [title="Suspender"] { color: #451a03 !important; }
  #licTabla .lic-btns [title="Borrar"] { order: 2; }
  #licTabla .lic-btns .solo-cel { display: block; margin-top: 3px; font-size: 11px; }
  #licTabla tr:not(.abierta) :is(.lic-mas, .lic-btns) { display: none !important; }
  body.dark-mode #licTabla { background: transparent !important; border-color: var(--navy-850) !important; }
  body.dark-mode #licTabla tr { border-color: var(--navy-850); color: var(--slate-200); }
  body.dark-mode #licTabla tr.abierta { background: var(--navy-900); }
  body.dark-mode #licTabla .lic-mas div { color: var(--slate-200) !important; }
  body.dark-mode #licTabla .dias-restantes { color: #fbbf24; }
  body.dark-mode #licTabla :is(.dias-criticos, .lic-vence [style*="--danger"]) { color: #fca5a5 !important; }
  body.dark-mode #licBarra { color: var(--slate-200); }
}
@media (min-width: 800px) {
  /* En la computadora las tarjetas van al lado, para usar todo el ancho */
  #licSec-talleres:not([hidden]), #licSec-planes:not([hidden]), #licSec-precios:not([hidden]), #mantSec-general:not([hidden]), #copiasCard { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 16px; }
  #licSec-talleres > :not(details), #licSec-precios > :first-child, #licSec-precios > :not(.pf-card), #copiasCard > :not(button) { grid-column: 1 / -1; }
  #licSec-talleres { align-items: start; }
  #licSec-planes { grid-template-rows: auto 1fr; }
  #licSec-planes > :first-child { grid-row: 1 / 3; }
  #licSec-precios:not([hidden]), #copiasCard { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  #mantSec-general > .card-form { display: flex; flex-direction: column; margin-bottom: 16px !important; }
  #mantSec-general > .card-form > :last-child { margin-top: auto; }
  #segAcciones { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 28px; }
  #segAcciones select { width: auto; }
}
.lic-tabs { display: flex; gap: 6px; padding: 5px; margin-bottom: 16px; background: var(--gray-100); border-radius: 14px; }
.lic-tabs button { flex: 1; width: auto; margin: 0; padding: 11px 4px; border: none; border-radius: 10px; background: none; color: var(--gray-600); font-family: 'Outfit', sans-serif; font-weight: 800; font-size: 14px; white-space: nowrap; cursor: pointer; }
.lic-tabs button[aria-selected="true"], .lic-tabs button[aria-pressed="true"] { background: var(--secondary); color: #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.18); }
.lic-plegable > summary { list-style: none; cursor: pointer; margin-bottom: 0; }
.lic-plegable > summary::-webkit-details-marker { display: none; }
.lic-plegable > summary::after { content: '▾'; margin-left: auto; color: var(--gray-500); font-size: 16px; }
.lic-plegable[open] > summary { margin-bottom: 12px; }
.lic-plegable[open] > summary::after { content: '▴'; }
.lic-grilla { display: grid; grid-template-columns: minmax(0,1.5fr) repeat(3, minmax(0,1fr)); gap: 10px 7px; align-items: center; }
.lic-col { text-align: center; font-size: 12px; color: var(--gray-600); }
.lic-fila-t b { display: block; font-size: 13px; line-height: 1.25; color: var(--gray-900); }
.lic-fila-t span { font-size: 11px; color: var(--gray-500); }
.lic-grilla input { width: 100%; margin: 0; padding: 11px 2px; text-align: center; font-size: 16px; font-weight: 800; -moz-appearance: textfield; }
.lic-grilla input::-webkit-inner-spin-button { display: none; }
.lic-grilla input::placeholder { font-size: 20px; color: var(--gray-600); opacity: 1; }
.lic-precio { display: flex; gap: 8px; margin-bottom: 12px; }
.lic-monto { flex: 1; min-width: 0; display: flex; align-items: center; background: #fff; border: 1.5px solid var(--gray-200); border-radius: 10px; }
.lic-monto:focus-within { border-color: var(--secondary); }
.lic-monto span { padding: 0 11px; font-size: 13px; font-weight: 800; color: #4b5563; }
.lic-monto input { flex: 1; min-width: 0; margin: 0 !important; border: none !important; box-shadow: none !important; background: none !important; padding: 11px 8px 11px 10px; font-size: 17px; font-weight: 800; color: #111827; }
.lic-monto span + input { padding-left: 0; }
.lic-precio .btn { width: auto; flex-shrink: 0; margin: 0; padding: 0 14px; min-height: 46px; background: var(--secondary); color: #fff; font-size: 13px; white-space: nowrap; }
.lic-monto + label, #precioArs-mensual + label, #precioArs-anual + label, #precioArs-desktop + label { margin-top: 10px; }
.dolar-fila { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 15px; color: var(--gray-700); }
.pf-card .dolar-fila select { width: auto; margin: 0; padding: 10px; font-size: 15px; font-weight: 700; }
.precio-res { margin-top: 10px; font-size: 15px; color: var(--green-800); }
.precio-res b { font-size: 19px; }
.precio-res small { display: block; font-size: 13px; color: var(--gray-600); }
.precio-nota { margin: 8px 0 0; font-size: 14px; line-height: 1.4; color: var(--gray-600); }
.precio-nota.ojo, #preciosSinGuardar { color: #b45309; }
.precio-sug { margin-top: 10px; padding: 9px 11px; font-size: 13px; color: var(--green-800); background: #fff; border: 1px dashed var(--green-250); border-radius: 8px; }
body.dark-mode .dolar-fila, body.dark-mode .precio-nota, body.dark-mode .precio-res small { color: var(--slate-50); }
body.dark-mode .precio-res { color: #6ee7b7; }
body.dark-mode .precio-nota.ojo, body.dark-mode #preciosSinGuardar { color: #fbbf24; }
.lic-check { display: flex !important; align-items: center; gap: 10px; margin: 0 !important; padding: 8px 0; text-transform: none !important; font-size: 14px !important; font-weight: 700; color: var(--gray-700); cursor: pointer; }
.pf-card .lic-check input { width: 20px; height: 20px; margin: 0; }
body.dark-mode .lic-monto { background: rgba(0,0,0,0.35); border-color: rgba(255,255,255,0.15); }
body.dark-mode .lic-monto span { color: var(--slate-50); }
body.dark-mode .lic-monto input { color: #fff !important; background: none !important; }
body.dark-mode .lic-tabs { background: rgba(255,255,255,0.06); }
body.dark-mode .lic-fila-t b, body.dark-mode .lic-check, body.dark-mode .lic-tabs button { color: var(--slate-50); }
@media (max-width:600px){
  .lic-h2{font-size:20px !important; flex:1; min-width:0; margin-right:8px !important;}
  .lic-vk-btn{font-size:11px !important; padding:7px 9px !important; white-space:nowrap; flex-shrink:0;}
}
    `;

    const LICENCIAS = `
     <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
      <h2 class="lic-h2" style="margin:0;">🔑 Licencias</h2>
      <a class="lic-vk-btn" href="/admin" target="_blank" rel="noopener" style="padding:9px 14px; border-radius:8px; background:var(--navy-900); color:#fff; font-weight:800; font-size:13px; text-decoration:none;">🛡️ Licencia Virus Killer</a>
     </div>
     <div class="lic-tabs" role="tablist" aria-label="Secciones de Licencias">
      <button type="button" role="tab" id="licTab-talleres" aria-controls="licSec-talleres" aria-selected="true" onclick="verSeccionLic('talleres')">👥 Talleres</button>
      <button type="button" role="tab" id="licTab-planes" aria-controls="licSec-planes" aria-selected="false" onclick="verSeccionLic('planes')">📦 Planes</button>
      <button type="button" role="tab" id="licTab-precios" aria-controls="licSec-precios" aria-selected="false" onclick="verSeccionLic('precios')">💲 Precios</button>
     </div>

     <!-- TALLERES -->
     <div id="licSec-talleres" role="tabpanel" aria-labelledby="licTab-talleres">
     <div id="resetRequestsPanel" style="display:none; background:var(--indigo-25); border:1.5px solid var(--orange-200); border-radius:12px; padding:18px; margin-bottom:20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
       <h3 style="margin:0; color:var(--orange-700); font-size:15px;">🔐 Solicitudes de Nueva Clave</h3>
       <span id="resetBadge" style="background:var(--red-500); color:white; border-radius:50%; width:22px; height:22px; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:bold;">0</span>
      </div>
      <div id="resetRequestsBody"></div>
     </div>
     <details class="pf-card lic-plegable">
      <summary class="pf-card-title">➕ Crear un taller nuevo</summary>
      <label for="new-user-wa">WhatsApp</label>
      <input type="text" id="new-user-wa" placeholder="Ej: 54911...">
      <label for="new-user-email">Email real del cliente</label>
      <input type="email" id="new-user-email" placeholder="Ej: cliente@gmail.com">
      <p class="pf-note">Sirve para que pueda recuperar su clave. Queda fijo: el cliente no lo puede cambiar solo.</p>
      <button onclick="crearLicencia()" class="btn" style="background:var(--success); color:white; padding:12px 20px; width:100%;">ACTIVAR</button>
     </details>
     <!-- LIBERAR NÚMERO / MAIL BLOQUEADO POR PRUEBA YA USADA -->
     <details class="pf-card lic-plegable">
      <summary class="pf-card-title">🔓 Dar otra prueba gratis</summary>
      <p class="pf-note" style="margin-top:0;">Para alguien que borró su cuenta con la prueba vencida y no puede volver a registrarse. Podés completar uno solo o los dos.</p>
      <label for="lib-wa">WhatsApp</label>
      <input type="text" id="lib-wa" placeholder="Ej: 54911..." inputmode="numeric">
      <label for="lib-email">Email</label>
      <input type="email" id="lib-email" placeholder="Ej: cliente@gmail.com">
      <button onclick="liberarPruebaUsada()" class="btn" style="background:var(--navy-900); color:white; padding:12px 20px; width:100%;">🔓 LIBERAR</button>
     </details>
     <div style="margin-bottom: 15px;">
      <input type="text" id="search-user" placeholder="🔎 Buscar Usuario por WhatsApp..." onkeyup="listarUsuarios()" style="width:100%; padding:12px; border-radius:8px; border:1px solid var(--gray-200); box-sizing: border-box;">
     </div>
     <div id="licBarra">
      <span id="licCuantos"></span>
      <select id="licOrdenar" aria-label="Ordenar los talleres" onchange="elegirOrdenLic(this.value)">
       <option value="vence">Ordenar: vencimiento</option>
       <option value="licencia">Ordenar: licencia</option>
       <option value="alta">Ordenar: más nuevos</option>
      </select>
     </div>
     <div class="table-wrapper" id="licTabla" style="overflow-x:auto; background:white; border-radius:12px; border: 1px solid var(--gray-200); margin-bottom: 25px;">
      <table style="min-width: 100%;">
       <thead>
        <tr>
         <th style="padding:10px 8px; font-size:11px; cursor:pointer; white-space:nowrap;" onclick="ordenarLicencias('alta')">Usuario / WhatsApp <span id="licOrdenIcono-alta" style="font-size:10px;">↕️</span></th>
         <th style="padding:10px 8px; font-size:11px; cursor:pointer; white-space:nowrap;" onclick="ordenarLicencias('licencia')">Licencia <span id="licOrdenIcono-licencia" style="font-size:10px;">↕️</span></th>
         <th style="padding:10px 8px; font-size:11px; cursor:pointer; white-space:nowrap;" onclick="ordenarLicencias('vence')">Vence / Alta <span id="licOrdenIcono-vence" style="font-size:10px;">↕️</span></th>
         <th style="padding:10px 8px; font-size:11px;">Acc.</th>
        </tr>
       </thead>
       <tbody id="userTableBody"></tbody>
      </table>
     </div>
     </div>

     <!-- PLANES -->
     <div id="licSec-planes" role="tabpanel" aria-labelledby="licTab-planes" hidden>
      <div class="pf-card">
       <div class="pf-card-title">📋 Qué incluye cada plan</div>
       <div class="lic-grilla">
        <span></span><b class="lic-col">Prueba</b><b class="lic-col">Mensual</b><b class="lic-col">Anual</b>
        <div class="lic-fila-t"><b>Dispositivos</b><span>conectados a la vez</span></div>
        <input type="number" inputmode="numeric" id="inputDispPrueba" min="1" max="50" value="1" aria-label="Dispositivos, plan Prueba">
        <input type="number" inputmode="numeric" id="inputDispMensual" min="1" max="50" value="1" aria-label="Dispositivos, plan Mensual">
        <input type="number" inputmode="numeric" id="inputDispAnual" min="1" max="50" value="3" aria-label="Dispositivos, plan Anual">
        <div class="lic-fila-t"><b>Fotos</b><span>por orden</span></div>
        <input type="number" inputmode="numeric" id="inputFotosPrueba" min="1" max="100" value="2" aria-label="Fotos, plan Prueba">
        <input type="number" inputmode="numeric" id="inputFotosMensual" min="1" max="100" value="5" aria-label="Fotos, plan Mensual">
        <input type="number" inputmode="numeric" id="inputFotosAnual" min="1" max="100" value="15" aria-label="Fotos, plan Anual">
        <div class="lic-fila-t"><b>Fotos de stock</b><span>artículos con foto</span></div>
        <input type="number" inputmode="numeric" id="inputFotosStockPrueba" min="1" max="5000" value="20" aria-label="Artículos con foto, plan Prueba">
        <input type="number" inputmode="numeric" id="inputFotosStockMensual" min="1" max="5000" value="100" aria-label="Artículos con foto, plan Mensual">
        <input type="number" inputmode="numeric" id="inputFotosStockAnual" min="1" max="5000" value="500" aria-label="Artículos con foto, plan Anual">
        <div class="lic-fila-t"><b>Facturas ARCA</b><span>por mes</span></div>
        <input type="number" inputmode="numeric" id="inputFactPrueba" min="0" max="99999" value="3" placeholder="∞" aria-label="Facturas ARCA, plan Prueba">
        <input type="number" inputmode="numeric" id="inputFactMensual" min="0" max="99999" value="30" placeholder="∞" aria-label="Facturas ARCA, plan Mensual">
        <input type="number" inputmode="numeric" id="inputFactAnual" min="0" max="99999" value="" placeholder="∞" aria-label="Facturas ARCA, plan Anual">
       </div>
       <p class="pf-note" style="margin-top:10px;">En facturas, dejá el campo <b>vacío (∞)</b> para que sea sin límite. Las anuladas no cuentan. En fotos de stock, si bajás el número nadie pierde las que ya cargó. Tu cuenta de admin no tiene límites. A un taller le podés sumar dispositivos con 📱 en la lista.</p>
       <button type="button" id="btnGuardarLimites" onclick="guardarLimitesPlanes()" class="cf-btn-save">💾 GUARDAR LOS LÍMITES</button>
      </div>
      <div class="pf-card">
       <div class="pf-card-title">⏳ Días de prueba al registrarse</div>
       <div class="lic-precio">
        <div class="lic-monto"><input type="number" inputmode="numeric" id="inputDiasPrueba" min="1" max="365" value="15" aria-label="Días de prueba"><span>días</span></div>
        <button type="button" id="btnGuardarDiasPrueba" onclick="guardarDiasPrueba()" class="btn">💾 GUARDAR</button>
       </div>
      </div>
      <div class="pf-card">
       <div class="pf-card-title">👁️ Planes que se ven en la página de inicio</div>
       <p class="pf-note" style="margin-top:0;">Si destildás uno, desaparece de la página. Se guarda al instante.</p>
       <label class="lic-check"><input type="checkbox" id="chkPlanVisiblePrueba" checked onchange="guardarPlanVisible('prueba', this.checked)"> 🧪 Prueba gratuita</label>
       <label class="lic-check"><input type="checkbox" id="chkPlanVisibleMensual" checked onchange="guardarPlanVisible('mensual', this.checked)"> 📆 Plan Mensual</label>
       <label class="lic-check"><input type="checkbox" id="chkPlanVisibleAnual" checked onchange="guardarPlanVisible('anual', this.checked)"> 📅 Plan Anual</label>
       <label class="lic-check"><input type="checkbox" id="chkPlanVisibleDesktop" checked onchange="guardarPlanVisible('desktop', this.checked)"> 🖥️ Mi Taller Desktop</label>
      </div>
     </div>

     <!-- PRECIOS -->
     <div id="licSec-precios" role="tabpanel" aria-labelledby="licTab-precios" hidden>
      <div class="pf-card">
       <div class="pf-card-title">Precio en pesos</div>
       <div class="lic-tabs" style="margin-bottom:10px;">
        <button type="button" id="precioModo-auto" aria-pressed="false" onclick="_elegirModoPrecios(true)">Automático</button>
        <button type="button" id="precioModo-mano" aria-pressed="true" onclick="_elegirModoPrecios(false)">A mano</button>
       </div>
       <div id="dolarFila" class="dolar-fila" style="display:none;">
        <span>1 dólar = <b id="dolarValor">…</b></span>
        <select id="dolarCasa" aria-label="Qué dólar usar" onchange="_elegirDolar()">
         <option value="oficial">Dólar oficial</option>
         <option value="blue">Dólar blue</option>
        </select>
       </div>
       <p id="dolarEstado" class="precio-nota" role="status"></p>
      </div>
      <div class="pf-card">
       <div class="pf-card-title">📆 Plan Mensual</div>
       <div id="precioArs-mensual">
        <label for="inputPrecioMP">Precio en pesos (Mercado Pago)</label>
        <div class="lic-monto"><span>AR$</span><input type="text" inputmode="decimal" id="inputPrecioMP" oninput="formatInput(this); _preciosEditados()"></div>
       </div>
       <label for="inputPrecioPaypal">Precio en dólares<span id="precioPP-mensual"> (PayPal)</span></label>
       <div class="lic-monto"><span>USD</span><input type="text" inputmode="decimal" id="inputPrecioPaypal" oninput="formatInput(this); _preciosEditados()"></div>
       <div id="precioRes-mensual" class="precio-res" style="display:none;"></div>
      </div>
      <div class="pf-card">
       <div class="pf-card-title">📅 Plan Anual</div>
       <div id="precioArs-anual">
        <label for="inputPrecioMPAnual">Precio en pesos (Mercado Pago)</label>
        <div class="lic-monto"><span>AR$</span><input type="text" inputmode="decimal" id="inputPrecioMPAnual" oninput="formatInput(this); _preciosEditados()"></div>
       </div>
       <label for="inputPrecioPaypalAnual">Precio en dólares<span id="precioPP-anual"> (PayPal)</span></label>
       <div class="lic-monto"><span>USD</span><input type="text" inputmode="decimal" id="inputPrecioPaypalAnual" oninput="formatInput(this); _preciosEditados()"></div>
       <div id="precioRes-anual" class="precio-res" style="display:none;"></div>
       <div id="sugerenciaAnual" class="precio-sug" style="display:none;"></div>
      </div>
      <div class="pf-card">
       <div class="pf-card-title">🖥️ Mi Taller Desktop <small>pago único</small></div>
       <div id="precioArs-desktop">
        <label for="inputPrecioMPDesktop">Precio en pesos (Mercado Pago)</label>
        <div class="lic-monto"><span>AR$</span><input type="text" inputmode="decimal" id="inputPrecioMPDesktop" oninput="formatInput(this); _preciosEditados()"></div>
       </div>
       <label for="inputPrecioPaypalDesktop">Precio en dólares<span id="precioPP-desktop"> (PayPal)</span></label>
       <div class="lic-monto"><span>USD</span><input type="text" inputmode="decimal" id="inputPrecioPaypalDesktop" oninput="formatInput(this); _preciosEditados()"></div>
       <div id="precioRes-desktop" class="precio-res" style="display:none;"></div>
      </div>
      <p id="preciosSinGuardar" class="precio-nota" role="status" style="display:none;"><b>Tenés cambios sin guardar.</b></p>
      <button type="button" id="btnGuardarPrecios" onclick="guardarPrecios()" class="cf-btn-save">💾 GUARDAR PRECIOS</button>
     </div>
    `;

    const MANTENIMIENTO = `
     <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
      <h2 style="margin:0;">⚙️ Mantenimiento</h2>
     </div>

     <div class="lic-tabs" role="tablist" aria-label="Secciones de Mantenimiento">
      <button type="button" role="tab" id="mantTab-general" aria-controls="mantSec-general" aria-selected="true" onclick="verSeccionMant('general')">📢 General</button>
      <button type="button" role="tab" id="mantTab-copias" aria-controls="mantSec-copias" aria-selected="false" onclick="verSeccionMant('copias')">💾 Copias</button>
      <button type="button" role="tab" id="mantTab-seguridad" aria-controls="mantSec-seguridad" aria-selected="false" onclick="verSeccionMant('seguridad')">🛡️ Seguridad</button>
     </div>

     <div id="mantSec-general" role="tabpanel" aria-labelledby="mantTab-general">
     <div class="card-form" style="background: var(--yellow-50); padding: 20px; border-radius: 12px; border: 1.5px solid #fde047; margin-bottom: 25px;">
      <label style="color:#a16207; font-weight:800;">📢 Avisos a Usuarios (Mensaje Global)</label>
      <p style="font-size:12px; color:#854d0e; margin:6px 0 10px 0;">Este mensaje aparecerá en la parte superior del sistema de todos los usuarios. Dejalo vacío para ocultarlo.</p>
      <div style="display:flex; flex-direction:column; gap:10px;">
       <textarea id="inputMensajeGlobal" rows="2" placeholder="Ej: Este domingo a las 22:00hs realizaremos mantenimiento programado..." style="width:100%; padding:12px; border:1.5px solid #fde047; border-radius:8px; font-family:'Outfit',sans-serif; resize:none;"></textarea>
       <button onclick="guardarMensajeGlobal()" class="btn" style="background:#eab308; color:white; padding:12px; font-weight:bold; border:none;">PUBLICAR MENSAJE</button>
      </div>
     </div>

     <div class="card-form" style="background: var(--blue-50); padding: 20px; border-radius: 12px; border: 1.5px solid var(--blue-200); margin-bottom: 20px;">
      <label style="color:var(--blue-700); font-weight:900; font-size:15px;">📲 WhatsApp de Soporte</label>
      <p style="font-size:12px; color:var(--slate-600); margin:6px 0 12px 0;">El número que ven tus clientes en "Hablar con soporte" — landing, botón flotante, avisos de pago, y también en la página 404 del sitio. Un solo lugar para los dos.</p>
      <div style="display:flex; align-items:center; gap:10px;">
       <input type="text" id="inputWhatsappSoporte" value="5491135654094" style="flex:1; padding:10px 12px; border:1.5px solid var(--blue-200); border-radius:8px; font-size:15px; font-weight:700; font-family:'Outfit',sans-serif;">
       <button id="btnGuardarWhatsappSoporte" onclick="guardarWhatsappSoporte()" class="btn" style="background:var(--blue-700); color:white; padding:10px 18px; font-weight:bold; border:none; border-radius:8px;">💾 GUARDAR</button>
      </div>
     </div>

     <div class="card-form" style="background: var(--red-25); padding: 20px; border-radius: 12px; border: 2px solid var(--red-500); margin-bottom: 20px;">
      <label style="color:var(--red-700); font-weight:900; font-size:16px;">🚨 MODO MANTENIMIENTO ESTRICTO</label>
      <p style="font-size:13px; color:#7f1d1d; margin:8px 0 15px 0;">Al activar el Bloqueo Total, todos los usuarios activos serán expulsados instantáneamente y nadie podrá iniciar sesión (excepto vos). Ideal para restaurar backups de forma segura.</p>
<button id="btnToggleBloqueo" onclick="toggleBloqueoTotal()" class="btn" style="background:var(--red-500); color:white; width:100%; font-weight:bold; padding:15px; border-radius:8px; border:none; box-shadow: 0 4px 15px rgba(239, 68, 68, 0.4);">ACTIVAR BLOQUEO TOTAL</button>
     </div>

     <details class="card-form lic-plegable" style="background: var(--amber-50); padding: 20px; border-radius: 12px; border: 1.5px solid var(--amber-300); margin-bottom: 20px;">
      <summary style="display:flex; align-items:center; color:var(--amber-800); font-weight:900; font-size:15px;">🔒 Migrar Perfiles Públicos (una sola vez)</summary>
      <p style="font-size:12px; color:var(--amber-780); margin:6px 0 12px 0;">Copia nombre/logo/WhatsApp de contacto de cada cliente existente al nuevo espejo público, para que la página de seguimiento y presupuesto del cliente dejen de leer el registro completo. Usar una sola vez — es seguro tocarlo de nuevo, no rompe nada si ya se corrió.</p>
      <button id="btnMigrarPerfilPublico" onclick="migrarPerfilesPublicos()" class="btn" style="background:var(--amber-600); color:white; padding:10px 18px; font-weight:bold; border:none; border-radius:8px; width:100%;">🔒 MIGRAR AHORA</button>
      <div id="migrarPerfilPublicoStatus" style="font-size:12px; color:var(--gray-600); margin-top:8px; display:none;"></div>
     </details>
     </div>

     <div id="mantSec-copias" role="tabpanel" aria-labelledby="mantTab-copias" hidden>
     <div id="copiasCard" style="width: 100%; display: flex; flex-direction: column; gap: 15px; margin-bottom: 25px; background: var(--gray-50); padding: 20px; border-radius: 12px; border: 1px solid var(--gray-200); box-sizing: border-box;">
      <h3 style="margin:0 0 10px 0; font-size:16px; color:var(--gray-900);">💾 Copias de Seguridad</h3>
      <button id="btnBackupGlobal" onclick="ejecutarBackup(true)" class="btn" style="background:#27ae60; color:white; font-size:13px; padding:15px; border:none; border-radius:8px; cursor:pointer; font-weight:bold; box-shadow: 0 4px 10px rgba(0,0,0,0.1); width: 100%;">💾 BACKUP TOTAL (Recomendado para PC)</button>
      <button id="btnBackupLigero" onclick="ejecutarBackup(false)" class="btn" style="font-size:13px; padding:15px; border-radius:8px; cursor:pointer; box-shadow: 0 4px 10px rgba(0,0,0,0.1); color: var(--amber-900); background: var(--gold); border: none; font-weight: bold; width: 100%;">📱 BACKUP LIGERO (Sin fotos - Ideal Celular)</button>
      <button onclick="limpiarFotosAntiguas(true)" class="btn" style="background:var(--gray-600); color:white; font-size:13px; padding:15px; border:none; border-radius:8px; cursor:pointer; font-weight:bold; box-shadow: 0 4px 10px rgba(0,0,0,0.1); width: 100%;">🧹 LIMPIEZA GLOBAL DE FOTOS Viejas (+45 días)</button>
      
      <div style="border-top:1px dashed var(--gray-200); padding-top:15px; margin-top:5px;">
       <p style="font-size:12px; color:var(--gray-600); margin:0 0 10px 0; text-align:center;">⚠️ <b>Restaurar Backup</b> — sobrescribe TODOS los datos actuales</p>
       <label for="inputRestoreBackup" style="display:block; width:100%; padding:15px; background:var(--danger); color:white; border-radius:8px; text-align:center; font-weight:bold; font-size:13px; cursor:pointer; box-sizing:border-box; box-shadow: 0 4px 10px rgba(229,62,62,0.3);"> 📂 RESTAURAR DESDE BACKUP (.json) </label> <input type="file" id="inputRestoreBackup" accept=".json" style="display:none;" onchange="restaurarBackup(this)">
      </div>
     </div>
     </div>

     <div id="mantSec-seguridad" role="tabpanel" aria-labelledby="mantTab-seguridad" hidden>
     <div id="segCard" style="width:100%; background:var(--gray-50); padding:20px; border-radius:12px; border:1.5px solid var(--gray-200); margin-bottom:25px; box-sizing:border-box;">
      <h3 style="margin:0 0 6px 0; font-size:16px; color:var(--gray-900);">🛡️ Seguridad de accesos</h3>
      <p style="font-size:12px; color:var(--gray-600); margin:0 0 12px 0;">Intentos fallidos de login de las últimas 24 h, IPs bloqueadas y últimos eventos. Los registra el Worker de seguridad.</p>
      <button onclick="cargarSeguridad()" class="btn" style="width:100%; background:var(--blue-700); color:white; padding:12px; font-weight:bold; border:none; border-radius:8px; cursor:pointer;">🔄 Ver / Actualizar</button>
      <div id="segContenido" style="margin-top:15px;"></div>

      <div id="segAcciones">
      <div style="border-top:1px dashed var(--gray-200); margin-top:18px; padding-top:15px;">
       <div style="font-weight:800; font-size:13px; color:var(--gray-900); margin-bottom:4px;">🚫 Bloquear una IP</div>
       <p style="font-size:12px; color:var(--gray-600); margin:0 0 10px 0;">Copiá la IP de la lista de arriba (o tocá "Bloquear…" en una fila). No podrá iniciar sesión desde la app mientras dure el bloqueo. No te deja bloquear tu propia IP.</p>
       <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="text" id="segIpBloquear" placeholder="IP (ej: 143.105.21.48)" autocapitalize="off" autocomplete="off" style="flex:1; min-width:150px; padding:10px 12px; border:1.5px solid var(--gray-200); border-radius:8px; font-size:14px; font-family:'Outfit',sans-serif;">
        <select id="segHorasBloquear" style="padding:10px 8px; border:1.5px solid var(--gray-200); border-radius:8px; font-size:14px; font-family:'Outfit',sans-serif;">
         <option value="1">1 hora</option>
         <option value="24" selected>1 día</option>
         <option value="720">30 días</option>
        </select>
        <button onclick="bloquearIpSeg()" class="btn" style="background:var(--danger); color:white; padding:10px 16px; font-weight:bold; border:none; border-radius:8px; cursor:pointer;">BLOQUEAR</button>
       </div>
      </div>

      <div style="border-top:1px dashed var(--gray-200); margin-top:18px; padding-top:15px;">
       <div style="font-weight:800; font-size:13px; color:var(--gray-900); margin-bottom:4px;">🔒 Cerrar las sesiones de un usuario</div>
       <p style="font-size:12px; color:var(--gray-600); margin:0 0 10px 0;">Lo saca de todos sus dispositivos y tendrá que volver a ingresar. Si sospechás que le robaron la clave, además hay que cambiársela.</p>
       <div style="display:flex; gap:8px;">
        <input type="text" id="segUsuarioCerrar" inputmode="numeric" placeholder="WhatsApp del usuario (solo números)" style="flex:1; min-width:0; padding:10px 12px; border:1.5px solid var(--gray-200); border-radius:8px; font-size:14px; font-family:'Outfit',sans-serif;">
        <button onclick="cerrarSesionesUsuarioSeg()" class="btn" style="background:var(--gray-600); color:white; padding:10px 16px; font-weight:bold; border:none; border-radius:8px; cursor:pointer;">CERRAR</button>
       </div>
      </div>
      </div>
     </div>

     <div style="width: 100%; background: var(--orange-50); padding: 20px; border-radius: 12px; border: 1.5px solid #fdba74; margin-bottom: 25px; box-sizing: border-box;">
      <h3 style="margin:0 0 6px 0; font-size:16px; color:#9a3412;">🐞 Registro de Errores</h3>
      <p style="font-size:12px; color:#9a3412; margin:0 0 12px 0;">Errores capturados en los dispositivos de los usuarios. Sirve para detectar fallas sin pedir capturas.</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
       <button onclick="cargarErrorLogs()" class="btn" style="flex:1; min-width:130px; background:#ea580c; color:white; padding:12px; font-weight:bold; border:none; border-radius:8px; cursor:pointer;">🔄 Ver / Actualizar</button>
       <button onclick="borrarErrorLogs()" class="btn" style="flex:1; min-width:130px; background:var(--gray-600); color:white; padding:12px; font-weight:bold; border:none; border-radius:8px; cursor:pointer;">🗑️ Borrar todos</button>
      </div>
      <div id="errorLogsContenido" style="margin-top:15px;"></div>
     </div>
     </div>
    `;

    const EXTRAS = `
     <style>
      #page-extras .pex-card{ background:var(--blue-50); border:1.5px solid var(--blue-200); border-radius:12px; margin-bottom:12px; overflow:hidden; }
      #page-extras .pex-card > summary{ list-style:none; cursor:pointer; padding:14px 16px; display:flex; align-items:center; gap:10px; font-weight:900; font-size:16px; color:var(--blue-700); }
      #page-extras .pex-card > summary::-webkit-details-marker{ display:none; }
      #page-extras .pex-card > summary .pex-chev{ margin-left:auto; transition:transform .2s; }
      #page-extras .pex-card[open] > summary .pex-chev{ transform:rotate(180deg); }
      #page-extras .pex-tag{ font-size:11px; font-weight:800; padding:2px 8px; border-radius:10px; background:#dbeafe; color:#1e40af; }
      #page-extras .pex-tag.lic{ background:#fef3c7; color:#92400e; }
      #page-extras .pex-tag.off{ background:#e5e7eb; color:#374151; }
      #page-extras .pex-body{ padding:4px 16px 16px; }
      #page-extras .pex-body label{ display:block; font-size:11px; font-weight:800; color:var(--blue-700); text-transform:uppercase; letter-spacing:.5px; margin:10px 0 4px; }
      #page-extras .pex-body input[type=text], #page-extras .pex-body input[type=number], #page-extras .pex-body textarea{ width:100%; box-sizing:border-box; padding:9px 10px; border:1.5px solid var(--blue-200); border-radius:8px; font-size:14px; font-family:'Outfit',sans-serif; }
      #page-extras .pex-body textarea{ min-height:84px; resize:vertical; }
      #page-extras .pex-2{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      #page-extras .pex-auto .pex-usd{ order:-1; }
      #page-extras .pex-body .precio-res{ margin:10px 0 0; overflow-wrap:anywhere; }
      #page-extras .pex-h{ font-size:13px; font-weight:900; color:var(--slate-700,#334155); margin:16px 0 2px; padding-top:12px; border-top:1px dashed var(--blue-200); }
      #page-extras .pex-imgs{ display:flex; flex-wrap:wrap; gap:10px; margin:8px 0; }
      #page-extras .pex-img{ position:relative; width:104px; }
      #page-extras .pex-img img{ width:104px; height:70px; object-fit:cover; border-radius:8px; border:1.5px solid var(--blue-200); background:#0b1a36; display:block; }
      #page-extras .pex-img .pex-x{ position:absolute; top:-6px; right:-6px; width:24px; height:24px; border-radius:50%; border:0; background:#dc2626; color:#fff; font-weight:900; cursor:pointer; line-height:1; }
      #page-extras .pex-img .pex-star{ display:block; width:100%; margin-top:4px; padding:3px 0; border:1px solid var(--blue-200); background:#fff; border-radius:6px; font-size:11px; font-weight:800; cursor:pointer; color:var(--blue-700); }
      #page-extras .pex-img .pex-star.on{ background:#fef3c7; border-color:#f59e0b; color:#92400e; }
      #page-extras .pex-btns{ display:flex; gap:10px; margin-top:16px; }
      #page-extras .pex-btns button{ flex:1; padding:13px; border:0; border-radius:8px; font-weight:800; color:#fff; cursor:pointer; font-size:14px; }
     </style>
     <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
      <h2 style="margin:0;">🧩 Programas Extras</h2>
     </div>
     <p style="font-size:13px; color:var(--slate-600); margin:0 0 16px 0;">Desde acá manejás todos los programas de la página <b>Extras</b>: datos, precios de la licencia, alias de pago y capturas (se suben a Cloudinary). Todo lo que guardes se ve al instante en Extras y en la página de cada programa. Lo que dejes vacío no se muestra.</p>
     <div id="exAvisoReglas" style="display:none; background:#fef2f2; border:1.5px solid #fca5a5; color:#991b1b; padding:12px 14px; border-radius:10px; font-size:13px; margin-bottom:14px;">⚠️ Para guardar datos y capturas falta actualizar las <b>reglas de Firebase</b> con el archivo <b>database.rules.json</b> nuevo (agrega el nodo <code>extras_catalogo</code>).</div>

     <div class="card-form" style="background: var(--blue-50); padding: 16px; border-radius: 12px; border: 1.5px solid var(--blue-200); margin-bottom:14px;">
      <div style="font-weight:900; font-size:16px; color:var(--blue-700); margin-bottom:4px;">🏦 Alias de pago (para todos los programas)</div>
      <div style="font-size:12px; color:var(--slate-600); margin-bottom:10px;">Si dejás uno vacío, no se muestra.</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; align-items:end;">
       <div><label style="display:block; white-space:nowrap; margin-bottom:4px; font-size:11px; font-weight:800; color:var(--blue-700); text-transform:uppercase;">Alias pesos (ARS)</label><input type="text" id="inputAliasArsExtras" placeholder="mi.alias.mp" style="width:100%; box-sizing:border-box; padding:9px 10px; border:1.5px solid var(--blue-200); border-radius:8px; font-size:14px; font-weight:700; font-family:'Outfit',sans-serif;"></div>
       <div><label style="display:block; white-space:nowrap; margin-bottom:4px; font-size:11px; font-weight:800; color:var(--blue-700); text-transform:uppercase;">Alias dólares (USD)</label><input type="text" id="inputAliasUsdExtras" placeholder="alias, CBU o PayPal" style="width:100%; box-sizing:border-box; padding:9px 10px; border:1.5px solid var(--blue-200); border-radius:8px; font-size:14px; font-weight:700; font-family:'Outfit',sans-serif;"></div>
      </div>
      <button id="btnGuardarAliasExtras" onclick="guardarAliasExtras()" class="btn" style="background:var(--blue-700); color:white; padding:12px 18px; font-weight:bold; border:none; border-radius:8px; width:100%; margin-top:12px;">💾 GUARDAR ALIAS</button>
     </div>

     <div class="pf-card" style="margin-bottom:14px;">
      <div class="pf-card-title">💵 Pasar los dólares a pesos</div>
      <p class="precio-nota" style="margin:0 0 10px;"><b>Cada programa tiene su propio precio.</b> Se pone abajo, al abrir cada uno. Acá solo elegís cómo se calculan los pesos.</p>
      <div class="lic-tabs" style="margin-bottom:10px;">
       <button type="button" id="exModo-auto" aria-pressed="false" onclick="exElegirModo(true)">Automático</button>
       <button type="button" id="exModo-mano" aria-pressed="true" onclick="exElegirModo(false)">A mano</button>
      </div>
      <div id="exDolarFila" class="dolar-fila" style="display:none;">
       <span>1 dólar = <b id="exDolarValor">…</b></span>
       <select id="exDolarCasa" aria-label="Qué dólar usar en los programas extras" onchange="exElegirCasa(this.value)">
        <option value="oficial">Dólar oficial</option>
        <option value="blue">Dólar blue</option>
       </select>
      </div>
      <p id="exDolarEstado" class="precio-nota" role="status"></p>
      <button type="button" id="btnGuardarModoExtras" onclick="exGuardarModo()" class="cf-btn-save" style="display:none; margin-top:12px;">💾 GUARDAR Y ACTUALIZAR PRECIOS</button>
     </div>

     <div id="listaProgramasExtras"><div style="font-size:12px; color:var(--gray-600);">Cargando programas…</div></div>
     <button onclick="exNuevoPrograma()" class="btn" style="background:#059669; color:white; padding:14px 18px; font-weight:bold; border:none; border-radius:8px; width:100%; margin:4px 0 20px;">➕ AGREGAR PROGRAMA</button>
    `;

    const MODALES = `
   <div id="suspendModal" class="modal-overlay">
    <div class="modal-box">
     <div style="font-size: 40px; margin-bottom: 10px;">⏸️</div>
     <p style="color: var(--danger); font-weight: bold; font-size: 18px; margin-top: 0;">¿Suspender Licencia?</p>
     <p style="font-size: 14px; color: var(--gray-600); margin-bottom: 20px;">El usuario será <b>expulsado inmediatamente</b>.
      <br>
      <br>
      Sus datos quedarán en la papelera por <b>7 días</b> y luego se borrarán de forma automática.</p>
     <div style="display:flex; gap:10px; margin-top:20px;">
      <button onclick="closeSuspendModal()" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:bold; cursor:pointer;">CANCELAR</button>
      <button id="confirmSuspendBtn" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--danger); color:white; font-weight:bold; cursor:pointer;">SÍ, SUSPENDER</button>
     </div>
    </div>
   </div>
   <div id="deleteLicenseModal" class="modal-overlay">
    <div class="modal-box">
     <div style="font-size: 40px; margin-bottom: 10px;">⚠️</div>
     <p style="color: var(--danger); font-weight: bold; font-size: 18px; margin-top: 0;">¿Eliminar Todo AHORA?</p>
     <p style="font-size: 14px; color: var(--gray-600); margin-bottom: 20px;">Se borrará el acceso y <b>absolutamente todas las órdenes</b> de este número al instante.
      <br>
      <br>
      Esta acción NO se puede deshacer.
      <br>
      <br>
      <span style="display:block; background:var(--amber-50); border:1px solid var(--amber-300); border-radius:8px; padding:8px 10px; color:var(--amber-800); font-size:12.5px; text-align:left;">⚠️ Esto borra los datos de la app, pero <b>no libera el número en Firebase Authentication</b>. Si más adelante creás una licencia nueva para este mismo WhatsApp, puede fallar — para reusarlo de verdad hay que borrar también al usuario desde la consola de Firebase (Authentication → Users).</span></p>
     <div style="display:flex; gap:10px; margin-top:20px;">
      <button onclick="closeDeleteLicenseModal()" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:bold; cursor:pointer;">CANCELAR</button>
      <button id="confirmDeleteLicenseBtn" style="flex:1; padding:10px; border-radius:8px; border:none; background:var(--danger); color:white; font-weight:bold; cursor:pointer;">SÍ, BORRAR TODO</button>
     </div>
    </div>
   </div>
   <div id="licenciaModal" class="modal-overlay" style="z-index:5500;">
    <div class="modal-box" style="width:340px; max-height:90vh; overflow-y:auto;">
     <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
      <h3 style="margin:0; font-size:16px;">🔑 Gestión de Licencia</h3>
      <button onclick="cerrarLicenciaModal()" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--gray-500);">✕</button>
     </div>
     <p id="licModalWa" style="font-size:13px; color:var(--gray-600); margin:0 0 16px; font-weight:600; background:var(--gray-50); padding:8px 12px; border-radius:8px;"></p>
     <a href="/admin" target="_blank" rel="noopener" style="display:block; text-align:center; padding:11px; border-radius:10px; border:2px solid var(--navy-700); background:var(--navy-900); color:#fff; font-weight:800; font-size:13px; text-decoration:none; margin-bottom:16px;">🛡️ Licencia Virus Killer</a>
     <label style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; display:block; margin-bottom:6px;">Tipo de Licencia</label>
     <div style="display:flex; gap:8px; margin-bottom:16px;">
      <button id="btnLicPrueba" onclick="seleccionarTipoLic('prueba')" style="flex:1; padding:10px; border-radius:10px; border:2px solid var(--amber-200); background:var(--amber-100); color:var(--amber-800); font-weight:800; cursor:pointer; transition:0.2s; font-size:13px;">🧪 PRUEBA</button>
      <button id="btnLicPermanente" onclick="seleccionarTipoLic('permanente')" style="flex:1; padding:10px; border-radius:10px; border:2px solid var(--gray-200); background:var(--green-100); color:var(--green-800); font-weight:800; cursor:pointer; transition:0.2s; font-size:13px;">♾️ PERMANENTE</button>
     </div>
     <label style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; display:block; margin-bottom:6px;">Plan</label>
     <div style="display:flex; gap:8px; margin-bottom:16px;">
      <button id="btnPlanMensual" onclick="seleccionarPlanLic('mensual')" style="flex:1; padding:8px; border-radius:8px; border:2px solid var(--gray-200); background:var(--gray-50); color:var(--gray-600); font-weight:800; cursor:pointer; font-size:12px;">Mensual</button>
      <button id="btnPlanAnual" onclick="seleccionarPlanLic('anual')" style="flex:1; padding:8px; border-radius:8px; border:2px solid var(--gray-200); background:var(--gray-50); color:var(--gray-600); font-weight:800; cursor:pointer; font-size:12px;">Anual</button>
     </div>
     <div id="licFechaContainer" style="margin-bottom:16px;">
      <label style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; display:block; margin-bottom:6px;">Fecha de Vencimiento</label> <input type="date" id="licFechaExp" style="width:100%; padding:10px; border:2px solid var(--gray-200); border-radius:8px; font-size:14px; box-sizing:border-box;">
            <div style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">
       <button id="btn-dias-7" onclick="sumarDiasLic(7, this)" style="flex:1; padding:7px; border-radius:7px; border:1px solid var(--gray-200); background:var(--gray-50); font-size:12px; font-weight:700; cursor:pointer; color:var(--gray-600); transition:0.2s;">+7 días</button>
       <button id="btn-dias-15" onclick="sumarDiasLic(15, this)" style="flex:1; padding:7px; border-radius:7px; border:1px solid var(--gray-200); background:var(--gray-50); font-size:12px; font-weight:700; cursor:pointer; color:var(--gray-600); transition:0.2s;">+15 días</button>
       <button id="btn-dias-30" onclick="sumarDiasLic(30, this)" style="flex:1; padding:7px; border-radius:7px; border:1px solid var(--gray-200); background:var(--gray-50); font-size:12px; font-weight:700; cursor:pointer; color:var(--gray-600); transition:0.2s;">+30 días</button>
       <button id="btn-dias-365" onclick="sumarDiasLic(365, this)" style="flex:1; padding:7px; border-radius:7px; border:1px solid var(--green-200); background:var(--green-50); font-size:12px; font-weight:700; cursor:pointer; color:var(--green-700); transition:0.2s;">+1 año</button>
      </div>
     </div>
     <div style="margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
       <label style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; margin:0;">Email de Recuperación</label>
       <button type="button" id="btnDesbloquearEmailLic" onclick="desbloquearEmailLic()" style="display:none; background:none; border:none; color:var(--secondary); font-size:11px; font-weight:800; cursor:pointer; padding:2px 4px;">✏️ Editar</button>
      </div>
      <input type="email" id="licEmailRecuperacion" placeholder="Email real del cliente" style="width:100%; padding:10px; border:2px solid var(--gray-200); border-radius:8px; font-size:14px; box-sizing:border-box;">
      <p id="notaEmailLic" style="font-size:11px; color:var(--gray-500); margin:4px 0 0 0;">El cliente no puede cambiarlo por su cuenta — solo vos desde acá.</p>
     </div>
     <div style="display:flex; gap:10px; margin-top:8px;">
      <button onclick="cerrarLicenciaModal()" style="flex:1; padding:12px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:bold; cursor:pointer;">CANCELAR</button>
      <button onclick="guardarLicencia()" style="flex:1; padding:12px; border-radius:8px; border:none; background:linear-gradient(135deg,var(--secondary),var(--navy-700)); color:white; font-weight:bold; cursor:pointer;">💾 GUARDAR</button>
     </div>
    </div>
   </div>
   <div id="dispositivosModal" class="modal-overlay" style="z-index:5500;">
    <div class="modal-box" style="width:320px;">
     <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
      <h3 style="margin:0; font-size:16px;">📱 Dispositivos Conectados</h3>
      <button onclick="cerrarDispositivosModal()" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--gray-500);">✕</button>
     </div>
     <p id="dispModalWa" style="font-size:13px; color:var(--gray-600); margin:0 0 16px; font-weight:600; background:var(--gray-50); padding:8px 12px; border-radius:8px;"></p>

     <div id="dispModalInfo" style="background:var(--cyan-50, #ecfeff); border:1.5px solid var(--cyan-200, #a5f3fc); border-radius:10px; padding:14px; margin-bottom:18px; text-align:center;">
      <div style="font-size:12px; color:var(--gray-600); margin-bottom:4px;">Cargando…</div>
     </div>

     <label style="font-size:11px; font-weight:800; color:var(--gray-600); text-transform:uppercase; display:block; margin-bottom:8px;">Agregar dispositivo extra</label>
     <div style="display:flex; gap:8px; margin-bottom:12px;">
      <button onclick="agregarDispositivosExtra(1)" style="flex:1; padding:12px 0; border-radius:9px; border:1.5px solid #a5f3fc; background:#ecfeff; color:#0e7490; font-weight:800; font-size:15px; cursor:pointer;">+1 dispositivo</button>
     </div>
     <button onclick="resetDispositivosExtra()" style="width:100%; padding:10px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:700; font-size:12.5px; cursor:pointer; margin-bottom:6px;">↺ Quitar los extra (volver al plan base)</button>
     <p style="font-size:11px; color:var(--gray-500); margin:8px 0 0; text-align:center;">Se aplica al instante — no hace falta guardar.</p>
    </div>
   </div>
  <!-- MODAL ESTÉTICO DE CONFIRMACIÓN PARA EL ADMIN -->
  <div id="modalConfirmarBloqueo" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,12,24,0.85);z-index:15000;display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);">
    <div class="modal-box" style="border: 2px solid var(--red-500); width: 90%; max-width: 350px;">
     <div style="font-size: 50px; margin-bottom: 10px;">🚨</div>
     <h3 style="color: var(--red-500); margin-top: 0; font-size: 20px;">¿Activar Bloqueo Total?</h3>
     <p style="color: var(--gray-600); font-size: 14px; line-height: 1.5; margin-bottom: 20px;">
         TODOS los usuarios serán expulsados de inmediato y no podrán volver a iniciar sesión hasta que lo desactives.<br><br><b>Solo vos (Admin) podrás usar el sistema.</b>
     </p>
     <div style="display:flex; gap:10px;">
         <button onclick="document.getElementById('modalConfirmarBloqueo').style.display='none'" style="flex:1; padding:12px; border-radius:8px; border:none; background:var(--gray-100); color:var(--gray-600); font-weight:bold; cursor:pointer;">Cancelar</button>
         <button onclick="ejecutarBloqueoTotal()" style="flex:1; padding:12px; border-radius:8px; border:none; background:var(--red-500); color:white; font-weight:bold; cursor:pointer; box-shadow: 0 4px 15px rgba(239,68,68,0.4);">ACTIVAR</button>
     </div>
    </div>
  </div>
    `;

    const estilos = document.createElement('style');
    estilos.textContent = ESTILOS;
    document.head.appendChild(estilos);
    document.getElementById('page-usuarios').innerHTML = LICENCIAS;
    document.getElementById('page-usuarios').dataset.vista = 'lista'; // para abrirFila
    document.getElementById('page-mantenimiento').innerHTML = MANTENIMIENTO;
    document.getElementById('page-extras').innerHTML = EXTRAS;
    document.body.insertAdjacentHTML('beforeend', MODALES);
})();

let idParaSuspender = null;
let idParaEliminarLicencia = null;

// ── PRECIOS DE LOS PLANES (Licencias > Precios) ─────────────────────────
// Automático: se cargan los dólares y los pesos salen de la cotización. A mano: se
// escriben los dos. Nada vale hasta tocar GUARDAR PRECIOS.
// Mercado Pago cobra lo que diga configuracion/mp_precio*, que es lo mismo que ve el
// taller. Por eso el precio en pesos se calcula y se GUARDA ahí: nunca se calcula al
// mostrarlo. Si algo falla no se escribe nada y sigue valiendo el último precio.
// El modo queda en configuracion/admin/precios_dolar: { auto, casa, valor, fecha }
const RUTA_DOLAR = 'configuracion/admin/precios_dolar';
const REDONDEO_PESOS = 100;
const SALTO_MAXIMO_DOLAR = 0.15; // si se mueve más que esto, no se aplica solo
const PLANES_PRECIO = {
    mensual: { nombre: 'Plan Mensual', usd: 'paypal_precio', ars: 'mp_precio', sufijo: '' },
    anual: { nombre: 'Plan Anual', usd: 'paypal_precio_anual', ars: 'mp_precio_anual', sufijo: 'Anual' },
    desktop: { nombre: 'Mi Taller Desktop', usd: 'paypal_precio_desktop', ars: 'mp_precio_desktop', sufijo: 'Desktop' }
};
const _planesPrecio = Object.keys(PLANES_PRECIO);
// Lo guardado: { cfg, usd: {plan: n}, ars: {plan: n} }. null hasta que se lee la base.
let _preciosGuardados = null;
let _preciosAuto = false, _preciosTocados = false, _dolarHoy = null, _dolarPedido = 0;

const _campoUsd = plan => document.getElementById('inputPrecioPaypal' + PLANES_PRECIO[plan].sufijo);
const _campoArs = plan => document.getElementById('inputPrecioMP' + PLANES_PRECIO[plan].sufijo);

function _pesosDesdeUsd(usd, valor) {
    const pesos = Math.round(Number(usd) * Number(valor) / REDONDEO_PESOS) * REDONDEO_PESOS;
    return Number(usd) > 0 && Number(valor) > 0 && isFinite(pesos) && pesos > 0 ? pesos : null;
}

async function _leerPrecios() {
    const leer = ruta => db.ref(ruta).once('value').then(s => s.val());
    const p = { cfg: await leer(RUTA_DOLAR) || {}, usd: {}, ars: {} };
    await Promise.all(_planesPrecio.map(async k => {
        p.usd[k] = Number(await leer('configuracion/' + PLANES_PRECIO[k].usd)) || 0;
        p.ars[k] = Number(await leer('configuracion/' + PLANES_PRECIO[k].ars)) || 0;
    }));
    return p;
}

async function _pedirDolar(casa) {
    const r = await fetch('/dolar?casa=' + encodeURIComponent(casa), { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    const d = await r.json();
    if (!r.ok || d.casa !== casa || typeof d.valor !== 'number' || !isFinite(d.valor) || d.valor <= 0) {
        throw new Error('no se pudo consultar el dólar');
    }
    return { casa: casa, valor: d.valor, fecha: d.fecha, pedida: Date.now() };
}

function _avisoDolar(texto, ojo) {
    const el = document.getElementById('dolarEstado');
    el.textContent = texto;
    el.classList.toggle('ojo', !!ojo);
}

// Pone en los campos lo que está guardado.
function _llenarPrecios() {
    _planesPrecio.forEach(k => {
        _campoUsd(k).value = mostrarMonto(_preciosGuardados.usd[k] || '');
        _campoArs(k).value = mostrarMonto(_preciosGuardados.ars[k] || '');
    });
    _preciosAuto = !!_preciosGuardados.cfg.auto;
    document.getElementById('dolarCasa').value = _preciosGuardados.cfg.casa || 'oficial';
    _preciosTocados = false;
}

function _pintarPrecios() {
    const ver = (id, si) => { document.getElementById(id).style.display = si ? '' : 'none'; };
    document.getElementById('precioModo-auto').setAttribute('aria-pressed', _preciosAuto);
    document.getElementById('precioModo-mano').setAttribute('aria-pressed', !_preciosAuto);
    ver('dolarFila', _preciosAuto);
    document.getElementById('dolarValor').textContent = _dolarHoy ? '$ ' + mostrarMonto(_dolarHoy.valor) : '…';
    _planesPrecio.forEach(k => {
        ver('precioArs-' + k, !_preciosAuto);
        ver('precioPP-' + k, !_preciosAuto);
        ver('precioRes-' + k, _preciosAuto);
        const hoy = _preciosGuardados ? _preciosGuardados.ars[k] : 0;
        const nuevo = _dolarHoy && _pesosDesdeUsd(parseMoney(_campoUsd(k).value), _dolarHoy.valor);
        const res = document.getElementById('precioRes-' + k), b = document.createElement('b');
        b.textContent = nuevo || hoy ? 'AR$ ' + mostrarMonto(nuevo || hoy) : '—';
        res.replaceChildren('En pesos: ', b);
        if (nuevo && hoy && nuevo !== hoy) {
            const chico = document.createElement('small');
            chico.textContent = 'Hoy el taller paga AR$ ' + mostrarMonto(hoy);
            res.append(chico);
        }
    });
    ver('preciosSinGuardar', _preciosTocados);
    _mostrarSugerenciaAnual();
}

function _preciosEditados() { _preciosTocados = true; _pintarPrecios(); }

function _elegirModoPrecios(auto) {
    if (!_preciosGuardados) { showToast('Todavía no se cargaron los precios. Probá en unos segundos.', '#f59e0b'); cargarPreciosAdmin(); return; }
    if (auto === _preciosAuto) return;
    _preciosAuto = auto;
    _avisoDolar(auto ? '' : 'Escribís vos los pesos de cada plan.');
    _preciosEditados();
    if (auto) _elegirDolar();
}

// Trae la cotización elegida y muestra cuánto daría. No guarda nada.
async function _elegirDolar() {
    const pedido = ++_dolarPedido, casa = document.getElementById('dolarCasa').value;
    if (_preciosGuardados && casa !== (_preciosGuardados.cfg.casa || 'oficial')) _preciosTocados = true;
    _dolarHoy = null;
    _avisoDolar('Buscando el dólar de hoy…');
    _pintarPrecios();
    let hoy = null;
    try { hoy = await _pedirDolar(casa); } catch (e) {}
    if (pedido !== _dolarPedido) return false;
    _dolarHoy = hoy;
    if (!_preciosAuto) _avisoDolar('Escribís vos los pesos de cada plan.');
    else if (hoy) _avisoDolar('Ponés los dólares y los pesos se calculan solos. Se actualizan cuando entrás a la app con esta cuenta.');
    else _avisoDolar('⚠️ No se pudo traer el dólar de hoy. Los precios quedan como están.', true);
    _pintarPrecios();
    return !!hoy;
}

// Al entrar como admin y al abrir Precios. En automático, pone los precios al día.
async function cargarPreciosAdmin() {
    try {
        const p = await _leerPrecios();
        _preciosGuardados = p;
    } catch (e) {
        _avisoDolar('⚠️ No se pudieron leer los precios. Revisá tu conexión.', true);
        return;
    }
    if (_preciosTocados) { _pintarPrecios(); return; } // no pisar lo que se está escribiendo
    _llenarPrecios();
    if (!_preciosAuto) { _avisoDolar('Escribís vos los pesos de cada plan.'); _pintarPrecios(); return; }
    if (!await _elegirDolar() || _preciosTocados) return;
    const antes = _preciosGuardados.cfg.valor, hoy = _dolarHoy;
    if (antes && Math.abs(hoy.valor / antes - 1) > SALTO_MAXIMO_DOLAR) {
        _avisoDolar('⚠️ El dólar cambió mucho: de $ ' + mostrarMonto(antes) + ' a $ ' + mostrarMonto(hoy.valor)
            + '. No toqué los precios. Si está bien, tocá GUARDAR PRECIOS.', true);
        return;
    }
    try {
        // Se vuelve a leer por si se cambió algo desde otro dispositivo mientras tanto.
        const p = await _leerPrecios();
        if (!p.cfg.auto || _preciosTocados) return;
        const cambian = _planesPrecio.some(k => (_pesosDesdeUsd(p.usd[k], hoy.valor) || p.ars[k]) !== p.ars[k]);
        await _escribirPrecios(p.usd, p.ars, true, hoy);
        if (cambian) showToast('💵 Precios en pesos al día: dólar a $ ' + mostrarMonto(hoy.valor), '#059669');
        _pintarPrecios();
    } catch (e) {
        _avisoDolar('⚠️ No se pudieron actualizar los precios. Siguen los anteriores.', true);
    }
}

// Una sola escritura: o cambian todos los precios o no cambia ninguno.
async function _escribirPrecios(usd, ars, auto, hoy) {
    const cambios = {}, nuevos = { usd: Object.assign({}, usd), ars: Object.assign({}, ars) };
    _planesPrecio.forEach(k => {
        if (auto && usd[k]) {
            nuevos.ars[k] = _pesosDesdeUsd(usd[k], hoy.valor);
            if (!nuevos.ars[k]) throw new Error('el precio de ' + PLANES_PRECIO[k].nombre + ' da menos de $ ' + REDONDEO_PESOS);
        }
        if (nuevos.usd[k]) cambios[PLANES_PRECIO[k].usd] = nuevos.usd[k];
        if (nuevos.ars[k]) cambios[PLANES_PRECIO[k].ars] = nuevos.ars[k];
    });
    const cfg = auto ? { auto: true, casa: hoy.casa, valor: hoy.valor, fecha: hoy.fecha }
        : { auto: false, casa: document.getElementById('dolarCasa').value };
    cambios['admin/precios_dolar'] = cfg;
    await db.ref('configuracion').update(cambios);
    _preciosGuardados = { cfg: cfg, usd: nuevos.usd, ars: nuevos.ars };
}

async function guardarPrecios() {
    if (!_preciosGuardados) { showToast('Todavía no se cargaron los precios. Probá en unos segundos.', '#f59e0b'); cargarPreciosAdmin(); return; }
    const auto = _preciosAuto, usd = {}, ars = {};
    for (const k of _planesPrecio) {
        usd[k] = parseMoney(_campoUsd(k).value);
        ars[k] = auto ? _preciosGuardados.ars[k] : parseMoney(_campoArs(k).value);
        // Un precio que nunca se cargó puede seguir vacío; uno cargado no puede quedar en cero.
        const falta = (!(usd[k] > 0) && _preciosGuardados.usd[k]) ? 'en dólares' : (!(ars[k] > 0) && _preciosGuardados.ars[k]) ? 'en pesos' : '';
        if (falta) { showToast('Falta el precio ' + falta + ': ' + PLANES_PRECIO[k].nombre, '#f59e0b'); return; }
    }
    const btn = document.getElementById('btnGuardarPrecios');
    btn.disabled = true;
    mostrarLoader('Guardando precios...');
    try {
        // Si el dólar que está en pantalla es viejo se pide de nuevo; si cambió, se muestra antes de guardar.
        if (auto && !(_dolarHoy && Date.now() - _dolarHoy.pedida < 10 * 60000)) {
            const antes = _dolarHoy && _dolarHoy.valor;
            if (!await _elegirDolar()) throw new Error('no se pudo consultar el dólar. Podés usar "A mano"');
            if (antes !== _dolarHoy.valor) {
                showToast('El dólar está a $ ' + mostrarMonto(_dolarHoy.valor) + '. Revisá los precios y guardá de nuevo.', '#f59e0b', 7000);
                return;
            }
        }
        await _escribirPrecios(usd, ars, auto, _dolarHoy);
        _llenarPrecios();
        _avisoDolar(auto ? 'Ponés los dólares y los pesos se calculan solos. Se actualizan cuando entrás a la app con esta cuenta.' : 'Escribís vos los pesos de cada plan.');
        _pintarPrecios();
        showToast('✅ Precios guardados. Los talleres ya ven los nuevos.', '#059669');
    } catch (e) {
        showToast('No se cambió ningún precio: ' + (e.code ? mensajeFirebaseAmigable(e) : e.message), '#dc2626', 7000);
    } finally {
        btn.disabled = false;
        ocultarLoader();
    }
}

// Cuánto ahorra el cliente con el plan anual, con los precios que están en pantalla.
function _mostrarSugerenciaAnual() {
    const el = document.getElementById('sugerenciaAnual');
    const pesos = k => _preciosAuto
        ? ((_dolarHoy && _pesosDesdeUsd(parseMoney(_campoUsd(k).value), _dolarHoy.valor)) || (_preciosGuardados && _preciosGuardados.ars[k]))
        : parseMoney(_campoArs(k).value);
    const doce = pesos('mensual') * 12, anual = pesos('anual');
    el.style.display = doce && anual ? 'block' : 'none';
    if (!doce || !anual) return;
    const ahorro = doce - anual;
    el.textContent = ahorro > 0
        ? 'Pagando el año, el taller ahorra AR$ ' + mostrarMonto(ahorro) + ' (' + Math.round(ahorro / doce * 100) + '%).'
        : '⚠️ El plan anual sale igual o más caro que pagar 12 meses.';
}

// ── PLANES VISIBLES EN LA PÁGINA DE INICIO ──────────────────────────────
window.guardarPlanVisible = function(plan, visible) {
    db.ref('configuracion/sistema/planesVisibles/' + plan).set(!!visible)
        .then(() => showToast(visible ? '✅ Plan visible en la página de inicio' : '🙈 Plan oculto en la página de inicio', visible ? '#059669' : '#6b7280'))
        .catch(err => {
            showToast('No se pudo guardar: ' + (err && err.message ? err.message : err), '#dc2626');
            const chk = document.getElementById('chkPlanVisible' + plan.charAt(0).toUpperCase() + plan.slice(1));
            if (chk) chk.checked = !visible;
        });
};

// Admin: borra de cuentas_eliminadas las huellas del número y/o del email para permitir otra prueba
async function liberarPruebaUsada() {
    const wa = (document.getElementById('lib-wa').value || '').replace(/\D/g, '');
    const mail = (document.getElementById('lib-email').value || '').trim().toLowerCase();
    if (!wa && !mail) { showToast('Poné un número o un email', '#dc2626'); return; }
    mostrarLoader('Liberando...');
    try {
        const hashes = [];
        if (wa) hashes.push(['número', await _hashCuenta(wa)]);
        if (mail) hashes.push(['email', await _hashMail(mail)]);
        const liberados = [], noEstaba = [];
        for (const [tipo, h] of hashes) {
            const ref = db.ref('cuentas_eliminadas/' + h);
            const snap = await ref.once('value');
            if (snap.exists()) { await ref.remove(); liberados.push(tipo); } else { noEstaba.push(tipo); }
        }
        ocultarLoader();
        if (liberados.length) {
            showToast('✅ Liberado: ' + liberados.join(' y ') + (noEstaba.length ? ' (el ' + noEstaba.join(' y ') + ' no estaba bloqueado)' : ''), '#16a34a');
            document.getElementById('lib-wa').value = ''; document.getElementById('lib-email').value = '';
        } else {
            showToast('ℹ️ No estaba bloqueado por prueba usada. Si igual no puede registrarse, revisá Authentication → Users en Firebase.', '#d97706');
        }
    } catch (e) {
        ocultarLoader();
        showToast('Error: ' + (e && (e.message || e.code) || 'fallo'), '#dc2626');
    }
}

// ====== PANEL DE ADMIN: USUARIOS, LICENCIAS Y BACKUP ======
let listadoUsuarios = [];
// Orden de la tabla de Licencias. 'alta' interpreta el texto de
// fechaAlta al vuelo (sin guardar nada nuevo en Firebase) para ordenar
// por fecha de creación; 'licencia' agrupa por estado (vencidas primero,
// después prueba, permanente mensual, permanente anual, suspendidas al
// final); 'vence' ordena por fecha de vencimiento.
// null = orden original (como llega de Firebase), sin tocar nada.
// En el celular arranca por vencimiento, con las vencidas arriba.
let sortColLic = innerWidth < 800 ? 'vence' : null;
let sortAscLic = true;

function _rankLicencia(u) {
    const tipoLic = u.tipoLicencia || 'prueba';
    const expiracion = u.fechaExpiracion || null;
    const diasRestantes = expiracion ? Math.ceil((expiracion - Date.now()) / (1000*60*60*24)) : null;
    const estaExpirada = diasRestantes !== null && diasRestantes <= 0;
    if (u.estado === 'suspendido') return 4;
    if (estaExpirada) return 0;
    if (tipoLic === 'permanente') return u.planTipo === 'anual' ? 3 : 2;
    return 1; // prueba activa
}

function ordenarLicencias(col) {
    if (sortColLic === col) {
        sortAscLic = !sortAscLic;
    } else {
        sortColLic = col;
        sortAscLic = true;
    }
    listarUsuarios();
}

// La lista de orden del celular
function elegirOrdenLic(col) {
    sortColLic = col;
    sortAscLic = col !== 'alta';
    listarUsuarios();
}

function tiempoRelativo(ts) {
    if (!ts) return null;
    const diff = Date.now() - ts;
    const mins  = Math.floor(diff / 60000);
    const horas = Math.floor(diff / 3600000);
    const dias  = Math.floor(diff / 86400000);
    if (mins < 2)   return 'hace un momento';
    if (mins < 60)  return `hace ${mins} min`;
    if (horas < 24) return `hace ${horas}h`;
    if (dias === 1) return 'ayer';
    if (dias < 30)  return `hace ${dias} días`;
    return new Date(ts).toLocaleDateString(_localeActual);
}

function crearLicencia() {
    const wa = document.getElementById('new-user-wa').value.replace(/\D/g, '');
    if(wa.length < 10) { showToast("Número inválido", "#dc2626"); return; }
    const emailCliente = document.getElementById('new-user-email').value.trim().toLowerCase();
    if (emailCliente && !emailCliente.includes('@')) {
        showToast("El email ingresado no es válido", "#dc2626");
        return;
    }

    document.getElementById('tipoLicenciaNumero').innerText = wa;
    const modalTipo = document.getElementById('modalTipoLicencia');
    modalTipo.style.display = 'flex';

    function ejecutarCreacion(tipoLicencia, plan) {
        modalTipo.style.display = 'none';
        mostrarLoader("Creando licencia...");
        const pwd = Math.random().toString(36).slice(-8);
        const emailFalso = wa + '@mitallerweb.com';
        const diasDuracion = tipoLicencia === 'prueba' ? (window.DIAS_PRUEBA || 15) : (plan === 'anual' ? 365 : 30);
        const expiracion = Date.now() + diasDuracion * 24 * 60 * 60 * 1000;

        let cuentaNueva = null;
        Promise.all([
            db.ref('usuarios_registrados/' + wa).once('value'),
            db.ref('solicitudes_registro/' + wa + '/authEmail').once('value')
        ]).then(([snapFicha, snapSolicitud]) => {
            if (snapFicha.exists() || snapSolicitud.exists()) {
                const e = new Error('Ese número ya tiene un taller o un registro pendiente.');
                e.code = 'mtw/numero-en-uso';
                throw e;
            }
            // Con email del cliente, la cuenta nace directamente con ese email.
            return secondaryApp.auth().createUserWithEmailAndPassword(emailCliente || emailFalso, pwd);
        })
        .then((cred) => {
            cuentaNueva = cred.user;
            const pathUsuario = 'usuarios_registrados/' + wa;
            const datosUsuario = {
                whatsapp: wa,
                fechaAlta: _fmtFechaHora(new Date()),
                estado: "activo",
                tipoLicencia: tipoLicencia,
                fechaExpiracion: expiracion,
                tokenSesion: "",
                uid: cuentaNueva.uid // cuenta a la que pertenece el taller
            };
            // planTipo es solo informativo (mensual/anual) y no afecta el
            // bloqueo por vencimiento, que sigue dependiendo únicamente
            // de tipoLicencia + fechaExpiracion como siempre.
            if (tipoLicencia === 'permanente') datosUsuario.planTipo = plan || 'mensual';
            // El email real del cliente se carga ACÁ, al crear la licencia
            // — no lo puede cambiar el cliente después desde Mi Perfil.
            if (emailCliente) datosUsuario.authEmail = emailCliente;
            const altas = { [pathUsuario]: datosUsuario };
            if (emailCliente) {
                // Igual que en el registro automático: el ingreso por número y
                // "Olvidé mi clave" buscan el email en la solicitud.
                altas['solicitudes_registro/' + wa] = {
                    whatsapp: wa,
                    authEmail: emailCliente,
                    fecha: datosUsuario.fechaAlta,
                    timestamp: Date.now(),
                    tipo: 'alta-admin',
                    estado: 'activado'
                };
            }
            return db.ref().update(altas).then(() => {
                cuentaNueva = null; // ya quedó guardada: un error posterior no la borra
                secondaryApp.auth().signOut();
                let msj = `¡Hola! Tu sistema de gestión Mi Taller Web ya está activado.\n\n🌐 *Enlace:* ${window.location.href}\n👤 *Usuario:* ${wa}\n🔑 *Clave:* ${pwd}\n\nIngresá ahora para cambiar tu clave y cargar tu logo.`;
                window.open(`https://api.whatsapp.com/send?phone=${numeroWhatsApp('+' + wa)}&text=${encodeURIComponent(msj)}`, '_blank');
                document.getElementById('new-user-wa').value = "";
                document.getElementById('new-user-email').value = "";
                ocultarLoader();
            });
        }).catch(err => {
            ocultarLoader();
            // Si la cuenta se creó pero la ficha no se guardó, no dejarla suelta.
            if (cuentaNueva) cuentaNueva.delete().catch(() => {});
            if (err && err.code === 'mtw/numero-en-uso') {
                showToast('⚠️ ' + err.message, '#dc2626');
            } else if (err && err.code === 'auth/email-already-in-use' && emailCliente) {
                showToast('⚠️ Ese email ya lo usa otra cuenta. Probá con otro.', '#dc2626');
            } else if (err && err.code === 'auth/email-already-in-use') {
                showToast("⚠️ Ese número ya existe en Firebase Authentication (aunque no tenga licencia activa en la app) — probablemente se borró antes sin borrar también al usuario en Authentication → Users.", "#dc2626");
            } else {
                showToast("Error: " + (err && (err.message || err.code) || "fallo desconocido"), "#dc2626");
            }
        });
    }

    document.getElementById('btnLicenciaPermanente').onclick = () => ejecutarCreacion('permanente', 'mensual');
    document.getElementById('btnLicenciaAnual').onclick      = () => ejecutarCreacion('permanente', 'anual');
    document.getElementById('btnLicenciaPrueba').onclick     = () => ejecutarCreacion('prueba');
}

// ====== PANEL ADMIN: SOLICITUDES DE RESET DE CLAVE ======
function cargarSolicitudesReset() {
    db.ref('solicitudes_reset').on('value', snap => {
        const data = snap.val();
        const panel = document.getElementById('resetRequestsPanel');
        const body = document.getElementById('resetRequestsBody');
        const badge = document.getElementById('resetBadge');
        if (!panel || !body) return;

        body.innerHTML = '';
        if (!data) { panel.style.display = 'none'; return; }

        const pendientes = Object.entries(data).filter(([k, v]) => v.estado === 'pendiente');
        badge.innerText = pendientes.length;
        panel.style.display = pendientes.length > 0 ? 'block' : 'none';

        pendientes.forEach(([wa, sol]) => {
            body.innerHTML += `
                <div style="display:flex; align-items:center; justify-content:space-between; background:white; border-radius:8px; padding:10px 14px; margin-bottom:8px; border:1px solid var(--orange-200); gap:10px; flex-wrap:wrap;">
                    <div>
                        <b style="font-size:14px;">📱 ${wa}</b>
                        <div style="font-size:11px; color:var(--gray-500);">${sol.fecha || ''}</div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button onclick="resetearClaveUsuario('${wa}')" style="background:var(--secondary); color:white; border:none; padding:7px 14px; border-radius:7px; font-size:12px; font-weight:bold; cursor:pointer;">🔑 Enviar Clave Temporal</button>
                        <button onclick="descartarSolicitudReset('${wa}')" style="background:var(--gray-100); color:var(--gray-600); border:none; padding:7px 12px; border-radius:7px; font-size:12px; cursor:pointer;">✖ Descartar</button>
                    </div>
                </div>`;
        });
    });
}

function resetearClaveUsuario(wa) {
    // Bug 10 fix: no es posible cambiar la clave desde el cliente sin Admin SDK.
    // Usamos sendPasswordResetEmail con el email real del usuario (mecanismo oficial Firebase).
    mostrarLoader("Buscando email del cliente...");

    db.ref('usuarios_registrados/' + wa + '/authEmail').once('value').then(snap => {
        const emailUsuario = snap.val();
        if (!emailUsuario) {
            ocultarLoader();
            // Antes esto caía en {wa}@mitallerweb.com sin avisar — un envío
            // que casi seguro no llega a ningún lado (ese dominio no tiene
            // casilla real) y el admin veía "✅ enviado" creyendo que
            // funcionó. Mejor avisar directo y mandarlo a cargar el email.
            showToast('⚠️ Este cliente no tiene un email cargado. Cargalo en "Editar Licencia" y probá de nuevo.', '#f59e0b');
            return;
        }
        mostrarLoader("Enviando email de recuperación...");
        return firebase.auth().sendPasswordResetEmail(emailUsuario).then(() => {
            return db.ref('solicitudes_reset/' + wa).update({ estado: 'atendido', claveEnviada: true });
        }).then(() => {
            ocultarLoader();
            const msj = `¡Hola! Te enviamos un email a *${emailUsuario}* con un enlace para restablecer tu contraseña de Mi Taller Web.\n\n📧 Revisá tu bandeja (y la carpeta de spam).\n\n👤 *Usuario:* ${wa}\n\nSi no lo recibís en unos minutos, escribinos de nuevo.`;
            window.open(`https://api.whatsapp.com/send?phone=${numeroWhatsApp('+' + wa)}&text=${encodeURIComponent(msj)}`, '_blank');
            showToast(`✅ Email de recuperación enviado a ${emailUsuario}`, "#059669");
        });
    }).catch(err => {
        ocultarLoader();
        showToast("Error al enviar email de recuperación: " + (err.message || err.code), "#dc2626");
    });
}
function descartarSolicitudReset(wa) {
    db.ref('solicitudes_reset/' + wa).update({ estado: 'descartado' }).then(() => {
        showToast("Solicitud descartada", "#6b7280");
    });
}

let _usuariosListener = null;

function cargarUsuariosAdmin() {
    if (!isUserAdmin) return;
    if (_usuariosListener) {
        // Ya hay listener activo — simplemente forzar re-render con datos actuales
        listarUsuarios();
        return;
    }
    _usuariosListener = db.ref('usuarios_registrados').on('value', snap => {
        listadoUsuarios = [];
        if (snap.val()) {
            listadoUsuarios = Object.keys(snap.val()).map(k => ({id: k, ...snap.val()[k]}));
        }
        listarUsuarios();
    });
}

function listarUsuarios() {
    if (!isUserAdmin) return;
    const body = document.getElementById('userTableBody');
    if (!body) return;
    const bus = (document.getElementById('search-user')?.value || '').toLowerCase();

    // Si aún no hay datos cargados, arrancar el listener
    if (!_usuariosListener) { cargarUsuariosAdmin(); return; }
    body.innerHTML = "";
    const AHORA = Date.now();

    let lista = listadoUsuarios.filter(u => (u.whatsapp || u.id).includes(bus));
    if (sortColLic === 'licencia') {
        lista = lista.slice().sort((a, b) => {
            const diff = _rankLicencia(a) - _rankLicencia(b);
            return sortAscLic ? diff : -diff;
        });
    } else if (sortColLic === 'vence') {
        lista = lista.slice().sort((a, b) => {
            const va = a.fechaExpiracion || 0;
            const vb = b.fechaExpiracion || 0;
            return sortAscLic ? (va - vb) : (vb - va);
        });
    } else if (sortColLic === 'alta') {
        lista = lista.slice().sort((a, b) => {
            const va = _parsearFechaAlta(a.fechaAlta);
            const vb = _parsearFechaAlta(b.fechaAlta);
            // Los que no se pueden leer van siempre al final, no importa
            // la dirección — no sabemos su fecha real, así que no deben
            // aparentar ser los más viejos ni los más nuevos.
            if (va == null && vb == null) return 0;
            if (va == null) return 1;
            if (vb == null) return -1;
            return sortAscLic ? (va - vb) : (vb - va);
        });
    }

    const iconAlta = document.getElementById('licOrdenIcono-alta');
    const iconLic = document.getElementById('licOrdenIcono-licencia');
    const iconVence = document.getElementById('licOrdenIcono-vence');
    if (iconAlta) iconAlta.textContent = sortColLic === 'alta' ? (sortAscLic ? '⬆️' : '⬇️') : '↕️';
    if (iconLic) iconLic.textContent = sortColLic === 'licencia' ? (sortAscLic ? '⬆️' : '⬇️') : '↕️';
    if (iconVence) iconVence.textContent = sortColLic === 'vence' ? (sortAscLic ? '⬆️' : '⬇️') : '↕️';

    document.getElementById('licCuantos').textContent = `${lista.length} taller${lista.length !== 1 ? 'es' : ''}`;
    document.getElementById('licOrdenar').value = sortColLic || '';

    lista.forEach(u => {
            const tipoLic = u.tipoLicencia || 'prueba';
            const expiracion = u.fechaExpiracion || null;
            const diasRestantes = expiracion ? Math.ceil((expiracion - AHORA) / (1000*60*60*24)) : null;
            const estaExpirada = diasRestantes !== null && diasRestantes <= 0;
            const estaSuspendida = u.estado === 'suspendido';

            let badgeHtml = '';
            if (estaSuspendida) {
                badgeHtml = `<span class="badge-licencia lic-suspendida"><span class="solo-pc">⏸️ SUSPENDIDA</span><span class="solo-cel">Suspendida</span></span>`;
            } else if (estaExpirada) {
                badgeHtml = `<span class="badge-licencia lic-expirada"><span class="solo-pc">❌ VENCIDA</span><span class="solo-cel">Vencida</span></span>`;
            } else if (tipoLic === 'permanente') {
                const planTxt = u.planTipo === 'anual' ? ' · Anual' : ' · Mensual';
                badgeHtml = `<span class="badge-licencia lic-permanente"><span class="solo-pc">♾️ PERMANENTE${planTxt}</span><span class="solo-cel">${planTxt.slice(3)}</span></span>`;
            } else {
                badgeHtml = `<span class="badge-licencia lic-prueba"><span class="solo-pc">🧪 PRUEBA</span><span class="solo-cel">Prueba</span></span>`;
            }

            let venceHtml = '';
            if (expiracion) {
                const fechaExp = new Date(expiracion).toLocaleDateString(_localeActual);
                if (estaExpirada) {
                    venceHtml = `<div style="font-size:11px; color:var(--danger); font-weight:700;">Venció el ${fechaExp}</div>`;
                } else {
                    const claseD = diasRestantes <= 5 ? 'dias-criticos' : 'dias-restantes';
                    venceHtml = `<div style="font-size:11px;"><span class="solo-cel">Vence el </span>${fechaExp}<span class="solo-cel"> · </span></div><div class="${claseD}">${diasRestantes} día${diasRestantes !== 1 ? 's' : ''} restante${diasRestantes !== 1 ? 's' : ''}</div>`;
                }
            } else {
                venceHtml = u.fechaAlta ? `<div style="font-size:11px; color:var(--gray-600);"><span class="solo-cel">Alta </span>${escaparHTML(String(u.fechaAlta).split(',')[0])}</div>` : '-';
            }

            const btnSuspender = u.estado !== 'suspendido'
                ? `<button onclick="openSuspendModal('${u.id}')" title="Suspender" style="background:var(--amber-500); color:var(--amber-900); font-weight:bold; border:none; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:15px; line-height:1;">⏸️<span class="solo-cel">Suspender</span></button>`
                : `<button onclick="reactivarLicencia('${u.id}')" title="Reactivar" style="background:var(--green-600); color:white; font-weight:bold; border:none; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:15px; line-height:1;">▶️<span class="solo-cel">Reactivar</span></button>`;

            const btnPermanente = (!estaSuspendida)
                ? `<button onclick="abrirLicenciaModal('${u.id}')" title="Gestionar Licencia" style="background:linear-gradient(135deg,#6366f1,#4f46e5); color:white; font-weight:bold; border:none; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:15px; line-height:1;">🔑<span class="solo-cel">Licencia</span></button>`
                : '';

            const btnDispositivos = (!estaSuspendida)
                ? `<button onclick="abrirDispositivosModal('${u.id}')" title="Dispositivos" style="background:linear-gradient(135deg,#0891b2,#0e7490); color:white; font-weight:bold; border:none; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:15px; line-height:1;">📱<span class="solo-cel">Equipos</span></button>`
                : '';

            const abierta = filaAbierta === u.id;
            body.innerHTML += `
                <tr${abierta ? ' class="abierta"' : ''} data-fila="${u.id}" onclick="abrirFila(this, event)">
                    <td style="padding:10px 8px;">
                        <b class="lic-wa" style="font-size:12px;">${escaparHTML(u.whatsapp || u.id)}</b>
                        <div class="lic-mas">
                        ${u.authEmail ? `<div style="font-size:10px;color:var(--gray-500);">${escaparHTML(u.authEmail)}</div>` : ''}
                        <div class="lic-dato" style="font-size:10px;color:var(--gray-500);margin-top:2px;">📅 <span class="solo-cel">Alta </span>${u.fechaAlta ? escaparHTML(String(u.fechaAlta).split(',')[0]) : '—'}</div>
                        <div class="lic-dato" style="font-size:10px;color:${u.ultimoIngreso ? '#4b5563' : 'var(--gray-300)'};">🕐 ${u.ultimoIngreso ? tiempoRelativo(u.ultimoIngreso) : 'Sin registro'}</div>
                        </div>
                    </td>
                    <td style="padding:10px 8px;">${badgeHtml}</td>
                    <td style="padding:10px 8px;"><div class="lic-vence">${venceHtml}</div></td>
                    <td style="padding:10px 8px; white-space:nowrap;">
                        <button type="button" class="fila-mas" aria-label="Ver más" aria-expanded="${abierta}">⌄</button>
                        <div class="lic-btns" style="display:flex; gap:4px; align-items:center;">
                            ${btnSuspender}
                            ${btnPermanente}
                            ${btnDispositivos}
                            <button onclick="openDeleteLicenseModal('${u.id}')" title="Borrar" style="background:var(--danger); color:white; font-weight:bold; border:none; padding:6px 8px; border-radius:6px; cursor:pointer; font-size:15px; line-height:1;">❌<span class="solo-cel">Borrar</span></button>
                        </div>
                    </td>
                </tr>
            `;
        });

    if (listadoUsuarios.length === 0) {
        body.innerHTML = `<tr class="lic-vacia"><td colspan="4" style="text-align:center; color:var(--gray-500); padding:20px;">No hay usuarios registrados.</td></tr>`;
    }
}

// ====== MODAL GESTIÓN DE LICENCIA (ADMIN) ======
let _licWaActual = null;
let _licTipoActual = 'prueba';
// Plan es INDEPENDIENTE de tipoLicencia. tipoLicencia sigue siendo solo
// 'prueba' | 'permanente' — eso es lo que ya usa toda la lógica de
// bloqueo por vencimiento en otras partes del código, y no la tocamos para
// no romper nada. planTipo es solo para que quede registrado qué plan
// compró el taller (mensual o anual) — se guarda aparte, informativo.
let _licPlanActual = 'mensual';

function seleccionarPlanLic(plan) {
    _licPlanActual = plan;
    const btnM = document.getElementById('btnPlanMensual');
    const btnA = document.getElementById('btnPlanAnual');
    if (!btnM || !btnA) return;
    const activo = { border: '2px solid var(--green-500)', background: 'var(--green-100)', color: 'var(--green-800)' };
    const inactivo = { border: '2px solid var(--gray-200)', background: 'var(--gray-50)', color: 'var(--gray-600)' };
    Object.assign(btnM.style, plan === 'mensual' ? activo : inactivo);
    Object.assign(btnA.style, plan === 'anual' ? activo : inactivo);
}

function abrirLicenciaModal(wa) {
    _licWaActual = wa;
    db.ref('usuarios_registrados/' + wa).once('value', snap => {
        const d = snap.val() || {};
        _licTipoActual = d.tipoLicencia || 'permanente';
        seleccionarPlanLic(d.planTipo || 'mensual');

        document.getElementById('licModalWa').innerText = '📱 ' + wa;
        seleccionarTipoLic(_licTipoActual);

        // Si ya tiene un email cargado, arranca bloqueado para no
        // tocarlo sin querer mientras se edita el resto de la licencia
        // (fecha, tipo, plan). Hace falta tocar "✏️ Editar" a propósito.
        const inputEmailLic = document.getElementById('licEmailRecuperacion');
        const btnDesbloq = document.getElementById('btnDesbloquearEmailLic');
        const notaEmailLic = document.getElementById('notaEmailLic');
        inputEmailLic.value = d.authEmail || '';
        if (d.authEmail) {
            inputEmailLic.disabled = true;
            inputEmailLic.style.background = 'var(--gray-100)';
            inputEmailLic.style.color = 'var(--gray-500)';
            btnDesbloq.style.display = 'inline-block';
            notaEmailLic.innerText = 'El cliente no puede cambiarlo por su cuenta — solo vos desde acá.';
        } else {
            inputEmailLic.disabled = false;
            inputEmailLic.style.background = '';
            inputEmailLic.style.color = '';
            btnDesbloq.style.display = 'none';
            notaEmailLic.innerText = 'Todavía no tiene un email cargado — podés cargarlo acá.';
        }

        if (d.fechaExpiracion) {
            const fecha = new Date(d.fechaExpiracion);
            const yyyy = fecha.getFullYear();
            const mm   = String(fecha.getMonth() + 1).padStart(2, '0');
            const dd   = String(fecha.getDate()).padStart(2, '0');
            document.getElementById('licFechaExp').value = `${yyyy}-${mm}-${dd}`;
        } else {
            const d30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            document.getElementById('licFechaExp').value = d30.toISOString().split('T')[0];
        }

        document.getElementById('licenciaModal').style.display = 'flex';
    });
}

function cerrarLicenciaModal() {
    document.getElementById('licenciaModal').style.display = 'none';
    _licWaActual = null;
    
    // Limpiar la fecha base guardada
    const input = document.getElementById('licFechaExp');
    if (input) input.removeAttribute('data-fecha-base');
    
    // Limpiar la selección de los botones de días para la próxima vez
    const botonesDias = ['btn-dias-7', 'btn-dias-15', 'btn-dias-30', 'btn-dias-365'];
    botonesDias.forEach(id => {
        let b = document.getElementById(id);
        if(b) {
            b.style.background = '#f9fafb';
            b.style.color = '#6b7280';
            b.style.borderColor = '#e5e7eb';
        }
    });
}

// ====== MODAL DISPOSITIVOS EXTRA (ADMIN) ======
// El límite base de sesiones simultáneas sale del plan (configurable en
// Licencias — ver _maxDispositivosPorPlan). dispositivosExtra es un plus
// ADITIVO por cliente puntual, encima de lo que le toque por plan.
let _dispWaActual = null;

function _pintarInfoDispositivos(d) {
    const tipoLic = d.tipoLicencia || 'prueba';
    const base = _maxDispositivosPorPlan(tipoLic, d.planTipo);
    const extra = parseInt(d.dispositivosExtra, 10) || 0;
    const total = base + extra;
    const planTxt = tipoLic === 'permanente' ? (d.planTipo === 'anual' ? 'Anual' : 'Mensual') : 'Prueba';
    document.getElementById('dispModalInfo').innerHTML = `
        <div style="font-size:12px; color:var(--gray-600); margin-bottom:6px;">Plan ${planTxt} · base ${base} dispositivo${base !== 1 ? 's' : ''}${extra > 0 ? ' + ' + extra + ' extra' : ''}</div>
        <div style="font-size:28px; font-weight:900; color:#0e7490;">${total}</div>
        <div style="font-size:11px; color:var(--gray-500); text-transform:uppercase; letter-spacing:.5px;">dispositivo${total !== 1 ? 's' : ''} a la vez</div>
    `;
}

function abrirDispositivosModal(wa) {
    _dispWaActual = wa;
    document.getElementById('dispModalWa').innerText = '📱 ' + wa;
    document.getElementById('dispModalInfo').innerHTML = '<div style="font-size:12px; color:var(--gray-600);">Cargando…</div>';
    document.getElementById('dispositivosModal').style.display = 'flex';
    db.ref('usuarios_registrados/' + wa).once('value', snap => {
        _pintarInfoDispositivos(snap.val() || {});
    });
}

function cerrarDispositivosModal() {
    document.getElementById('dispositivosModal').style.display = 'none';
    _dispWaActual = null;
}

function agregarDispositivosExtra(delta) {
    if (!_dispWaActual) return;
    const wa = _dispWaActual;
    const ref = db.ref('usuarios_registrados/' + wa);
    ref.once('value').then(snap => {
        const d = snap.val() || {};
        const extraActual = parseInt(d.dispositivosExtra, 10) || 0;
        const nuevoExtra = extraActual + delta;
        return ref.update({ dispositivosExtra: nuevoExtra }).then(() => {
            d.dispositivosExtra = nuevoExtra;
            _pintarInfoDispositivos(d);
            showToast(`✅ +${delta} dispositivo${delta !== 1 ? 's' : ''} agregado${delta !== 1 ? 's' : ''}`, '#0e7490');
        });
    }).catch(() => showToast('Error al guardar', '#dc2626'));
}

function resetDispositivosExtra() {
    if (!_dispWaActual) return;
    const wa = _dispWaActual;
    const ref = db.ref('usuarios_registrados/' + wa);
    ref.update({ dispositivosExtra: 0 }).then(() => {
        return ref.once('value');
    }).then(snap => {
        _pintarInfoDispositivos(snap.val() || {});
        showToast('✅ Vuelto al límite base del plan', '#6b7280');
    }).catch(() => showToast('Error al guardar', '#dc2626'));
}

function seleccionarTipoLic(tipo) {
    _licTipoActual = tipo;
    const btnP = document.getElementById('btnLicPrueba');
    const btnPerm = document.getElementById('btnLicPermanente');
    const fechaCont = document.getElementById('licFechaContainer');

    if (tipo === 'prueba') {
        btnP.style.borderColor    = '#f59e0b';
        btnP.style.boxShadow      = '0 0 0 3px rgba(245,158,11,0.2)';
        btnPerm.style.borderColor = '#e2e8f0';
        btnPerm.style.boxShadow   = 'none';
        fechaCont.style.display   = 'block';
        // Default: 15 días desde hoy si el campo está vacío
        if (!document.getElementById('licFechaExp').value) {
            const d15 = new Date(Date.now() + (window.DIAS_PRUEBA || 15) * 24 * 60 * 60 * 1000);
            document.getElementById('licFechaExp').value = d15.toISOString().split('T')[0];
        }
    } else {
        btnPerm.style.borderColor = '#10b981';
        btnPerm.style.boxShadow   = '0 0 0 3px rgba(16,185,129,0.2)';
        btnP.style.borderColor    = '#e2e8f0';
        btnP.style.boxShadow      = 'none';
        fechaCont.style.display   = 'block';
        // Default: 30 días desde hoy si el campo está vacío
        if (!document.getElementById('licFechaExp').value) {
            const d30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            document.getElementById('licFechaExp').value = d30.toISOString().split('T')[0];
        }
    }
}

function sumarDiasLic(dias, btnElement) {
    const input = document.getElementById('licFechaExp');

    // Ayudita: si tocan +1 año, asumimos plan Anual; cualquier otro botón
    // de días, plan Mensual. El admin puede cambiarlo a mano después si
    // no corresponde.
    seleccionarPlanLic(dias === 365 ? 'anual' : 'mensual');

    // Guardar la fecha original (solo la primera vez) para no sumar sobre la suma
    if (!input.hasAttribute('data-fecha-base')) {
        input.setAttribute('data-fecha-base', input.value || new Date().toISOString().split('T')[0]);
    }
    
    // Partir siempre de esa fecha original guardada
    const base = new Date(input.getAttribute('data-fecha-base') + 'T12:00:00');
    base.setDate(base.getDate() + dias);
    input.value = base.toISOString().split('T')[0];
    
    // Resetear visualmente todos los botones
    const botonesDias = ['btn-dias-7', 'btn-dias-15', 'btn-dias-30', 'btn-dias-365'];
    botonesDias.forEach(id => {
        let b = document.getElementById(id);
        if(b) {
            b.style.background = '#f9fafb';
            b.style.color = '#6b7280';
            b.style.borderColor = '#e5e7eb';
        }
    });
    
    // Pintar de azul el botón que se acaba de clickear
    if(btnElement) {
        btnElement.style.background = '#1e4d8c';
        btnElement.style.color = 'white';
        btnElement.style.borderColor = '#1e4d8c';
    }
}

function desbloquearEmailLic() {
    const input = document.getElementById('licEmailRecuperacion');
    const nota = document.getElementById('notaEmailLic');
    input.disabled = false;
    input.style.background = '';
    input.style.color = '';
    input.focus();
    nota.innerText = '✏️ Editando — el cliente sigue sin poder cambiarlo por su cuenta.';
    document.getElementById('btnDesbloquearEmailLic').style.display = 'none';
}

function guardarLicencia() {
    if (!_licWaActual) return;
    mostrarLoader('Guardando licencia...');

    const updates = { tipoLicencia: _licTipoActual, estado: 'activo' };
    // El plan (mensual/anual) solo tiene sentido para licencias permanentes,
    // no para pruebas.
    if (_licTipoActual === 'permanente') updates.planTipo = _licPlanActual;

    const inputEmailLic = document.getElementById('licEmailRecuperacion');
    const emailCliente = inputEmailLic.value.trim().toLowerCase();
    if (emailCliente && !emailCliente.includes('@')) {
        ocultarLoader();
        showToast('El email ingresado no es válido', '#f59e0b');
        return;
    }
    // El campo bloqueado (gris, sin tocar "✏️ Editar") NUNCA se toca —
    // así protegemos contra ediciones sin querer, como pediste.
    // Pero una vez desbloqueado a propósito, si lo vaciaste es porque
    // querés borrarlo — ahí SÍ hay que guardar el vacío, si no,
    // "vaciar y guardar" no haría nada y quedaría el valor viejo.
    if (!inputEmailLic.disabled) {
        updates.authEmail = emailCliente || null;
    }

    if (_licTipoActual === 'prueba') {
        const fechaStr = document.getElementById('licFechaExp').value;
        if (!fechaStr) { ocultarLoader(); showToast('Elegí una fecha de vencimiento', '#f59e0b'); return; }
        updates.fechaExpiracion = new Date(fechaStr + 'T23:59:59').getTime();
    } else {
        const fechaStr = document.getElementById('licFechaExp').value;
        if (!fechaStr) { ocultarLoader(); showToast('Elegí una fecha de vencimiento', '#f59e0b'); return; }
        updates.fechaExpiracion = new Date(fechaStr + 'T23:59:59').getTime();
    }

    db.ref('usuarios_registrados/' + _licWaActual).update(updates)
        .then(() => {
            ocultarLoader();
            cerrarLicenciaModal();
            const label = _licTipoActual === 'permanente' ? '♾️ PERMANENTE' : '🧪 PRUEBA';
            showToast('✅ Licencia actualizada: ' + label, '#059669');
        })
        .catch(err => {
            ocultarLoader();
            showToast('❌ Error: ' + err.message, '#dc2626');
        });
}

function reactivarLicencia(wa) {
    mostrarLoader('Reactivando...');
    db.ref('usuarios_registrados/' + wa).update({ estado: 'activo' }).then(() => {
        ocultarLoader();
        showToast("Licencia reactivada", "#059669");
    }).catch(err => {
        ocultarLoader();
        showToast('❌ Error: ' + err.message, '#dc2626');
    });
}

function openSuspendModal(wa) { idParaSuspender = wa; document.getElementById('suspendModal').style.display='flex'; }
function closeSuspendModal() { document.getElementById('suspendModal').style.display='none'; }

document.getElementById('confirmSuspendBtn').onclick = () => {
    if(!idParaSuspender) return;
    mostrarLoader("Suspendiendo...");
    
    db.ref('usuarios_registrados/' + idParaSuspender).update({ 
        estado: 'suspendido',
        fechaSuspension: new Date().getTime()
    }).then(() => {
        closeSuspendModal();
        ocultarLoader();
        showToast("Licencia Suspendida", "#dc2626");
    }).catch(err => {
        ocultarLoader();
        showToast('❌ Error: ' + err.message, '#dc2626');
    });
};

// Borra TODOS los datos de un usuario (mismo alcance que "Eliminar mi cuenta" de
// Configuración). Los nodos principales frenan el proceso si fallan; los auxiliares no.
// El registro del usuario y la solicitud de registro van al final.
// Ojo: la cuenta de acceso (Firebase Auth) no se puede borrar desde acá.
function _borrarDatosUsuarioAdmin(wa) {
    const principales = [
        'reparaciones_usuarios/' + wa,
        'reparaciones_archivadas_usuarios/' + wa,
        'stock_usuarios/' + wa,
        'presupuestos_usuarios/' + wa,
        'gastos_extra_usuarios/' + wa,
        'cajas_diarias_usuarios/' + wa,
        'fotos_ordenes/' + wa
    ];
    const auxiliares = [
        'presupuestos_respuestas/' + wa,
        'indices/' + wa,
        'contadores/' + wa,
        'seguimiento_publico/' + wa,
        'perfil_publico/' + wa,
        'fcm_tokens/' + wa,
        'error_logs/' + wa,
        'sync_ts/' + wa,
        'solicitudes_reset/' + wa
    ];
    let fotos = [];
    return fotosDelTaller(wa).then(f => { fotos = f; })
        .then(() => Promise.all(principales.map(r => db.ref(r).remove())))
        .then(() => { borrarFotosNube(fotos); })
        .then(() => Promise.all(auxiliares.map(r => db.ref(r).remove().catch(() => {}))))
        .then(() => db.ref('usuarios_registrados/' + wa).remove())
        .then(() => db.ref('solicitudes_registro/' + wa).remove());
}

// ====== CORRECCIÓN: BORRADO DEFINITIVO DE USUARIO ======
function openDeleteLicenseModal(wa) { idParaEliminarLicencia = wa; document.getElementById('deleteLicenseModal').style.display='flex'; }
function closeDeleteLicenseModal() { document.getElementById('deleteLicenseModal').style.display='none'; }

document.getElementById('confirmDeleteLicenseBtn').onclick = () => {
    if(!idParaEliminarLicencia) return;
    mostrarLoader("Eliminando todos los datos...");
    
    const wa = idParaEliminarLicencia;
    
    _borrarDatosUsuarioAdmin(wa).then(() => {
        closeDeleteLicenseModal();
        ocultarLoader();
        showToast("BASE DE DATOS BORRADA ❌", "#dc2626");
    }).catch(err => {
        ocultarLoader();
        alert("Error al borrar: " + err.message);
    });
};

// ====== CORRECCIÓN: AUTO-BORRADO A LOS 7 DÍAS ======
function limpiarLicenciasExpiradas() {
    const AHORA = new Date().getTime();
    const DIAS_7_EN_MS = 7 * 24 * 60 * 60 * 1000;
    
    // Bug 12 fix: encadenar los removes con Promise.all para que sean atómicos.
    // Antes se lanzaban 5 remove() sueltos; si uno fallaba los demás igual corrían
    // y podía quedar el usuario borrado pero sus datos intactos, o al revés.
    db.ref('usuarios_registrados').once('value').then(snap => {
        const users = snap.val();
        if(!users) return;
        const promesas = [];
        Object.keys(users).forEach(wa => {
            const u = users[wa];
            if(u.estado === 'suspendido' && u.fechaSuspension) {
                if (AHORA - u.fechaSuspension > DIAS_7_EN_MS) {
                    promesas.push(
                        _borrarDatosUsuarioAdmin(wa)
                        .catch(err => console.warn('Error al limpiar licencia ' + wa + ':', err))
                    );
                }
            }
        });
        return Promise.all(promesas);
    });
}

function ejecutarBackup(esCompleto) {
    const fbUser = firebase.auth().currentUser;
    if (!fbUser || !fbUser.email || fbUser.email.split('@')[0].toLowerCase() !== 'admin') {
        alert("❌ Tu sesión de Admin expiró o no está activa.\nCerrá sesión, volvé a ingresar con Admin y probá de nuevo.");
        showToast("Sesión inválida — volvé a loguearte", "#dc2626");
        return;
    }

    const esCelular = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (esCompleto && esCelular) {
        if(!confirm("⚠️ ESTÁS EN UN CELULAR. El Backup Total empaqueta todas las fotos y es muy pesado. Puede dar un error crítico y cerrar la pestaña.\n\n¿Querés intentar descargarlo igual? (Te recomendamos usar el LIGERO)")) {
            return;
        }
    }

    mostrarLoader(esCompleto ? "Generando Backup TOTAL..." : "Preparando Backup LIGERO sin fotos...");

    fbUser.getIdToken(true).then(() => {
        return Promise.all([
            db.ref('reparaciones').once('value'),
            db.ref('reparaciones_archivadas').once('value'),
            db.ref('reparaciones_usuarios').once('value'),
            db.ref('reparaciones_archivadas_usuarios').once('value'),
            db.ref('stock').once('value'),
            db.ref('stock_usuarios').once('value'),
            db.ref('usuarios_registrados').once('value'),
            db.ref('configuracion/admin').once('value'),
            db.ref('seguimiento_publico').once('value')
        ]);
    }).then(snapshots => {
        try {
            const backupData = {
                reparaciones: snapshots[0].val() || null,
                reparaciones_archivadas: snapshots[1].val() || null,
                reparaciones_usuarios: snapshots[2].val() || null,
                reparaciones_archivadas_usuarios: snapshots[3].val() || null,
                stock: snapshots[4].val() || null,
                stock_usuarios: snapshots[5].val() || null,
                usuarios_registrados: snapshots[6].val() || null,
                configuracion: snapshots[7].val() ? { admin: snapshots[7].val() } : null
            };
            // Firmas guardadas aparte: { taller: { orden_firma: {...} } }
            const firmas = {}, publico = snapshots[8].val() || {};
            Object.keys(publico).forEach(wa => Object.keys(publico[wa] || {}).forEach(k => {
                if (k.endsWith('_firma')) (firmas[wa] = firmas[wa] || {})[k] = publico[wa][k];
            }));
            if (Object.keys(firmas).length) backupData.firmas = firmas;

            Object.keys(backupData).forEach(key => {
                if (backupData[key] === null) delete backupData[key];
            });

            if (Object.keys(backupData).length === 0) {
                ocultarLoader();
                showToast("⚠️ Base de datos vacía, no hay nada que respaldar", "#dc2626");
                return;
            }

            if (!esCompleto) {
                const limpiarFotos = (nodo) => {
                    if (nodo && typeof nodo === 'object') {
                        Object.keys(nodo).forEach(id => {
                            if (nodo[id] && nodo[id].fotos) delete nodo[id].fotos;
                        });
                    }
                };
                limpiarFotos(backupData.reparaciones);
                limpiarFotos(backupData.reparaciones_archivadas);
                if (backupData.reparaciones_usuarios) Object.keys(backupData.reparaciones_usuarios).forEach(wa => limpiarFotos(backupData.reparaciones_usuarios[wa]));
                if (backupData.reparaciones_archivadas_usuarios) Object.keys(backupData.reparaciones_archivadas_usuarios).forEach(wa => limpiarFotos(backupData.reparaciones_archivadas_usuarios[wa]));
            }

            const jsonString = JSON.stringify(backupData);
            const blob = new Blob([jsonString], { type: "application/json" });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.style.display = 'none';
            a.download = `Backup_${esCompleto ? "TOTAL" : "LIGERO"}_MiTallerWeb_${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();

            setTimeout(() => {
                try { a.remove(); URL.revokeObjectURL(url); } catch(e) {}
            }, 2000);

            ocultarLoader();
            showToast("¡BACKUP DESCARGADO! 💾", "#059669");

        } catch(errInterno) {
            ocultarLoader();
            console.error("Error interno backup:", errInterno);
            alert("❌ Error al generar el archivo:\n" + (errInterno.message || errInterno) + "\n\nSi el problema persiste, intentá con el Backup LIGERO (sin fotos).");
            showToast("Error al generar el backup", "#dc2626");
        }
    }).catch(err => {
        ocultarLoader();
        console.error("Error Firebase backup:", err);
        const msg = err.message || String(err);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
            alert("❌ Error de permisos.\n\nVerificá que:\n1. Las reglas de Firebase estén actualizadas\n2. Tu usuario sea Admin (email: admin@mitallerweb.com)\n\nEmail actual: " + (firebase.auth().currentUser ? firebase.auth().currentUser.email : 'no logueado'));
        } else if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('fetch')) {
            alert("❌ Sin conexión a internet.\nVerificá tu red e intentá de nuevo.");
        } else {
            alert("❌ Error al leer la base de datos:\n" + msg);
        }
        showToast("Error en la descarga", "#dc2626");
    });
}

function restaurarBackup(input) {
    const file = input.files[0];
    if (!file) return;

    const fbUser = firebase.auth().currentUser;
    if (!fbUser || fbUser.email.split('@')[0].toLowerCase() !== 'admin') {
        alert("❌ Solo el Admin puede restaurar un backup.");
        input.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        let data;
        try {
            data = JSON.parse(e.target.result);
        } catch(err) {
            alert("❌ El archivo no es un JSON válido.\nVerificá que sea un backup generado por Mi Taller Web.");
            input.value = '';
            return;
        }

        const nodosEsperados = ['reparaciones', 'reparaciones_archivadas', 'reparaciones_usuarios', 
                                'reparaciones_archivadas_usuarios', 'stock', 'stock_usuarios', 
                                'usuarios_registrados', 'configuracion'];
        const tieneAlguno = nodosEsperados.some(n => data[n]);
        if (!tieneAlguno) {
            alert("❌ El archivo no parece ser un backup válido de Mi Taller Web.");
            input.value = '';
            return;
        }

        const confirmacion = confirm(
            "⚠️ ATENCIÓN — ACCIÓN IRREVERSIBLE\n\n" +
            "Esto SOBRESCRIBIRÁ los datos de los talleres incluidos en el backup.\n\n" +
            "Archivo: " + file.name + "\n\n" +
            "¿Estás completamente seguro?"
        );
        if (!confirmacion) { input.value = ''; return; }

        const dobleConfirm = confirm("🔴 ÚLTIMA CONFIRMACIÓN\n\nLos datos actuales de esos talleres serán reemplazados.\n¿Continuar con la restauración?");
        if (!dobleConfirm) { input.value = ''; return; }

        mostrarLoader("Restaurando backup... no cierres la app");

        fbUser.getIdToken(true).then(() => {
            // Las reglas dan permiso por taller, no sobre la rama entera: se restaura
            // taller por taller. Los que no están en el backup quedan como están.
            const promesas = [];
            ['reparaciones', 'reparaciones_archivadas', 'stock'].forEach(rama => {
                if (data[rama]) promesas.push(db.ref(rama).set(data[rama]));
            });
            ['reparaciones_usuarios', 'reparaciones_archivadas_usuarios', 'stock_usuarios'].forEach(rama => {
                Object.keys(data[rama] || {}).forEach(wa => promesas.push(db.ref(rama + '/' + wa).set(data[rama][wa])));
            });
            Object.keys(data.firmas || {}).forEach(wa => promesas.push(db.ref('seguimiento_publico/' + wa).update(data.firmas[wa])));
            Object.keys(data.usuarios_registrados || {}).forEach(wa => {
                // La ficha conserva la cuenta a la que pertenece si el backup es anterior a ese dato.
                const ref = db.ref('usuarios_registrados/' + wa);
                promesas.push(ref.child('uid').once('value').then(snap =>
                    ref.set(Object.assign({}, snap.exists() ? { uid: snap.val() } : {}, data.usuarios_registrados[wa]))));
            });
            // El backup solo trae configuracion/admin: precios y límites no se tocan.
            if (data.configuracion && data.configuracion.admin) {
                // Tampoco si los pesos siguen al dólar: vale lo que hay ahora, no lo del backup.
                promesas.push(Promise.all([RUTA_DOLAR, RUTA_DOLAR_EXTRAS].map(r => db.ref(r).once('value'))).then(([planes, extras]) =>
                    db.ref('configuracion/admin').set(Object.assign({}, data.configuracion.admin, { precios_dolar: planes.val(), extras_dolar: extras.val() }))));
            }

            return Promise.all(promesas);
        }).then(() => {
            ocultarLoader();
            input.value = '';
            alert("✅ Backup restaurado con éxito.\nLa app se va a recargar para aplicar los cambios.");
            window.location.reload();
        }).catch(err => {
            ocultarLoader();
            input.value = '';
            alert("❌ Error al restaurar:\n" + (err.message || err));
        });
    };
    reader.readAsText(file);
}

// ====== MANTENIMIENTO: LIMPIEZA DE FOTOS ======
function limpiarFotosAntiguas(forzar = false) {
    if (!isUserAdmin) return;
    
    const pathUltima = 'configuracion/admin/ultimaLimpiezaFotos';
    // Bug 8 fix: usar .once('value') con Promise en lugar de callback,
    // para que los db.ref internos se encadenen correctamente
    db.ref(pathUltima).once('value').then(snap => {
        const ultimaLimpieza = snap.val() || 0;
        const HOY_MS = new Date().getTime();
        const DIAS_7_MS = 7 * 24 * 60 * 60 * 1000;
        
        if (forzar || HOY_MS - ultimaLimpieza > DIAS_7_MS) {
            if (forzar) mostrarLoader("Limpiando fotos globales...");
            
            const pathsLimpiar = ['reparaciones', 'reparaciones_archivadas', 'reparaciones_usuarios', 'reparaciones_archivadas_usuarios'];

            // Convertir cada rama en una Promise real antes de armar el Promise.all
            const promesasRamas = pathsLimpiar.map(pathRaiz => {
                return db.ref(pathRaiz).once('value').then(snapRaiz => {
                    const datos = snapRaiz.val();
                    if (!datos) return;
                    let promesas = [];
                    if (pathRaiz.includes('usuarios')) {
                        Object.keys(datos).forEach(wa => {
                            Object.keys(datos[wa]).forEach(ordenId => {
                                promesas.push(evaluarYBorrarFoto(pathRaiz + '/' + wa + '/' + ordenId, datos[wa][ordenId], HOY_MS));
                            });
                        });
                    } else {
                        Object.keys(datos).forEach(ordenId => {
                            promesas.push(evaluarYBorrarFoto(pathRaiz + '/' + ordenId, datos[ordenId], HOY_MS));
                        });
                    }
                    return Promise.all(promesas);
                });
            });

            Promise.all(promesasRamas).then(() => {
                db.ref(pathUltima).set(HOY_MS);
                if (forzar) {
                    ocultarLoader();
                    showToast("LIMPIEZA DE FOTOS FINALIZADA", "#059669");
                }
            });
        }
    });
}

function evaluarYBorrarFoto(rutaAbsoluta, registro, HOY_MS) {
    return new Promise((resolve) => {
        if (registro.fotos && registro.fotos.length > 0) {
            let fechaIngreso = parseFechaAR(registro.fecha);
            let diffDias = (HOY_MS - fechaIngreso.getTime()) / (1000 * 60 * 60 * 24);
            
            if (diffDias > 45) {
                db.ref(rutaAbsoluta).child('fotos').remove().then(() => resolve());
            } else {
                resolve();
            }
        } else {
            resolve();
        }
    });
}

// ====== LÓGICA DE MANTENIMIENTO Y BLOQUEO GLOBAL ======
function toggleBloqueoTotal() {
    const btn = document.getElementById('btnToggleBloqueo');
    const estaActivado = btn.innerText.includes("DESACTIVAR");
    
    if (!estaActivado) {
        // Si NO está activado, abre el modal hermoso de confirmación
        document.getElementById('modalConfirmarBloqueo').style.display = 'flex';
    } else {
        // ACÁ ESTÁ LA DESACTIVACIÓN: Si ya está activado, lo desactiva directo
        db.ref('configuracion/sistema/bloqueoTotal').set(false).then(() => {
            showToast("✅ BLOQUEO TOTAL DESACTIVADO", "#059669");
        });
    }
}

function ejecutarBloqueoTotal() {
    // Esta función solo se llama cuando le das "ACTIVAR" adentro del modal
    document.getElementById('modalConfirmarBloqueo').style.display = 'none';
    db.ref('configuracion/sistema/bloqueoTotal').set(true).then(() => {
        showToast("🚨 BLOQUEO TOTAL ACTIVADO", "#dc2626");
    });
}

function guardarDiasPrueba() {
    const val = parseInt(document.getElementById('inputDiasPrueba').value, 10);
    if (!val || val < 1 || val > 365) { showToast('Ingresá un número entre 1 y 365', '#f59e0b'); return; }
    const btn = document.getElementById('btnGuardarDiasPrueba');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Guardando...'; }
    db.ref('configuracion/sistema/diasPrueba').set(val).then(() => {
        window.DIAS_PRUEBA = val;
        const d = val;
        const faqDias = document.getElementById('faq-texto-dias-prueba');
        if (faqDias) faqDias.innerHTML = `Al vencer los <b>${d} días</b> de prueba, el sistema se bloquea pero tus datos no se pierden. Podés elegir un plan en cualquier momento y seguir desde donde dejaste.`;
        const planPeriod = document.getElementById('landing-plan-period');
        if (planPeriod) planPeriod.textContent = `${d} días con acceso a todo`;
        const ctaSub = document.getElementById('landing-cta-sub');
        if (ctaSub) ctaSub.textContent = `Probá Mi Taller Web por ${d} días sin ningún costo. Sin tarjeta. Sin compromiso.`;
        const regDias = document.getElementById('landing-reg-dias');
        if (regDias) regDias.textContent = d;
        if (btn) { btn.disabled = false; btn.textContent = '✅ ¡Guardado!'; }
        showToast('✅ Días de prueba actualizados a ' + val + ' días', '#059669');
        setTimeout(() => { if (btn) btn.textContent = '💾 GUARDAR'; }, 3000);
    }).catch(() => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 GUARDAR'; }
        showToast('Error al guardar', '#dc2626');
    });
}

// Muestra una de las tres secciones de Licencias.
function verSeccionLic(cual) {
    ['talleres', 'planes', 'precios'].forEach(k => {
        document.getElementById('licSec-' + k).hidden = k !== cual;
        document.getElementById('licTab-' + k).setAttribute('aria-selected', k === cual ? 'true' : 'false');
    });
    if (cual === 'precios' && (!_preciosGuardados || (_preciosAuto && !(_dolarHoy && Date.now() - _dolarHoy.pedida < 3600000)))) cargarPreciosAdmin();
}

// Muestra una de las tres secciones de Mantenimiento.
function verSeccionMant(cual) {
    ['general', 'copias', 'seguridad'].forEach(k => {
        document.getElementById('mantSec-' + k).hidden = k !== cual;
        document.getElementById('mantTab-' + k).setAttribute('aria-selected', k === cual ? 'true' : 'false');
    });
}

// Guarda juntos los límites de los tres planes. El listener de
// configuracion/limites actualiza solo todas las pantallas abiertas.
function guardarLimitesPlanes() {
    const TODOS = [['Disp', 'dispositivos', 1, 50, 'Dispositivos'], ['Fotos', 'fotos', 1, 100, 'Fotos'], ['FotosStock', 'fotosStock', 1, 5000, 'Fotos de stock'], ['Fact', 'facturas', 0, 99999, 'Facturas']];
    const vals = {};
    for (const [pre, clave, min, max, nombre] of TODOS) {
        vals[clave] = {};
        for (const plan of ['Prueba', 'Mensual', 'Anual']) {
            const inp = document.getElementById('input' + pre + plan), t = inp.value.trim();
            const sinLimite = clave === 'facturas' && !t && !inp.validity.badInput;
            const n = sinLimite ? -1 : /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
            if (!sinLimite && !(n >= min && n <= max)) {
                showToast(nombre + ', plan ' + plan + ': poné un número entre ' + min + ' y ' + max, '#f59e0b', 3500);
                inp.focus();
                return;
            }
            vals[clave][plan.toLowerCase()] = n;
        }
    }
    const btn = document.getElementById('btnGuardarLimites'), antes = '💾 GUARDAR LOS LÍMITES';
    btn.disabled = true; btn.textContent = '⏳ Guardando...';
    db.ref('configuracion/limites').update(vals).then(() => {
        btn.disabled = false; btn.textContent = '✅ ¡Guardado!';
        showToast('✅ Límites actualizados', '#059669');
        setTimeout(() => { btn.textContent = antes; }, 3000);
    }).catch(() => {
        btn.disabled = false; btn.textContent = antes;
        showToast('Error al guardar', '#dc2626');
    });
}

// ── PROGRAMAS EXTRAS (página /extras y /programa) ───────────────────────
// Datos del programa:      extras_catalogo/{id}                (pisa a programas.json)
// Capturas: se suben a Cloudinary (igual que las fotos de las órdenes) y acá se guarda solo el link.
// Precios de la licencia:  configuracion/sistema/extrasPrecios/{id}
// Alias de pago globales:  configuracion/sistema/extrasAlias
const _EX = { progs: [], abiertos: {} };
const _exEsc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const _exArr = (v) => (Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : [])).filter(x => x != null && x !== '');
const _EX_PER = [['', 'Pago único'], ['Mensual', 'Mensual'], ['Anual', 'Anual']];

function cargarProgramasExtras() {
    const cont = document.getElementById('listaProgramasExtras');
    if (!cont) return;
    const aviso = document.getElementById('exAvisoReglas');
    let sinReglas = false;
    Promise.all([
        fetch('/programas.json', { cache: 'no-store' }).then(r => r.json()).catch(() => []),
        db.ref('extras_catalogo').once('value').then(s => s.val() || {}).catch(() => { sinReglas = true; return {}; }),
        db.ref('configuracion/sistema/extrasPrecios').once('value').then(s => s.val() || {}).catch(() => ({})),
        db.ref('configuracion/sistema/extrasAlias').once('value').then(s => s.val() || {}).catch(() => ({}))
    ]).then(([est, cat, precios, al]) => {
        if (aviso) aviso.style.display = sinReglas ? 'block' : 'none';
        const iA = document.getElementById('inputAliasArsExtras'), iU = document.getElementById('inputAliasUsdExtras');
        if (iA && document.activeElement !== iA) iA.value = al.ars || '';
        if (iU && document.activeElement !== iU) iU.value = al.usd || '';
        const lista = est.map(p => ({ ...p, ...(cat[p.id] || {}), _static: true }));
        Object.keys(cat).filter(id => !est.some(p => p.id === id))
            .sort((a, b) => (cat[a].creado || 0) - (cat[b].creado || 0))
            .forEach(id => lista.push({ id, ...cat[id], _static: false }));
        lista.forEach(p => {
            ['capturas', 'funciones', 'pasos', 'requisitos'].forEach(k => p[k] = _exArr(p[k]));
            p._precios = precios[p.id] || {};
        });
        _EX.progs = lista;
        exRender();
        exPreciosAlDia();
    });
}

// ── PESOS SEGÚN EL DÓLAR EN LOS EXTRAS ──────────────────────────────────
// Igual que en los planes (ver _pesosDesdeUsd), con su propia configuración: Automático o
// A mano vale para todos los programas. Los pesos se calculan y se GUARDAN en extrasPrecios,
// que es lo que muestra la página. Un precio cargado solo en pesos queda como está.
// El modo queda en configuracion/admin/extras_dolar: { auto, casa, valor, fecha }
const RUTA_DOLAR_EXTRAS = 'configuracion/admin/extras_dolar';
const RUTA_PRECIOS_EXTRAS = 'configuracion/sistema/extrasPrecios';
// cfg: lo guardado (null hasta leerlo). auto y casa: lo elegido en pantalla. salto: el dólar
// se movió demasiado y espera el visto bueno.
const _EXD = { cfg: null, auto: false, casa: 'oficial', hoy: null, salto: false, pedido: 0 };

// La página del programa lee los precios con punto de mil y coma decimal.
const _exTexto = n => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
const _exEsNumero = t => /^[\d.,\s]+$/.test(String(t || ''));
const _exMostrar = t => _exEsNumero(t) ? mostrarMonto(parseMoney(t)) : String(t || '');
const _exNumero = t => _exEsNumero(t) ? parseMoney(t) : 0;
const _exModoSinGuardar = () => !!_EXD.cfg && (_EXD.auto !== !!_EXD.cfg.auto || (_EXD.auto && _EXD.casa !== _EXD.cfg.casa) || _EXD.salto);

function exPintarPrecios(aviso) {
    const $ = id => document.getElementById(id), auto = _EXD.auto, hoy = _EXD.hoy;
    $('exModo-auto').setAttribute('aria-pressed', auto);
    $('exModo-mano').setAttribute('aria-pressed', !auto);
    $('exDolarFila').style.display = auto ? '' : 'none';
    $('exDolarCasa').value = _EXD.casa;
    $('exDolarValor').textContent = hoy ? '$ ' + mostrarMonto(hoy.valor) : '…';
    $('btnGuardarModoExtras').style.display = _exModoSinGuardar() ? '' : 'none';
    const est = $('exDolarEstado');
    est.textContent = aviso || (!auto ? 'Escribís vos los pesos en cada programa.'
        : _EXD.salto ? '⚠️ El dólar cambió mucho: de $ ' + mostrarMonto(_EXD.cfg.valor) + ' a $ ' + mostrarMonto(hoy.valor) + '. No toqué los precios. Si está bien, tocá GUARDAR Y ACTUALIZAR PRECIOS.'
        : 'En cada programa ponés sus dólares y los pesos se calculan solos. Se actualizan cuando entrás a la app con esta cuenta.');
    est.classList.toggle('ojo', !!aviso && aviso[0] === '⚠' || (auto && _EXD.salto));
    document.querySelectorAll('#listaProgramasExtras .pex-card').forEach(card => {
        const x = (_EX.progs[card.dataset.i] || {})._precios || {};
        _EX_PER.forEach(([suf]) => {
            const fila = card.querySelector('[data-per="' + (suf || 'Unico') + '"]'), res = fila.querySelector('.precio-res');
            const usd = _exNumero(fila.querySelector('[data-f="usd' + suf + '"]').value), hoyArs = _exNumero(x['ars' + suf]);
            fila.classList.toggle('pex-auto', auto);
            fila.querySelector('.pex-ars').style.display = auto ? 'none' : '';
            res.style.display = auto ? '' : 'none';
            if (!auto) return;
            const nuevo = usd && hoy ? _pesosDesdeUsd(usd, hoy.valor) : 0;
            const queda = nuevo || (hoy && usd ? 0 : (usd || !x['usd' + suf]) ? hoyArs : 0);
            const b = document.createElement('b'), chico = document.createElement('small');
            b.textContent = queda ? 'AR$ ' + mostrarMonto(queda) : '—';
            chico.textContent = usd && hoy && !nuevo ? 'Da menos de $ ' + REDONDEO_PESOS
                : nuevo && hoyArs && nuevo !== hoyArs ? 'Hoy se muestra AR$ ' + mostrarMonto(hoyArs)
                : !usd && queda ? 'Poné los dólares para que siga al dólar' : '';
            res.replaceChildren('En pesos: ', b, chico);
        });
    });
}

// Trae la cotización elegida y muestra cuánto daría. No guarda nada.
async function _exTraerDolar() {
    const pedido = ++_EXD.pedido, casa = _EXD.casa;
    _EXD.hoy = null; _EXD.salto = false;
    exPintarPrecios('Buscando el dólar de hoy…');
    let hoy = null;
    try { hoy = await _pedirDolar(casa); } catch (e) {}
    if (pedido !== _EXD.pedido) return false;
    _EXD.hoy = hoy;
    const c = _EXD.cfg;
    _EXD.salto = !!(hoy && _EXD.auto && c.auto && c.casa === casa && c.valor && Math.abs(hoy.valor / c.valor - 1) > SALTO_MAXIMO_DOLAR);
    exPintarPrecios(hoy || !_EXD.auto ? '' : '⚠️ No se pudo traer el dólar de hoy. Los precios quedan como están.');
    return !!hoy;
}

// Si la cotización en pantalla es vieja se pide otra. Falso: el valor cambió y hay que mirar antes de guardar.
async function _exDolarFresco() {
    const antes = _EXD.hoy;
    if (!_EXD.auto || (antes && Date.now() - antes.pedida < 10 * 60000)) return true;
    if (!await _exTraerDolar() || (antes && antes.valor === _EXD.hoy.valor)) return true;
    showToast('El dólar está a $ ' + mostrarMonto(_EXD.hoy.valor) + '. Revisá los precios y guardá de nuevo.', '#f59e0b', 7000);
    return false;
}

function exElegirModo(auto) {
    if (!_EXD.cfg) { showToast('Todavía no se cargaron los precios. Probá en unos segundos.', '#f59e0b'); exPreciosAlDia(); return; }
    if (auto === _EXD.auto) return;
    _EXD.auto = auto;
    if (auto) return _exTraerDolar();
    _EXD.pedido++; _EXD.salto = false;
    exPintarPrecios();
}

function exElegirCasa(casa) { _EXD.casa = casa; return _exTraerDolar(); }

// Lo que hay que escribir para dejar guardado el modo elegido y, en automático, los pesos de
// todos los programas (menos el que se está guardando, que se escribe entero aparte).
async function _exCambiosModo(menos) {
    const hoy = _EXD.hoy, up = {};
    if (!_EXD.auto) {
        up[RUTA_DOLAR_EXTRAS] = { auto: false, casa: _EXD.casa };
        return up;
    }
    const todos = (await db.ref(RUTA_PRECIOS_EXTRAS).once('value')).val() || {};
    Object.keys(todos).filter(id => id !== menos).forEach(id => _EX_PER.forEach(([suf]) => {
        const pesos = _pesosDesdeUsd(_exNumero(todos[id]['usd' + suf]), hoy.valor);
        if (pesos && _exTexto(pesos) !== todos[id]['ars' + suf]) up[RUTA_PRECIOS_EXTRAS + '/' + id + '/ars' + suf] = _exTexto(pesos);
    }));
    up[RUTA_DOLAR_EXTRAS] = { auto: true, casa: hoy.casa, valor: hoy.valor, fecha: hoy.fecha };
    return up;
}

// Después de guardar: pasa a la pantalla lo que quedó en la base, sin tocar lo que se esté escribiendo.
function _exModoGuardado(up) {
    _EXD.cfg = up[RUTA_DOLAR_EXTRAS];
    _EXD.salto = false;
    _EX.progs.forEach((p, i) => _EX_PER.forEach(([suf]) => {
        const nuevo = up[RUTA_PRECIOS_EXTRAS + '/' + p.id + '/ars' + suf];
        if (!nuevo) return;
        p._precios['ars' + suf] = nuevo;
        const campo = document.querySelector('#listaProgramasExtras .pex-card[data-i="' + i + '"] [data-f="ars' + suf + '"]');
        if (campo) campo.value = _exMostrar(nuevo);
    }));
}

async function exGuardarModo() {
    const btn = document.getElementById('btnGuardarModoExtras');
    btn.disabled = true;
    try {
        if (!await _exDolarFresco()) return;
        if (_EXD.auto && !_EXD.hoy) throw new Error('no se pudo consultar el dólar. Podés usar "A mano"');
        const up = await _exCambiosModo();
        await db.ref().update(up);
        _exModoGuardado(up);
        exPintarPrecios();
        showToast(_EXD.auto ? '✅ Guardado. Los pesos ya siguen al dólar.' : '✅ Guardado. Los pesos los escribís vos.', '#059669');
    } catch (e) {
        showToast('No se cambió ningún precio: ' + (e.code ? mensajeFirebaseAmigable(e) : e.message), '#dc2626', 7000);
    } finally { btn.disabled = false; }
}

// Al entrar como admin y al abrir Programas extras. En automático, pone los pesos al día.
async function exPreciosAlDia() {
    if (_exModoSinGuardar() && !_EXD.salto) { exPintarPrecios(); return; } // no pisar lo que se está eligiendo
    try {
        const leer = async () => (await db.ref(RUTA_DOLAR_EXTRAS).once('value')).val() || {};
        const cfg = await leer();
        if (_exModoSinGuardar() && !_EXD.salto) return;
        _EXD.cfg = cfg; _EXD.auto = !!cfg.auto; _EXD.casa = cfg.casa || 'oficial';
        if (!cfg.auto) { _EXD.salto = false; exPintarPrecios(); return; }
        if (!await _exTraerDolar() || _exModoSinGuardar()) return;
        // Se vuelve a leer por si se cambió algo desde otro dispositivo mientras tanto.
        const otra = await leer();
        if (!otra.auto || otra.casa !== _EXD.casa) return;
        const up = await _exCambiosModo();
        if (_exModoSinGuardar()) return;
        await db.ref().update(up);
        _exModoGuardado(up);
        exPintarPrecios();
        if (Object.keys(up).length > 1) showToast('💵 Programas extras: pesos al día, dólar a $ ' + mostrarMonto(_EXD.cfg.valor), '#059669');
    } catch (e) {
        exPintarPrecios('⚠️ No se pudieron actualizar los precios. Siguen los anteriores.');
    }
}

// Los precios de un programa según los campos. Tira error si falta el dólar para calcularlos.
function _exLeerPrecios(v, antes) {
    const pr = {}, hoy = _EXD.salto ? null : _EXD.hoy;
    _EX_PER.forEach(([suf, nom]) => {
        const kA = 'ars' + suf, kU = 'usd' + suf, usd = _exNumero(v(kU));
        if (!_EXD.auto) {
            [kA, kU].forEach(k => { const t = v(k); if (t) pr[k] = _exNumero(t) ? _exTexto(_exNumero(t)) : t; });
        } else if (!usd) {
            if (!antes[kU] && antes[kA]) pr[kA] = antes[kA]; // cargado solo en pesos
        } else {
            pr[kU] = _exTexto(usd);
            if (hoy) {
                const pesos = _pesosDesdeUsd(usd, hoy.valor);
                if (!pesos) throw new Error('El precio ' + nom.toLowerCase() + ' da menos de $ ' + REDONDEO_PESOS);
                pr[kA] = _exTexto(pesos);
            } else if (usd === _exNumero(antes[kU])) {
                if (antes[kA]) pr[kA] = antes[kA];
            } else {
                throw new Error(_EXD.salto ? 'Primero confirmá arriba el dólar de hoy' : 'No se pudo consultar el dólar. Probá en unos minutos o usá "A mano"');
            }
        }
    });
    return pr;
}

function exTagPrecio(p) {
    const x = p._precios || {};
    return ['ars', 'usd', 'arsMensual', 'usdMensual', 'arsAnual', 'usdAnual'].some(k => x[k]);
}

function exRender() {
    const cont = document.getElementById('listaProgramasExtras');
    if (!cont) return;
    if (!_EX.progs.length) { cont.innerHTML = '<div style="font-size:13px; color:var(--gray-600); margin-bottom:12px;">Todavía no hay programas. Tocá "Agregar programa".</div>'; return; }
    cont.innerHTML = _EX.progs.map((p, i) => {
        const x = p._precios || {};
        const abierto = _EX.abiertos[p.id || ('n' + i)] ? ' open' : '';
        const precios = _EX_PER.map(([suf, nom]) => `
            <div style="font-size:12px; font-weight:900; margin:10px 0 2px;">${nom}</div>
            <div class="pex-2" data-per="${suf || 'Unico'}">
              <div class="pex-ars"><label for="exArs${suf}${i}">Pesos (ARS)</label><input type="text" inputmode="decimal" id="exArs${suf}${i}" data-f="ars${suf}" value="${_exEsc(_exMostrar(x['ars' + suf]))}" placeholder="ej: 15.000" oninput="formatInput(this)"></div>
              <div class="pex-usd"><label for="exUsd${suf}${i}">Dólares (USD)</label><input type="text" inputmode="decimal" id="exUsd${suf}${i}" data-f="usd${suf}" value="${_exEsc(_exMostrar(x['usd' + suf]))}" placeholder="ej: 10" oninput="formatInput(this); exPintarPrecios()"></div>
              <div class="precio-res" style="display:none;"></div>
            </div>`).join('');
        return `
        <details class="pex-card" data-i="${i}"${abierto} ontoggle="exToggle(${i}, this)">
          <summary><span style="font-size:22px;">${_exEsc(p.icono || '🧩')}</span><span>${_exEsc(p.nombre || 'Programa nuevo')}</span>
            <span class="pex-tag ${exTagPrecio(p) ? 'lic' : ''}">${exTagPrecio(p) ? 'Con licencia' : 'Gratis'}</span>${p.oculto ? '<span class="pex-tag off">Oculto</span>' : ''}<span class="pex-chev">▾</span></summary>
          <div class="pex-body">
            <div class="pex-2">
              <div><label>Nombre</label><input type="text" data-f="nombre" value="${_exEsc(p.nombre)}"></div>
              <div><label>Ícono (emoji)</label><input type="text" data-f="icono" value="${_exEsc(p.icono)}" placeholder="🧩"></div>
            </div>
            <label>Resumen (aparece en la tarjeta)</label><input type="text" data-f="resumen" value="${_exEsc(p.resumen)}">
            <label>Descripción</label><textarea data-f="descripcion">${_exEsc(p.descripcion)}</textarea>
            <div class="pex-2">
              <div><label>Versión</label><input type="text" data-f="version" value="${_exEsc(p.version)}" placeholder="1.0"></div>
              <div><label>Tamaño</label><input type="text" data-f="tamano" value="${_exEsc(p.tamano)}" placeholder="135 MB"></div>
              <div><label>Plataforma</label><input type="text" data-f="plataforma" value="${_exEsc(p.plataforma || 'Windows')}"></div>
              <div><label>Días de prueba</label><input type="number" min="0" data-f="dias_prueba" value="${_exEsc(p.dias_prueba)}" placeholder="vacío = sin prueba"></div>
            </div>
            <label>Link de descarga</label><input type="text" data-f="url" value="${_exEsc(p.url)}" placeholder="https://...">
            <label>Link de la guía (PDF)</label><input type="text" data-f="guia" value="${_exEsc(p.guia)}" placeholder="/virus-killer/guia.pdf">
            <label>¿Qué hace? (uno por línea)</label><textarea data-f="funciones">${_exEsc(p.funciones.join('\n'))}</textarea>
            <label>Cómo se usa (un paso por línea)</label><textarea data-f="pasos">${_exEsc(p.pasos.join('\n'))}</textarea>
            <label>Antes de empezar (uno por línea)</label><textarea data-f="requisitos">${_exEsc(p.requisitos.join('\n'))}</textarea>

            <div class="pex-h">💳 Precio de la licencia <span style="font-weight:600; color:var(--slate-600);">(vacío = no se muestra; sin ningún precio el programa figura "Gratis")</span></div>
            ${precios}

            <div class="pex-h">🖼️ Capturas <span style="font-weight:600; color:var(--slate-600);">(la ⭐ es la que se ve en la tarjeta de Extras)</span></div>
            <div class="pex-imgs" id="exImgs${i}"></div>
            <input type="file" id="exFile${i}" accept="image/*" multiple style="display:none;" onchange="exAgregarImgs(${i}, this)">
            <button type="button" id="exSubir${i}" onclick="document.getElementById('exFile${i}').click()" class="btn" style="background:var(--blue-700); color:#fff; padding:11px 14px; border:0; border-radius:8px; font-weight:800; width:100%;">📷 SUBIR CAPTURAS</button>

            <label style="display:flex; align-items:center; gap:8px; text-transform:none; font-size:13px; margin-top:14px;"><input type="checkbox" data-f="oculto" ${p.oculto ? 'checked' : ''} style="width:auto;"> Ocultar este programa de la página Extras</label>
            <div class="pex-btns">
              <button type="button" id="exGuardar${i}" style="background:var(--blue-700);" onclick="exGuardar(${i})">💾 GUARDAR PROGRAMA</button>
              ${p._static ? '' : `<button type="button" style="background:#dc2626; flex:0 0 auto; padding:13px 16px;" onclick="exEliminar(${i})">🗑️</button>`}
            </div>
          </div>
        </details>`;
    }).join('');
    _EX.progs.forEach((p, i) => exRenderImgs(i));
    exPintarPrecios();
}

function exToggle(i, el) {
    const p = _EX.progs[i]; if (!p) return;
    _EX.abiertos[p.id || ('n' + i)] = el.open;
}

// Versiones livianas de una foto de Cloudinary (miniatura / mediana).
function _exCld(u, w) {
    u = String(u || '');
    return /res\.cloudinary\.com\/[^/]+\/image\/upload\/v\d+\//.test(u) ? u.replace(/\/upload\/(v\d+\/)/, '/upload/f_auto,q_auto,w_' + w + '/$1') : u;
}

function exRenderImgs(i) {
    const box = document.getElementById('exImgs' + i); if (!box) return;
    const p = _EX.progs[i];
    if (!p.capturas.length) { box.innerHTML = '<div style="font-size:12px; color:var(--gray-600);">Sin capturas todavía.</div>'; return; }
    box.innerHTML = p.capturas.map((c, n) => `<div class="pex-img">
            <img src="${_exEsc(_exCld(c, 240))}" alt="">
            <button type="button" class="pex-x" onclick="exQuitarImg(${i}, ${n})" aria-label="Quitar">✕</button>
            <button type="button" class="pex-star ${n === 0 ? 'on' : ''}" onclick="exPortada(${i}, ${n})">${n === 0 ? '⭐ Principal' : 'Hacer principal'}</button>
        </div>`).join('');
}

function exQuitarImg(i, n) {
    const p = _EX.progs[i];
    p._quitadas = (p._quitadas || []).concat(p.capturas.splice(n, 1)); // se eliminan de la nube al guardar
    exRenderImgs(i);
}
function exPortada(i, n) {
    const p = _EX.progs[i]; const c = p.capturas.splice(n, 1)[0]; p.capturas.unshift(c);
    exRenderImgs(i);
}

// Achica la foto (máx. 1600px, JPG) antes de subirla a Cloudinary.
function _exProcesarImg(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const im = new Image();
        im.onload = () => {
            const k = Math.min(1, 1600 / Math.max(im.width, im.height));
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
            const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
            URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.85));
        };
        im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
        im.src = url;
    });
}

async function exAgregarImgs(i, input) {
    const p = _EX.progs[i];
    const files = Array.from(input.files || []); input.value = '';
    if (!files.length) return;
    if (p.capturas.length + files.length > 10) { showToast('Máximo 10 capturas por programa', '#f59e0b'); return; }
    const btn = document.getElementById('exSubir' + i);
    let ok = 0;
    for (let n = 0; n < files.length; n++) {
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Subiendo ' + (n + 1) + ' de ' + files.length + '…'; }
        try {
            const b64 = await _exProcesarImg(files[n]);
            // Preset propio para capturas de programas (carpeta aparte). Si todavía no existe, usa el de siempre.
            let url = await subirACloudinary(b64, 1, 'extras_programas');
            if (!url) url = await subirACloudinary(b64);
            if (url) { p.capturas.push(url); ok++; } else showToast('No se pudo subir una de las fotos', '#dc2626');
        } catch (e) { showToast('No se pudo leer una de las fotos', '#dc2626'); }
    }
    if (btn) { btn.disabled = false; btn.textContent = '📷 SUBIR CAPTURAS'; }
    exRenderImgs(i);
    if (ok) showToast('Fotos subidas. Tocá GUARDAR PROGRAMA para publicarlas.', '#059669');
}

function exNuevoPrograma() {
    _EX.progs.push({ id: '', nombre: '', icono: '🧩', resumen: '', descripcion: '', version: '', tamano: '', url: '', guia: '', plataforma: 'Windows', dias_prueba: '', capturas: [], funciones: [], pasos: [], requisitos: [], _static: false, _nuevo: true, _precios: {} });
    _EX.abiertos['n' + (_EX.progs.length - 1)] = true;
    exRender();
    const cards = document.querySelectorAll('#listaProgramasExtras .pex-card');
    if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function _exSlug(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'programa';
}

async function exGuardar(i) {
    const p = _EX.progs[i]; if (!p) return;
    const card = document.querySelector('#listaProgramasExtras .pex-card[data-i="' + i + '"]');
    const v = (f) => { const el = card.querySelector('[data-f="' + f + '"]'); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
    const nombre = v('nombre');
    if (!nombre) { showToast('Ponele un nombre al programa', '#f59e0b'); return; }
    const btn = document.getElementById('exGuardar' + i);
    const soltar = () => { btn.disabled = false; btn.textContent = '💾 GUARDAR PROGRAMA'; };
    btn.disabled = true; btn.textContent = '⏳ Guardando…';
    let pr;
    try {
        if (!await _exDolarFresco()) { soltar(); return; }
        pr = _exLeerPrecios(v, p._precios || {});
        if (_EXD.auto && !_EXD.hoy && _exModoSinGuardar()) throw new Error('No se pudo consultar el dólar. Podés usar "A mano"');
    } catch (e) { soltar(); showToast(e.message, '#f59e0b', 5000); return; }
    if (!p.id) {
        let id = _exSlug(nombre), n = 2;
        while (_EX.progs.some((q, j) => j !== i && q.id === id)) id = _exSlug(nombre) + '-' + (n++);
        p.id = id;
        _EX.abiertos[id] = true;
    }
    const id = p.id;
    const lineas = (f) => { const a = v(f).split('\n').map(s => s.trim()).filter(Boolean); return a.length ? a : ['']; };
    const caps = p.capturas.length ? p.capturas.slice() : [''];
    const portada = p.capturas[0] ? _exCld(p.capturas[0], 640) : '';
    const dias = v('dias_prueba');
    const cat = {
        nombre, icono: v('icono') || '🧩', resumen: v('resumen'), descripcion: v('descripcion'),
        version: v('version'), tamano: v('tamano'), plataforma: v('plataforma') || 'Windows',
        url: v('url'), guia: v('guia'), dias_prueba: dias === '' ? '' : Number(dias),
        funciones: lineas('funciones'), pasos: lineas('pasos'), requisitos: lineas('requisitos'),
        capturas: caps, portada, oculto: !!v('oculto'), creado: p.creado || Date.now()
    };
    let modo = null;
    // Se guarda lo que se ve: también el modo elegido arriba, si estaba sin guardar.
    const conModo = _EXD.cfg && !_EXD.salto && (_EXD.auto ? !!_EXD.hoy : _exModoSinGuardar());
    return Promise.resolve(conModo ? _exCambiosModo(id) : null).then(m => {
        modo = m;
        return db.ref().update(Object.assign({}, m, {
            ['extras_catalogo/' + id]: cat,
            [RUTA_PRECIOS_EXTRAS + '/' + id]: Object.keys(pr).length ? pr : null
        }));
    }).then(() => {
        if (modo) _exModoGuardado(modo);
        borrarFotosNube(p._quitadas); p._quitadas = [];
        p.creado = cat.creado;
        Object.assign(p, cat, { capturas: p.capturas, funciones: lineas('funciones').filter(Boolean), pasos: lineas('pasos').filter(Boolean), requisitos: lineas('requisitos').filter(Boolean), _precios: pr, _nuevo: false });
        p.dias_prueba = cat.dias_prueba;
        showToast('✅ ' + nombre + ' guardado. Ya se ve en Extras.', '#059669');
        exRender();
    }).catch(() => {
        soltar();
        showToast('Error al guardar. ¿Actualizaste las reglas de Firebase?', '#dc2626');
        const av = document.getElementById('exAvisoReglas'); if (av) av.style.display = 'block';
    });
}

function exEliminar(i) {
    const p = _EX.progs[i]; if (!p) return;
    if (!confirm('¿Eliminar "' + (p.nombre || 'este programa') + '" de Extras? Se borran sus datos, precios y capturas.')) return;
    if (!p.id) { _EX.progs.splice(i, 1); exRender(); return; }
    const up = {};
    up['extras_catalogo/' + p.id] = null; up['configuracion/sistema/extrasPrecios/' + p.id] = null;
    db.ref().update(up).then(() => { borrarFotosNube(p.capturas.concat(p._quitadas || [])); _EX.progs.splice(i, 1); exRender(); showToast('Programa eliminado', '#059669'); })
        .catch(() => showToast('No se pudo eliminar', '#dc2626'));
}

function guardarAliasExtras() {
    const btn = document.getElementById('btnGuardarAliasExtras');
    const alias = {};
    const a1 = (document.getElementById('inputAliasArsExtras').value || '').trim();
    const a2 = (document.getElementById('inputAliasUsdExtras').value || '').trim();
    if (a1) alias.ars = a1;
    if (a2) alias.usd = a2;
    if (btn) { btn.disabled = true; btn.textContent = '⏳...'; }
    db.ref('configuracion/sistema/extrasAlias').set(Object.keys(alias).length ? alias : null).then(() => {
        if (btn) { btn.disabled = false; btn.textContent = '✅ ¡Guardado!'; }
        showToast('✅ Alias actualizados', '#059669');
        setTimeout(() => { if (btn) btn.textContent = '💾 GUARDAR ALIAS'; }, 3000);
    }).catch(() => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 GUARDAR ALIAS'; }
        showToast('Error al guardar', '#dc2626');
    });
}


function guardarWhatsappSoporte() {
    const raw = document.getElementById('inputWhatsappSoporte').value.trim();
    const num = raw.replace(/\D/g, '');
    if (!num || num.length < 10) { showToast('Ingresá un número válido, con código de país (ej: 5491135654094)', '#f59e0b'); return; }
    const btn = document.getElementById('btnGuardarWhatsappSoporte');
    if (btn) { btn.disabled = true; btn.textContent = '⏳...'; }
    db.ref('configuracion/sistema/soporteWhatsapp').set(num).then(() => {
        window.WA_SOPORTE = num;
        document.querySelectorAll('.wa-soporte-link').forEach(a => {
            a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + num);
        });
        if (btn) { btn.disabled = false; btn.textContent = '✅ ¡Guardado!'; }
        showToast('✅ WhatsApp de soporte actualizado', '#059669');
        setTimeout(() => { if (btn) btn.textContent = '💾 GUARDAR'; }, 3000);
    }).catch(() => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 GUARDAR'; }
        showToast('Error al guardar', '#dc2626');
    });
}

// Copia nombre/logo/subtítulo/wappTicket de cada usuario existente al
// nuevo nodo perfil_publico, que es lo único que puede leer alguien sin
// login (seguimiento y presupuesto del cliente). Se puede tocar de nuevo
// sin problema — vuelve a copiar los mismos datos, no rompe nada.
function migrarPerfilesPublicos() {
    const btn = document.getElementById('btnMigrarPerfilPublico');
    const status = document.getElementById('migrarPerfilPublicoStatus');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Migrando...'; }
    if (status) { status.style.display = 'block'; status.innerText = 'Leyendo usuarios...'; }

    db.ref('usuarios_registrados').once('value').then(snap => {
        const usuarios = snap.val() || {};
        const updates = {};
        let count = 0;
        Object.keys(usuarios).forEach(wa => {
            const d = usuarios[wa] || {};
            const campo = {};
            if (d.nombreTaller !== undefined) campo.nombreTaller = d.nombreTaller;
            if (d.subtitulo !== undefined)    campo.subtitulo    = d.subtitulo;
            if (d.direccion !== undefined)    campo.direccion    = d.direccion;
            if (d.logo !== undefined)         campo.logo         = d.logo;
            if (d.wappTicket !== undefined)   campo.wappTicket   = d.wappTicket;
            if (d.pais !== undefined)         campo.pais         = d.pais;
            if (d.garantia !== undefined)     campo.garantia     = d.garantia;
            if (Object.keys(campo).length === 0) return; // nada cargado, no hay nada que copiar
            Object.keys(campo).forEach(k => { updates[wa + '/' + k] = campo[k]; });
            count++;
        });

        if (count === 0) {
            if (status) status.innerText = 'No hay nada para migrar.';
            if (btn) { btn.disabled = false; btn.textContent = '🔒 MIGRAR AHORA'; }
            return;
        }

        return db.ref('perfil_publico').update(updates).then(() => {
            if (status) status.innerText = `✅ Listo — ${count} perfiles copiados.`;
            if (btn) { btn.disabled = false; btn.textContent = '✅ ¡Migrado!'; }
            showToast(`✅ ${count} perfiles públicos migrados`, '#059669');
            setTimeout(() => { if (btn) btn.textContent = '🔒 MIGRAR AHORA'; }, 4000);
        });
    }).catch(err => {
        if (btn) { btn.disabled = false; btn.textContent = '🔒 MIGRAR AHORA'; }
        if (status) status.innerText = 'Error: ' + (err.message || err.code || err);
        showToast('Error al migrar', '#dc2626');
    });
}

// Interpreta el texto guardado en fechaAlta ("4/9/2026, 0:36:15") y lo
// convierte a milisegundos. Todos los locales de _PAISES formatean en
// día/mes/año, así que el orden de las partes es siempre el mismo — pero
// es texto escrito por el navegador de cada cliente en su momento, así
// que si algún registro viejo no calza con el formato esperado, se
// descarta en vez de arriesgar una fecha inventada.
function _parsearFechaAlta(str) {
    if (!str || typeof str !== 'string') return null;
    try {
        const [fechaParte, horaParte] = _fechaConBarras(str).split(',').map(s => s.trim());
        if (!fechaParte) return null;
        const [d, m, y] = fechaParte.split('/').map(n => parseInt(n, 10));
        if (!d || !m || !y) return null;
        let h = 0, min = 0, seg = 0;
        if (horaParte) {
            const partesHora = horaParte.split(':').map(n => parseInt(n, 10));
            h = partesHora[0] || 0; min = partesHora[1] || 0; seg = partesHora[2] || 0;
        }
        const fecha = new Date(y, m - 1, d, h, min, seg);
        return isNaN(fecha.getTime()) ? null : fecha.getTime();
    } catch(e) { return null; }
}

function guardarMensajeGlobal() {
    const msg = document.getElementById('inputMensajeGlobal').value.trim();
    db.ref('configuracion/sistema/mensajeGlobal').set(msg).then(() => {
        if(msg) {
            showToast("📢 MENSAJE ENVIADO A TODOS", "#d97706");
        } else {
            showToast("Mensaje ocultado", "#6b7280");
        }
    }).catch(err => showToast('❌ Error: ' + err.message, '#dc2626'));
}

// ── VISOR DE ERRORES (panel admin) ───────────────────────────────────
function cargarErrorLogs() {
    const cont = document.getElementById('errorLogsContenido');
    if (!cont) return;
    cont.innerHTML = '<p style="color:var(--gray-600);font-size:13px;text-align:center;padding:10px;">Cargando...</p>';
    db.ref('error_logs').once('value').then(snap => {
        const data = snap.val() || {};
        const lista = [];
        Object.keys(data).forEach(usuario => {
            const logs = data[usuario] || {};
            Object.keys(logs).forEach(logId => {
                lista.push(Object.assign({ usuario, logId }, logs[logId]));
            });
        });
        lista.sort((a, b) => (b.ts || 0) - (a.ts || 0));
        if (lista.length === 0) {
            cont.innerHTML = '<p style="color:#16a34a;font-size:13px;text-align:center;padding:12px;">✅ No hay errores registrados.</p>';
            return;
        }
        const top = lista.slice(0, 100);
        let html = '<p style="font-size:12px;color:var(--gray-600);margin:0 0 10px;">Mostrando ' + top.length + ' de ' + lista.length + ' (más recientes primero)</p>';
        top.forEach(e => {
            const estado = e.online ? '🟢 online' : '🔌 offline';
            html += '<div style="background:#fff;border:1px solid #fecaca;border-left:4px solid var(--danger);border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:12px;">'
                + '<div style="font-weight:800;color:var(--red-700);word-break:break-word;">' + escaparHTML(e.mensaje || '(sin mensaje)') + '</div>'
                + '<div style="color:var(--gray-600);margin-top:4px;">👤 ' + escaparHTML(e.usuario || '?') + ' · 📅 ' + escaparHTML(e.fecha || '') + ' · ' + estado + '</div>'
                + (e.linea ? '<div style="color:var(--gray-600);">📍 línea ' + escaparHTML(e.linea) + ':' + escaparHTML(e.columna || '0') + '</div>' : '')
                + (e.stack ? '<details style="margin-top:5px;"><summary style="cursor:pointer;color:#2563eb;">ver stack</summary><pre style="white-space:pre-wrap;word-break:break-word;font-size:11px;color:var(--gray-700);background:var(--gray-50);padding:6px;border-radius:6px;margin-top:4px;">' + escaparHTML(e.stack) + '</pre></details>' : '')
                + (e.ua ? '<div style="color:var(--gray-500);margin-top:4px;font-size:11px;word-break:break-word;">' + escaparHTML(e.ua) + '</div>' : '')
                + '</div>';
        });
        cont.innerHTML = html;
    }).catch(err => {
        cont.innerHTML = '<p style="color:var(--danger);font-size:13px;padding:10px;">Error al leer: ' + escaparHTML(err.message || '') + '<br><small>¿Publicaste la regla de seguridad de <b>error_logs</b>?</small></p>';
    });
}

// ── SEGURIDAD DE ACCESOS (panel admin) ───────────────────────────────
// Lee del Worker de seguridad (mtw-seguridad-worker.js). Solo responde al admin:
// el Worker valida el token de Firebase de esta sesión.
function _segFechaCorta(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function _segLlamarAdmin(ruta, opciones) {
    const usr = firebase.auth().currentUser;
    if (!usr) return Promise.reject(new Error('No hay sesión abierta'));
    return usr.getIdToken().then(function (tk) {
        const op = Object.assign({}, opciones || {});
        op.headers = Object.assign({ 'Authorization': 'Bearer ' + tk }, op.headers || {});
        return fetch(SEG_URL + ruta, op);
    }).then(function (r) { return r.json(); });
}

function cargarSeguridad() {
    const cont = document.getElementById('segContenido');
    if (!cont) return;
    if (!SEG_URL) {
        cont.innerHTML = '<p style="color:var(--gray-600);font-size:13px;text-align:center;padding:10px;">El Worker de seguridad está apagado (SEG_URL vacío en el código).</p>';
        return;
    }
    cont.innerHTML = '<p style="color:var(--gray-600);font-size:13px;text-align:center;padding:10px;">Cargando...</p>';
    _segLlamarAdmin('/seg/estado').then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || 'Sin respuesta');
        const caja = function (valor, titulo, color) {
            return '<div style="background:#fff;border:1px solid var(--gray-200);border-radius:10px;padding:10px 12px;">'
                + '<div style="font-size:11px;font-weight:800;color:var(--gray-600);text-transform:uppercase;">' + titulo + '</div>'
                + '<div style="font-size:24px;font-weight:900;color:' + color + ';">' + valor + '</div></div>';
        };
        let html = '';
        if (d.bloqueos24h >= 3) {
            html += '<div style="background:#fff7ed;border:1.5px solid #fdba74;color:#9a3412;border-radius:10px;padding:10px 12px;font-size:13px;font-weight:700;margin-bottom:10px;">⚠️ Ataque en curso: ' + d.bloqueos24h + ' bloqueos en 24 h</div>';
        } else if (d.fallos24h === 0) {
            html += '<div style="background:#f0fdf4;border:1.5px solid #86efac;color:#166534;border-radius:10px;padding:10px 12px;font-size:13px;font-weight:700;margin-bottom:10px;">✅ Sin intentos fallidos en las últimas 24 h</div>';
        }
        html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">'
            + caja(d.fallos24h, 'Intentos fallidos', 'var(--gray-900)')
            + caja(d.ips24h, 'IPs distintas', 'var(--gray-900)')
            + caja(d.bloqueos24h, 'Bloqueos', d.bloqueos24h > 0 ? 'var(--danger)' : 'var(--gray-900)')
            + caja(d.bloqueadas.length, 'Bloqueadas ahora', d.bloqueadas.length > 0 ? 'var(--danger)' : 'var(--gray-900)')
            + '</div>';

        if (d.bloqueadas.length) {
            html += '<div style="font-size:12px;font-weight:800;color:var(--gray-600);margin:0 0 6px;">BLOQUEADAS AHORA</div>';
            d.bloqueadas.forEach(function (b) {
                const quedan = segTiempoTexto(Math.max(60, (b.hasta - d.ahora) / 1000));
                html += '<div style="background:#fff;border:1px solid #fecaca;border-left:4px solid var(--danger);border-radius:8px;padding:8px 10px;margin-bottom:6px;display:flex;align-items:center;gap:8px;font-size:12px;">'
                    + '<div style="flex:1;min-width:0;word-break:break-all;"><b>' + escaparHTML(b.ip) + '</b>' + (b.pais ? ' (' + escaparHTML(b.pais) + ')' : '')
                    + '<div style="color:var(--gray-600);">' + (b.motivo === 'cuenta' ? 'solo para el usuario ' + escaparHTML(b.u) : (b.motivo === 'manual' ? 'bloqueada a mano' : 'toda la IP')) + ' · quedan ' + quedan + '</div></div>'
                    + '<button data-ip="' + escaparHTML(b.ip) + '" onclick="desbloquearIpSeg(this.dataset.ip)" style="background:var(--gray-600);color:#fff;border:none;border-radius:6px;padding:6px 10px;font-weight:700;font-size:11px;cursor:pointer;">Desbloquear</button>'
                    + '</div>';
            });
            html += '<div style="height:8px;"></div>';
        }

        if (d.top.length) {
            html += '<div style="font-size:12px;font-weight:800;color:var(--gray-600);margin:0 0 6px;">QUIÉN ESTÁ ATACANDO (24 h)</div>';
            d.top.forEach(function (t) {
                html += '<div style="background:#fff;border:1px solid var(--gray-200);border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:12px;display:flex;justify-content:space-between;gap:8px;">'
                    + '<div style="min-width:0;word-break:break-all;"><b>' + escaparHTML(t.ip) + '</b>' + (t.pais ? ' (' + escaparHTML(t.pais) + ')' : '')
                    + '<div style="color:var(--gray-600);">último: ' + _segFechaCorta(t.ultimo) + '</div></div>'
                    + '<div style="text-align:right;white-space:nowrap;">' + t.fallos + ' intentos · ' + t.bloqueos + ' bloqueos<div style="color:' + (t.bloqueada ? 'var(--danger)' : 'var(--gray-600)') + ';font-weight:700;">' + (t.bloqueada ? 'bloqueada' : 'libre') + '</div>'
                    + (t.bloqueada ? '' : '<button data-ip="' + escaparHTML(t.ip) + '" onclick="prepararBloqueoIpSeg(this.dataset.ip)" style="margin-top:4px;background:var(--danger);color:#fff;border:none;border-radius:6px;padding:4px 8px;font-weight:700;font-size:11px;cursor:pointer;">Bloquear…</button>')
                    + '</div>'
                    + '</div>';
            });
            html += '<div style="height:8px;"></div>';
        }

        if (d.eventos.length) {
            html += '<details><summary style="cursor:pointer;font-size:12px;font-weight:800;color:#2563eb;">Ver últimos eventos (' + Math.min(d.eventos.length, 20) + ')</summary><div style="margin-top:8px;">';
            d.eventos.slice(0, 20).forEach(function (e) {
                const icono = e.tipo === 'fallo' ? '❌' : e.tipo === 'bloqueo' ? '🚫' : e.tipo === 'desbloqueo' ? '🔓' : '✅';
                const detalle = e.tipo === 'fallo' ? 'usuario ' + escaparHTML(e.u || '?') + ' · ' + escaparHTML(e.code || '')
                    : e.tipo === 'bloqueo' ? (e.motivo === 'manual' ? 'bloqueo manual' : 'bloqueo de ' + (e.motivo === 'cuenta' ? 'usuario ' + escaparHTML(e.u || '') : 'IP'))
                    : e.tipo === 'desbloqueo' ? 'desbloqueada a mano'
                    : 'ingreso del admin';
                html += '<div style="font-size:11px;color:var(--gray-700);padding:5px 0;border-bottom:1px solid var(--gray-200);word-break:break-all;">'
                    + icono + ' ' + _segFechaCorta(e.t) + ' · ' + escaparHTML(e.ip || '') + ' · ' + detalle + '</div>';
            });
            html += '</div></details>';
        }
        cont.innerHTML = html;
    }).catch(function (err) {
        cont.innerHTML = '<p style="color:var(--danger);font-size:13px;padding:10px;">No se pudo leer: ' + escaparHTML(err.message || '') + '<br><small>¿Instalaste el Worker mtw-seguridad y le conectaste el KV llamado SEG?</small></p>';
    });
}

function desbloquearIpSeg(ip) {
    if (!ip) return;
    _segLlamarAdmin('/seg/desbloquear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: ip })
    }).then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || 'Sin respuesta');
        showToast('🔓 IP desbloqueada', '#059669');
        cargarSeguridad();
    }).catch(function (e) { showToast('❌ ' + (e.message || 'No se pudo desbloquear'), '#dc2626'); });
}

// Completa el campo de bloqueo con la IP de una fila de "quién está atacando".
function prepararBloqueoIpSeg(ip) {
    const inp = document.getElementById('segIpBloquear');
    if (!inp) return;
    inp.value = ip || '';
    try { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); inp.focus(); } catch (e) {}
}

// Bloquea una IP a mano por 1 hora, 1 día o 30 días (lo hace cumplir el Worker).
function bloquearIpSeg() {
    const inp = document.getElementById('segIpBloquear');
    const sel = document.getElementById('segHorasBloquear');
    const ip = inp ? inp.value.trim() : '';
    const horas = sel ? parseInt(sel.value, 10) : 24;
    if (!ip) { showToast('Escribí la IP que querés bloquear', '#d97706'); return; }
    const texto = horas === 1 ? '1 hora' : (horas === 24 ? '1 día' : '30 días');
    if (!confirm('¿Bloquear la IP ' + ip + ' por ' + texto + '? No va a poder iniciar sesión desde la app.')) return;
    _segLlamarAdmin('/seg/bloquear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: ip, horas: horas })
    }).then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || 'Sin respuesta');
        showToast('🚫 IP bloqueada por ' + texto, '#059669');
        if (inp) inp.value = '';
        cargarSeguridad();
    }).catch(function (e) { showToast('❌ ' + (e.message || 'No se pudo bloquear'), '#dc2626'); });
}

// Cierra todas las sesiones registradas de un usuario. Usa el mismo mecanismo que ya
// expulsa a un dispositivo desplazado (ver _sesionFueExpulsada): borra el mapa de
// sesiones y deja un token que ya no coincide con el de ningún dispositivo.
function cerrarSesionesUsuarioSeg() {
    const inp = document.getElementById('segUsuarioCerrar');
    const u = inp ? inp.value.replace(/\D/g, '') : '';
    if (u.length < 8) { showToast('Escribí el WhatsApp del usuario (solo números)', '#d97706'); return; }
    db.ref('usuarios_registrados/' + u).once('value').then(function (snap) {
        if (!snap.exists()) { showToast('No existe un usuario con ese número', '#dc2626'); return; }
        if (!confirm('¿Cerrar todas las sesiones de ' + u + '? Tendrá que volver a ingresar.')) return;
        return db.ref('usuarios_registrados/' + u).update({ sesiones: null, tokenSesion: 'revocado-' + Date.now() }).then(function () {
            showToast('🔒 Sesiones cerradas', '#059669');
            inp.value = '';
        });
    }).catch(function (e) { showToast('❌ ' + (e.message || 'No se pudo cerrar'), '#dc2626'); });
}

function borrarErrorLogs() {
    // Modal de confirmación personalizado
    let mConf = document.getElementById('_modalBorrarLogs');
    if (!mConf) {
        mConf = document.createElement('div');
        mConf.id = '_modalBorrarLogs';
        mConf.style.cssText = 'position:fixed;inset:0;z-index:19000;background:rgba(8,12,24,0.85);display:none;align-items:center;justify-content:center;backdrop-filter:blur(6px);';
        mConf.innerHTML = ''
            + '<div style="background:#fff;border-radius:20px;width:88%;max-width:340px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,0.5);font-family:\'Outfit\',sans-serif;">'
            +   '<div style="background:linear-gradient(135deg,var(--danger),var(--red-800));padding:20px 22px 14px;color:#fff;">'
            +     '<div style="font-size:32px;margin-bottom:6px;">🗑️</div>'
            +     '<div style="font-size:17px;font-weight:900;letter-spacing:-0.3px;">Borrar registros de errores</div>'
            +   '</div>'
            +   '<div style="padding:18px 22px;">'
            +     '<p style="margin:0 0 6px;font-size:14px;color:var(--gray-700);">Vas a borrar <b>todos</b> los registros capturados de todos los usuarios.</p>'
            +     '<p style="margin:0;font-size:13px;color:var(--gray-500);">Esta acción no se puede deshacer.</p>'
            +   '</div>'
            +   '<div style="padding:0 22px 20px;display:flex;gap:10px;">'
            +     '<button id="_btnBorrarLogsCancelar" style="flex:1;padding:12px;border:1.5px solid var(--gray-200);border-radius:10px;background:var(--gray-50);color:var(--gray-700);font-weight:700;font-size:14px;cursor:pointer;font-family:inherit;">Cancelar</button>'
            +     '<button id="_btnBorrarLogsConfirmar" style="flex:1;padding:12px;border:none;border-radius:10px;background:var(--danger);color:#fff;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;">Sí, borrar todo</button>'
            +   '</div>'
            + '</div>';
        document.body.appendChild(mConf);
        document.getElementById('_btnBorrarLogsCancelar').onclick = () => { mConf.style.display = 'none'; };
        mConf.addEventListener('click', e => { if (e.target === mConf) mConf.style.display = 'none'; });
    }

    document.getElementById('_btnBorrarLogsConfirmar').onclick = () => {
        mConf.style.display = 'none';
        mostrarLoader('Borrando registros...');
        // Borramos de a usuario para respetar las reglas de seguridad
        db.ref('error_logs').once('value').then(snap => {
            const data = snap.val();
            if (!data) { ocultarLoader(); showToast('No hay registros para borrar', '#6b7280'); return; }
            const usuarios = Object.keys(data);
            const promesas = usuarios.map(u => db.ref('error_logs/' + u).remove());
            Promise.all(promesas).then(() => {
                ocultarLoader();
                showToast('🗑️ Registros de errores borrados', '#059669');
                cargarErrorLogs();
            }).catch(err => {
                ocultarLoader();
                showToast('❌ Error: ' + err.message, '#dc2626');
            });
        }).catch(err => { ocultarLoader(); showToast('❌ Error: ' + err.message, '#dc2626'); });
    };

    mConf.style.display = 'flex';
}

// ── ARRANQUE ─────────────────────────────────────────────────────────────────
function mostrarPanelAdmin(pageId) {
    if (pageId === 'extras') cargarProgramasExtras();
    if (pageId === 'mantenimiento') cargarSeguridad();
    if (pageId === 'usuarios') {
    // Si ya hay listener y datos, renderizar inmediatamente; si no, cargar desde Firebase
    if (_usuariosListener && listadoUsuarios.length > 0) {
        listarUsuarios();
    } else {
        // Forzar recarga limpia
        if (_usuariosListener) {
            db.ref('usuarios_registrados').off('value', _usuariosListener);
            _usuariosListener = null;
        }
        cargarUsuariosAdmin();
    }
    }
}

// Mantiene al día los campos del panel, sin pisar el que se está escribiendo.
function _ponerCampoAdmin(id, valor) {
    const el = document.getElementById(id);
    if (document.activeElement !== el) el.value = valor;
}
db.ref('configuracion/sistema').on('value', snap => {
    const sys = snap.val() || {};
    _ponerCampoAdmin('inputDiasPrueba', sys.diasPrueba || 15);
    _ponerCampoAdmin('inputWhatsappSoporte', String(sys.soporteWhatsapp || '5491135654094').replace(/\D/g, ''));
    _ponerCampoAdmin('inputMensajeGlobal', sys.mensajeGlobal || '');
    const visibles = sys.planesVisibles || {};
    ['prueba', 'mensual', 'anual', 'desktop'].forEach(k => {
        const chk = document.getElementById('chkPlanVisible' + k.charAt(0).toUpperCase() + k.slice(1));
        if (document.activeElement !== chk) chk.checked = visibles[k] !== false;
    });
    const btnBloq = document.getElementById('btnToggleBloqueo');
    btnBloq.innerText = sys.bloqueoTotal ? 'DESACTIVAR BLOQUEO TOTAL' : 'ACTIVAR BLOQUEO TOTAL';
    btnBloq.style.background = sys.bloqueoTotal ? '#059669' : '#ef4444';
    btnBloq.style.boxShadow = sys.bloqueoTotal ? '0 4px 15px rgba(5, 150, 105, 0.4)' : '0 4px 15px rgba(239, 68, 68, 0.4)';
});
// window.LIMITES ya trae los valores por defecto: la completa index.html, que escucha antes.
db.ref('configuracion/limites').on('value', () => {
    ['prueba', 'mensual', 'anual'].forEach(plan => {
        const P = plan.charAt(0).toUpperCase() + plan.slice(1), L = window.LIMITES;
        _ponerCampoAdmin('inputDisp' + P, L.dispositivos[plan]);
        _ponerCampoAdmin('inputFotos' + P, L.fotos[plan]);
        _ponerCampoAdmin('inputFotosStock' + P, L.fotosStock[plan]);
        _ponerCampoAdmin('inputFact' + P, L.facturas[plan] < 0 ? '' : L.facturas[plan]);
    });
});

cargarUsuariosAdmin();
limpiarFotosAntiguas(false);
limpiarLicenciasExpiradas();
cargarSolicitudesReset();
cargarPreciosAdmin();
exPreciosAlDia();
