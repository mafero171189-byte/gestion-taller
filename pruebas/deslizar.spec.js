const { test, expect } = require('./base');

test.skip(({ hasTouch }) => !hasTouch, 'deslizar es del celular');

// Dedo de verdad (no eventos inventados): el navegador decide si corre la página, una tabla o nada.
async function deslizar(page, x, y, dx, dy = 0) {
  const cdp = await page.context().newCDPSession(page);
  const dedo = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * i / 8, y: y + dy * i / 8 }] });
  await dedo('touchStart', 0);
  for (let i = 1; i <= 8; i++) await dedo('touchMove', i);
  await dedo('touchEnd');
  await cdp.detach();
}
const elegida = (page, id) => expect(page.locator('#' + id)).toHaveAttribute('aria-selected', 'true');

test('Ventas y Reparaciones: deslizar pasa de pestaña y se frena en las puntas', async ({ page, taller }) => {
  await taller.ingresar();
  await page.evaluate(() => showPage('ventas'));
  const abajo = page.viewportSize().height - 60;   // el espacio vacío, debajo del recuadro
  await deslizar(page, 80, abajo, 200);
  await elegida(page, 'ventasSubTab-nueva');
  await deslizar(page, 300, abajo, -200);
  await elegida(page, 'ventasSubTab-hechas');
  await expect(page.locator('#search-ventas')).toBeVisible();
  await deslizar(page, 300, abajo, -200);
  await elegida(page, 'ventasSubTab-historial');
  await expect(page.locator('#historial-reparaciones-search')).toBeVisible();
  await deslizar(page, 300, abajo, -200);
  await elegida(page, 'ventasSubTab-historial');
  await deslizar(page, 80, abajo, 200);
  await deslizar(page, 80, abajo, 200);
  await elegida(page, 'ventasSubTab-nueva');

  // Empezar arriba de un botón cambia de pestaña, sin apretar el botón.
  const b = await page.locator('#pvBtnDescuento').boundingBox();
  await deslizar(page, b.x + b.width / 2, b.y + b.height / 2, -170);
  await elegida(page, 'ventasSubTab-hechas');
  await page.click('#ventasSubTab-nueva');
  await expect(page.locator('#pvDescuentoWrap')).toBeHidden();
});

test('Ventas y Reparaciones: no cambia al bajar, al escribir, desde el borde ni con una ventana abierta', async ({ page, taller }) => {
  await taller.ingresar();
  await page.evaluate(() => showPage('ventas'));
  const abajo = page.viewportSize().height - 60;
  await deslizar(page, 300, abajo, -110, -300);
  await deslizar(page, 300, abajo, -30);
  await deslizar(page, page.viewportSize().width - 5, abajo, -200);
  await elegida(page, 'ventasSubTab-nueva');
  await page.click('#pvBusqueda');
  const c = await page.locator('#pvBusqueda').boundingBox();
  await deslizar(page, c.x + c.width - 10, c.y + c.height / 2, -170);
  await elegida(page, 'ventasSubTab-nueva');
  await page.evaluate(() => {
    const v = document.createElement('div');
    v.id = 'ventana-de-prueba'; v.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0008';
    document.body.append(v);
  });
  await deslizar(page, 300, abajo, -200);
  await elegida(page, 'ventasSubTab-nueva');
});

test('Ventas y Reparaciones: si había bajado en la lista, vuelve arriba', async ({ page, taller }) => {
  await taller.ingresar();
  await page.evaluate(() => { showPage('ventas'); document.getElementById('ventasPanel-nueva').style.minHeight = '3000px'; window.scrollTo(0, 1500); });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await deslizar(page, 300, 500, -200);
  await elegida(page, 'ventasSubTab-hechas');
  await expect(page.locator('#ventasSubTab-hechas')).toBeInViewport();
});

test.describe('panel de admin', () => {
  test.use({ aparte: true });

  test('Licencias y Mantenimiento: deslizar pasa de pestaña', async ({ page, taller }) => {
    await taller.ingresarAdmin();
    await page.evaluate(() => showPage('usuarios'));
    await expect(page.locator('#userTableBody tr', { hasText: taller.wa })).toBeVisible();
    const t = await page.locator('#licTab-talleres').boundingBox(), y = t.y + t.height / 2;
    await deslizar(page, 300, y, -200);
    await elegida(page, 'licTab-planes');
    await deslizar(page, 300, y, -200);
    await elegida(page, 'licTab-precios');
    await deslizar(page, 80, y, 200);
    await elegida(page, 'licTab-planes');
    await deslizar(page, 80, y, 200);
    await elegida(page, 'licTab-talleres');

    // Una tabla más ancha que la pantalla primero corre de costado; recién en la punta cambia de pestaña.
    const caja = page.locator('#licSec-talleres .table-wrapper');
    await caja.evaluate((c) => { c.querySelector('table').style.minWidth = '700px'; c.scrollIntoView({ block: 'center' }); });
    const m = await caja.boundingBox();
    await deslizar(page, 300, m.y + m.height / 2, -200);
    await elegida(page, 'licTab-talleres');
    await expect.poll(() => caja.evaluate((c) => c.scrollLeft)).toBeGreaterThan(50);
    await caja.evaluate((c) => { c.scrollLeft = 9999; });
    await deslizar(page, 300, m.y + m.height / 2, -200);
    await elegida(page, 'licTab-planes');

    await page.evaluate(() => { showPage('mantenimiento'); window.scrollTo(0, 0); });
    const n = await page.locator('#mantTab-general').boundingBox(), z = n.y + n.height / 2;
    await deslizar(page, 300, z, -200);
    await elegida(page, 'mantTab-copias');
    await deslizar(page, 300, z, -200);
    await elegida(page, 'mantTab-seguridad');
    await deslizar(page, 80, z, 200);
    await elegida(page, 'mantTab-copias');
  });
});
