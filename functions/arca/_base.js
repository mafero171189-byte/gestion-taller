// Datos de la facturación en D1 (tablas arca_*) y control de quién pide.
import { aB64, deB64 } from "./_firma.js";

export class Aviso extends Error {
  constructor(mensaje, status) { super(mensaje); this.status = status || 400; }
}

// Facturas reales: solo en el sitio publicado y con ABIERTA en true. Las versiones de prueba de
// cada rama (otra dirección) nunca pueden hacer una. Va junto con ARCA_PARA_TODOS de index.html.
// Para frenar todo sin tocar el código: variable ARCA_MODO = prueba en Cloudflare.
const ABIERTA = true;
const SITIO = "mitallerweb.pages.dev";
export const ambienteDe = (url, env) => (ABIERTA && new URL(url).hostname === SITIO && env.ARCA_MODO !== "prueba" ? "real" : "prueba");

const TABLAS = [
  `CREATE TABLE IF NOT EXISTS arca_certs (ambiente TEXT NOT NULL, usuario TEXT NOT NULL, cuit TEXT, llave TEXT, cert TEXT, vence INTEGER,
    cuit_nuevo TEXT, llave_nueva TEXT, publica_nueva TEXT, csr_nuevo TEXT, acceso TEXT, acceso_vence INTEGER,
    PRIMARY KEY (ambiente, usuario))`,
  `CREATE TABLE IF NOT EXISTS arca_talleres (ambiente TEXT NOT NULL, usuario TEXT NOT NULL, cuit TEXT NOT NULL, pto INTEGER NOT NULL,
    condicion TEXT NOT NULL, razon TEXT NOT NULL, domicilio TEXT NOT NULL, iibb TEXT NOT NULL, inicio TEXT NOT NULL,
    PRIMARY KEY (ambiente, usuario))`,
  `CREATE TABLE IF NOT EXISTS arca_comprobantes (id INTEGER PRIMARY KEY AUTOINCREMENT, ambiente TEXT NOT NULL, usuario TEXT NOT NULL,
    orden TEXT NOT NULL, asociada INTEGER, cuit TEXT NOT NULL, pto INTEGER NOT NULL, tipo INTEGER NOT NULL, numero INTEGER NOT NULL,
    estado TEXT NOT NULL, creada INTEGER NOT NULL, fecha TEXT NOT NULL, concepto INTEGER NOT NULL, importe INTEGER NOT NULL,
    neto INTEGER NOT NULL, iva INTEGER NOT NULL, doc_tipo INTEGER NOT NULL, doc_nro TEXT NOT NULL, cond_iva INTEGER NOT NULL,
    cliente TEXT NOT NULL, detalle TEXT NOT NULL, emisor TEXT NOT NULL, cae TEXT, cae_vto TEXT, avisos TEXT, anulada INTEGER NOT NULL DEFAULT 0)`,
  // Un número se reserva una sola vez, y cada orden tiene una sola factura vigente.
  `CREATE UNIQUE INDEX IF NOT EXISTS arca_numero ON arca_comprobantes (ambiente, cuit, pto, tipo, numero)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS arca_orden ON arca_comprobantes (ambiente, usuario, orden) WHERE asociada IS NULL AND anulada = 0`,
  // Para buscar lo de una orden o un taller sin recorrer las facturas de todos.
  `CREATE INDEX IF NOT EXISTS arca_taller ON arca_comprobantes (ambiente, usuario, orden)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS arca_asociada ON arca_comprobantes (asociada) WHERE asociada IS NOT NULL`,
];
let listas = null;
export function prepararTablas(env) {
  if (!env.DB) throw new Aviso("Falta conectar la base de datos en Cloudflare.", 503);
  listas = listas || env.DB.batch(TABLAS.map((t) => env.DB.prepare(t))).catch((e) => { listas = null; throw e; });
  return listas;
}

