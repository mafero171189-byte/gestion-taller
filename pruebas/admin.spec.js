const { test, expect } = require('./base');

test.use({ aparte: true });
const ir = (page, seccion) => page.evaluate((s) => showPage(s), seccion);
const filaTaller = (page, taller) => page.locator('#userTableBody tr', { hasText: taller.wa });
// En el celular los botones aparecen al abrir el renglón.
async function abrirTaller(page, taller) {
  const fila = filaTaller(page, taller);
  await expect(fila).toBeVisible();
  if (page.viewportSize().width < 800 && !(await fila.getAttribute('class') || '').includes('abierta')) await fila.locator('.lic-wa').click();
  await expect(fila.getByTitle('Borrar')).toBeVisible();
}

test('Licencias: lista los talleres, cambia el plan y suspende', async ({ page, taller }) => {
  await taller.datos('solicitudes_reset/' + taller.wa, 'PUT', { estado: 'pendiente', fecha: 'hoy' });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  await expect(filaTaller(page, taller)).toContainText('PERMANENTE · Anual');
  await expect(page.locator('#resetRequestsPanel')).toContainText(taller.wa);

  await abrirTaller(page, taller);
  await filaTaller(page, taller).getByTitle('Gestionar Licencia').click();
  await page.click('#btnPlanMensual');
  await page.locator('#licenciaModal').getByRole('button', { name: /guardar/i }).click();
  await expect(filaTaller(page, taller)).toContainText('PERMANENTE · Mensual');

  await filaTaller(page, taller).getByTitle('Dispositivos').click();
  await page.locator('#dispositivosModal').getByRole('button', { name: '+1' }).click();
  await expect.poll(() => taller.datos(`usuarios_registrados/${taller.wa}/dispositivosExtra`)).toBe(1);
  await page.evaluate(() => cerrarDispositivosModal());

  await filaTaller(page, taller).getByTitle('Suspender').click();
  await page.click('#confirmSuspendBtn');
  await expect(filaTaller(page, taller)).toContainText('SUSPENDIDA');
  await filaTaller(page, taller).getByTitle('Reactivar').click();
  await expect(filaTaller(page, taller)).toContainText('PERMANENTE');
});

test('Licencias: en el celular son renglones que se abren, sin deslizar al costado', async ({ page, taller }) => {
  const dia = 864e5, otro = (wa, datos) => taller.datos('usuarios_registrados/' + wa, 'PUT', { whatsapp: wa, estado: 'activo', ...datos });
  await otro('5491100002468', { tipoLicencia: 'permanente', fechaExpiracion: Date.now() - 3 * dia, fechaAlta: '20/9/2026, 10:00' });
  await otro('5491100001234', { tipoLicencia: 'prueba', fechaExpiracion: Date.now() + 5 * dia, fechaAlta: '12/12/2026, 10:00', authEmail: 'un.taller.con.nombre.largo@ejemplo.com' });
  await otro('5491100003141', { estado: 'suspendido', tipoLicencia: 'permanente', fechaExpiracion: Date.now() + 37 * dia, fechaAlta: '5/7/2026, 10:00' });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  const filas = page.locator('#userTableBody tr');
  await expect(filas).toHaveCount(4);
  const celular = page.viewportSize().width < 800;
  await expect(page.locator('#licBarra')).toBeVisible({ visible: celular });
  await expect(page.locator('#licTabla thead')).toBeVisible({ visible: !celular });
  if (!celular) {
    await expect(filas.first().getByTitle('Borrar')).toBeVisible();
    await expect(page.locator('#userTableBody .solo-cel:visible, #userTableBody .fila-mas:visible')).toHaveCount(0);
    return;
  }

  await expect(page.locator('#licCuantos')).toHaveText('4 talleres');
  await expect(filas.first()).toContainText('5491100002468');   // la vencida, arriba
  await expect(page.locator('#userTableBody .lic-btns:visible')).toHaveCount(0);
  const prueba = filas.filter({ hasText: '5491100001234' });
  await prueba.click();
  await expect(prueba.getByTitle('Dispositivos')).toBeVisible();
  await expect(prueba.getByText('un.taller.con.nombre.largo@ejemplo.com')).toBeVisible();
  expect(await page.locator('#licTabla').evaluate((t) => t.scrollWidth - t.clientWidth)).toBe(0);

  // Abrir otro cierra el anterior, y sigue abierto cuando llega un cambio de la base.
  await filas.first().click();
  await expect(page.locator('#userTableBody .lic-btns:visible')).toHaveCount(1);
  await taller.datos('usuarios_registrados/5491100001234/ultimoIngreso', 'PUT', Date.now());
  await expect(prueba).toContainText('hace');
  await expect(filas.first().getByTitle('Borrar')).toBeVisible();
  await filas.first().locator('.fila-mas').click();
  await expect(page.locator('#userTableBody .lic-btns:visible')).toHaveCount(0);

  await page.selectOption('#licOrdenar', 'alta');
  await expect(filas.first()).toContainText('5491100001234');
  await page.selectOption('#licOrdenar', 'licencia');
  await expect(filas.last()).toContainText('5491100003141');
});

