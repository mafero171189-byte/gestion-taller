const { test, expect, textoPDF, SITIO } = require('./base');

const ORDEN = {
  orden: '701', ordenNum: 701, cliente: 'Ema Prueba', tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga',
  precio: 45000, sena: 45000, senaOriginal: 10000, metodoPagoSena: 'Efectivo', saldoCobrado: 35000, metodoPagoSaldo: 'Transferencia',
  estado: 'Entregado', fecha: '10/12/2026, 10:00:00', fechaEntrega: '12/12/2026, 11:00:00',
};
const modal = (page) => page.locator('#modalReciboPreview');

// Abre el recibo como en la app: imprimir la orden entregada y tocar el botón de recibo.
async function pedirRecibo(page) {
  await page.evaluate(() => { document.getElementById('modalPDFAcciones')._reciboOrdenId = 'ord1'; abrirReciboDesdePDFModal(); });
}
async function conOrden(taller) {
  await taller.datos(`reparaciones_usuarios/${taller.wa}/ord1`, 'PUT', ORDEN);
  await taller.ingresar();
  await expect(taller.fila(ORDEN)).toBeAttached();
}

test('Recibos: muestra el recibo de una orden entregada, le pone número y lo descarga', async ({ page, taller }) => {
  await conOrden(taller);
  await pedirRecibo(page);
  await expect(modal(page)).toContainText('Ema Prueba');
  await expect(modal(page)).toContainText('45.000');
  await expect(modal(page)).toContainText('REC-0001');

  const descarga = page.waitForEvent('download');
  await page.click('#btnReciboDescargar');
  const texto = await textoPDF(await descarga);
  expect(texto).toContain('Ema Prueba');
  expect(texto).toContain('45.000');
  expect(texto).toContain('REC-0001');
  await expect.poll(() => taller.datos(`reparaciones_usuarios/${taller.wa}/ord1/nroRecibo`)).toBe('REC-0001');

  await modal(page).getByRole('button', { name: /cerrar/i }).click();
  await expect(modal(page)).toBeHidden();
});

test('Recibos: el cliente lo baja desde su link', async ({ page, context, taller }) => {
  await taller.datos(`seguimiento_publico/${taller.wa}/ord1`, 'PUT', { ...ORDEN, nroRecibo: 'REC-0009' });
  await page.goto(`${SITIO}/?id=ord1&u=${taller.wa}`);
  await expect(page.getByText('Equipo entregado')).toBeVisible({ timeout: 20000 });
  // Se mira lo que abre la app sin depender del visor de PDF del navegador.
  await page.evaluate(() => { window.open = () => null; });
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /descargar/i }).click();
  expect(await textoPDF(await descarga)).toContain('REC-0009');
});

test('si falla el archivo de recibos, avisa y anda al volver a tocar', async ({ page, taller }) => {
  let cortado = true;
  await page.route('**/recibos.js', (r) => (cortado ? r.abort() : r.fallback()));
  await conOrden(taller);
  await pedirRecibo(page);
  await expect(page.getByText('No se pudo abrir el recibo')).toBeVisible();
  cortado = false;
  await pedirRecibo(page);
  await expect(modal(page)).toContainText('REC-0001');

  cortado = true;
  await taller.datos(`seguimiento_publico/${taller.wa}/ord1`, 'PUT', { ...ORDEN, nroRecibo: 'REC-0009' });
  await page.goto(`${SITIO}/?id=ord1&u=${taller.wa}`);
  await page.getByRole('button', { name: /descargar/i }).click();
  await expect(page.getByText('No se pudo armar el recibo')).toBeVisible();
  cortado = false;
  await page.evaluate(() => { window.open = () => null; });
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /descargar/i }).click();
  expect(await textoPDF(await descarga)).toContain('REC-0009');
  await expect(page.getByText('No se pudo armar el recibo')).toHaveCount(0);
});
