const { test, expect } = require('./base');

const BATERIA = { nombre: 'Batería A54', cantidad: 5, costo: 8000, precioVenta: 20000, stockMinimo: 0, codigo: '' };

// Deja un artículo ya cargado y entra a la app.
async function conArticulo(taller, datos = BATERIA) {
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', datos);
  await taller.ingresar();
}
const cantidad = (taller) => taller.datos(`stock_usuarios/${taller.wa}/art1/cantidad`);
const opcionStock = async (page, nombre, opcion) => {
  await filaStock(page, nombre).getByRole('button', { name: 'Opciones de' }).click();
  await page.locator('.stock-menu').getByRole('button', { name: opcion }).click();
};
const filaStock = (page, nombre) => page.locator('#bodyStock .stock-item', { hasText: nombre });

test('Stock: cargar, editar, buscar y borrar un artículo', async ({ page, taller }) => {
  await conArticulo(taller);
  await page.evaluate(() => showPage('stock'));
  await expect(filaStock(page, 'Batería A54')).toContainText('20.000');

  // El formulario está cerrado hasta tocar Agregar.
  await expect(page.locator('#stockNombre')).toBeHidden();
  await page.click('#btnNuevoStock');
  await page.fill('#stockNombre', 'Funda silicona');
  await page.fill('#stockCantidad', '3');
  await page.fill('#stockCosto', '1500');
  await page.fill('#stockPrecio', '4500');
  await page.click('#btnGuardarStock');
  await expect(filaStock(page, 'Funda silicona')).toContainText('4.500');
  const guardado = Object.values(await taller.datos('stock_usuarios/' + taller.wa)).find((a) => a.nombre === 'Funda silicona');
  expect(guardado).toMatchObject({ cantidad: 3, costo: 1500, precioVenta: 4500 });
  await expect(page.locator('#stockNombre')).toHaveValue('');

  await opcionStock(page, 'Funda silicona', 'Editar');
  await expect(page.locator('#stockPrecio')).toHaveValue('4.500');
  await page.fill('#stockCantidad', '1');
  await page.click('#btnGuardarStock');
  await expect(page.locator('#stockNombre')).toBeHidden();
  // Con el mínimo de fábrica (2), una unidad enciende la alerta.
  await expect(page.locator('#campana-stock sup')).toHaveText('1');

  // "Poco stock" deja solo lo que falta; ordenar cambia cuál va primero.
  await page.click('#btnPocoStock');
  await expect(page.locator('#bodyStock .stock-item')).toHaveCount(1);
  await expect(filaStock(page, 'Funda silicona')).toBeVisible();
  await page.click('#btnPocoStock');
  await expect(page.locator('#bodyStock .stock-item').first()).toContainText('Batería A54');
  await page.selectOption('#stockOrden', 'cantidad');
  await expect(page.locator('#bodyStock .stock-item').first()).toContainText('Funda silicona');

  await page.locator('#search-stock').pressSequentially('bater');
  await expect(page.locator('#bodyStock .stock-item')).toHaveCount(1);
  await page.locator('#search-stock').fill('');
  await page.locator('#search-stock').press('End');
  await expect(page.locator('#bodyStock .stock-item')).toHaveCount(2);

  await opcionStock(page, 'Funda silicona', 'Borrar');
  await page.getByRole('button', { name: 'SÍ, BORRAR' }).filter({ visible: true }).click();
  await expect(filaStock(page, 'Funda silicona')).toHaveCount(0);
  expect(Object.keys(await taller.datos('stock_usuarios/' + taller.wa))).toEqual(['art1']);
});

