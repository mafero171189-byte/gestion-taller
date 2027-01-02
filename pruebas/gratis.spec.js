const { test, expect } = require('./base');

// El plan gratis se guarda como tipoLicencia 'prueba' y no vence. Un plan pago vencido vuelve al gratis.
test.use({ aparte: true });
const dia = 864e5;
const orden = (n) => ({ cliente: 'Cliente ' + n, tel: '1155551234', modelo: 'A5' + n, falla: 'No carga' });
const ficha = (taller, datos) => taller.datos('usuarios_registrados/' + taller.wa, 'PATCH', datos);
const suscripcion = async (page) => { await page.evaluate(() => mostrarPanelContactoAdmin()); return page.locator('#modalPagoMP'); };

test('una prueba vencida entra como plan gratis, sin aviso de vencimiento y sin límite de órdenes', async ({ page, taller }) => {
  await ficha(taller, { tipoLicencia: 'prueba', planTipo: null, fechaExpiracion: Date.now() - 40 * dia });
  await taller.ingresar();
  await taller.cargarOrden(orden(1));
  await expect(page.locator('#global-loader')).toBeHidden();
  await taller.cargarOrden(orden(2));
  await expect(page.locator('#expulsadoModal')).toBeHidden();
  await expect(page.locator('#trial-banner')).toBeHidden();
  expect(await page.evaluate(() => _maxFotosPorOrden())).toBe(2);
  const modal = await suscripcion(page);
  await expect(modal.locator('#sbTipo')).toHaveText('Plan gratis');
  await expect(modal.locator('#sbVence')).toHaveText('No vence');
  expect(await taller.datos(`usuarios_registrados/${taller.wa}/ordenesMes`)).toBeNull();
});

test('un plan pago vencido sigue como gratis y al pagar recupera sus límites', async ({ page, taller }) => {
  await ficha(taller, { planTipo: 'anual', fechaExpiracion: Date.now() - 2 * dia });
  await taller.ingresar();
  await expect(page.locator('#trial-banner')).toContainText('Tu plan Anual venció. Seguís con el plan gratis.');
  expect(await page.evaluate(() => [_maxFotosPorOrden(), _maxFotosStock()])).toEqual([2, 20]);
  await taller.cargarOrden(orden(1));
  await ficha(taller, { fechaExpiracion: Date.now() + 365 * dia });
  await expect(page.locator('#trial-banner')).toBeHidden();
  expect(await page.evaluate(() => [_maxFotosPorOrden(), _maxFotosStock()])).toEqual([15, 500]);
});

test('con tope de órdenes, el plan gratis frena las nuevas pero deja editar, y el pago no tiene tope', async ({ page, taller }) => {
  await taller.datos('configuracion/limites/ordenes', 'PUT', { prueba: 2 });
  await ficha(taller, { tipoLicencia: 'prueba', planTipo: null, fechaExpiracion: null, ordenesMes: { mes: '2020-01', n: 9 } });
  await taller.ingresar();
  await taller.cargarOrden(orden(1));
  await expect(page.locator('#global-loader')).toBeHidden();
  const o = await taller.cargarOrden(orden(2));
  await expect.poll(() => taller.datos(`usuarios_registrados/${taller.wa}/ordenesMes/n`)).toBe(2);

  await expect(page.locator('#global-loader')).toBeHidden();
  for (const [campo, valor] of Object.entries(orden(3))) await page.fill('#' + campo, valor);
  const guardar = page.locator('#btnSubmit:visible, #btnSubmitMobile:visible');
  await guardar.click();
  await expect(page.getByText('Llegaste a las 2 órdenes nuevas por mes')).toBeVisible();
  const ordenes = async () => Object.values(await taller.datos('reparaciones_usuarios/' + taller.wa));
  expect((await ordenes()).length).toBe(2);
  await expect(page.locator('#cliente')).toHaveValue('Cliente 3');   // lo escrito no se pierde

  // Al pasar a un plan pago, la misma orden entra.
  await ficha(taller, { tipoLicencia: 'permanente', planTipo: 'mensual', fechaExpiracion: Date.now() + 30 * dia });
  await expect.poll(() => page.evaluate(() => _miPlan())).toBe('mensual');
  await guardar.click();
  await expect.poll(async () => (await ordenes()).length).toBe(3);

  // De vuelta en gratis y con el cupo lleno, editar sigue andando.
  await ficha(taller, { tipoLicencia: 'prueba', planTipo: null, fechaExpiracion: null });
  await expect.poll(() => page.evaluate(() => _miPlan())).toBe('prueba');
  await expect(page.locator('#global-loader')).toBeHidden();
  await page.evaluate((id) => editar(id), o.id);
  await page.fill('#falla', 'No enciende');
  await guardar.click();
  await expect.poll(() => taller.datos(`reparaciones_usuarios/${taller.wa}/${o.id}/falla`)).toBe('No enciende');
});