test('Licencias: borrar un taller se lleva todos sus datos', async ({ page, taller }) => {
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', { nombre: 'Funda' });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  await abrirTaller(page, taller);
  await filaTaller(page, taller).getByTitle('Borrar').click();
  await page.click('#confirmDeleteLicenseBtn');
  await expect(filaTaller(page, taller)).toHaveCount(0);
  expect(await taller.datos('usuarios_registrados/' + taller.wa)).toBeNull();
  expect(await taller.datos('stock_usuarios/' + taller.wa)).toBeNull();
});

test('Licencias: planes y precios muestran lo guardado y guardan los cambios', async ({ page, taller }) => {
  await taller.datos('configuracion', 'PATCH', {
    limites: { dispositivos: { prueba: 1, mensual: 2, anual: 4 }, fotos: { prueba: 2, mensual: 6, anual: 16 }, facturas: { prueba: 3, mensual: 31, anual: -1 } },
    sistema: { planesVisibles: { anual: false } },
    mp_precio: 15000, paypal_precio: 10, mp_precio_anual: 150000, paypal_precio_anual: 100,
  });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  await page.click('#licTab-planes');
  await expect(page.locator('#inputDispMensual')).toHaveValue('2');
  await expect(page.locator('#inputFactMensual')).toHaveValue('31');
  await expect(page.locator('#inputFactAnual')).toHaveValue('');
  await expect(page.locator('#inputOrdenesPrueba')).toHaveValue('');
  await expect(page.locator('#chkPlanVisibleAnual')).not.toBeChecked();
  await page.fill('#inputFotosMensual', '7');
  // Sin nada guardado, fotos de stock muestra los valores de fábrica.
  await expect(page.locator('#inputFotosStockPrueba')).toHaveValue('20');
  await expect(page.locator('#inputFotosStockAnual')).toHaveValue('500');
  await page.fill('#inputFotosStockMensual', '150');
  // Productos en stock: vacío es sin límite.
  await expect(page.locator('#inputArtStockPrueba')).toHaveValue('');
  await page.fill('#inputArtStockPrueba', '50');
  await page.click('#btnGuardarLimites');
  await expect.poll(() => taller.datos('configuracion/limites/fotos/mensual')).toBe(7);
  expect(await taller.datos('configuracion/limites/fotosStock')).toEqual({ prueba: 20, mensual: 150, anual: 500 });
  expect(await taller.datos('configuracion/limites/articulosStock')).toEqual({ prueba: 50, mensual: -1, anual: -1 });
  expect(await taller.datos('configuracion/limites/ordenes')).toEqual({ prueba: -1, mensual: -1, anual: -1 });
  await page.fill('#inputOrdenesPrueba', '20');
  await page.click('#btnGuardarLimites');
  await expect.poll(() => taller.datos('configuracion/limites/ordenes/prueba')).toBe(20);
  // Cada plan tiene su tope, y vaciar el campo lo deja otra vez sin límite.
  await page.fill('#inputOrdenesPrueba', '');
  await page.fill('#inputOrdenesMensual', '100');
  await page.fill('#inputOrdenesAnual', '300');
  await page.click('#btnGuardarLimites');
  await expect.poll(() => taller.datos('configuracion/limites/ordenes')).toEqual({ prueba: -1, mensual: 100, anual: 300 });

  // La marca en los PDF se guarda al instante y no se pierde al guardar los límites.
  await expect(page.locator('#chkMarcaPDF')).toBeChecked();
  await page.uncheck('#chkMarcaPDF');
  await expect.poll(() => taller.datos('configuracion/limites/marcaPDF')).toBe(false);
  await page.click('#btnGuardarLimites');
  await expect(page.locator('#btnGuardarLimites')).toContainText('Guardado');
  expect(await taller.datos('configuracion/limites/marcaPDF')).toBe(false);
  await expect(page.locator('#chkMarcaPDF')).not.toBeChecked();

  await page.click('#licTab-precios');
  await expect(page.locator('#inputPrecioMP')).toHaveValue('15.000');
  await expect(page.locator('#sugerenciaAnual')).toContainText('30.000');
  await page.fill('#inputPrecioMP', '16000');
  await expect(page.locator('#preciosSinGuardar')).toBeVisible();
  await page.click('#btnGuardarPrecios');
  await expect.poll(() => taller.datos('configuracion/mp_precio')).toBe(16000);
  await expect(page.locator('#global-loader')).toBeHidden();
});

