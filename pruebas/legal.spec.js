const { test, expect, SITIO } = require('./base');

test('Privacidad y condiciones: el título se desliza con el texto y se puede cerrar al final', async ({ page, taller }) => {
  await taller.abrir();
  await page.evaluate(() => openLegal('privacidad'));
  const caja = page.locator('#legal-overlay'), titulo = page.locator('#legal-overlay .legal-head');
  await expect(titulo).toBeInViewport();
  await caja.evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await expect(titulo).not.toBeInViewport();
  await page.locator('#legal-overlay .legal-fin').click();
  await expect(caja).toBeHidden();

  // El link de arrepentimiento tiene que seguir llevando a esa parte, no al principio.
  await page.goto(SITIO + '/#arrepentimiento');
  await expect(page.locator('#legal-arrepentimiento')).toBeInViewport();
});
