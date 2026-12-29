const { test, expect, textoPDF, SITIO } = require('./base');

const PRESUPUESTO = {
  nro: '100', fecha: '1/12/2026', cliente: 'Zoe Prueba', tel: '5491155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54',
  descripcion: 'No enciende', obs: 'Garantía 30 días', vencimiento: '', estado: 'Pendiente', timestamp: 1764600000000,
  items: [{ descripcion: 'Cambio de módulo', precio: 50000, cantidad: 1 }, { descripcion: 'Batería', precio: 20000, cantidad: 2 }],
  descuentoValor: 10, descuentoTipo: '%', descuentoMonto: 9000, descuentoEfectivo: false,
};
const ruta = (taller) => 'presupuestos_usuarios/' + taller.wa;
const abrir = (page) => page.evaluate(() => showPage('presupuesto'));
const tarjeta = (page, texto) => page.locator('#lista-presupuestos > div', { hasText: texto });

async function conPresupuesto(taller) {
  await taller.datos(ruta(taller) + '/pre1', 'PUT', PRESUPUESTO);
  await taller.ingresar();
}

test('Presupuestos: crear, editar, buscar y borrar', async ({ page, taller }) => {
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', { nombre: 'Batería A54', cantidad: 5, costo: 8000, precioVenta: 20000 });
  await conPresupuesto(taller);
  await abrir(page);
  await expect(tarjeta(page, 'Zoe Prueba')).toContainText('81.000');

  await page.getByRole('button', { name: /nuevo presupuesto/i }).click();
  await expect(page.locator('#pres-nro')).toHaveValue('101');
  await page.fill('#pres-cliente', 'Ana Ejemplo');
  await page.fill('#pres-tel', '1155554321');
  await page.click('#pres-marca-btn');
  await page.locator('.picker-option', { hasText: 'Motorola' }).filter({ visible: true }).click();
  await page.fill('#pres-modelo', 'G52');
  await page.fill('#pres-item-desc-1', 'Mano de obra');
  await page.fill('#pres-item-precio-1', '30000');
  await page.locator('#pres-buscar-stock').pressSequentially('bater');
  await page.locator('#pres-stock-autocomplete div', { hasText: 'Batería A54' }).first().click();
  await expect(page.locator('#pres-total-display')).toContainText('50.000');
  await page.fill('#pres-descuento', '10');
  await expect(page.locator('#pres-total-neto')).toContainText('45.000');
  await page.getByRole('button', { name: /guardar presupuesto/i }).click();
  await expect(tarjeta(page, 'Ana Ejemplo')).toContainText('45.000');
  await expect(page.locator('#form-presupuesto-container')).toBeHidden();

  const [id, guardado] = Object.entries(await taller.datos(ruta(taller))).find(([, p]) => p.cliente === 'Ana Ejemplo');
  expect(guardado).toMatchObject({ nro: '101', marca: 'Motorola', modelo: 'G52', descuentoMonto: 5000, estado: 'Pendiente',
    items: [{ descripcion: 'Mano de obra', precio: 30000, cantidad: 1 }, { descripcion: 'Batería A54', precio: 20000, cantidad: 1 }] });
  // Presupuestar no descuenta stock.
  expect(await taller.datos(`stock_usuarios/${taller.wa}/art1/cantidad`)).toBe(5);

  await tarjeta(page, 'Ana Ejemplo').locator('[data-pres-action="editar"]').click();
  await expect(page.locator('#pres-modelo')).toHaveValue('G52');
  await page.fill('#pres-modelo', 'G60');
  await page.locator('[data-pres-action="guardar"]').click();
  await expect.poll(() => taller.datos(`${ruta(taller)}/${id}/modelo`)).toBe('G60');
  await expect(tarjeta(page, 'G60')).toBeVisible();

  await page.locator('#search-presupuesto').fill('zoe');
  await expect(tarjeta(page, 'Ana Ejemplo')).toHaveCount(0);
  await page.locator('#search-presupuesto').fill('');

  await tarjeta(page, 'Ana Ejemplo').locator('[data-pres-action="eliminar"]').click();
  await page.click('#btnConfirmarElimPres');
  await expect(tarjeta(page, 'Ana Ejemplo')).toHaveCount(0);
  expect(Object.keys(await taller.datos(ruta(taller)))).toEqual(['pre1']);
});