// ── Cifrado de la llave privada y del permiso de acceso ──
// En modo real, lo que queda en la base no sirve sin el secreto que está en Cloudflare.
async function claveCifrado(env, amb) {
  // El certificado de prueba no sirve para facturar: no pide secreto, así anda también en
  // las versiones de prueba del sitio. El real sí lo pide siempre.
  const secreto = amb === "prueba" ? "certificado-de-prueba-sin-valor" : env.ARCA_CLAVE || env.PRIVATE_KEY;
  if (!secreto) throw new Aviso("Falta el secreto ARCA_CLAVE en Cloudflare.", 503);
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("arca-v1") },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function cifrar(env, amb, texto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await claveCifrado(env, amb), new TextEncoder().encode(texto));
  return aB64(iv) + "." + aB64(new Uint8Array(c));
}
export async function descifrar(env, amb, guardado) {
  const [iv, c] = String(guardado).split(".");
  const clave = await claveCifrado(env, amb);
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, clave, deB64(c)));
  } catch { throw new Aviso("No se puede leer el certificado guardado: cambió el secreto de Cloudflare. Hay que sacar uno nuevo.", 503); }
}

// ── Quién pide ──
// Se le pregunta a Firebase con la sesión de quien llama: solo contesta si esa cuenta es la del taller.
const FIREBASE = "https://github-c3e96-default-rtdb.firebaseio.com";
export const leer = async (ruta, sesion) => {
  const r = await fetch(`${FIREBASE}/${ruta}.json${sesion ? "?auth=" + sesion : ""}`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("Firebase " + r.status);
  return r.json();
};

// Facturas por mes de cada plan. El administrador las cambia en Licencias
// (configuracion/limites/facturas); -1 es sin límite. Si no cargó nada valen estas, que tienen
// que ser las mismas que LIMITES.facturas de index.html.
const FACTURAS_POR_PLAN = { prueba: 3, mensual: 30, anual: -1 };
export async function topeDelPlan(request, usuario) {
  if (usuario === "Admin") return { plan: "admin", tope: -1 };
  const sesion = request.headers.get("Authorization").slice(7);
  try {
    const [tipo, planTipo, vence, cargado] = await Promise.all([leer(`usuarios_registrados/${usuario}/tipoLicencia`, sesion),
      leer(`usuarios_registrados/${usuario}/planTipo`, sesion),
      leer(`usuarios_registrados/${usuario}/fechaExpiracion`, sesion), leer("configuracion/limites/facturas")]);
    // "prueba" es el plan gratis. Un plan pago vencido vuelve al gratis, igual que en la app.
    const vencido = !!vence && vence < Date.now();
    const plan = tipo !== "permanente" || vencido ? "prueba" : planTipo === "anual" ? "anual" : "mensual";
    const tope = cargado && Number.isInteger(cargado[plan]) ? cargado[plan] : FACTURAS_POR_PLAN[plan];
    return { plan, tope };
  } catch { throw new Aviso("No se pudo comprobar tu plan. Probá de nuevo.", 503); }
}

export async function controlarSesion(request, env, usuario, aceptaSuspendida = false) {
  const m = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get("Authorization") || "");
  if (!m) throw new Aviso("Iniciá sesión de nuevo.", 401);
  const admin = usuario === "Admin";
  if (!admin && !/^\d{6,20}$/.test(usuario)) throw new Aviso("Taller inválido.", 400);
  const ruta = admin ? "configuracion/admin/pais" : `usuarios_registrados/${usuario}/estado`;
  let r;
  try { r = await fetch(`${FIREBASE}/${ruta}.json?auth=${m[1]}`, { signal: AbortSignal.timeout(10000) }); }
  catch { throw new Aviso("No se pudo comprobar la sesión. Probá de nuevo.", 503); }
  if (r.status === 401 || r.status === 403) throw new Aviso("No tenés permiso para esto.", 403);
  if (!r.ok) throw new Aviso("No se pudo comprobar la sesión. Probá de nuevo.", 503);
  const v = await r.json();
  if (!admin && !aceptaSuspendida && v === "suspendido") throw new Aviso("La licencia del taller está suspendida.", 403);
}

export function cuitValido(c) {
  if (!/^\d{11}$/.test(c)) return false;
  const s = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((n, p, i) => n + p * c[i], 0);
  const d = (11 - (s % 11)) % 11;
  return d !== 10 && d === +c[10];
}
