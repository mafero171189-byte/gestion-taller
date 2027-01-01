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
  await (await taller.abrirOrden(o)).getByRole('button', { name: '📄' }).click();
  await expect(page.locator('#modalPDFAcciones')).toBeVisible();

  // El botón de descarga está oculto en la pantalla, pero arma el mismo PDF que se imprime.
  const [bajada] = await Promise.all([page.waitForEvent('download'), page.locator('#btnPDFDescargar').evaluate((b) => b.click())]);
  const texto = await textoPDF(bajada);
  for (const dato of ['Zoe Prueba', 'A54', 'No carga', '45.000']) expect(texto).toContain(dato);

  await (await taller.abrirOrden(o)).getByRole('button', { name: '📄' }).click();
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
    await (await taller.abrirOrden(o)).getByRole('button', { name: '📄' }).click();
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

test('Reparaciones entregadas: en renglón o en fichas, con sus botones', async ({ page, taller }) => {
  const hoy = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await taller.datos(`reparaciones_archivadas_usuarios/${taller.wa}/ord1`, 'PUT', {
    orden: '501', ordenNum: 501, cliente: 'Zoe <i>Prueba</i>', tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga',
    precio: 45000, sena: 45000, senaOriginal: 10000, metodoPagoSena: 'Efectivo', saldoCobrado: 35000, metodoPagoSaldo: 'Transferencia',
    estado: 'Entregado', archivado: true, fecha: hoy + ', 10:00:00', historialEstados: [{ estado: 'Entregado', fecha: hoy + ', 11:00:00' }],
  });
  await taller.ingresar();
  const abrir = async () => {
    await page.evaluate(() => showPage('ventas'));
    await page.click('#ventasSubTab-historial');
  };
  await abrir();
  const fila = page.locator('.rep-item');
  await expect(fila).toHaveCount(1);
  for (const t of ['ORD-501', 'Zoe <i>Prueba</i>', 'Smartphone Samsung A54 · No carga', 'Entregado', hoy + ', 11:00']) await expect(fila).toContainText(t);
  await expect(fila).toContainText(/Seña \$\s*10\.000 Efectivo/);
  await expect(fila).toContainText(/Saldo \$\s*35\.000 Transferencia/);
  for (const b of ['Historial de la orden', 'WhatsApp', 'Fotos', 'Imprimir', 'Editar', 'Devolver a Gestión', 'Garantía', 'Eliminar']) await expect(fila.getByRole('button', { name: b, exact: true })).toBeVisible();

  const fichas = page.locator('#rep-barra').getByRole('button', { name: 'Fichas' });
  if (page.viewportSize().width < 800) {
    // En el celular el renglón muestra lo justo, y al tocarlo se abre con los botones.
    await expect(fichas).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#rep-barra').getByRole('button', { name: 'Lista' }).click();
    const editar = fila.getByRole('button', { name: 'Editar' });
    await expect(editar).toBeHidden();
    expect((await fila.boundingBox()).height).toBeLessThan(65);
    await fila.locator('.link-historial-cliente').click();
    await expect(editar).toBeVisible();
    await page.evaluate(() => renderHistorialEnVentas(registrosArchivados)); // al redibujarse sigue abierto
    await expect(editar).toBeVisible();
    await fila.getByRole('button', { name: 'Ver más' }).click();
    await expect(editar).toBeHidden();
    await fila.click();
  } else {
    await expect(page.locator('#rep-barra').getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
    expect((await fila.boundingBox()).height).toBeLessThan(75);
    await fichas.click();
    await page.reload();
    await taller.adentro();
    await abrir();
    await expect(fichas).toHaveAttribute('aria-pressed', 'true');
  }
  await fila.getByRole('button', { name: 'Devolver a Gestión' }).click();
  await expect.poll(() => taller.datos(`reparaciones_usuarios/${taller.wa}/ord1/cliente`)).toBe('Zoe <i>Prueba</i>');
});

test('el filtro de órdenes muestra solo las del estado elegido', async ({ page, taller }) => {
  const estados = { 'Reparado': 'Ana Prueba', 'No reparado': 'Beto Prueba', 'Garantía': 'Caro Prueba', 'Pendiente': 'Dino Prueba' };
  for (const [i, [estado, cliente]] of Object.entries(estados).entries()) {
    await taller.datos(`reparaciones_usuarios/${taller.wa}/ord${i}`, 'PUT', {
      orden: `80${i}`, ordenNum: 800 + i, cliente, tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga', precio: 45000, sena: 0, estado, fecha: '28/12/2026, 10:00:00' });
  }
  await taller.ingresar();
  const filas = page.locator('#tableBody .link-historial-cliente');
  await expect(filas).toHaveCount(4);
  for (const [opcion, estado] of [['✅ Reparado', 'Reparado'], ['❌ No reparado', 'No reparado'], ['🔄 Reingreso (Garantía)', 'Garantía']]) {
    await page.click('#btnFiltroVista');
    await page.locator('#dropdownFiltroMenu').getByText(opcion, { exact: true }).click();
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText(estados[estado]);
    await expect(page.locator('#btnFiltroLabel')).toHaveText(`${opcion.toUpperCase()} (1)`);
    await expect(page.locator('#dropdownFiltroMenu .active')).toHaveText(opcion);
  }
  await page.click('#btnFiltroVista');
  await page.locator('#dropdownFiltroMenu').getByText('👀 Ver Todo').click();
  await expect(filas).toHaveCount(4);
});

test('las órdenes en el celular son renglones que se abren, sin deslizar al costado', async ({ page, taller }) => {
  const orden = (id, datos) => taller.datos(`reparaciones_usuarios/${taller.wa}/${id}`, 'PUT', {
    tel: '1155551234', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', falla: 'No carga', precio: 45000, sena: 0, estado: 'Pendiente', fecha: '28/12/2026, 10:00:00', ...datos });
  await orden('ord1', { orden: '801', ordenNum: 801, cliente: 'Ema Prueba' });
  await orden('ord2', { orden: '802', ordenNum: 802, cliente: 'Maximiliano Fernández de la Prueba Larguísima', modelo: 'Galaxy S24 Ultra Edición Especial 512 GB', falla: 'Se apaga solo cuando se lo carga y no vuelve a prender', estado: 'Esperando repuesto', precio: 1250000 });
  await orden('ord3', { orden: '803', ordenNum: 803, cliente: 'Dino Prueba', estado: 'Entregado', entregadoSinCobrar: true });
  await taller.ingresar();
  const ema = taller.fila({ cliente: 'Ema Prueba' }), dino = taller.fila({ cliente: 'Dino Prueba' });
  const botones = page.locator('#tableBody .ges-btns button:visible');
  await expect(ema).toBeVisible();
  const celular = page.viewportSize().width < 800;
  await expect(page.locator('#mainTable thead')).toBeVisible({ visible: !celular });
  if (!celular) {
    await expect(botones).toHaveCount(15);
    await expect(page.locator('#tableBody :is(.solo-cel, .ges-dos, .fila-mas):visible')).toHaveCount(0);
    await ema.click();
    await expect(ema).not.toHaveClass(/abierta/);
    return;
  }

  const sobra = () => page.locator('#page-gestion .table-wrapper').evaluate((t) => t.scrollWidth - t.clientWidth);
  await expect(botones).toHaveCount(0);
  await expect(ema).toContainText('45.000');
  expect(await sobra()).toBe(0);

  // Tocar el nombre con el renglón cerrado lo abre; abierto, muestra lo de ese cliente.
  await ema.locator('.link-historial-cliente').click();
  await expect(botones).toHaveCount(5);
  await expect(ema.getByRole('button', { name: 'WhatsApp' })).toBeVisible();
  expect(await sobra()).toBe(0);

  // Abrir otro cierra el anterior, y sigue abierto cuando la lista se redibuja.
  await taller.fila({ cliente: 'Maximiliano' }).locator('.ges-falla').click();
  await expect(botones).toHaveCount(5);
  await expect(ema).not.toHaveClass(/abierta/);
  expect(await sobra()).toBe(0);
  await page.evaluate(() => renderTable());
  await expect(taller.fila({ cliente: 'Maximiliano' })).toHaveClass(/abierta/);
  await taller.fila({ cliente: 'Maximiliano' }).locator('.fila-mas').click();
  await expect(botones).toHaveCount(0);

  // El estado y COBRAR se tocan sin abrir el renglón.
  await ema.locator('.badge-status').click();
  await expect(page.locator('#statusModal')).toBeVisible();
  await expect(ema).not.toHaveClass(/abierta/);
  await page.evaluate(() => { document.getElementById('statusModal').style.display = 'none'; });
  await dino.getByRole('button', { name: 'COBRAR' }).click();
  await expect(page.locator('#btnConfirmarEntrega')).toBeVisible();
  await expect(dino).not.toHaveClass(/abierta/);
});