test('Mantenimiento: aviso, soporte, errores y bloqueo total', async ({ page, taller }) => {
  await taller.datos('configuracion/sistema', 'PUT', { soporteWhatsapp: '5491100000000' });
  await taller.datos('error_logs/' + taller.wa + '/e1', 'PUT', { mensaje: 'error inventado', ts: Date.now(), fecha: 'hoy' });
  await taller.ingresarAdmin();
  await ir(page, 'mantenimiento');
  await expect(page.locator('#inputWhatsappSoporte')).toHaveValue('5491100000000');
  await page.click('#mantTab-seguridad');
  await page.locator('button[onclick="cargarErrorLogs()"]').click();
  await expect(page.locator('#errorLogsContenido')).toContainText('error inventado');
  await page.click('#mantTab-copias');
  await expect(page.locator('#btnBackupLigero')).toBeVisible();
  await expect(page.locator('label[for="inputRestoreBackup"]')).toBeVisible();
  await page.click('#mantTab-general');
  await page.fill('#inputWhatsappSoporte', '5491122222222');
  await page.click('#btnGuardarWhatsappSoporte');
  await expect.poll(() => taller.datos('configuracion/sistema/soporteWhatsapp')).toBe('5491122222222');

  page.on('dialog', (d) => d.accept());
  await page.fill('#inputMensajeGlobal', 'Aviso inventado');
  await page.locator('#inputMensajeGlobal ~ button').click();
  await expect(page.locator('#global-announcement-text')).toHaveText('Aviso inventado');

  await expect(page.locator('#btnToggleBloqueo')).toHaveText('ACTIVAR BLOQUEO TOTAL');
  await page.click('#btnToggleBloqueo');
  await page.locator('#modalConfirmarBloqueo').getByRole('button', { name: /^activar/i }).click();
  await expect(page.locator('#btnToggleBloqueo')).toHaveText('DESACTIVAR BLOQUEO TOTAL');
  expect(await taller.datos('configuracion/sistema/bloqueoTotal')).toBe(true);
  await page.click('#btnToggleBloqueo');
  await expect(page.locator('#btnToggleBloqueo')).toHaveText('ACTIVAR BLOQUEO TOTAL');
});

test('Mantenimiento: restaurar pide dos confirmaciones y cancelar no toca nada', async ({ page, taller }) => {
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', { nombre: 'Original', cantidad: 5 });
  await taller.ingresarAdmin();
  await ir(page, 'mantenimiento');
  await page.click('#mantTab-copias');
  const avisos = [];
  let aceptar = 0;
  page.on('dialog', (d) => { avisos.push(d.message()); return aceptar-- > 0 ? d.accept() : d.dismiss(); });
  const copia = { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ stock_usuarios: { [taller.wa]: { art1: { nombre: 'De la copia', cantidad: 1 } } } })) };
  await page.setInputFiles('#inputRestoreBackup', copia);
  await expect.poll(() => avisos.length).toBe(1);
  aceptar = 1;
  await page.setInputFiles('#inputRestoreBackup', copia);
  await expect.poll(() => avisos.length).toBe(3);
  expect(avisos[2]).toContain('ÚLTIMA CONFIRMACIÓN');
  await page.waitForTimeout(500);
  expect(await taller.datos(`stock_usuarios/${taller.wa}/art1/nombre`)).toBe('Original');
});

test('Programas extras: muestra los del sitio y crea uno nuevo', async ({ page, taller }) => {
  await taller.ingresarAdmin();
  await ir(page, 'extras');
  await expect(page.locator('#listaProgramasExtras .pex-card').first()).toBeVisible();
  const antes = await page.locator('#listaProgramasExtras .pex-card').count();
  await page.getByRole('button', { name: /nuevo programa|agregar programa/i }).click();
  await expect(page.locator('#listaProgramasExtras .pex-card')).toHaveCount(antes + 1);
  await page.fill('#inputAliasArsExtras', 'alias.inventado');
  await page.click('#btnGuardarAliasExtras');
  await expect.poll(() => taller.datos('configuracion/sistema/extrasAlias/ars')).toBe('alias.inventado');
});

