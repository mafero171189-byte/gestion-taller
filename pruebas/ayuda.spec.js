const { test, expect } = require('./base');

const abrir = (page) => page.evaluate(() => showPage('ayuda'));

test('la Ayuda se abre y se puede buscar', async ({ page, taller }) => {
  await taller.datos('configuracion/limites/fotos', 'PUT', { prueba: 2, mensual: 5, anual: 15 });
  await taller.ingresar();
  await abrir(page);
  const temas = page.locator('#page-ayuda .faq-accordion');
  await expect(temas).toHaveCount(17);

  await temas.first().locator('summary').click();
  await expect(temas.first().locator('.faq-content')).toBeVisible();

  await page.fill('#ayudaBuscar', 'garantia');
  await expect(temas.filter({ visible: true }).first()).toBeVisible();
  expect(await temas.filter({ visible: true }).count()).toBeLessThan(17);
  await page.fill('#ayudaBuscar', 'zzzz');
  await expect(page.locator('#ayudaSinResultados')).toBeVisible();
  await page.fill('#ayudaBuscar', '');
  await expect(temas.filter({ visible: true })).toHaveCount(17);

  // Los números de cada plan salen de la configuración.
  await expect(page.locator('#faq-texto-fotos')).toContainText('15 con licencia anual');
  await expect(page.locator('#faq-texto-fotos-stock')).toContainText('100 con licencia mensual');
});

test('si falla el archivo de la Ayuda, el resto sigue andando', async ({ page, taller }) => {
  await page.route('**/ayuda.js', (r) => r.abort());
  await taller.ingresar();
  await abrir(page);
  await expect(page.locator('#page-ayuda')).toContainText('No se pudo abrir la Ayuda');
  await page.evaluate(() => showPage('gestion'));
  const o = await taller.cargarOrden({ cliente: 'Zoe Prueba', tel: '1155551234', modelo: 'A54', falla: 'No carga' });
  await expect(taller.fila(o)).toContainText('A54');
});