test('Stock: foto opcional, se conserva al editar y se puede quitar', async ({ page, taller }) => {
  const LINK = 'https://res.cloudinary.com/prueba/image/upload/v1/foto.jpg';
  const PUNTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  let subidas = 0, falla = false;
  await page.route('https://api.cloudinary.com/**', (r) => { subidas++; return falla ? r.abort() : r.fulfill({ json: { secure_url: LINK } }); });
  await page.route(LINK, (r) => r.fulfill({ contentType: 'image/png', body: PUNTO }));
  const guardada = () => taller.datos(`stock_usuarios/${taller.wa}/art1/foto`);
  const elegir = async () => {
    await page.setInputFiles('#stockFotoGal', { name: 'foto.png', mimeType: 'image/png', buffer: PUNTO });
    await expect(page.locator('#stockFotoVista')).toBeVisible();
  };
  await conArticulo(taller, { ...BATERIA, codigo: '2000000000015' });
  await page.evaluate(() => showPage('stock'));
  await expect(filaStock(page, 'Batería A54').locator('.stock-codigo')).toHaveText('Cód. 2000000000015');

  // El menú abierto aguanta que la lista se redibuje.
  await filaStock(page, 'Batería A54').getByRole('button', { name: 'Opciones de' }).click();
  await page.evaluate(() => renderStock());
  await expect(page.locator('.stock-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.stock-menu')).toHaveCount(0);

  // Sin foto, el formulario no muestra una imagen rota.
  await opcionStock(page, 'Batería A54', 'Editar');
  await expect(page.locator('#stockNombre')).toBeVisible();
  await expect(page.locator('#stockFotoVista')).toBeHidden();
  await page.click('#btnLimpiarStock');

  // Si no se puede subir, el resto del artículo se guarda igual.
  falla = true;
  await opcionStock(page, 'Batería A54', 'Editar');
  await elegir();
  await page.fill('#stockCantidad', '7');
  await page.click('#btnGuardarStock');
  await expect.poll(() => cantidad(taller), { timeout: 15000 }).toBe(7);
  expect(await guardada()).toBeNull();

  falla = false;
  await expect(page.locator('#stockNombre')).toBeHidden();
  await opcionStock(page, 'Batería A54', 'Editar');
  await elegir();
  await page.click('#btnGuardarStock');
  await expect.poll(guardada).toBe(LINK);
  await expect(filaStock(page, 'Batería A54').locator('.stock-foto img')).toHaveAttribute('src', LINK);
  const antes = subidas;

  // Cambiar otra cosa no toca la foto ni la vuelve a subir.
  await expect(page.locator('#stockNombre')).toBeHidden();
  await opcionStock(page, 'Batería A54', 'Editar');
  await page.fill('#stockCantidad', '6');
  await page.click('#btnGuardarStock');
  await expect.poll(() => cantidad(taller)).toBe(6);
  expect(await guardada()).toBe(LINK);
  expect(subidas).toBe(antes);

  await expect(page.locator('#stockNombre')).toBeHidden();
  await opcionStock(page, 'Batería A54', 'Editar');
  await page.click('#btnQuitarFotoStock');
  await page.click('#btnGuardarStock');
  await expect.poll(guardada).toBeNull();
  await expect(page.locator('.stock-foto')).toHaveCount(0);
});

test('Stock: tocar un artículo abre su ficha y ahí se le pone la foto', async ({ page, taller }) => {
  const LINK = 'https://res.cloudinary.com/prueba/image/upload/v1/ficha.jpg';
  const PUNTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.route('https://api.cloudinary.com/**', (r) => r.fulfill({ json: { secure_url: LINK } }));
  await page.route(LINK, (r) => r.fulfill({ contentType: 'image/png', body: PUNTO }));
  await conArticulo(taller);
  await page.evaluate(() => showPage('stock'));
  const ficha = page.locator('#fichaStockModal');
  await filaStock(page, 'Batería A54').locator('.stock-nombre').click();
  await expect(ficha).toContainText('no tiene foto');
  await expect(ficha).toContainText('20.000');
  await page.setInputFiles('#fichaFotoGal', { name: 'foto.png', mimeType: 'image/png', buffer: PUNTO });
  await expect(ficha.locator('.ficha-foto img')).toHaveAttribute('src', LINK);
  expect(await taller.datos(`stock_usuarios/${taller.wa}/art1`)).toEqual({ nombre: 'Batería A54', cantidad: 5, costo: 8000, precioVenta: 20000, stockMinimo: 0, codigo: '', foto: LINK });

  await page.keyboard.press('Escape');
  await expect(ficha).toBeHidden();
  await expect(filaStock(page, 'Batería A54').locator('.stock-foto img')).toBeVisible();
  // El botón ⋮ no abre la ficha, y desde la ficha se puede editar.
  await filaStock(page, 'Batería A54').getByRole('button', { name: 'Opciones de' }).click();
  await expect(ficha).toBeHidden();
  await page.keyboard.press('Escape');
  await filaStock(page, 'Batería A54').locator('.stock-foto').click();
  await ficha.getByRole('button', { name: 'Editar' }).click();
  await expect(ficha).toBeHidden();
  await expect(page.locator('#stockNombre')).toHaveValue('Batería A54');
  await expect(page.locator('#stockFotoVista')).toBeVisible();
});

