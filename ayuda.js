// ayuda.js — Sección Ayuda: textos, estilos y buscador.
// index.html lo carga unos segundos después de entrar, o al abrir la Ayuda (ver abrirAyuda).
// Usa de index.html: LIMITES, WA_SOPORTE, _textoFacturas y abrirImportador.
// Un tema nuevo necesita data-claves en el summary: sinónimos para el buscador.
(function () {
    'use strict';

    const ESTILOS = `
        /* ESTILOS DEL MENÚ DE AYUDA Y FAQ */
        .faq-accordion { border: 1.5px solid var(--indigo-100); border-radius: 10px; margin-bottom: 12px; overflow: hidden; background: white; transition: 0.3s; }
        .faq-accordion details summary { outline: none; user-select: none; }
        .faq-summary { background: var(--indigo-50); padding: 15px 18px; font-weight: 700; color: var(--gray-900); cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: background 0.2s; list-style: none; font-family: 'Outfit', sans-serif; }
        .faq-summary::-webkit-details-marker { display: none; }
        .faq-summary:hover { background: var(--indigo-25); }
        .faq-content { padding: 15px 20px; background: white; color: var(--gray-600); font-size: 14px; line-height: 1.7; border-top: 1px solid var(--indigo-100); font-family: 'Outfit', sans-serif; }
        .faq-content p { margin-top: 0; margin-bottom: 15px; }
        .faq-content ul { margin-top: 0; padding-left: 20px; margin-bottom: 15px; }
        .faq-content li { margin-bottom: 8px; }
        .faq-content p:last-child, .faq-content ul:last-child { margin-bottom: 0; }
        .faq-content b { color: var(--gray-900); display: inline-block; font-size: 14.5px; }
        
        .faq-content ol { margin-top: 0; padding-left: 20px; margin-bottom: 15px; }
        .faq-content h4 { margin: 18px 0 8px; font-size: 15px; font-weight: 800; color: var(--primary); }
        .faq-content h4:first-child { margin-top: 0; }
        #page-ayuda .faq-content b { display: inline; font-size: inherit; }
        #page-ayuda [hidden] { display: none !important; }
        .ay-grupo-t { margin: 26px 0 12px; font-size: 17px; font-weight: 800; color: var(--gray-900); }
        .ay-buscar input { width: 100%; box-sizing: border-box; padding: 14px 16px; font-size: 16px; border: 1.5px solid var(--indigo-100); border-radius: 10px; background: white; color: var(--gray-900); font-family: 'Outfit', sans-serif; }
        #ayudaSinResultados { margin: 14px 2px 0; font-size: 14px; color: var(--gray-600); }
        .ay-contacto { margin: 28px 0 10px; text-align: center; color: var(--gray-900); }
        .ay-contacto a { display: block; max-width: 340px; margin: 12px auto 0; padding: 14px 18px; border-radius: 10px; background: #128c4a; color: white; font-weight: 700; text-decoration: none; }

        /* Ajustes Modo Oscuro FAQ */
        body.dark-mode .faq-content h4, body.dark-mode .ay-grupo-t, body.dark-mode .ay-contacto { color: var(--slate-50) !important; }
        body.dark-mode .ay-buscar input { background: var(--navy-900) !important; border-color: var(--navy-850) !important; color: var(--slate-50) !important; }
        body.dark-mode #ayudaSinResultados { color: var(--slate-50) !important; }
        body.dark-mode .faq-accordion { background-color: var(--navy-deep) !important; border-color: var(--navy-850) !important; }
        body.dark-mode .faq-summary { background-color: var(--navy-deep) !important; color: var(--slate-50) !important; }
        body.dark-mode .faq-summary:hover { background-color: var(--navy-900) !important; }
        body.dark-mode .faq-content { background-color: var(--navy-900) !important; border-color: var(--navy-850) !important; color: var(--gray-500) !important; }
        body.dark-mode .faq-content b { color: var(--slate-50) !important; }
    `;

    const CONTENIDO = `
     <!-- HEADER GUÍA -->
     <div style="background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%); border-radius: 16px; padding: 28px 30px; margin-bottom: 28px; color: white; position: relative; overflow: hidden;">
      <div style="position:absolute; right:-20px; top:-20px; font-size:120px; opacity:0.06; line-height:1;">📘</div>
      <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; color: rgba(255,255,255,0.5); text-transform: uppercase; margin-bottom: 8px;">DOCUMENTACIÓN OFICIAL</div>
      <h2 style="margin: 0 0 8px; font-size: 26px; font-weight: 900; color: white; letter-spacing: -0.5px;">Guía de Mi Taller Web</h2>
      <p style="margin: 0; font-size: 14px; color: rgba(255,255,255,0.65); line-height: 1.5;">Todo lo que necesitás saber para usar el sistema. Tocá un tema para abrirlo o buscá una palabra.</p>
     </div>

     <!-- BUSCADOR DE LA AYUDA -->
     <div class="ay-buscar">
      <input type="search" id="ayudaBuscar" placeholder="🔎 Buscar en la Ayuda (ej: garantía)" aria-label="Buscar en la Ayuda" autocomplete="off" oninput="buscarEnAyuda()">
      <p id="ayudaSinResultados" role="status" hidden>No encontramos nada con esas palabras. Probá con otra o escribinos por WhatsApp.</p>
     </div>

     <div class="ay-grupo">
      <h3 class="ay-grupo-t">Para empezar</h3>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="empezar inicio menu instalar aplicacion">🚀 Primeros pasos <span>+</span></summary>
        <div class="faq-content">
        <p>Con estos cuatro pasos ya podés trabajar:</p>
        <ol>
        <li><b>Completá los datos de tu taller</b> en <b>👤 Mi Perfil</b>: nombre, logo, dirección, WhatsApp y país. Salen en los tickets y en los mensajes.</li>
        <li><b>Cargá un email de recuperación</b> en <b>⚙️ Configuración</b>. Es lo que te permite entrar si te olvidás la clave.</li>
        <li><b>Cargá tu stock.</b> Si lo tenés en una planilla, usá <b>📥 Importar Excel</b>, en Stock. Para traer también tus clientes: <button type="button" class="btn-importar" onclick="abrirImportador('clientes')" style="margin-top:6px;">📥 Importar clientes desde Excel</button></li>
        <li><b>Registrá tu primera orden</b> en <b>Gestión</b> y tocá 📄 para ver el ticket.</li>
        </ol>
        <h4>Dónde está cada cosa</h4>
        <ul>
        <li><b>En el celular:</b> tocá <b>☰</b> (tres rayas), arriba. Ahí están todas las secciones, Ayuda, Mi Perfil, Configuración, Suscripción, el modo oscuro y Salir.</li>
        <li><b>En la computadora:</b> las secciones están en la barra de arriba.</li>
        <li><b>Modo oscuro:</b> se cambia con 🌙 en la barra de arriba o desde ☰ en el celular. El sistema recuerda tu elección.</li>
        </ul>
        <h4>Instalarlo como app</h4>
        <ul>
        <li><b>Android:</b> abrí el sistema en Chrome y aceptá el cartel para instalarlo, o usá el menú ⋮ de Chrome y elegí agregarlo a la pantalla principal.</li>
        <li><b>iPhone:</b> abrilo en Safari, tocá <b>Compartir</b> y elegí <b>Agregar a inicio</b>.</li>
        </ul>
        </div>
       </details>
      </div>
     </div>
     <div class="ay-grupo">
      <h3 class="ay-grupo-t">El día a día</h3>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="ingresar equipo nueva reparacion camara imagen patron firma firmar rayado golpeado mojado reclamo">📥 Cargar una orden <span>+</span></summary>
        <div class="faq-content">
        <p>En <b>Gestión</b>, completá el formulario y tocá <b>REGISTRAR</b>.</p>
        <ul>
        <li><b>Cliente:</b> al escribir el nombre aparecen los clientes que ya tenés.</li>
        <li><b>WhatsApp:</b> escribilo como lo usás en tu país (el que elegiste en Mi Perfil). Si el cliente es de otro país, ponelo completo con el código, por ejemplo <b>5491145678900</b>.</li>
        <li><b>Desde la agenda:</b> en celulares Android con Chrome, tocá el ícono de la agenda marrón, dentro de la barra del número, y elegí el contacto: se cargan el número y, si está vacío, el nombre. También está en <b>Presupuesto</b>. En iPhone y en la computadora el botón no aparece y el número se escribe a mano.</li>
        <li><b>Equipo, marca y modelo:</b> elegí el equipo y la marca de la lista y escribí el modelo.</li>
        <li><b>IMEI/Serie:</b> es opcional, pero te ayuda a evitar confusiones y reclamos.</li>
        <li><b>Clave/PIN:</b> escribila o dibujá el patrón con el botón de los puntos.</li>
        <li><b>Falla:</b> para anotar varias, separalas con <b>+</b>. Por ejemplo: Pantalla rota + Pin de carga.</li>
        <li><b>Nota interna:</b> solo la ve el taller. No sale en el PDF del cliente.</li>
        <li><b>Precio y seña:</b> cargá lo que dejó el cliente y cómo pagó. El sistema calcula el saldo. Si pagó todo, activá <b>PAGO TOTAL</b>.</li>
        <li><b>Costo de repuesto 🔒:</b> tocá el candado, al lado de PAGO TOTAL. Es privado y se usa para calcular tu ganancia.</li>
        </ul>
        <p>El <b>descuento</b> no se carga acá: se aplica al entregar el equipo.</p>
        <h4>Estado al ingresar y firma del cliente</h4>
        <ul>
        <li><b>Para qué sirve:</b> evita el clásico "eso no estaba roto cuando lo dejé". Las dos cosas son opcionales: podés registrar la orden sin completarlas.</li>
        <li><b>Estado:</b> tocá lo que corresponda (Rayado, Mojado, No enciende…).</li>
        <li><b>Observaciones:</b> escribí al lado de la firma cualquier otro detalle. El cliente las ve en su ticket.</li>
        <li><b>Firma:</b> tocá <b>✍️ Firma cliente</b> y pasale el celular. Ve los datos del equipo y firma con el dedo. En la computadora se firma con el mouse.</li>
        <li><b>Después de firmar,</b> lo firmado no cambia, aunque edites las observaciones. Si te equivocaste, quitá la firma, corregí y pedile que firme de nuevo.</li>
        <li><b>Si no firmó en el momento,</b> abrí la orden con ✏️ y hacelo firmar después.</li>
        <li><b>Dónde se ve:</b> en 🕒 y en el ticket que imprimís. En el link de seguimiento, el cliente ve el estado y las observaciones. La firma aparece solo en el ticket PDF.</li>
        <li><b>Sin internet</b> también funciona: la firma se guarda junto con la orden.</li>
        </ul>
        <h4>Fotos del equipo</h4>
        <ul>
        <li>Sacá fotos al recibirlo, como prueba del estado en que llegó.</li>
        <li><b>Cuántas podés subir:</b> <span id="faq-texto-fotos">Depende del plan: <b>2 fotos</b> con el plan gratis, <b>5</b> con licencia mensual, <b>15</b> con licencia anual. El contador junto al botón de fotos te muestra cuántas llevás en tiempo real.</span></li>
        <li><b>Para verlas:</b> tocá 🖼️ en la orden. En el celular podés agrandarlas con dos dedos.</li>
        <li><b>Se borran</b> cuando la orden tiene más de 45 días. Los datos de la orden quedan.</li>
        <li><b>Si no se sube una foto,</b> revisá internet: las fotos necesitan conexión.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="cobrar reingreso retirar deuda">🔄 Estados y entrega <span>+</span></summary>
        <div class="faq-content">
        <p>Tocá el estado de una orden para cambiarlo.</p>
        <ul>
        <li><b>⏳ Pendiente:</b> el equipo espera diagnóstico o reparación.</li>
        <li><b>📱 En reparación:</b> ya estás trabajando en el equipo.</li>
        <li><b>🔋 Esperando repuesto:</b> falta que llegue una pieza. Con el filtro del mismo nombre ves todos los que están frenados por eso.</li>
        <li><b>✅ Reparado:</b> podés anotar qué hiciste, descontar repuestos del stock y avisarle al cliente por WhatsApp.</li>
        <li><b>❌ No reparado:</b> no se pudo arreglar. También podés avisarle.</li>
        <li><b>📦 Entregado:</b> el cliente se lo llevó. La orden pasa al historial.</li>
        <li><b>🔄 Reingreso (Garantía):</b> el equipo volvió por la misma reparación.</li>
        </ul>
        <h4>Al entregar</h4>
        <ul>
        <li><b>Cobro:</b> si queda saldo, elegí cómo paga y tocá <b>COBRAR Y ENTREGAR</b>.</li>
        <li><b>Descuento:</b> si queda saldo, podés descontar un monto o un porcentaje en esa misma ventana.</li>
        <li><b>Garantía:</b> escribí los días o tocá 30, 60 o 90. Con 0 se entrega sin garantía.</li>
        <li><b>Si no paga en el momento:</b> tocá <b>ENTREGAR SIN COBRAR</b>. La orden queda como "Entregado s/c" y la encontrás en el filtro <b>💰 Pendiente de Cobro</b>. Cuando te pague, tocá <b>💰 COBRAR</b>.</li>
        <li><b>Si la orden no tiene precio:</b> podés ponerlo ahí o entregarla como cortesía.</li>
        </ul>
        <h4>Repuestos del stock</h4>
        <ul>
        <li>Al marcar <b>Reparado</b>, buscá los repuestos que usaste y tocá <b>DESCONTAR</b>. También elegís si se suma a contabilidad el costo, el precio de venta o nada.</li>
        <li>Si la reparación se cancela, pasá la orden a <b>Pendiente</b> o <b>No reparado</b> y los repuestos vuelven solos al stock. También vuelven si un equipo <b>Reparado</b> pasa otra vez a <b>En reparación</b> o <b>Esperando repuesto</b>: al terminar, los elegís de nuevo.</li>
        </ul>
        <h4>Equipos en garantía</h4>
        <ul>
        <li>Buscá la orden en el historial, tocá 🔄 y escribí el motivo. Vuelve a Gestión con el mismo número y conserva todo lo anterior.</li>
        </ul>
        <h4>Equipos olvidados</h4>
        <ul>
        <li>Si hay equipos reparados que nadie retira hace más de 15 días, en Gestión aparece el botón amarillo <b>⚠️ Equipos Olvidados</b>. Desde ahí le avisás a cada cliente por WhatsApp.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="eliminar borrar archivar cliente modificar">🔍 Buscar y editar órdenes <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>Buscar:</b> tocá la lupa 🔍 en Gestión. Busca en las órdenes activas y en el historial. Con ✕ se cierra.</li>
        <li><b>Filtrar:</b> con el botón <b>👀 VER TODO</b> ves todas o solo las que están en <b>⏳ Pendientes</b>, <b>📱 En reparación</b>, <b>🔋 Esperando repuesto</b>, <b>✅ Reparado</b>, <b>❌ No reparado</b>, <b>🔄 Reingreso (Garantía)</b> o <b>💰 Pendiente de Cobro</b>.</li>
        <li><b>Órdenes entregadas:</b> están en <b>🛒 Ventas y Reparaciones → 📁 Reparaciones</b>. Cambiás de mes con las flechas o tocando 📅. Las ves una por renglón o en fichas, con los botones <b>Fichas</b> y <b>Lista</b>. En el celular, tocá el renglón para abrirlo y ver los botones.</li>
        <li><b>Todo lo de un cliente:</b> tocá su nombre en cualquier orden (en el celular, abrí antes el renglón) y ves sus trabajos anteriores. Con <b>+</b> le cargás una orden nueva.</li>
        </ul>
        <h4>Botones de cada orden</h4>
        <ul>
        <li><b>En el celular</b> cada orden es un renglón: tocalo para abrirlo y ver los botones. El estado, el saldo y <b>💰 COBRAR</b> se tocan sin abrirlo.</li>
        <li><b>🕒</b> muestra los cambios de estado, con fecha, hora y notas.</li>
        <li><b>📲 WhatsApp</b> abre el mensaje para el cliente.</li>
        <li><b>🖼️</b> abre las fotos.</li>
        <li><b>📄</b> abre el ticket, la etiqueta y el recibo.</li>
        <li><b>✏️</b> edita la orden. Para cambiar solo el precio, tocá el saldo.</li>
        <li><b>📁</b> manda la orden al historial. En el historial, <b>🔙</b> la trae de vuelta a Gestión.</li>
        <li><b>❌</b> borra la orden y sus fotos para siempre. Antes te pide confirmación.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="imprimir impresora termica comprobante">🖨️ Tickets, etiquetas y QR <span>+</span></summary>
        <div class="faq-content">
        <p>Tocá <b>📄</b> en la orden y elegí qué necesitás.</p>
        <ul>
        <li><b>👁️ Ver/Imprimir PDF:</b> una hoja con dos copias, la del taller y la del cliente.</li>
        <li><b>🏷️ Etiqueta para el equipo:</b> chica, para impresora térmica.</li>
        <li><b>📲 Compartir:</b> manda solo la copia del cliente.</li>
        <li><b>🧾 Generar Recibo:</b> para cuando el cliente paga o retira.</li>
        </ul>
        <h4>Para qué sirve cada QR</h4>
        <ul>
        <li><b>Copia del taller y etiqueta:</b> abre esa orden en el sistema. Tenés que haber ingresado con tu cuenta en ese celular.</li>
        <li><b>Copia del cliente:</b> le muestra cómo va su reparación, sin cuenta ni clave.</li>
        </ul>
        <h4>Etiqueta para impresora térmica</h4>
        <ul>
        <li>Trae el número de orden, el cliente, el equipo, la falla, la fecha y el QR. La clave del equipo no aparece, porque la etiqueta queda a la vista.</li>
        <li><b>La medida</b> se elige en <b>👤 Mi Perfil → 🖨️ Impresión de órdenes</b>. Ahí también elegís si usás hoja A4, etiqueta o las dos.</li>
        <li><b>Al imprimir,</b> elegí tu impresora térmica, el mismo tamaño de papel y escala 100%.</li>
        <li><b>Si tu impresora usa su propia app,</b> tocá <b>🖼️ Enviar imagen</b> y abrí la etiqueta desde esa app.</li>
        </ul>
        <h4>Personalizar el ticket</h4>
        <ul>
        <li>El nombre, el logo, la dirección, el WhatsApp y los términos y condiciones salen de <b>👤 Mi Perfil</b>.</li>
        <li><b>Si no aparece el logo,</b> volvé a cargarlo en JPG o PNG y tocá <b>GUARDAR</b>.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="mensajes link enlace">💬 WhatsApp y seguimiento <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li>Tocá <b>📲 WhatsApp</b> en la orden. Se abre un mensaje ya escrito según el estado, y vos lo enviás.</li>
        <li>El mensaje lleva un <b>link de seguimiento</b>. El cliente ve el estado de su equipo y descarga su ticket, sin cuenta ni clave.</li>
        </ul>
        <h4>Cambiar los mensajes</h4>
        <ul>
        <li>Entrá a <b>👤 Mi Perfil → 💬 Mensajes de WhatsApp</b>, abrí el que quieras, editalo y tocá <b>GUARDAR</b>.</li>
        <li>Las palabras entre llaves se completan solas. Por ejemplo, <b>{cliente}</b> se cambia por el nombre del cliente. En <b>ℹ️ ¿Qué significa cada variable?</b> están todas explicadas.</li>
        <li>Si un dato está vacío, esa línea no aparece en el mensaje.</li>
        <li>No borres <b>{link}</b>: es el enlace que abre el cliente.</li>
        <li><b>👁️ Ver ejemplo</b> te muestra cómo queda y <b>↩ Restaurar original</b> vuelve al texto de fábrica.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="cotizacion cotizar aceptar">📋 Presupuestos <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>Crear:</b> en <b>Presupuesto</b>, tocá <b>+ NUEVO PRESUPUESTO</b>, cargá el cliente, el equipo y los trabajos o repuestos, y guardalo. El total se calcula solo.</li>
        <li><b>Repuestos de tu stock:</b> podés buscarlos ahí mismo para agregarlos.</li>
        <li><b>Descuento y vencimiento:</b> son opcionales. Con 💵 aclarás que el descuento es por pago en efectivo.</li>
        <li><b>Enviarlo:</b> tocá <b>🖨️ PDF</b> y después <b>📲 Enviar por WhatsApp</b>.</li>
        <li><b>Fichas o lista:</b> con los botones de arriba ves los presupuestos en fichas o uno por renglón. En el celular, tocá el renglón para abrirlo y ver los botones.</li>
        </ul>
        <h4>Respuesta del cliente</h4>
        <ul>
        <li>Desde el link, el cliente lo acepta o lo rechaza con un botón. Puede responder una sola vez.</li>
        <li>El estado cambia solo a <b>Aprobado</b> o <b>Rechazado</b>. También podés cambiarlo vos.</li>
        <li>En el celular, un globito verde en ☰ te avisa que hubo respuestas. Para enterarte con la app cerrada, mirá <b>🔔 Avisos en el celular</b>.</li>
        </ul>
        <h4>Pasarlo a orden</h4>
        <ul>
        <li>Cuando está <b>Aprobado</b> aparece <b>▶ CREAR ORDEN</b>, que copia los datos para que no los cargues de nuevo.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="vender carrito venta rapida accesorios">🛒 Ventas de mostrador <span>+</span></summary>
        <div class="faq-content">
        <p>Podés vender desde <b>🛒 VENTA RÁPIDA</b>, en Gestión, o desde <b>Ventas y Reparaciones → 🛒 Vender</b>. Las dos hacen lo mismo.</p>
        <ul>
        <li>En el celular, deslizá el dedo hacia los costados para pasar entre <b>🛒 Vender</b>, <b>🧾 Ventas</b> y <b>📁 Reparaciones</b>.</li>
        <li>Buscá el artículo por nombre o escaneá su código con 📷. Podés agregar varios y cambiar las cantidades.</li>
        <li><b>🏷️ Desc.</b> aplica un descuento y <b>💳 Rec.</b> un recargo, por ejemplo por pago con tarjeta. Se usa uno o el otro.</li>
        <li>Elegí cómo paga y registrá la venta. El stock se descuenta y la venta aparece en Contabilidad.</li>
        <li><b>Recibo:</b> tocá 📄 en <b>Ventas y Reparaciones → 🧾 Ventas</b>.</li>
        <li><b>Anular una venta:</b> tocá 🗑️ en esa misma lista. Los artículos vuelven al stock.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="inventario repuestos articulos productos minimo escaner scanner">📦 Stock <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>Agregar un artículo:</b> tocá <b>➕ AGREGAR ARTÍCULO</b> y cargá nombre, cantidad, costo y precio de venta. El código de barras es opcional.</li>
        <li><b>Importar desde Excel:</b> tocá <b>📥 Importar Excel</b>. Antes de guardar ves qué se va a sumar, y lo que ya tenías no se toca.</li>
        <li><b>Cambiar cantidad o precio:</b> tocá <b>⋮</b> en el artículo y elegí <b>✏️ Editar</b>. Es mejor corregirlo que cargarlo otra vez.</li>
        <li><b>Ver un artículo:</b> tocalo en la lista. Se abre con la foto, los precios y los botones para editarlo.</li>
        <li><b>Poner una foto:</b> tocá el artículo y elegí <b>📷 Cámara</b> o <b>🖼️ Galería</b>. También podés cargarla, cambiarla o quitarla al editarlo. Es opcional, una por artículo, y necesita internet.</li>
        <li><b>Cuántos artículos podés cargar:</b> <span id="faq-texto-articulos-stock"></span></li>
        <li><b>Cuántos artículos pueden tener foto:</b> <span id="faq-texto-fotos-stock"></span></li>
        <li><b>Aviso de poco stock:</b> tocá la 🔔 de arriba para poner una cantidad mínima para todos, o <b>⋮</b> y <b>🔔 Alerta de poco stock</b> para un solo artículo. Lo que falta se ve en rojo.</li>
        <li><b>Ver solo lo que falta:</b> tocá <b>⚠️ Poco stock</b>, arriba de la lista. Tocalo de nuevo para ver todo.</li>
        <li><b>Ordenar la lista:</b> tocá <b>Ordenar</b> y elegí por nombre, cantidad, precio o costo.</li>
        <li><b>Fichas o lista:</b> con los botones de arriba elegís ver los artículos en fichas o uno debajo del otro. Queda guardado en ese equipo.</li>
        <li><b>Borrar un artículo:</b> tocá <b>⋮</b> y elegí <b>🗑️ Borrar</b>.</li>
        <li><b>Si quedó en negativo:</b> corregí la cantidad con <b>⋮</b> y <b>✏️ Editar</b>.</li>
        </ul>
        <h4>Escanear códigos de barras</h4>
        <ul>
        <li>Tocá 📷 en Stock, Venta Rápida o Vender.</li>
        <li><b>Cámara</b> usa la del celular. <b>USB / BT</b> es para un lector conectado por cable o Bluetooth.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="plata dinero ganancias reportes">💰 Contabilidad, gastos y caja <span>+</span></summary>
        <div class="faq-content">
        <p>Arriba ves las tarjetas del día y abajo las del mes. Podés elegir otro mes o un día específico.</p>
        <ul>
        <li><b>💵 Ingresos cobrados:</b> señas, saldos y ventas que ya cobraste.</li>
        <li><b>⏳ Saldos por cobrar:</b> lo que todavía te deben.</li>
        <li><b>📉 Costos de repuestos:</b> lo que gastaste en repuestos para las órdenes.</li>
        <li><b>🧾 Gastos extra:</b> alquiler, luz, insumos y otros gastos que anotás vos.</li>
        <li><b>✅ Ganancia neta:</b> los ingresos menos los repuestos y los gastos extra.</li>
        </ul>
        <h4>Anotar un gasto</h4>
        <ul>
        <li>Tocá <b>🧾 ANOTAR GASTO</b> y cargá qué fue, el monto, la fecha y cómo lo pagaste. Si te equivocás, lo borrás desde el detalle de movimientos.</li>
        </ul>
        <h4>Caja del día</h4>
        <ul>
        <li>Se abre con <b>🏦 CAJA</b> en Gestión o <b>🏦 CAJA DEL DÍA</b> en Contabilidad.</li>
        <li><b>Al empezar:</b> cargá con cuánto efectivo abrís.</li>
        <li><b>Al terminar:</b> contá el efectivo, cargalo y tocá <b>🔒 CERRAR CAJA</b>. Te dice si coincide, si sobra o si falta.</li>
        <li><b>Si te equivocaste,</b> tocá <b>🔓 REABRIR CAJA</b>.</li>
        <li><b>Repuestos pagados con plata del cajón:</b> tildá <b>Descontar del efectivo los repuestos del día</b>.</li>
        <li>Más abajo están las cajas de los últimos 10 días.</li>
        </ul>
        <h4>Detalle de movimientos</h4>
        <ul>
        <li>En el celular están agrupados por día, con el total que entró cada día. <b>Ver más</b> trae los anteriores.</li>
        <li>Tocá un movimiento para ver el equipo, la forma de pago y la ganancia. Ahí también se anula o se borra.</li>
        <li>En la computadora es una tabla: tocá el título de una columna para ordenarla.</li>
        </ul>
        <h4>Señas y Excel</h4>
        <ul>
        <li>La seña y el saldo se registran por separado, cada uno con su fecha y su forma de pago.</li>
        <li><b>📊 DESCARGAR EXCEL</b> baja los movimientos del mes o del día elegido, con los gastos incluidos.</li>
        </ul>
        </div>
       </details>
      </div>
     </div>
     <div class="ay-grupo">
      <h3 class="ay-grupo-t">Tu cuenta y la app</h3>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="logo moneda datos del taller ajustes">👤 Mi Perfil y Configuración <span>+</span></summary>
        <div class="faq-content">
        <h4>👤 Mi Perfil: lo que ve el cliente</h4>
        <ul>
        <li><b>Datos del taller:</b> logo, nombre, descripción, dirección del local, WhatsApp y país. La dirección sale en los PDF. El país define la moneda, las fechas y los números de WhatsApp.</li>
        <li><b>Documentos:</b> los términos y condiciones que salen en los PDF. Con el plan gratis, al pie puede aparecer "Hecho con Mi Taller Web". En los planes pagos no sale.</li>
        <li><b>Impresión de órdenes:</b> hoja A4, etiqueta o las dos.</li>
        <li><b>Facturación ARCA:</b> solo en Argentina, para hacer facturas oficiales.</li>
        <li><b>Mensajes de WhatsApp:</b> los textos que mandás a tus clientes.</li>
        </ul>
        <h4>⚙️ Configuración: tu cuenta</h4>
        <ul>
        <li><b>Cuenta y seguridad:</b> email de recuperación y nueva clave.</li>
        <li><b>Cerrar sesión</b> en este dispositivo.</li>
        <li><b>Eliminar mi cuenta:</b> borra todo tu taller para siempre. No se puede deshacer.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="arca afip factura facturar electronica cae cuit certificado monotributo punto de venta nota de credito anular">🧾 Factura ARCA (solo Argentina) <span>+</span></summary>
        <div class="faq-content">
        <p>Hacé la factura oficial desde la orden, con tu CUIT. Por ahora es solo para <b>monotributistas</b> (factura C).</p>
        <h4>Prepararla, una sola vez</h4>
        <ul>
        <li>Entrá a <b>👤 Mi Perfil</b> &gt; <b>🧾 Facturación ARCA</b>, cargá tu certificado y completá tus datos.</li>
        <li><a href="guia-arca.html" target="_blank" rel="noopener"><b>📖 Abrí la guía paso a paso</b></a>. También se la podés pasar a tu contador.</li>
        </ul>
        <h4>Hacer una factura</h4>
        <ul>
        <li>En la orden, tocá el botón del ticket PDF y después <b>🧾 Factura ARCA</b>.</li>
        <li>Revisá el importe. El DNI del cliente es opcional si es consumidor final y la factura es de menos de $10.000.000.</li>
        <li><b>Cuántas podés hacer:</b> <span id="faq-texto-facturas">Depende del plan. Con el plan gratis, hasta 3 por mes. Con licencia mensual, hasta 30 por mes. Con licencia anual, sin límite. Las anuladas no cuentan.</span></li>
        <li><b>Si te equivocaste:</b> una factura no se borra. Tocá <b>Anular esta factura</b> y se hace la nota de crédito.</li>
        <li><b>Si se cortó internet:</b> esperá dos minutos y tocá de nuevo. No se duplica.</li>
        </ul>
        <h4>Dejar de usarla</h4>
        <ul>
        <li><b>Desactivar:</b> en <b>👤 Mi Perfil</b>. Se esconde el botón y tus datos quedan guardados por si volvés.</li>
        <li><b>Quitar mi CUIT:</b> tocá <b>ABRIR</b> y bajá hasta el final. Se borran tu CUIT, tu certificado y tus datos. Las facturas que ya hiciste siguen valiendo en ARCA.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="licencia plan precio vencida pago mercadopago">💳 Suscripción: pagar y renovar <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>Ver tu plan:</b> entrá a <b>💳 Suscripción</b>. Ahí ves el estado, el vencimiento y los días que te quedan.</li>
        <li><b>Plan gratis:</b> no vence.</li>
        <li><b>Órdenes que podés cargar:</b> <span id="faq-texto-ordenes">todas las que quieras, en cualquier plan.</span></li>
        <li><b>Pagar o renovar:</b> elegí Mensual o Anual y pagá con <b>Mercado Pago</b> (Argentina) o <b>PayPal</b> (otros países). La licencia se activa sola, sin mandar comprobante.</li>
        <li><b>Si se vence:</b> seguís con el plan gratis y sus límites. Tus datos no se pierden. Cuando renovás, recuperás los límites del plan pago.</li>
        <li><b>Si pagaste y no se activó:</b> escribinos con el botón de WhatsApp que está al final de esta Ayuda.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="contraseña password entrar iniciar sesion">🔐 Clave, acceso y dispositivos <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>Me olvidé la clave:</b> en la pantalla de ingreso tocá <b>🔑 Olvidé mi clave</b> y poné tu WhatsApp. Te llega un enlace al email de recuperación. Revisá también el correo no deseado. Si nunca cargaste un email, escribinos.</li>
        <li><b>Cambiar la clave:</b> en <b>⚙️ Configuración</b>, escribí la nueva y tocá <b>GUARDAR CAMBIOS</b>.</li>
        <li><b>Usarlo en varios dispositivos:</b> <span id="faq-texto-dispositivos">Depende del plan: con el plan gratis o el mensual, <b>1 dispositivo</b> a la vez. Con licencia anual, <b>hasta 3</b>. Si te conectás en uno de más, se cierra automáticamente la sesión más vieja (no la que recién abriste) para hacerle lugar.</span></li>
        </ul>
        <h4>Me aparece "Acceso Denegado"</h4>
        <ul>
        <li><b>Entraron con tu cuenta en otro dispositivo:</b> se cerró la sesión en este. Volvé a ingresar.</li>
        <li><b>La licencia está suspendida:</b> escribinos.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="notificaciones">🔔 Avisos en el celular <span>+</span></summary>
        <div class="faq-content">
        <p>Te avisan cuando un cliente acepta o rechaza un presupuesto, aunque tengas la app cerrada.</p>
        <ul>
        <li><b>Activarlos:</b> en <b>Presupuesto</b> tocá <b>🔔 Activar avisos</b> y después <b>Permitir</b>. Cuando queda listo, el botón desaparece.</li>
        <li>Se activan por separado en cada celular o computadora.</li>
        </ul>
        <h4>En Android</h4>
        <ul>
        <li>Para que lleguen siempre, entrá a <b>Ajustes → Aplicaciones → Chrome → Batería</b> y elegí <b>Sin restricciones</b>.</li>
        <li>Samsung, Xiaomi y Motorola suelen tener otro ahorro de batería aparte. Sacá a Chrome de ahí también.</li>
        </ul>
        <h4>En iPhone</h4>
        <ul>
        <li>Necesitás <b>iOS 16.4 o más nuevo</b>. Abrí el sistema en Safari, tocá <b>Compartir → Agregar a inicio</b> y entrá desde ese ícono. Recién ahí activá los avisos.</li>
        </ul>
        <h4>Si no llegan</h4>
        <ul>
        <li>Revisá que las notificaciones estén permitidas en los ajustes del celular y que no esté activado <b>No molestar</b>.</li>
        <li>Si usás VPN, bloqueador de anuncios o DNS privado, desactivalo un momento y probá de nuevo.</li>
        <li>Si en Presupuesto aparece <b>🔔 Re-registrar avisos</b>, tocalo.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="offline conexion wifi señal">📡 Uso sin internet <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li>Si se corta internet mientras trabajás, podés seguir: cargar y editar órdenes, cambiar estados, entregar, vender, y cargar stock, presupuestos y gastos.</li>
        <li>Un cartel naranja te dice cuántos cambios faltan subir, por ejemplo <b>💾 2 cambios guardados en este equipo</b>. Se suben solos cuando vuelve la conexión.</li>
        <li>Si cerrás la app antes, no se pierden: se suben cuando volvés a entrar con internet <b>desde ese mismo dispositivo y navegador</b>. No borres los datos del navegador hasta entonces.</li>
        </ul>
        <h4>Lo que sí necesita internet</h4>
        <ul>
        <li>Abrir la app, guardar fotos, importar desde Excel y ver Contabilidad si todavía no la habías abierto.</li>
        </ul>
        <h4>Si trabajan varios a la vez</h4>
        <ul>
        <li>Si otra persona entregó o borró la misma orden, tu cambio no se aplica y el sistema te avisa.</li>
        <li>Dos equipos sin internet pueden usar el mismo número de orden. Revisalo cuando vuelva la conexión.</li>
        </ul>
        </div>
       </details>
      </div>
      <div class="faq-accordion">
       <details>
        <summary class="faq-summary" data-claves="backup respaldo copia lento">⚙️ Datos, lentitud y atajos <span>+</span></summary>
        <div class="faq-content">
        <ul>
        <li><b>¿Mis datos están guardados?</b> Sí, en los servidores de Google. No tenés que hacer copias.</li>
        <li><b>¿Dónde puedo usarlo?</b> En Android, iPhone, tablet o computadora, desde el navegador.</li>
        <li><b>Si anda lento,</b> cerrá otras pestañas y probá con otra conexión.</li>
        </ul>
        <h4>Atajos de teclado en la computadora</h4>
        <ul>
        <li><b>Alt + 1</b> Gestión, <b>Alt + 2</b> Ventas, <b>Alt + 3</b> Presupuesto, <b>Alt + 4</b> Contabilidad, <b>Alt + 5</b> Stock.</li>
        <li>Las flechas <b>← →</b> cambian de sección si no estás escribiendo.</li>
        <li><b>Enter</b> pasa al campo siguiente en los formularios.</li>
        </ul>
        </div>
       </details>
      </div>
     </div>

     <!-- CONTACTO -->
     <div class="ay-contacto">
      <b>¿No encontraste lo que buscabas?</b>
      <a href="https://wa.me/5491135654094?text=Hola!%20Tengo%20una%20duda%20con%20Mi%20Taller%20Web" target="_blank" rel="noopener" class="wa-soporte-link">💬 Escribinos por WhatsApp</a>
     </div>
    `;

    // Buscador de la Ayuda: deja a la vista solo los renglones que tienen todas las
    // palabras (en el renglón, su subtítulo o el tema) y abre esos temas.
    function buscarEnAyuda() {
        const limpiar = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const texto = limpiar(document.getElementById('ayudaBuscar').value).trim();
        const palabras = texto.length > 1 ? texto.split(/\s+/) : [];
        const tiene = t => palabras.every(w => t.includes(w));
        let total = 0;
        document.querySelectorAll('#page-ayuda .ay-grupo').forEach(grupo => {
            let enGrupo = 0;
            grupo.querySelectorAll('.faq-accordion').forEach(tema => {
                const titulo = limpiar(tema.querySelector('summary').textContent + ' ' + tema.querySelector('summary').dataset.claves);
                const todo = tiene(titulo);
                let sub = null, subTexto = '', hay = 0;
                [...tema.querySelector('.faq-content').children].forEach(el => {
                    if (el.tagName === 'H4') { sub = el; subTexto = limpiar(el.textContent); el.hidden = !todo; return; }
                    const lista = el.tagName === 'UL' || el.tagName === 'OL';
                    let vistos = 0;
                    (lista ? [...el.children] : [el]).forEach(r => {
                        const va = todo || tiene(titulo + ' ' + subTexto + ' ' + limpiar(r.textContent));
                        r.hidden = !va;
                        if (va) vistos++;
                    });
                    el.hidden = !vistos;
                    if (vistos && sub) sub.hidden = false;
                    hay += vistos;
                });
                tema.hidden = !hay;
                tema.querySelector('details').open = palabras.length > 0 && hay > 0;
                enGrupo += hay;
            });
            grupo.hidden = !enGrupo;
            total += enGrupo;
        });
        document.getElementById('ayudaSinResultados').hidden = total > 0;
    }

    // Textos que dependen de los límites de cada plan (los cambia el admin en Licencias).
    window._ayudaActualizar = function () {
        const { dispositivos: disp, fotos } = window.LIMITES;
        const plural = (n, s, p) => n === 1 ? s : p;
        const faqDisp = document.getElementById('faq-texto-dispositivos');
        if (faqDisp) faqDisp.innerHTML = `Depende del plan: con el plan gratis, ${disp.prueba} ${plural(disp.prueba, 'dispositivo', 'dispositivos')} a la vez. Con licencia mensual, ${disp.mensual}. Con licencia anual, hasta ${disp.anual}. Si te conectás en uno de más, se cierra automáticamente la sesión más vieja (no la que recién abriste) para hacerle lugar.`;
        const faqOrd = document.getElementById('faq-texto-ordenes'), ords = window.LIMITES.ordenes;
        const cuantas = (p) => ords[p] < 0 ? 'sin límite' : `hasta ${ords[p]} ${plural(ords[p], 'nueva', 'nuevas')} por mes`;
        if (faqOrd) faqOrd.textContent = ['prueba', 'mensual', 'anual'].every(p => ords[p] < 0) ? 'todas las que quieras, en cualquier plan.'
            : `con el plan gratis, ${cuantas('prueba')}. Con el mensual, ${cuantas('mensual')}. Con el anual, ${cuantas('anual')}. Las ventas de mostrador no cuentan.`;
        const faqFotos = document.getElementById('faq-texto-fotos');
        if (faqFotos) faqFotos.innerHTML = `Depende del plan: <b>${fotos.prueba} ${plural(fotos.prueba, 'foto', 'fotos')}</b> con el plan gratis, <b>${fotos.mensual}</b> con licencia mensual, <b>${fotos.anual}</b> con licencia anual. El contador junto al botón de fotos te muestra cuántas llevás en tiempo real.`;
        const faqStock = document.getElementById('faq-texto-fotos-stock'), fs = window.LIMITES.fotosStock;
        if (faqStock) faqStock.innerHTML = `Depende del plan: <b>${fs.prueba}</b> con el plan gratis, <b>${fs.mensual}</b> con licencia mensual, <b>${fs.anual}</b> con licencia anual. Si llegás al límite, los artículos nuevos van sin foto y no perdés las que ya tenías.`;
        const faqArt = document.getElementById('faq-texto-articulos-stock'), art = window.LIMITES.articulosStock;
        const tope = (n) => n < 0 ? 'sin límite' : 'hasta ' + n;
        if (faqArt) faqArt.textContent = art.prueba < 0 && art.mensual < 0 && art.anual < 0 ? 'Todos los que quieras.'
            : `Depende del plan. Con el plan gratis, ${tope(art.prueba)}. Con licencia mensual, ${tope(art.mensual)}. Con licencia anual, ${tope(art.anual)}. Si llegás al límite, los que ya tenés los podés seguir usando y editando.`;
        const faqFact = document.getElementById('faq-texto-facturas');
        if (faqFact) faqFact.textContent = `Depende del plan. Con el plan gratis, ${_textoFacturas('prueba')}. Con licencia mensual, ${_textoFacturas('mensual')}. Con licencia anual, ${_textoFacturas('anual')}. Las anuladas no cuentan.`;
    };

    window.buscarEnAyuda = buscarEnAyuda;
    window._pintarAyuda = function (pagina) {
        const estilos = document.createElement('style');
        estilos.textContent = ESTILOS;
        document.head.appendChild(estilos);
        pagina.innerHTML = CONTENIDO;
        window._ayudaActualizar();
        if (window.WA_SOPORTE) {
            const a = pagina.querySelector('.wa-soporte-link');
            a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + window.WA_SOPORTE);
        }
    };
})();
