// Las fotos que se borran en la app también se tienen que eliminar de Cloudinary, y solo esas.
const { test, expect } = require('./base');
const conNube = async (...a) => (await import('./fotos-falsa.mjs')).conNube(...a);

const ORDEN = { orden: '1', ordenNum: 1, cliente: 'Ana Prueba', tel: '1122334455', equipo: 'Smartphone', marca: 'Samsung', modelo: 'A54', estado: 'Pendiente', fecha: '1/12/2026', precio: 1000 };
const pendientes = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mtw_fotos_borrar_')).flatMap((k) => JSON.parse(localStorage[k])));

async function conOrden(taller, nube, fotos) {
  await taller.datos(`reparaciones_usuarios/${taller.wa}/ord1`, 'PUT', ORDEN);
  await taller.datos(`fotos_ordenes/${taller.wa}/ord1`, 'PUT', { fotos: fotos.map(nube.link) });
  await taller.ingresar();
  await expect(taller.fila(ORDEN)).toBeVisible();
}

test('Fotos: quitar una de la orden borra esa, y borrar la orden borra el resto', async ({ page, taller }) => {
  const nube = await conNube(page, taller, ['taller/a', 'taller/b', 'c', 'ajena']);
  await conOrden(taller, nube, ['taller/a', 'taller/b', 'c']);
  page.on('dialog', (d) => d.accept());

  await page.evaluate((url) => { idParaFotos = 'ord1'; eliminarFotoExistente(url); }, nube.link('taller/a'));
  await expect.poll(nube.quedan).toEqual(['ajena', 'c', 'taller/b']);
  expect(await taller.datos(`fotos_ordenes/${taller.wa}/ord1/fotos`)).toEqual([nube.link('taller/b'), nube.link('c')]);

  await page.evaluate(() => { idParaBorrar = 'ord1'; document.getElementById('confirmDeleteBtn').click(); });
  await expect(taller.fila(ORDEN)).toHaveCount(0);
  await expect.poll(nube.quedan).toEqual(['ajena']);
  await expect.poll(() => pendientes(page)).toEqual([]);
  expect(await taller.datos('fotos_ordenes/' + taller.wa)).toBeNull();
});

test('Fotos: si Cloudinary no contesta, la orden se borra igual y se reintenta al volver a entrar', async ({ page, taller }) => {
  const muchas = Array.from({ length: 23 }, (_, i) => 'f' + i);   // más de una tanda
  const nube = await conNube(page, taller, muchas);
  await conOrden(taller, nube, muchas);
  nube.caida = true;
  await page.evaluate(() => { idParaBorrar = 'ord1'; document.getElementById('confirmDeleteBtn').click(); });
  await expect(taller.fila(ORDEN)).toHaveCount(0);
  await expect.poll(() => nube.llamadas).toBe(1);
  expect(await pendientes(page)).toHaveLength(23);

  nube.caida = false;
  await page.reload();
  await taller.adentro();
  await expect.poll(nube.quedan, { timeout: 20000 }).toEqual([]);
  await expect.poll(() => pendientes(page)).toEqual([]);
});

test('Fotos: en Stock se borra la anterior al cambiarla, y la que tenía al borrar el artículo', async ({ page, taller }) => {
  const nube = await conNube(page, taller, ['vieja', 'otra']);
  await taller.datos('stock_usuarios/' + taller.wa, 'PUT', {
    art1: { nombre: 'Batería', cantidad: 5, precioVenta: 1, foto: nube.link('vieja') }, art2: { nombre: 'Funda', cantidad: 5, precioVenta: 1, foto: nube.link('otra') },
  });
  await taller.ingresar();
  await page.evaluate(() => showPage('stock'));
  await expect(page.locator('#bodyStock .stock-item')).toHaveCount(2);

  // Cambiar otra cosa no borra nada.
  await page.evaluate(() => editarStock('art1'));
  await page.fill('#stockCantidad', '4');
  await page.click('#btnGuardarStock');
  await expect(page.locator('#stockNombre')).toBeHidden();
  expect(nube.llamadas).toBe(0);

  await page.evaluate(() => editarStock('art1'));
  await page.setInputFiles('#stockFotoGal', { name: 'f.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.locator('#stockFotoVista')).toHaveAttribute('src', /^data:/);
  await page.click('#btnGuardarStock');
  await expect.poll(nube.quedan).toEqual(['nueva2', 'otra']);
  expect(await taller.datos(`stock_usuarios/${taller.wa}/art1/foto`)).toBe(nube.link('nueva2'));

  await page.evaluate(() => { confirmarBorrarStock('art1'); ejecutarBorradoStock(); });
  await expect.poll(nube.quedan).toEqual(['otra']);
});

test('Fotos: eliminar la cuenta borra todas las del taller', async ({ page, taller }) => {
  const nube = await conNube(page, taller, ['a', 'b', 's', 'ajena']);
  await taller.datos(`stock_usuarios/${taller.wa}/art1`, 'PUT', { nombre: 'Funda', cantidad: 1, foto: nube.link('s') });
  await conOrden(taller, nube, ['a', 'b']);
  const avisos = [];
  page.on('dialog', (d) => { avisos.push(d.message()); d.accept(); });
  await page.evaluate(() => abrirEliminarCuenta());
  await page.fill('#elimCuentaPass', taller.clave);
  await page.fill('#elimCuentaTexto', 'ELIMINAR');
  await page.click('#btnConfirmarEliminarCuenta');
  await expect.poll(() => avisos.join()).toContain('todos tus datos fueron eliminados');
  expect(nube.quedan()).toEqual(['ajena']);
});

test('Fotos: el servidor pide sesión y no toca las capturas de Extras', async ({ page, taller }) => {
  const nube = await conNube(page, taller, ['a', 'extras/captura']);
  await taller.datos('extras_catalogo/prueba-fotos', 'PUT', { capturas: [nube.link('extras/captura')] });
  const sesion = 'Bearer ' + taller.sesion.replace(/\.$/, '.firma');
  const pedir = async (fotos, s = sesion) => { const r = await nube.pedir(JSON.stringify({ usuario: taller.wa, fotos }), s); return [r.status, JSON.parse(r.body).pendientes]; };

  expect(await pedir(['a'], '')).toEqual([401, undefined]);
  expect(await pedir([])).toEqual([400, undefined]);
  expect(await pedir(Array(21).fill('a'))).toEqual([400, undefined]);
  expect(await pedir(['extras/captura', 'a&b=1', 5])).toEqual([200, []]);
  expect(nube.quedan()).toEqual(['a', 'extras/captura']);

  const { env } = nube;
  nube.env = {};
  expect(await pedir(['a'])).toEqual([503, undefined]);
  nube.env = { ...env, CLOUDINARY_SECRET: 'otro' };
  expect(await pedir(['a'])).toEqual([200, ['a']]);
  nube.env = env;
  expect(await pedir(['a'])).toEqual([200, []]);
  expect(nube.quedan()).toEqual(['extras/captura']);
  await taller.datos('extras_catalogo/prueba-fotos', 'DELETE');
});