test.describe('límite de fotos', () => {
  test.use({ aparte: true });
  test('Stock: las fotos tienen tope según el plan, los artículos no', async ({ page, taller }) => {
    const LINK = 'https://res.cloudinary.com/prueba/image/upload/v1/tope.jpg', OTRO = LINK.replace('tope', 'otra');
    const PUNTO = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
    let subidas = 0;
    await page.route('https://api.cloudinary.com/**', (r) => { subidas++; return r.fulfill({ json: { secure_url: OTRO } }); });
    await page.route('https://res.cloudinary.com/**', (r) => r.fulfill({ contentType: 'image/png', body: PUNTO.buffer }));
    await taller.datos('configuracion/limites', 'PUT', { fotosStock: { prueba: 1, mensual: 2, anual: 9 } });
    await taller.datos('usuarios_registrados/' + taller.wa, 'PATCH', { tipoLicencia: 'prueba', planTipo: null });
    await taller.datos(`stock_usuarios/${taller.wa}/art2`, 'PUT', { ...BATERIA, nombre: 'Funda con foto', foto: LINK });
    await conArticulo(taller);
    await page.evaluate(() => showPage('stock'));
    const ficha = page.locator('#fichaStockModal'), aviso = page.locator('#toast-alert');

    // Sin lugar: avisa en vez de abrir la galería.
    await filaStock(page, 'Batería A54').locator('.stock-nombre').click();
    await expect(ficha).toContainText('1 de 1 artículos con foto');
    await ficha.getByRole('button', { name: 'Galería' }).click();
    await expect(aviso).toContainText('Tu plan permite 1 artículo con foto');
    await expect(aviso).toContainText('Con el plan Anual son 9');
    await page.keyboard.press('Escape');

    // El artículo se carga igual, y si la foto ya no entra se guarda sin ella.
    await page.click('#btnNuevoStock');
    await expect(page.locator('#stockFotoCupo')).toHaveText('· 1 de 1 artículos con foto');
    await page.fill('#stockNombre', 'Cargador');
    await page.fill('#stockCantidad', '4');
    await page.setInputFiles('#stockFotoGal', PUNTO);
    await expect(page.locator('#stockFotoVista')).toBeVisible();
    await page.click('#btnGuardarStock');
    await expect(filaStock(page, 'Cargador')).toBeVisible();
    await expect(aviso).toContainText('guardado sin la foto');
    expect(subidas).toBe(0);
    await page.click('#btnLimpiarStock');

    // El que ya tenía foto la puede cambiar.
    await opcionStock(page, 'Funda con foto', 'Editar');
    const [galeria] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#stock-form-grid').getByRole('button', { name: 'Galería' }).click()]);
    await galeria.setFiles(PUNTO);
    await page.click('#btnGuardarStock');
    await expect.poll(() => taller.datos(`stock_usuarios/${taller.wa}/art2/foto`)).toBe(OTRO);

    // Si el admin sube el límite, se nota sin volver a entrar.
    await taller.datos('configuracion/limites/fotosStock/prueba', 'PUT', 3);
    await filaStock(page, 'Batería A54').locator('.stock-nombre').click();
    await expect(ficha).toContainText('1 de 3 artículos con foto');
    await page.setInputFiles('#fichaFotoGal', PUNTO);
    await expect.poll(() => taller.datos(`stock_usuarios/${taller.wa}/art1/foto`)).toBe(OTRO);
  });

  test('Stock: tope de artículos según el plan, al cargar y al importar', async ({ page, taller }) => {
    await taller.datos('configuracion/limites', 'PUT', { articulosStock: { prueba: 2, mensual: 50, anual: -1 } });
    await taller.datos('usuarios_registrados/' + taller.wa, 'PATCH', { tipoLicencia: 'prueba', planTipo: null });
    await conArticulo(taller);
    await page.evaluate(() => { document.body.click(); showPage('stock'); });
    const cupo = page.locator('#stockCupo'), aviso = page.locator('#toast-alert');
    await expect(cupo).toHaveText('1 de 2 artículos de tu plan');

    // Importar: entran los primeros hasta completar el plan.
    await page.click('.stock-barra .btn-importar');
    const csv = { name: 'stock.csv', mimeType: 'text/csv', buffer: Buffer.from('Nombre,Cantidad\nFunda A,1\nFunda B,2\nFunda C,3\n') };
    await page.setInputFiles('#impArchivo', csv);
    await expect(page.locator('#importarCaja')).toContainText('2 artículos no entran: tu plan permite 2 artículos en el stock y ya tenés 1.');
    await page.click('#impGuardar');
    await page.click('#impListo');
    await expect(filaStock(page, 'Funda A')).toBeVisible();
    await expect(cupo).toHaveText('2 de 2 artículos de tu plan');
    expect(Object.keys(await taller.datos('stock_usuarios/' + taller.wa)).length).toBe(2);

    // Lleno: no deja sumar, pero sí editar.
    await page.click('#btnNuevoStock');
    await expect(aviso).toContainText('Tu plan permite 2 artículos en el stock y ya llegaste');
    await expect(aviso).toContainText('Con el plan Anual no hay límite');
    await expect(page.locator('#stockNombre')).toBeHidden();
    await opcionStock(page, 'Batería A54', 'Editar');
    await page.fill('#stockCantidad', '9');
    await page.click('#btnGuardarStock');
    await expect.poll(() => cantidad(taller)).toBe(9);

    // Si se llena con el formulario abierto, al guardar avisa y no se pierde lo escrito.
    await taller.datos('configuracion/limites/articulosStock/prueba', 'PUT', 3);
    await expect(cupo).toHaveText('2 de 3 artículos de tu plan');
    await page.click('#btnNuevoStock');
    await page.fill('#stockNombre', 'Cargador');
    await page.fill('#stockCantidad', '4');
    await taller.datos('configuracion/limites/articulosStock/prueba', 'PUT', 1);
    await expect(cupo).toHaveText('2 de 1 artículo de tu plan');
    await page.click('#btnGuardarStock');
    await expect(aviso).toContainText('Tu plan permite 1 artículo en el stock');
    await expect(page.locator('#stockNombre')).toHaveValue('Cargador');

    // Con un plan sin tope, el mismo artículo entra y el contador desaparece.
    await taller.datos('usuarios_registrados/' + taller.wa, 'PATCH', { tipoLicencia: 'permanente', planTipo: 'anual', fechaExpiracion: Date.now() + 864e7 });
    await expect(cupo).toBeHidden();
    await page.click('#btnGuardarStock');
    await expect(filaStock(page, 'Cargador')).toBeVisible();
  });

  test('Portada: cuántos artículos entran en el stock de cada plan', async ({ page, taller }) => {
    await page.goto('https://mitallerweb.pages.dev/');
    const li = (p) => page.locator('#landing-li-stock-' + p);
    await expect(li('prueba')).toHaveText('Stock sin límite de artículos, con escáner de barras');
    await expect(li('mensual')).toBeHidden();
    await taller.datos('configuracion/limites/articulosStock', 'PUT', { prueba: 50 });
    await expect(li('prueba')).toHaveText('Hasta 50 artículos en el stock, con escáner de barras');
    await expect(li('mensual')).toHaveText('Stock sin límite de artículos');
    await expect(li('anual')).toBeVisible();
  });

  test('Portada: los planes muestran cuántos artículos pueden tener foto', async ({ page, taller }) => {
    await taller.datos('configuracion/limites', 'PUT', { fotosStock: { prueba: 1, mensual: 120 } });
    await page.goto('https://mitallerweb.pages.dev/');
    await expect(page.locator('#landing-li-fotosstock-prueba')).toHaveText('Hasta 1 artículo del stock con foto');
    await expect(page.locator('#landing-li-fotosstock-mensual')).toHaveText('Hasta 120 artículos del stock con foto');
    await expect(page.locator('#landing-li-fotosstock-anual')).toHaveText('Hasta 500 artículos del stock con foto');
  });
});

