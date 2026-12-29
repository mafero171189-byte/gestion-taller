const { test, expect } = require('./base');
const fs = require('fs');

const partes = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' })
  .formatToParts(new Date()).map((p) => [p.type, p.value]));
const HOY = `${partes.day}/${partes.month}/${partes.year}`, HOY_ISO = `${partes.year}-${partes.month}-${partes.day}`;

const ORDEN = {
  orden: '501', ordenNum: 501, cliente: 'Zoe Prueba', tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga',
  precio: 45000, sena: 45000, senaOriginal: 10000, metodoPagoSena: 'Efectivo', saldoCobrado: 35000, metodoPagoSaldo: 'Transferencia', costoRepuesto: 8000,
  estado: 'Entregado', archivado: true, fecha: HOY + ', 10:00:00', historialEstados: [{ estado: 'Entregado', fecha: HOY + ', 11:00:00' }],
};
const VENTA = {
  orden: 'VTA-502', ordenNum: 502, cliente: 'Venta de Mostrador', modelo: 'Funda', tel: '0', falla: 'Venta Directa', precio: 5000, sena: 5000, senaOriginal: 5000,
  metodoPagoSena: 'Efectivo', costoRepuesto: 2000, estado: 'Entregado', esVentaRapida: true, archivado: false, fecha: HOY + ', 12:00:00',
  itemsVenta: JSON.stringify([{ nombre: 'Funda', precioUni: 2500, costoUni: 1000, cantidad: 2, stockId: 'art1' }]), cantItems: 1, cantVendida: 2, stockId: 'art1',
};
const cajas = (taller) => taller.datos(`cajas_diarias_usuarios/${taller.wa}/${HOY_ISO}`);
const tarjeta = (page, titulo) => page.locator('#stats-container .card-stats', { hasText: titulo }).locator('p');
const movimiento = (page, texto) => page.locator('#contabilidad-diaria tbody tr', { hasText: texto });
const abrir = (page) => page.evaluate(() => showPage('contabilidad'));

// Hoy se cobraron 50.000 (15.000 en efectivo) y se gastaron 10.000 en repuestos.
async function conMovimientos(taller) {
  await taller.datos(`reparaciones_archivadas_usuarios/${taller.wa}/ord1`, 'PUT', ORDEN);
  await taller.datos(`reparaciones_usuarios/${taller.wa}/vta1`, 'PUT', VENTA);
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', { nombre: 'Funda', cantidad: 3, costo: 1000, precioVenta: 2500 });
  await taller.ingresar();
}

test('Contabilidad: ingresos, gastos, ganancia y Excel', async ({ page, taller }) => {
  await conMovimientos(taller);
  await abrir(page);
  await expect(tarjeta(page, 'INGRESOS COBRADOS')).toContainText('50.000');
  await expect(tarjeta(page, 'COSTOS DE REPUESTOS')).toContainText('10.000');
  await expect(tarjeta(page, 'GANANCIA NETA')).toContainText('40.000');

  await page.getByRole('button', { name: /anotar gasto/i }).click();
  await page.fill('#gastoExtraConcepto', 'Alquiler');
  await page.fill('#gastoExtraMonto', '15000');
  await page.locator('#modalGastoExtra button', { hasText: /guardar|registrar/i }).click();
  await expect(tarjeta(page, 'GASTOS EXTRA')).toContainText('15.000');
  await expect(tarjeta(page, 'GANANCIA NETA')).toContainText('25.000');
  expect(Object.values(await taller.datos('gastos_extra_usuarios/' + taller.wa))).toEqual([expect.objectContaining({ concepto: 'Alquiler', monto: 15000, metodo: 'Efectivo', fecha: HOY })]);

  const [bajada] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /descargar excel/i }).click()]);
  const planilla = fs.readFileSync(await bajada.path(), 'utf8');
  expect(planilla).toMatch(/"501","Zoe Prueba".*"45000","-8000","37000"/);
  expect(planilla).toMatch(/"Alquiler".*"-15000"/);

  await page.fill('#search-conta', 'alquiler');
  await expect(page.locator('#contabilidad-diaria tbody tr')).toHaveCount(1);
  page.on('dialog', (d) => d.accept());
  await movimiento(page, 'Alquiler').locator('button').click();
  await expect(tarjeta(page, 'GANANCIA NETA')).toContainText('40.000');
  expect(await taller.datos('gastos_extra_usuarios/' + taller.wa)).toBeNull();
});

