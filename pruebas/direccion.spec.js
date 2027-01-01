const fs = require('fs');
const { test, expect, textoPDF, SITIO } = require('./base');

const DIR = 'Av. San Martín 1234, Córdoba';
const ORDEN = {
  orden: '801', ordenNum: 801, cliente: 'Ema Prueba', tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga',
  precio: 45000, sena: 45000, senaOriginal: 10000, metodoPagoSena: 'Efectivo', saldoCobrado: 35000, metodoPagoSaldo: 'Transferencia',
  estado: 'Entregado', fecha: '10/12/2026, 10:00:00', fechaEntrega: '12/12/2026, 11:00:00', nroRecibo: 'REC-0009',
};
const VENTA = { orden: 'VTA-1', cliente: 'Venta de Mostrador', modelo: 'Funda', precio: 5000, cantVendida: 1, metodoPagoSena: 'Efectivo', fecha: '10/12/2026, 10:00:00' };
const PRESUPUESTO = { nro: '100', fecha: '1/12/2026', cliente: 'Zoe Prueba', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', items: [{ descripcion: 'Módulo', precio: 50000, cantidad: 1 }] };

// Arma un PDF con las funciones de la app y devuelve su texto.
async function bajar(page, tipo, conf) {
  const datos = await page.evaluate(async ({ tipo, conf, ORDEN, VENTA, PRESUPUESTO }) => {
    let blob;
    if (tipo === 'venta') blob = _buildPDFReciboVenta(VENTA, conf, '').output('blob');
    else if (tipo === 'presupuesto') blob = _buildPDFPresupuestoCore(PRESUPUESTO, conf);
    else blob = await new Promise((ok) => generarEImprimirPDF(ORDEN, conf, ok, null, null, { modo: tipo }));
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, { tipo, conf, ORDEN, VENTA, PRESUPUESTO });
  const archivo = test.info().outputPath(tipo + '.pdf');
  fs.writeFileSync(archivo, Buffer.from(datos));
  return textoPDF({ path: () => archivo });
}

test('Dirección del local: se carga en Mi Perfil, sale en todos los PDF y se puede sacar', async ({ page, context, taller }) => {
  await taller.ingresar();
  await page.evaluate(() => openPassModal());
  await expect(page.locator('#confNombreTaller')).toHaveValue('Taller de Prueba');
  await expect(page.locator('#confDireccion')).toHaveValue('');
  await page.fill('#confDireccion', `  ${DIR} `);
  await page.evaluate(() => updatePassword());
  await expect.poll(() => taller.datos(`perfil_publico/${taller.wa}/direccion`)).toBe(DIR);
  expect(await taller.datos(`usuarios_registrados/${taller.wa}/direccion`)).toBe(DIR);
  await expect(page.locator('#passModal')).toBeHidden();
  await page.evaluate(() => openPassModal());
  await expect(page.locator('#confDireccion')).toHaveValue(DIR);

  const conf = await taller.datos(`usuarios_registrados/${taller.wa}`);
  await page.evaluate(() => showPage('presupuesto'));
  await page.waitForFunction(() => typeof _buildPDFPresupuestoCore === 'function');
  const veces = { doble: 2, doblevert: 2, cliente: 1, venta: 1, presupuesto: 1 };
  for (const [tipo, n] of Object.entries(veces)) {
    expect((await bajar(page, tipo, conf)).split(DIR).length - 1, tipo).toBe(n);
    expect(await bajar(page, tipo, { ...conf, direccion: '' }), tipo + ' sin dirección').not.toContain('undefined');
  }

  // El recibo que baja el cliente desde su link, sin entrar a la app.
  await taller.datos(`seguimiento_publico/${taller.wa}/ord1`, 'PUT', ORDEN);
  const cliente = await context.newPage();
  await cliente.goto(`${SITIO}/?id=ord1&u=${taller.wa}`);
  await expect(cliente.getByText('Equipo entregado')).toBeVisible({ timeout: 20000 });
  await cliente.evaluate(() => { window.open = () => null; });
  const recibo = cliente.waitForEvent('download');
  await cliente.getByRole('button', { name: /descargar/i }).click();
  expect(await textoPDF(await recibo)).toContain(DIR);

  await page.fill('#confDireccion', '');
  await page.evaluate(() => updatePassword());
  await expect.poll(() => taller.datos(`perfil_publico/${taller.wa}/direccion`)).toBe('');
});