test('Stock y Presupuesto: se elige fichas o lista y queda guardado', async ({ page, taller }) => {
  await conArticulo(taller);
  await page.evaluate(() => showPage('stock'));
  await expect(filaStock(page, 'Batería A54')).toBeVisible();
  const lista = page.locator('#page-stock').getByRole('button', { name: 'Lista' });
  if (page.viewportSize().width < 800) await expect(lista).toHaveAttribute('aria-pressed', 'false');
  await lista.click();
  await expect(lista).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await taller.adentro();
  await page.evaluate(() => showPage('stock'));
  await expect(lista).toHaveAttribute('aria-pressed', 'true');
  await filaStock(page, 'Batería A54').locator('.stock-nombre').click();
  await expect(page.locator('#fichaStockModal')).toBeVisible();
  await page.keyboard.press('Escape');
  // Cada pantalla tiene su propia vista.
  await page.evaluate(() => showPage('presupuesto'));
  const fichas = page.locator('#page-presupuesto').getByRole('button', { name: 'Fichas' });
  await fichas.click();
  await expect(fichas).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => showPage('stock'));
  await expect(lista).toHaveAttribute('aria-pressed', 'true');
});

test('Stock: el mínimo de alerta se guarda y se respeta al volver', async ({ page, taller }) => {
  await conArticulo(taller);
  await page.evaluate(() => showPage('stock'));
  await expect(filaStock(page, 'Batería A54')).toBeVisible();
  await expect(page.locator('#campana-stock sup')).toHaveCount(0);
  await page.click('#campana-stock');
  await page.fill('#inputStockMinGlobal', '9');
  await page.click('#btnGuardarStockMinGlobal');
  await expect(page.locator('#campana-stock sup')).toHaveText('1');

  await page.reload();
  await taller.adentro();
  await page.waitForTimeout(1500);
  await page.evaluate(() => showPage('stock'));
  await expect(page.locator('#campana-stock sup')).toHaveText('1');
});

