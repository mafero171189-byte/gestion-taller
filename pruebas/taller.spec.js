const { test, expect, textoPDF, cuitInventado, SITIO } = require('./base');

const ORDEN = { cliente: 'Zoe Prueba', tel: '1155551234', modelo: 'A54', falla: 'No carga', precio: '45000', sena: '10000' };

test('se puede entrar', async ({ page, taller }) => {
  await taller.abrir();
  await taller.entrar('clave-equivocada');
  await expect(page.locator('#loginError')).toContainText('incorrecta');
  await expect(page.locator('#app-content')).toBeHidden();

  await page.check('#rememberMe');
  await taller.entrar();
  await taller.adentro();
  await expect(page.locator('#login-overlay')).toBeHidden();

  // Al volver a abrir la app sigue adentro.
  await page.reload();
  await taller.adentro();
  await expect(page.locator('#login-overlay')).toBeHidden();
});

test('se puede cargar una orden', async ({ page, context, taller }) => {
  await taller.ingresar();
  const o = await taller.cargarOrden(ORDEN);
  expect(o).toMatchObject({ cliente: 'Zoe Prueba', modelo: 'A54', falla: 'No carga', estado: 'Pendiente' });
  expect([Number(o.precio), Number(o.sena)]).toEqual([45000, 10000]);
  await expect(page.locator('#cliente')).toHaveValue('');
  await expect(taller.fila(o)).toContainText('A54');

  // Sigue estando al volver a abrir.
  await page.reload();
  await taller.adentro();
  await expect(taller.fila(o)).toContainText('A54');

  // El cliente la ve desde su link, sin tener cuenta.
  const link = await context.newPage();
  await link.goto(`${SITIO}/?id=${o.id}&u=${taller.wa}`);
  await expect(link.locator('#app-content')).toContainText('A54');
  await expect(link.locator('#app-content')).toContainText(/pendiente/i);
});

test('se puede imprimir', async ({ page, taller }) => {
  await taller.ingresar();
  const o = await taller.cargarOrden(ORDEN);
  await taller.fila(o).getByRole('button', { name: '📄' }).click();
  await expect(page.locator('#modalPDFAcciones')).toBeVisible();

  // El botón de descarga está oculto en la pantalla, pero arma el mismo PDF que se imprime.
  const [bajada] = await Promise.all([page.waitForEvent('download'), page.locator('#btnPDFDescargar').evaluate((b) => b.click())]);
  const texto = await textoPDF(bajada);
  for (const dato of ['Zoe Prueba', 'A54', 'No carga', '45.000']) expect(texto).toContain(dato);

  await taller.fila(o).getByRole('button', { name: '📄' }).click();
  await page.click('#btnPDFVer');
  await expect(page.locator('#pdfPrintOverlay')).toBeVisible();
  // La hoja tiene algo dibujado: no sale en blanco.
  await expect.poll(() => page.locator('#pdfPrintImg').evaluate((img) => {
    if (!img.complete || !img.naturalWidth) return 0;
    const c = document.createElement('canvas'); c.width = 300; c.height = 420;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 300, 420);
    const d = x.getImageData(0, 0, 300, 420).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 600) n++;
    return n;
  }), { message: 'la hoja no puede salir en blanco' }).toBeGreaterThan(500);
});

test('se puede cobrar', async ({ page, taller }) => {
  await taller.ingresar();
  const o = await taller.cargarOrden(ORDEN);
  const estado = async (nombre) => {
    await taller.fila(o).locator('.badge-status').click();
    await page.locator('#statusModal .status-option', { hasText: nombre }).first().click();
  };
  await estado(/^\W*Reparado/);
  await page.getByRole('button', { name: 'NO USÉ (SOLO GUARDAR)' }).click();
  await expect(taller.fila(o).locator('.badge-status')).toHaveText('Reparado');

  await estado(/Entregado/);
  await expect(page.locator('#cobroSaldoMonto')).toContainText('35.000');
  await page.selectOption('#metodoCobroFinal', 'Efectivo');
  await page.click('#btnConfirmarEntrega');

  // Pasa al historial con el saldo cobrado.
  await expect.poll(async () => {
    const r = await taller.datos(`reparaciones_archivadas_usuarios/${taller.wa}/${o.id}`);
    return r && [r.estado, Number(r.saldoCobrado), r.metodoPagoSaldo];
  }).toEqual(['Entregado', 35000, 'Efectivo']);
  expect(await taller.datos(`reparaciones_usuarios/${taller.wa}/${o.id}`)).toBeNull();
  await expect(page.locator('#global-loader')).toBeHidden();

  // Y la plata aparece en la caja del día, sin tener que recargar la página.
  await page.click('#btn-top-caja');
  await expect(page.locator('#cajaDiaModalBody')).toContainText(/Cobrado en total\s*\$\s*45\.000/);
});

test('se puede facturar', async ({ page, taller, arca }) => {
  const cuit = cuitInventado();
  const emitidas = () => arca.emitidas.filter((f) => f.cuit === cuit);
  taller.conArca(arca);
  await arca.habilitar(taller.wa, cuit, taller.sesion);
  await taller.datos(`usuarios_registrados/${taller.wa}/arca`, 'PUT', true);
  await taller.ingresar();
  const o = await taller.cargarOrden(ORDEN);

  const abrir = async () => {
    await taller.fila(o).getByRole('button', { name: '📄' }).click();
    await page.click('#btnPDFFactura');
  };
  await abrir();
  await expect(page.locator('#arcaImporte')).toHaveValue(/^45\.?000$/);
  await page.click('#arcaEmitir');
  await expect(page.locator('#arcaListo')).toContainText('FACTURA C 00003-00000001');
  expect(emitidas()).toEqual([expect.objectContaining({ tipo: '11', importe: '45000.00' })]);

  const [bajada] = await Promise.all([page.waitForEvent('download'), page.click('#arcaBajar')]);
  const texto = await textoPDF(bajada);
  for (const dato of [emitidas()[0].cae, '45.000,00', 'Zoe Prueba']) expect(texto).toContain(dato);
  expect(texto).not.toContain('SIN VALIDEZ');

  // Al volver a la orden muestra la misma factura: no hace otra.
  await page.click('#arcaCerrar');
  await abrir();
  await expect(page.locator('#arcaListo')).toContainText('00003-00000001');
  expect(emitidas()).toHaveLength(1);
});