test('crear una cuenta da el plan gratis sin vencimiento, también si ya había tenido una prueba', async ({ page, taller }) => {
  const wa = '549' + '11' + String(Date.now()).slice(-8);
  await taller.datos('configuracion/limites/ordenes', 'PUT', { prueba: 30 });
  await taller.abrir();
  await page.evaluate(() => mostrarPanelRegistro());
  await expect(page.locator('#panelRegistro')).toContainText('Hasta 30 órdenes nuevas por mes');
  await page.fill('#regWa', wa.slice(3));
  await page.fill('#regEmail', wa + '@ejemplo.com');
  await page.fill('#regPass', 'clave-nueva');
  await page.fill('#regPass2', 'clave-nueva');
  await page.check('#regAcepto');
  await page.click('#panelRegistro .btn-login');
  await taller.adentro();
  const nueva = await taller.datos('usuarios_registrados/' + wa);
  expect(nueva).toMatchObject({ estado: 'activo', tipoLicencia: 'prueba' });
  expect(nueva.fechaExpiracion).toBeUndefined();
});

test('la cuenta suspendida sigue bloqueada', async ({ page, taller }) => {
  await ficha(taller, { estado: 'suspendido' });
  await taller.abrir();
  await taller.entrar();
  await expect(page.locator('#expulsadoModal')).toContainText('suspendida');
});

test('Licencias: pasar un taller a Gratis le saca el plan y el vencimiento', async ({ page, taller }) => {
  await taller.ingresarAdmin();
  // Con un toque, la app deja de volver sola a Gestión (lo hace los primeros segundos).
  await page.evaluate(() => { document.body.click(); showPage('usuarios'); });
  const fila = page.locator('#userTableBody tr', { hasText: taller.wa });
  await expect(fila).toBeVisible();
  await page.evaluate((wa) => abrirLicenciaModal(wa), taller.wa);
  await page.click('#btnLicPrueba');
  await expect(page.locator('#licFechaExp')).toBeHidden();
  await expect(page.locator('#btnPlanAnual')).toBeHidden();
  await page.evaluate(() => guardarLicencia());
  await expect(fila.locator('.badge-licencia')).toContainText(/gratis/i);
  const d = await taller.datos('usuarios_registrados/' + taller.wa);
  expect([d.tipoLicencia, d.planTipo, d.fechaExpiracion]).toEqual(['prueba', undefined, undefined]);
});

test('con tope en el gratis, la portada y Suscripción dicen que Mensual y Anual no tienen límite de órdenes', async ({ page, taller }) => {
  await taller.datos('configuracion/limites/ordenes', 'PUT', { prueba: 10 });
  await page.goto('https://mitallerweb.pages.dev/');
  await expect(page.locator('#landing-plan-prueba')).toContainText('Hasta 10 órdenes nuevas por mes');
  for (const plan of ['mensual', 'anual']) await expect(page.locator('#landing-plan-' + plan)).toContainText('Órdenes de reparación sin límite');
  await taller.ingresar();
  const modal = await suscripcion(page);
  for (const plan of ['mensual', 'anual']) {
    await page.evaluate((p) => seleccionarPlanPago(p), plan);
    await expect(modal.locator('#sbIncluye')).toContainText('Órdenes de reparación sin límite');
  }
});

test('un tope en los planes pagos se ve en la portada, Suscripción y Ayuda, y frena las órdenes nuevas', async ({ page, taller }) => {
  await taller.datos('configuracion/limites/ordenes', 'PUT', { prueba: 10, mensual: 1, anual: 300 });
  await ficha(taller, { planTipo: 'mensual' });
  await page.goto('https://mitallerweb.pages.dev/');
  await expect(page.locator('#landing-li-ordenes-mensual')).toHaveText('Hasta 1 orden nueva por mes');
  await expect(page.locator('#landing-li-ordenes-anual')).toHaveText('Hasta 300 órdenes nuevas por mes');
  await taller.ingresar();
  await taller.cargarOrden(orden(1));
  await expect.poll(() => taller.datos(`usuarios_registrados/${taller.wa}/ordenesMes/n`)).toBe(1);
  await expect(page.locator('#global-loader')).toBeHidden();
  for (const [campo, valor] of Object.entries(orden(2))) await page.fill('#' + campo, valor);
  await page.locator('#btnSubmit:visible, #btnSubmitMobile:visible').click();
  await expect(page.getByText('por mes del plan Mensual')).toContainText('mirá los planes en Suscripción');
  expect(Object.keys(await taller.datos('reparaciones_usuarios/' + taller.wa)).length).toBe(1);

  const modal = await suscripcion(page);
  await page.evaluate(() => seleccionarPlanPago('anual'));
  await expect(modal.locator('#sbIncluye')).toContainText('Hasta 300 órdenes nuevas por mes');
  await page.evaluate(() => { cerrarModalPagoMP(); showPage('ayuda'); });
  await expect(page.locator('#faq-texto-ordenes')).toContainText('Con el mensual, hasta 1 nueva por mes. Con el anual, hasta 300 nuevas por mes');
});