test('Presupuestos: aprobado, pasa a ser una orden con sus datos', async ({ page, taller }) => {
  await conPresupuesto(taller);
  await abrir(page);
  await tarjeta(page, 'Zoe Prueba').locator('select').selectOption('Aprobado');
  await expect.poll(() => taller.datos(ruta(taller) + '/pre1/estado')).toBe('Aprobado');
  await tarjeta(page, 'Zoe Prueba').locator('[data-pres-action="crear-orden"]').click();
  await expect(page.locator('#cliente')).toHaveValue('Zoe Prueba');
  await expect(page.locator('#precio')).toHaveValue('81.000');
  const o = await taller.cargarOrden({ modelo: 'A54' });
  expect(o).toMatchObject({ cliente: 'Zoe Prueba', precio: 81000, falla: 'Cambio de módulo + Batería' });
});

test('Presupuestos: se arma el PDF y el mensaje de WhatsApp', async ({ page, taller }) => {
  await conPresupuesto(taller);
  await page.evaluate(() => { window.abiertos = []; window.open = (u) => { window.abiertos.push(u); return null; }; });
  await abrir(page);
  await tarjeta(page, 'Zoe Prueba').locator('[data-pres-action="pdf"]').click();
  await page.click('#btnPresPDFVer');
  expect(await page.evaluate(async () => (await (await fetch(window.abiertos[0])).text()).slice(0, 5))).toBe('%PDF-');
  await tarjeta(page, 'Zoe Prueba').locator('[data-pres-action="pdf"]').click();
  await page.click('#btnPresPDFWhatsapp');
  await expect.poll(() => page.evaluate(() => window.abiertos.length)).toBe(2);
  const mensaje = decodeURIComponent(await page.evaluate(() => window.abiertos[1]));
  for (const dato of ['5491155551234', 'Zoe Prueba', '81.000', `presid=pre1&u=${taller.wa}`]) expect(mensaje).toContain(dato);
});

test('Presupuestos: el cliente lo descarga y lo acepta, y el taller lo ve', async ({ context, page, taller }) => {
  await conPresupuesto(taller);
  await abrir(page);
  await expect(tarjeta(page, 'Zoe Prueba')).toBeVisible();
  const cliente = await context.newPage();
  await cliente.goto(`${SITIO}/?presid=pre1&u=${taller.wa}`);
  await expect(cliente.locator('#pres-cli-acciones')).toBeVisible();
  const [bajada] = await Promise.all([cliente.waitForEvent('download'), cliente.getByRole('button', { name: /pdf/i }).click()]);
  const texto = await textoPDF(bajada);
  for (const dato of ['Zoe Prueba', 'Cambio de módulo', '81.000']) expect(texto).toContain(dato);

  await aceptar(cliente);
  await expect.poll(() => taller.datos(ruta(taller) + '/pre1/estado')).toBe('Aprobado');
  await expect(tarjeta(page, 'Zoe Prueba').locator('select')).toHaveValue('Aprobado');
});

test('si falla el archivo de Presupuestos, el resto sigue andando y se recupera solo', async ({ context, page, taller }) => {
  let cortado = true;
  await context.route('**/presupuestos.js', (r) => (cortado ? r.abort() : r.fallback()));
  await conPresupuesto(taller);
  await abrir(page);
  await expect(page.locator('#page-presupuesto')).toContainText('No se pudo abrir Presupuestos');

  // El cliente igual ve su presupuesto y puede aceptarlo.
  const cliente = await context.newPage();
  await cliente.goto(`${SITIO}/?presid=pre1&u=${taller.wa}`);
  await expect(cliente.locator('#app-content')).toContainText('Cambio de módulo');
  await cliente.getByRole('button', { name: /pdf/i }).click();
  await expect(cliente.getByText('No se pudo armar el PDF')).toBeVisible();
  await aceptar(cliente);
  await expect.poll(() => taller.datos(ruta(taller) + '/pre1/estado')).toBe('Aprobado');

  await page.evaluate(() => showPage('gestion'));
  const o = await taller.cargarOrden({ cliente: 'Ana Ejemplo', tel: '1155551234', modelo: 'A54', falla: 'No carga' });
  await expect(taller.fila(o)).toContainText('A54');

  cortado = false;
  await abrir(page);
  await expect(tarjeta(page, 'Zoe Prueba').locator('select')).toHaveValue('Aprobado');
});

async function aceptar(cliente) {
  await cliente.locator('#pres-cli-acciones button').first().click();
  await cliente.locator('#pres-cli-acciones button').first().click();
  await expect(cliente.locator('#app-content')).toContainText('Presupuesto aceptado');
}
