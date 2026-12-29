// POST /fotos — elimina de Cloudinary las fotos que se borraron en la app.
// Cloudinary solo acepta el borrado firmado con la clave secreta, por eso se hace acá y no en el navegador.
// Secretos en Cloudflare: CLOUDINARY_KEY y CLOUDINARY_SECRET.
// Recibe { usuario, fotos: [id, ...] } y contesta { pendientes: [id, ...] } con las que hay que reintentar.
import { Aviso, controlarSesion, leer } from "./arca/_base.js";

const NUBE = "dsbiva6k0";   // la misma de subirACloudinary en index.html
const MAXIMO = 20;          // Cloudflare gratis permite 50 pedidos hacia afuera por llamada

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

// Devuelve true si la foto ya no está (se borró recién o no existía).
async function eliminar(env, id) {
  const datos = { invalidate: "true", public_id: id, timestamp: String(Math.floor(Date.now() / 1000)) };   // en orden alfabético
  const firma = await crypto.subtle.digest("SHA-1",
    new TextEncoder().encode(Object.entries(datos).map(([k, v]) => k + "=" + v).join("&") + env.CLOUDINARY_SECRET));
  const signature = [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    const r = await fetch(`https://api.cloudinary.com/v1_1/${NUBE}/image/destroy`, {
      method: "POST", body: new URLSearchParams({ ...datos, api_key: env.CLOUDINARY_KEY, signature }), signal: AbortSignal.timeout(10000),
    });
    const { result, error } = await r.json();
    if (result === "ok" || result === "not found") return true;
    console.error("Cloudinary no borró la foto:", r.status, error && error.message);
  } catch (e) { console.error("Cloudinary no contestó:", e && e.message); }
  return false;
}

export async function onRequestPost({ request, env }) {
  try {
    const { usuario, fotos } = (await request.json().catch(() => null)) || {};
    if (!Array.isArray(fotos) || !fotos.length || fotos.length > MAXIMO) throw new Aviso("Pedido inválido.", 400);
    // Con la licencia suspendida también se puede: hace falta para eliminar la cuenta.
    await controlarSesion(request, env, String(usuario || ""), true);
    if (!env.CLOUDINARY_KEY || !env.CLOUDINARY_SECRET) throw new Aviso("Faltan las claves de Cloudinary en Cloudflare.", 503);
    // Las capturas publicadas en Extras están en la misma nube y no se tocan.
    const extras = JSON.stringify(await leer("extras_catalogo"));
    const ids = [...new Set(fotos)].filter((id) => typeof id === "string" && /^[\w-]+(\/[\w-]+)*$/.test(id) && !extras.includes(`/${id}.`));
    const listas = await Promise.all(ids.map((id) => eliminar(env, id)));
    return json({ pendientes: ids.filter((id, i) => !listas[i]) });
  } catch (e) {
    if (e instanceof Aviso) return json({ error: e.message }, e.status);
    console.error("fotos:", e && e.message);
    return json({ error: "No se pudieron eliminar las fotos." }, 503);
  }
}