test('Extras: los pesos salen del dólar en automático, y a mano no se mueven', async ({ page, taller }) => {
  let dolar = 1500;
  await page.route('**/dolar?casa=*', (r) => (dolar ? r.fulfill({ json: { casa: new URL(r.request().url()).searchParams.get('casa'), valor: dolar, fecha: new Date().toISOString() } }) : r.fulfill({ status: 502, json: { error: 'x' } })));
  const PRECIOS = 'configuracion/sistema/extrasPrecios', precios = (id) => taller.datos(PRECIOS + '/' + id);
  await taller.datos('extras_catalogo', 'PUT', { uno: { nombre: 'Primero-X', creado: 1 }, dos: { nombre: 'Segundo-X', creado: 2 } });
  await taller.datos(PRECIOS, 'PUT', { uno: { ars: '15000', usd: '10' }, dos: { usdMensual: '3,5', arsAnual: '40000' } });
  await taller.ingresarAdmin();
  const abrir = async () => {
    await ir(page, 'extras');
    await expect(page.locator('.pex-card', { hasText: 'Primero-X' })).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('.pex-card').forEach((c) => { c.open = /-X/.test(c.querySelector('summary').textContent); }));
  };
  const alDia = () => page.evaluate(() => exPreciosAlDia());
  const uno = page.locator('.pex-card', { hasText: 'Primero-X' }), dos = page.locator('.pex-card', { hasText: 'Segundo-X' });
  const usd = uno.locator('[data-f="usd"]'), estado = page.locator('#exDolarEstado');
  const guardar = (c) => c.getByRole('button', { name: /guardar programa/i }).click();
  await abrir();

  // Al publicar queda a mano, con los precios de siempre.
  await expect(uno.locator('[data-f="ars"]')).toHaveValue('15.000');
  await expect(page.locator('#btnGuardarModoExtras')).toBeHidden();

  // Elegir Automático muestra la cuenta y no guarda nada hasta tocar el botón.
  await page.click('#exModo-auto');
  await usd.fill('12');
  await expect(uno.locator('[data-per="Unico"] .precio-res')).toContainText('AR$ 18.000');
  await expect(uno.locator('[data-f="ars"]')).toBeHidden();
  expect(await precios('uno')).toEqual({ ars: '15000', usd: '10' });
  await guardar(uno);
  await expect.poll(() => precios('uno')).toEqual({ ars: '18.000', usd: '12' });
  // El otro programa también queda al día; lo cargado solo en pesos no se toca.
  expect(await precios('dos')).toEqual({ usdMensual: '3,5', arsMensual: '5.300', arsAnual: '40000' });
  expect(await taller.datos('configuracion/admin/extras_dolar')).toMatchObject({ auto: true, casa: 'oficial', valor: 1500 });
  await expect(page.locator('#btnGuardarModoExtras')).toBeHidden();

  // Sube un poco: se actualiza solo, sin borrar lo que se está escribiendo.
  dolar = 1600;
  await uno.locator('[data-f="resumen"]').fill('escribiendo');
  await alDia();
  expect((await precios('uno')).ars).toBe('19.200');
  await expect(uno.locator('[data-f="resumen"]')).toHaveValue('escribiendo');

  // Sin cotización quedan los últimos precios; se puede guardar otro dato, pero no otro precio.
  dolar = 0;
  await alDia();
  await expect(estado).toContainText('quedan como están');
  await guardar(uno);
  await expect.poll(() => taller.datos('extras_catalogo/uno/resumen')).toBe('escribiendo');
  expect(await precios('uno')).toEqual({ ars: '19.200', usd: '12' });
  await usd.fill('20');
  await guardar(uno);
  await expect(uno.getByRole('button', { name: /guardar programa/i })).toBeEnabled();
  expect(await precios('uno')).toEqual({ ars: '19.200', usd: '12' });

  // Un salto grande espera el visto bueno.
  dolar = 3000;
  await alDia();
  await expect(estado).toContainText('cambió mucho');
  expect((await precios('uno')).ars).toBe('19.200');
  await page.click('#btnGuardarModoExtras');
  await expect.poll(async () => (await precios('uno')).ars).toBe('36.000');

  // Cada programa guarda su propio precio y no cambia el del otro.
  await dos.locator('[data-f="usd"]').fill('7');
  await guardar(dos);
  await expect.poll(async () => (await precios('dos')).ars).toBe('21.000');
  expect(await precios('uno')).toEqual({ ars: '36.000', usd: '12' });
  await dos.locator('[data-f="usd"]').fill('');

  // Vaciar los dólares saca el precio.
  await dos.locator('[data-f="usdMensual"]').fill('');
  await guardar(dos);
  await expect.poll(() => precios('dos')).toEqual({ arsAnual: '40000' });

  // A mano no se mueve más.
  await page.click('#exModo-mano');
  await uno.locator('[data-f="ars"]').fill('25000');
  await guardar(uno);
  await expect.poll(async () => (await precios('uno')).ars).toBe('25.000');
  dolar = 3100;
  await alDia();
  expect((await precios('uno')).ars).toBe('25.000');
  expect((await taller.datos('configuracion/admin/extras_dolar')).auto).toBe(false);
});

