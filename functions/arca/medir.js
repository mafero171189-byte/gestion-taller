// Temporal: mide si Cloudflare deja crear una llave. No guarda ni muestra nada.
import { crearPedido, firmarCMS } from "./_firma.js";
export async function onRequestGet({ env }) {
  const p = await crearPedido({ cuit: "20123456786", nombre: "Prueba", alias: "prueba" });
  return Response.json({ csr: p.csr.length, base: !!env.DB, secreto: !!(env.ARCA_CLAVE || env.PRIVATE_KEY) });
}
