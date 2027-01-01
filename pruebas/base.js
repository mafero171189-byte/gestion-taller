// Prepara cada prueba: abre la app compilada con una cuenta nueva inventada.
const { test: base, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), { randomInt } = require('crypto');

const SITIO = 'https://mitallerweb.pages.dev', DIST = path.join(__dirname, '../dist');
const PROYECTO = 'demo-taller', NS = PROYECTO + '-default-rtdb';   // "demo-": nunca existe de verdad en Firebase
const AUTH = 'http://127.0.0.1:9099', BASE = 'http://127.0.0.1:9000';
const CLAVE = 'clave-de-prueba';

// Las librerías que la app baja de internet, tomadas de node_modules.
const LIBRERIAS = {
  'jspdf.umd.min.js': 'jspdf/dist/jspdf.umd.min.js',
  'qrcode.min.js': 'qrcodejs/qrcode.min.js',
  'xlsx.full.min.js': 'xlsx/dist/xlsx.full.min.js',
  'pdf.min.js': 'pdfjs-dist/build/pdf.min.js',
  'pdf.worker.min.js': 'pdfjs-dist/build/pdf.worker.min.js',
};
const leer = (f) => fs.readFileSync(path.join(__dirname, 'node_modules', f));

// Se agrega apenas carga Firebase: manda todo a la base de mentira en vez de la real.
const desvio = (ns) => `;(() => { const iniciar = firebase.initializeApp; firebase.initializeApp = function (conf, ...resto) {
  const app = iniciar.call(firebase, { ...conf, projectId: '${PROYECTO}', databaseURL: 'https://${ns}.firebaseio.com' }, ...resto);
  app.auth().useEmulator('${AUTH}', { disableWarnings: true }); app.database().useEmulator('127.0.0.1', 9000); return app; }; })();`;

const conBase = (ns) => async (ruta, metodo = 'GET', valor) => {
  const r = await fetch(`${BASE}/${ruta}.json?ns=${ns}`, {
    method: metodo, headers: { Authorization: 'Bearer owner' }, body: valor === undefined ? undefined : JSON.stringify(valor),
  });
  if (!r.ok) throw new Error(`Base de mentira: ${r.status} en ${ruta}`);
  return r.json();
};

async function crearCuenta(datos) {
  const local = '11' + String(randomInt(1e8)).padStart(8, '0');
  const wa = '549' + local;
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: wa + '@mitallerweb.com', password: CLAVE, returnSecureToken: true }),
  });
  if (!r.ok) throw new Error('No se pudo crear la cuenta de prueba: ' + await r.text());
  await datos('usuarios_registrados/' + wa, 'PUT', {
    whatsapp: wa, nombreTaller: 'Taller de Prueba', pais: 'AR', estado: 'activo', tipoLicencia: 'permanente', planTipo: 'anual',
    fechaExpiracion: Date.now() + 200 * 864e5,
  });
  return { wa, local, sesion: (await r.json()).idToken };
}

// La cuenta de admin es una sola para todas las pruebas.
async function crearAdmin() {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@mitallerweb.com', password: CLAVE }),
  });
  const error = r.ok ? '' : await r.text();
  if (error && !error.includes('EMAIL_EXISTS')) throw new Error('No se pudo crear el admin de prueba: ' + error);
}