test('un taller nunca baja el panel de admin ni puede abrirlo', async ({ page, taller }) => {
  const bajados = [];
  page.on('request', (r) => bajados.push(new URL(r.url()).pathname));
  await taller.ingresar();
  await ir(page, 'usuarios');
  await expect(page.locator('#page-usuarios')).toBeHidden();
  await expect.poll(() => bajados, { timeout: 15000 }).toContain('/stock.js');
  expect(bajados).not.toContain('/admin.js');
});

test('si falla el archivo del panel, el admin sigue cargando órdenes y se arregla al volver a entrar', async ({ page, taller }) => {
  let cortado = true;
  await page.route('**/admin.js', (r) => (cortado ? r.abort() : r.fallback()));
  await taller.datos('configuracion/sistema', 'PUT', { diasPrueba: 12 });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  await expect(page.locator('#page-usuarios')).toContainText('No se pudo abrir esta sección');

  await ir(page, 'gestion');
  for (const [campo, valor] of Object.entries({ cliente: 'Ivo Prueba', tel: '1155551234', modelo: 'A54', falla: 'No carga', precio: '1000' })) await page.fill('#' + campo, valor);
  await page.locator('#btnSubmit:visible, #btnSubmitMobile:visible').click();
  await expect.poll(async () => Object.keys(await taller.datos('reparaciones') || {}).length).toBe(1);

  cortado = false;
  await ir(page, 'usuarios');
  await expect(filaTaller(page, taller)).toContainText('PERMANENTE · Anual');
  await expect(page.locator('#inputOrdenesPrueba')).toHaveValue('');
});

test('Extras: la captura quitada se elimina de la nube recién al guardar', async ({ page, taller }) => {
  const nube = await (await import('./fotos-falsa.mjs')).conNube(page, taller, ['uno', 'dos', 'ajena']);
  await taller.datos('extras_catalogo/prog', 'PUT', { nombre: 'Programa', capturas: [nube.link('uno'), nube.link('dos')], creado: 1 });
  await taller.ingresarAdmin();
  await ir(page, 'extras');
  const indice = () => page.evaluate(() => _EX.progs.findIndex((p) => p.id === 'prog'));
  await expect.poll(indice).toBeGreaterThan(-1);
  const i = await indice();
  await page.evaluate((n) => exQuitarImg(n, 0), i);
  expect(nube.llamadas).toBe(0);
  await page.evaluate((n) => exGuardar(n), i);
  await expect.poll(nube.quedan).toEqual(['ajena', 'dos']);
  page.on('dialog', (d) => d.accept());
  await page.evaluate((n) => exEliminar(n), i);
  await expect.poll(nube.quedan).toEqual(['ajena']);
});

test('Licencias: borrar un taller elimina sus fotos de la nube', async ({ page, taller }) => {
  const nube = await (await import('./fotos-falsa.mjs')).conNube(page, taller, ['a', 'ajena']);
  await taller.datos(`fotos_ordenes/${taller.wa}/ord1`, 'PUT', { fotos: [nube.link('a')] });
  await taller.ingresarAdmin();
  await ir(page, 'usuarios');
  await abrirTaller(page, taller);
  await filaTaller(page, taller).getByTitle('Borrar').click();
  await page.click('#confirmDeleteLicenseBtn');
  await expect.poll(nube.quedan).toEqual(['ajena']);
});

test('Barra de arriba: en la computadora se ven todas las pestañas, sin correrla al costado', async ({ page, taller }) => {
  test.skip(page.viewportSize().width < 800, 'en el celular es el menú de tres rayas');
  await taller.ingresarAdmin();
  const barra = page.locator('#app-content nav'), botones = barra.locator('button:visible');
  await expect(page.locator('#btn-nav-extras')).toBeVisible();
  for (const width of [1920, 1339, 1024, 800]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(barra.getByRole('button', { name: /SALIR/ })).toBeInViewport({ ratio: 1 });
    for (const boton of await botones.all()) await expect(boton).toBeInViewport({ ratio: 1 });
  }
  await barra.getByRole('button', { name: /MI PERFIL/ }).click();
  await expect(page.locator('#passModal')).toBeVisible();
});