test('Contabilidad: abrir, cerrar y reabrir la caja del día', async ({ page, taller }) => {
  await conMovimientos(taller);
  await page.click('#btn-top-caja');
  const caja = page.locator('#cajaDiaModalBody');
  await expect(caja).toContainText(/Cobrado en total\s*\$\s*50\.000/);
  await page.fill('#cajaApertura', '20000');
  await page.locator('#cajaApertura').blur();
  await page.fill('#cajaContado', '36000');
  await page.locator('#cajaContado').blur();
  await expect(caja).toContainText(/Efectivo que debería haber\s*\$\s*35\.000/);
  await expect(caja).toContainText(/Sobrante: \$\s*1\.000/);
  await caja.getByRole('button', { name: 'CERRAR CAJA' }).click();
  await page.click('#cajaConfirmOk');
  await expect.poll(() => cajas(taller)).toMatchObject({ apertura: 20000, contado: 36000, esperado: 35000, cerrada: true, ganancia: 40000 });
  await caja.getByRole('button', { name: 'REABRIR CAJA' }).click();
  await page.click('#cajaConfirmOk');
  await expect.poll(async () => (await cajas(taller)).cerrada).toBe(false);
  await caja.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('#modalCajaDia')).toBeHidden();

  // La misma caja, desde Contabilidad.
  await abrir(page);
  await page.getByRole('button', { name: /caja del día/i }).filter({ hasText: '🏦 CAJA DEL DÍA' }).click();
  await expect(page.locator('#caja-dia-panel')).toContainText(/Sobrante: \$\s*1\.000/);
});

test('Contabilidad: anular una venta devuelve el stock', async ({ page, taller }) => {
  await conMovimientos(taller);
  await abrir(page);
  await movimiento(page, 'VTA-502').locator('button').click();
  await page.click('#btnRevertirConfirmar');
  await expect(tarjeta(page, 'INGRESOS COBRADOS')).toContainText('45.000');
  expect(await taller.datos(`stock_usuarios/${taller.wa}/art1/cantidad`)).toBe(5);
  expect(await taller.datos(`reparaciones_usuarios/${taller.wa}/vta1`)).toBeNull();
});

test('si falla el archivo de Contabilidad, se puede vender y el número aparece después', async ({ page, taller }) => {
  let cortado = true;
  await page.route('**/contabilidad.js', (r) => (cortado ? r.abort() : r.fallback()));
  await conMovimientos(taller);
  await page.click('#btn-top-caja');
  await expect(page.getByText('No se pudo abrir la caja')).toBeVisible();
  await abrir(page);
  await expect(page.locator('#page-contabilidad')).toContainText('No se pudo abrir Contabilidad');

  await page.evaluate(() => showPage('gestion'));
  await page.click('#btn-top-vr');
  await page.fill('#vrBusqueda', 'funda');
  await page.locator('#vrAutocomplete div', { hasText: 'Funda' }).first().click();
  await page.click('#btnRegistrarVenta');
  await expect.poll(() => taller.datos(`stock_usuarios/${taller.wa}/art1/cantidad`)).toBe(2);
  await expect(page.locator('#global-loader')).toBeHidden();

  cortado = false;
  await abrir(page);
  await expect(tarjeta(page, 'INGRESOS COBRADOS')).toContainText('52.500');
});
