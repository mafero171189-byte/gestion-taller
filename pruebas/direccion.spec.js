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
    else if (tipo === 'recibo') blob = _buildPDFRecibo(ORDEN, 'REC-0009', conf).output('blob');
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

test.describe('marca en los PDF', () => {
  test.use({ aparte: true });
  test('"Hecho con Mi Taller Web" sale solo en el plan gratis y se puede apagar', async ({ page, context, taller }) => {
    const MARCA = 'Hecho con Mi Taller Web', TIPOS = ['doble', 'doblevert', 'cliente', 'venta', 'presupuesto', 'recibo'];
    const ficha = (d) => taller.datos('usuarios_registrados/' + taller.wa, 'PATCH', d);
    const publicado = () => taller.datos(`perfil_publico/${taller.wa}/planGratis`);
    const cuantas = async () => {
      const r = [];
      for (const t of TIPOS) r.push((await bajar(page, t, { nombreTaller: 'Taller' })).split(MARCA).length - 1);
      return r;
    };
    const reciboDelCliente = async () => {
      const cliente = await context.newPage();
      await cliente.goto(`${SITIO}/?id=ord1&u=${taller.wa}`);
      await expect(cliente.getByText('Equipo entregado')).toBeVisible({ timeout: 20000 });
      await cliente.evaluate(() => { window.open = () => null; });
      const recibo = cliente.waitForEvent('download');
      await cliente.getByRole('button', { name: /descargar/i }).click();
      const texto = await textoPDF(await recibo);
      await cliente.close();
      return texto;
    };
    await taller.datos(`seguimiento_publico/${taller.wa}/ord1`, 'PUT', ORDEN);
    await ficha({ tipoLicencia: 'prueba', planTipo: null, fechaExpiracion: null });
    await taller.ingresar();
    await page.evaluate(() => { document.body.click(); showPage('presupuesto'); });
    await page.waitForFunction(() => typeof _buildPDFPresupuestoCore === 'function' && window._buildPDFRecibo);

    // Gratis: una vez en cada PDF, también en el que baja el cliente sin entrar a la app.
    expect(await cuantas()).toEqual([1, 1, 1, 1, 1, 1]);
    await expect.poll(publicado).toBe(true);
    expect(await reciboDelCliente()).toContain(MARCA);

    // Apagada desde Licencias.
    await taller.datos('configuracion/limites/marcaPDF', 'PUT', false);
    await expect.poll(() => page.evaluate(() => window.LIMITES.marcaPDF)).toBe(false);
    expect(await cuantas()).toEqual([0, 0, 0, 0, 0, 0]);
    await taller.datos('configuracion/limites/marcaPDF', 'PUT', true);

    // Con un plan pago no sale.
    await ficha({ tipoLicencia: 'permanente', planTipo: 'mensual', fechaExpiracion: Date.now() + 30 * 864e5 });
    await expect.poll(publicado).toBeNull();
    expect(await cuantas()).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await reciboDelCliente()).not.toContain(MARCA);
  });
});