const test = base.extend({
  // Con aparte: true cada prueba usa su propia base. Hace falta para las del panel de admin:
  // lo que cambia ahí (precios, bloqueo total, avisos) les llega a todos los talleres.
  aparte: [false, { option: true }],
  // Una ARCA de mentira para todas las pruebas de un mismo proceso (el servidor prepara la base una sola vez).
  arca: [async ({}, use) => {
    const arca = await (await import('./arca-falsa.mjs')).crearArca();
    await use(arca);
    arca.cerrar();
  }, { scope: 'worker' }],
  taller: async ({ context, page, aparte }, use) => {
    const ns = aparte ? `${PROYECTO}-${randomInt(1e9)}` : NS, datos = conBase(ns);
    const cuenta = await crearCuenta(datos);
    const errores = [], servidor = { arca: null };
    context.on('weberror', (e) => errores.push(e.error().message));

    await context.route('**/*', async (ruta) => {
      const pedido = ruta.request(), u = new URL(pedido.url());
      if (u.hostname === '127.0.0.1') return ruta.continue();
      if (u.origin === SITIO) {
        if (u.pathname.startsWith('/arca/')) {
          if (!servidor.arca) return ruta.abort();
          const r = await servidor.arca.llamar(u.pathname.slice(6), pedido.postData(), pedido.headers().authorization);
          return ruta.fulfill({ status: r.status, contentType: 'application/json', body: r.body });
        }
        const f = path.join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
        return fs.existsSync(f) && fs.statSync(f).isFile() ? ruta.fulfill({ path: f }) : ruta.fulfill({ status: 404, body: '' });
      }
      const nombre = u.pathname.split('/').pop(), js = (body) => ruta.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body });
      if (u.hostname === 'www.gstatic.com' && /^firebase-[a-z-]+-compat\.js$/.test(nombre)) {
        return js(leer('firebase/' + nombre) + (nombre === 'firebase-app-check-compat.js' ? desvio(ns) : ''));
      }
      if (LIBRERIAS[nombre]) return js(leer(LIBRERIAS[nombre]));
      return ruta.abort();   // nada más sale a internet
    });

    const taller = {
      ...cuenta, clave: CLAVE, datos,
      conArca: (arca) => { servidor.arca = arca; },
      async abrir() {
        await page.goto(SITIO + '/');
        const ingresar = page.locator('#landing-page').getByText(/ingresar|iniciar sesi/i).first();
        if (await page.locator('#landing-page').isVisible()) await ingresar.click();
        await expect(page.locator('#userIn')).toBeVisible();
        // A 1,5 s de abrir, la app revisa si tiene que mostrar el ingreso. Una persona nunca
        // termina de entrar antes de eso; la prueba sí, y se pisan.
        await page.waitForTimeout(2000);
      },
      async entrar(clave = CLAVE) {
        await page.fill('#userIn', cuenta.local);
        await page.fill('#passIn', clave);
        await page.click('.btn-login');
      },
      async ingresarAdmin() {
        await crearAdmin();
        await taller.abrir();
        await page.fill('#userIn', 'admin');
        await page.fill('#passIn', CLAVE);
        await page.click('.btn-login');
        await taller.adentro();
      },
      async adentro() {
        await expect(page.locator('#app-content')).toBeVisible({ timeout: 20000 });
        await expect(page.locator('#global-loader')).toBeHidden({ timeout: 20000 });
      },
      async ingresar() { await taller.abrir(); await page.check('#rememberMe'); await taller.entrar(); await taller.adentro(); },
      // Carga una orden por la pantalla y devuelve cómo quedó guardada.
      async cargarOrden(o) {
        const antes = Object.keys(await datos('reparaciones_usuarios/' + cuenta.wa) || {});
        for (const [campo, valor] of Object.entries(o)) await page.fill('#' + campo, valor);
        await page.locator('#btnSubmit:visible, #btnSubmitMobile:visible').click();
        let nueva;
        await expect.poll(async () => {
          const todas = await datos('reparaciones_usuarios/' + cuenta.wa) || {};
          nueva = Object.keys(todas).filter((k) => !antes.includes(k)).map((k) => ({ id: k, ...todas[k] }))[0];
          return !!nueva;
        }, { message: 'la orden tiene que quedar guardada en la base' }).toBe(true);
        return nueva;
      },
      fila: (o) => page.locator('#tableBody tr', { hasText: o.cliente }),
      // En el celular los botones aparecen al abrir el renglón. Devuelve la fila abierta.
      async abrirOrden(o) {
        const fila = taller.fila(o);
        await expect(fila).toBeVisible();
        if (page.viewportSize().width < 800 && !(await fila.getAttribute('class') || '').includes('abierta')) await fila.locator('.ges-falla').click();
        await expect(fila.getByRole('button', { name: '❌' })).toBeVisible();
        return fila;
      },
    };
    await use(taller);
    expect(errores, 'la app no tiene que tirar errores').toEqual([]);
  },
});

// CUIT inventado con el dígito de control bien puesto.
function cuitInventado() {
  for (;;) {
    const c = '20' + String(randomInt(1e8)).padStart(8, '0');
    const d = (11 - [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((n, p, i) => n + p * c[i], 0) % 11) % 11;
    if (d < 10) return c + d;
  }
}

// Texto de un PDF descargado.
async function textoPDF(descarga) {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(await descarga.path())), verbosity: 0 }).promise;
  let t = '';
  for (let i = 1; i <= pdf.numPages; i++) t += (await (await pdf.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ') + '\n';
  return t;
}

module.exports = { test, expect, textoPDF, cuitInventado, SITIO };
