// Cloudinary de mentira. Corre el código real de functions/fotos.js y anota qué fotos se borraron.
import { createHash } from 'node:crypto';
import { SITIO } from './arca-falsa.mjs';
import { onRequestPost } from '../functions/fotos.js';

export async function conNube(page, taller, ids) {
  const nube = { fotos: new Set(ids), llamadas: 0, caida: false, env: { CLOUDINARY_KEY: '123', CLOUDINARY_SECRET: 'secreto-inventado' } };
  const link = (id) => `https://res.cloudinary.com/dsbiva6k0/image/upload/v1/${id}.jpg`;

  // Lo que el servidor busca afuera. Lo que no está previsto, falla.
  const salir = globalThis.fetch;
  async function afuera(url, op = {}) {
    const u = new URL(String(url));
    if (u.hostname === '127.0.0.1') return salir(url, op);   // la base de mentira
    if (u.hostname.endsWith('.firebaseio.com')) return Response.json(await taller.datos(u.pathname.slice(1).replace(/\.json$/, '')));
    if (u.href !== 'https://api.cloudinary.com/v1_1/dsbiva6k0/image/destroy') throw new Error('Las pruebas no salen a internet: ' + u.hostname);
    if (nube.caida) throw new Error('sin respuesta');
    // Como Cloudinary: sin la firma correcta no borra nada.
    const { signature, api_key, ...firmado } = Object.fromEntries(new URLSearchParams(String(op.body)));
    const texto = Object.keys(firmado).sort().map((k) => `${k}=${firmado[k]}`).join('&');
    if (api_key !== '123' || signature !== createHash('sha1').update(texto + 'secreto-inventado').digest('hex')) {
      return Response.json({ error: { message: 'Invalid Signature' } }, { status: 401 });
    }
    return Response.json({ result: nube.fotos.delete(firmado.public_id) ? 'ok' : 'not found' });
  }

  nube.pedir = async (cuerpo, autorizacion) => {
    globalThis.fetch = afuera;
    try {
      const r = await onRequestPost({ env: nube.env, request: new Request(SITIO + '/fotos', { method: 'POST', body: cuerpo, headers: autorizacion ? { Authorization: autorizacion } : {} }) });
      return { status: r.status, contentType: 'application/json', body: await r.text() };
    } finally { globalThis.fetch = salir; }
  };
  // De a uno, porque mientras tanto se reemplaza fetch.
  let turno = Promise.resolve();
  await page.route(SITIO + '/fotos', (ruta) => (turno = turno.then(async () => {
    nube.llamadas++;
    // La sesión del emulador termina en punto (sin firma) y el servidor exige las tres partes.
    return ruta.fulfill(await nube.pedir(ruta.request().postData(), ruta.request().headers().authorization.replace(/\.$/, '.firma')));
  })));
  await page.route('https://res.cloudinary.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }));
  await page.route('https://api.cloudinary.com/**', (r) => {   // subir una foto nueva
    if (!r.request().url().endsWith('/image/upload')) return r.abort();
    const id = 'nueva' + nube.fotos.size;
    nube.fotos.add(id);
    return r.fulfill({ json: { secure_url: link(id) } });
  });
  return Object.assign(nube, { link, quedan: () => [...nube.fotos].sort() });
}