test('Stock: una venta rápida descuenta lo vendido', async ({ page, taller }) => {
  await conArticulo(taller);
  await vender(page);
  await expect.poll(() => cantidad(taller)).toBe(4);
  const ventas = Object.values(await taller.datos('reparaciones_usuarios/' + taller.wa));
  expect(ventas).toEqual([expect.objectContaining({ esVentaRapida: true, precio: 20000, costoRepuesto: 8000 })]);
});

test('Stock: el repuesto de una orden se descuenta y vuelve si se reabre', async ({ page, taller }) => {
  await conArticulo(taller);
  const o = await taller.cargarOrden({ cliente: 'Zoe Prueba', tel: '1155551234', modelo: 'A54', falla: 'Batería', precio: '45000' });
  await usarBateria(page, taller, o);
  await expect.poll(() => cantidad(taller)).toBe(4);
  await expect(taller.fila(o).locator('.badge-status')).toHaveText('Reparado');

  await cambiarEstado(page, taller, o, 'En reparación');
  await expect.poll(() => cantidad(taller)).toBe(5);
});

test('si falla el archivo de Stock, órdenes y ventas siguen descontando', async ({ page, taller }) => {
  await page.route('**/stock.js', (r) => r.abort());
  await conArticulo(taller);
  await page.evaluate(() => showPage('stock'));
  await expect(page.locator('#page-stock')).toContainText('No se pudo abrir Stock');
  await page.evaluate(() => showPage('gestion'));
  await vender(page);
  await expect.poll(() => cantidad(taller)).toBe(4);
  const o = await taller.cargarOrden({ cliente: 'Zoe Prueba', tel: '1155551234', modelo: 'A54', falla: 'Batería' });
  await usarBateria(page, taller, o);
  await expect.poll(() => cantidad(taller)).toBe(3);
});

test('Ventas: vender, verla en Ventas y pasar a Reparaciones', async ({ page, taller }) => {
  await conArticulo(taller);
  await page.evaluate(() => showPage('ventas'));
  await page.fill('#pvBusqueda', 'bater');
  await page.locator('#pvAutocomplete div', { hasText: 'Batería A54' }).first().click();
  await page.click('#pvBtnRegistrar');
  await expect.poll(() => cantidad(taller)).toBe(4);
  await page.reload();
  await taller.adentro();
  await page.evaluate(() => showPage('ventas'));
  await page.click('#ventasSubTab-hechas');
  await expect(page.locator('#ventas-tabla-wrap')).toContainText('Batería A54');
  await expect(page.locator('#pvBusqueda')).toBeHidden();
  await page.click('#ventasSubTab-historial');
  await expect(page.locator('#historial-reparaciones-search')).toBeVisible();
  await expect(page.locator('#ventas-tabla-wrap')).toBeHidden();
});

async function cambiarEstado(page, taller, o, nombre) {
  await taller.fila(o).locator('.badge-status').click();
  await page.locator('#statusModal .status-option', { hasText: nombre }).first().click();
}
async function usarBateria(page, taller, o) {
  await cambiarEstado(page, taller, o, /^\W*Reparado/);
  await page.fill('#repuestoModalUsado', 'bater');
  await page.locator('#autocomplete-repuestoModalUsado div', { hasText: 'Batería A54' }).first().click();
  await page.getByRole('button', { name: 'DESCONTAR (SOLO GUARDAR)' }).click();
}
async function vender(page) {
  await page.click('#btn-top-vr');
  await page.fill('#vrBusqueda', 'bater');
  await page.locator('#vrAutocomplete div', { hasText: 'Batería A54' }).first().click();
  await page.click('#btnRegistrarVenta');
}
