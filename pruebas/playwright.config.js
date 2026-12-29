// taller.spec.js: lo imprescindible (entrar, cargar una orden, imprimir, cobrar y facturar).
// Un archivo más por cada parte separada de index.html (ayuda.spec.js).
// Usan la app ya compilada (../dist) con una base y un ARCA de mentira que corren acá mismo.
// Nada sale a internet: los datos son inventados y no se toca el Firebase real.
//
// Para correrlas:  npm install && node build.js   (en la raíz)
//                  npm install && npm test        (en esta carpeta; pide Java para la base de mentira)
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  outputDir: 'resultados/detalle',
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'resultados/informe', open: 'never' }], ...(process.env.CI ? [['github']] : [])],
  use: {
    actionTimeout: 10000,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    screenshot: 'only-on-failure',
    trace: process.env.CI ? 'on-first-retry' : 'off',
    launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] },
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    { name: 'computadora', use: { viewport: { width: 1366, height: 850 } } },
  ],
});
