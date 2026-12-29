// POST /arca/<accion> — facturación electrónica con ARCA. Todo pide la sesión de Mi Taller Web.
// Acciones del administrador: panel, pedido, certificado, taller, probar.
// Acciones del taller (solo si el administrador lo activó): orden, facturar, anular.
import { crearPedido, leerCertificado } from "./_firma.js";
import { ErrorArca, consultar, estadoServidor, pedirAcceso, solicitarCAE, ultimoNumero } from "./_arca.js";
import { Aviso, ambienteDe, cifrar, controlarSesion, cuitValido, descifrar, prepararTablas } from "./_base.js";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const texto = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
const soloNumeros = (v) => String(v ?? "").replace(/\D/g, "");
const hoy = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, "");   // hora argentina
const ESPERA = 90000;   // hasta acá, un pedido sin respuesta puede seguir en curso
const TOPE_SIN_IDENTIFICAR = 1000000000;   // $10.000.000 en centavos (RG 5700/2025)
const NOTA = { 1: 3, 6: 8, 11: 13 };       // factura -> su nota de crédito
const CONDICIONES = [1, 4, 5, 6, 13, 16];  // condición de IVA del cliente, con los códigos de ARCA

const certDe = (env, amb) => env.DB.prepare("SELECT * FROM arca_certificados WHERE ambiente = ?").bind(amb).first();

// Permiso de acceso guardado; si venció, pide otro.
async function accesoArca(env, amb) {
  const c = await certDe(env, amb);
  if (!c || !c.cert) throw new Aviso("Todavía no está cargado el certificado de ARCA.", 409);
  if (c.vence < Date.now()) throw new Aviso("El certificado de ARCA está vencido. Hay que sacar uno nuevo.", 409);
  if (c.acceso && c.acceso_vence > Date.now() + 300000) return JSON.parse(await descifrar(env, c.acceso));
  let a;
  try { a = await pedirAcceso(amb, await descifrar(env, c.llave), c.cert); }
  catch (e) {
    if (!/ya posee un TA/i.test(e.falla || "")) throw e;
    // Otro pedido lo sacó recién: se usa ese.
    const otro = await certDe(env, amb);
    if (otro.acceso && otro.acceso_vence > Date.now()) return JSON.parse(await descifrar(env, otro.acceso));
    throw new Aviso("ARCA pide esperar unos 10 minutos antes de volver a conectarse.", 503);
  }
  await env.DB.prepare("UPDATE arca_certificados SET acceso = ?, acceso_vence = ? WHERE ambiente = ?")
    .bind(await cifrar(env, JSON.stringify({ token: a.token, sign: a.sign })), a.vence, amb).run();
  return a;
}

// ── Comprobantes ──
const fila = (env, id) => env.DB.prepare("SELECT * FROM arca_comprobantes WHERE id = ?").bind(id).first();
const borrar = (env, id) => env.DB.prepare("DELETE FROM arca_comprobantes WHERE id = ? AND estado = 'pendiente'").bind(id).run();

async function confirmar(env, f, r) {
  const pasos = [env.DB.prepare("UPDATE arca_comprobantes SET estado = 'ok', cae = ?, cae_vto = ?, avisos = ? WHERE id = ?")
    .bind(r.cae, r.cae_vto, r.avisos || "", f.id)];
  if (f.asociada) pasos.push(env.DB.prepare("UPDATE arca_comprobantes SET anulada = 1 WHERE id = ?").bind(f.asociada));
  await env.DB.batch(pasos);
  return fila(env, f.id);
}

// Un pedido quedó sin respuesta: se le pregunta a ARCA si ese número salió, para no facturar dos veces.
async function resolverPendiente(env, amb, acceso, f) {
  if (Date.now() - f.creada < ESPERA) throw new Aviso("Hay un comprobante en curso. Esperá dos minutos y tocá de nuevo: no se va a duplicar.", 409);
  const r = await consultar(amb, acceso, f);
  const esEste = r && r.importe === f.importe && r.doc_tipo === f.doc_tipo && String(r.doc_nro || 0) === f.doc_nro && r.fecha === f.fecha;
  if (esEste) return confirmar(env, f, r);
  await borrar(env, f.id);
  return null;
}

// Reserva el número, pide el CAE y guarda el resultado.
async function emitir(env, amb, acceso, d, asociado) {
  for (let intento = 0; ; intento++) {
    const numero = (await ultimoNumero(amb, acceso, d)) + 1;
    const n = { ...d, ambiente: amb, numero, estado: "pendiente", creada: Date.now(), fecha: hoy() };
    const cols = Object.keys(n);
    let id;
    try {
      id = (await env.DB.prepare(`INSERT INTO arca_comprobantes (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
        .bind(...Object.values(n)).run()).meta.last_row_id;
    } catch (e) {
      if (!/UNIQUE/i.test(String(e && e.message))) throw e;
      const ocupa = await env.DB.prepare("SELECT * FROM arca_comprobantes WHERE ambiente = ? AND cuit = ? AND pto = ? AND tipo = ? AND numero = ? AND estado = 'pendiente'")
        .bind(amb, d.cuit, d.pto, d.tipo, numero).first();
      if (!ocupa || intento > 1) throw new Aviso("Se está emitiendo otro comprobante. Probá de nuevo en un momento.", 409);
      await resolverPendiente(env, amb, acceso, ocupa);
      continue;
    }
    let r;
    try { r = await solicitarCAE(amb, acceso, n, asociado); }
    catch (e) {
      if (e instanceof ErrorArca && !e.dudoso) { await borrar(env, id); throw e; }
      throw new Aviso("ARCA no confirmó si el comprobante salió. Esperá dos minutos y tocá de nuevo: no se va a duplicar.", 504);
    }
    return confirmar(env, { id, asociada: d.asociada }, r);
  }
}

const publico = (f) => f && {
  id: f.id, ambiente: f.ambiente, cuit: f.cuit, pto: f.pto, tipo: f.tipo, numero: f.numero, estado: f.estado, fecha: f.fecha,
  concepto: f.concepto, importe: f.importe, neto: f.neto, iva: f.iva, doc_tipo: f.doc_tipo, doc_nro: f.doc_nro, cond_iva: f.cond_iva,
  cliente: f.cliente, detalle: f.detalle, emisor: JSON.parse(f.emisor), cae: f.cae, cae_vto: f.cae_vto, avisos: f.avisos,
  anulada: !!f.anulada, nota: !!f.asociada, asociada: f.asociada,
};

async function tallerActivo(env, amb, usuario) {
  const t = await env.DB.prepare("SELECT * FROM arca_talleres WHERE ambiente = ? AND usuario = ? AND activo = 1").bind(amb, usuario).first();
  if (!t) throw new Aviso("La facturación no está activada en este taller.", 403);
  return t;
}
const facturaVigente = (env, amb, usuario, orden) =>
  env.DB.prepare("SELECT * FROM arca_comprobantes WHERE ambiente = ? AND usuario = ? AND orden = ? AND asociada IS NULL AND anulada = 0")
    .bind(amb, usuario, orden).first();

const TALLER = {
  async orden(env, amb, usuario, q) {
    const t = await tallerActivo(env, amb, usuario);
    const { results } = await env.DB.prepare("SELECT * FROM arca_comprobantes WHERE ambiente = ? AND usuario = ? AND orden = ? ORDER BY id")
      .bind(amb, usuario, ordenDe(q)).all();
    return { ambiente: amb, condicion: t.condicion, comprobantes: results.map(publico) };
  },

  async facturar(env, amb, usuario, q) {
    const t = await tallerActivo(env, amb, usuario);
    const orden = ordenDe(q);
    const importe = Math.round(Number(q.importe) * 100);
    if (!(importe > 0) || importe > 1e13) throw new Aviso("El importe no es válido.");
    const cond = Number(q.condicion);
    if (!CONDICIONES.includes(cond)) throw new Aviso("Elegí la condición de IVA del cliente.");
    const doc = soloNumeros(q.documento);
    const conCuit = cond !== 5;
    if (conCuit && !cuitValido(doc)) throw new Aviso("El CUIT del cliente no es válido.");
    if (!conCuit && doc && !cuitValido(doc) && !/^\d{7,8}$/.test(doc)) throw new Aviso("El DNI o CUIT del cliente no es válido.");
    if (!doc && importe >= TOPE_SIN_IDENTIFICAR) throw new Aviso("Desde $10.000.000 hay que poner el DNI o CUIT del cliente.");
    const detalle = texto(q.detalle, 300);
    if (!detalle) throw new Aviso("Escribí qué se factura.");
    const inscripto = t.condicion === "inscripto";
    const tipo = !inscripto ? 11 : [1, 6, 13, 16].includes(cond) ? 1 : 6;
    const neto = inscripto ? Math.round(importe * 100 / 121) : importe;
    const acceso = await accesoArca(env, amb);
    const previa = await facturaVigente(env, amb, usuario, orden);
    if (previa) {
      if (previa.estado === "ok") return { comprobante: publico(previa), repetida: true };
      const r = await resolverPendiente(env, amb, acceso, previa);
      if (r) return { comprobante: publico(r), repetida: true };
    }
    const f = await emitir(env, amb, acceso, {
      usuario, orden, cuit: t.cuit, pto: t.pto, tipo, concepto: q.venta ? 1 : 3, importe, neto, iva: importe - neto,
      doc_tipo: !doc ? 99 : doc.length === 11 ? 80 : 96, doc_nro: doc || "0", cond_iva: cond,
      cliente: texto(q.cliente, 120), detalle,
      emisor: JSON.stringify({ razon: t.razon, domicilio: t.domicilio, iibb: t.iibb, inicio: t.inicio, condicion: t.condicion }),
    });
    return { comprobante: publico(f) };
  },

  // Una factura no se borra: se anula con una nota de crédito por el total.
  async anular(env, amb, usuario, q) {
    await tallerActivo(env, amb, usuario);
    const f = await fila(env, Number(q.id) || 0);
    if (!f || f.ambiente !== amb || f.usuario !== usuario || f.asociada || f.estado !== "ok") throw new Aviso("No se encontró la factura.", 404);
    const acceso = await accesoArca(env, amb);
    const previa = await env.DB.prepare("SELECT * FROM arca_comprobantes WHERE asociada = ?").bind(f.id).first();
    if (previa) {
      if (previa.estado === "ok") return { comprobante: publico(previa), repetida: true };
      const r = await resolverPendiente(env, amb, acceso, previa);
      if (r) return { comprobante: publico(r), repetida: true };
    }
    const n = await emitir(env, amb, acceso, {
      usuario, orden: f.orden, asociada: f.id, cuit: f.cuit, pto: f.pto, tipo: NOTA[f.tipo], concepto: f.concepto,
      importe: f.importe, neto: f.neto, iva: f.iva, doc_tipo: f.doc_tipo, doc_nro: f.doc_nro, cond_iva: f.cond_iva,
      cliente: f.cliente, detalle: texto("Anula: " + f.detalle, 300), emisor: f.emisor,
    }, f);
    return { comprobante: publico(n) };
  },
};
function ordenDe(q) {
  const o = String(q.orden || "");
  if (!/^[\w-]{1,80}$/.test(o)) throw new Aviso("Orden inválida.");
  return o;
}

const ADMIN = {
  async panel(env, amb) {
    const c = await certDe(env, amb);
    const { results } = await env.DB.prepare("SELECT * FROM arca_talleres WHERE ambiente = ? ORDER BY razon").bind(amb).all();
    return {
      ambiente: amb, cuit: c && (c.cuit || c.cuit_nuevo), vence: (c && c.cert && c.vence) || null, pedido: (c && c.csr_nuevo) || null,
      talleres: results.map(({ ambiente, ...t }) => ({ ...t, activo: !!t.activo })),
    };
  },

  async pedido(env, amb, q) {
    const cuit = soloNumeros(q.cuit);
    if (!cuitValido(cuit)) throw new Aviso("El CUIT no es válido.");
    const p = await crearPedido({ cuit, nombre: texto(q.nombre, 60) || "Mi Taller Web", alias: "mitallerweb" });
    // El certificado en uso, si hay, sigue andando hasta que se cargue el nuevo.
    await env.DB.prepare("INSERT INTO arca_certificados (ambiente, cuit_nuevo, llave_nueva, publica_nueva, csr_nuevo) VALUES (?1, ?2, ?3, ?4, ?5) " +
      "ON CONFLICT(ambiente) DO UPDATE SET cuit_nuevo = ?2, llave_nueva = ?3, publica_nueva = ?4, csr_nuevo = ?5")
      .bind(amb, cuit, await cifrar(env, p.llave), p.publica, p.csr).run();
    return { pedido: p.csr };
  },

  async certificado(env, amb, q) {
    const c = await certDe(env, amb);
    if (!c || !c.llave_nueva) throw new Aviso("Primero creá el pedido de certificado.", 409);
    let datos;
    try { datos = leerCertificado(q.certificado); }
    catch { throw new Aviso("Eso no parece un certificado. Tiene que empezar con BEGIN CERTIFICATE."); }
    if (datos.publica !== c.publica_nueva) throw new Aviso("Ese certificado no corresponde al último pedido que creaste acá.");
    if (datos.vence < Date.now()) throw new Aviso("Ese certificado está vencido.");
    await env.DB.prepare("UPDATE arca_certificados SET cuit = cuit_nuevo, llave = llave_nueva, cert = ?, vence = ?, cuit_nuevo = NULL, " +
      "llave_nueva = NULL, publica_nueva = NULL, csr_nuevo = NULL, acceso = NULL, acceso_vence = NULL WHERE ambiente = ?")
      .bind(String(q.certificado).trim(), datos.vence, amb).run();
    return { vence: datos.vence };
  },

  async taller(env, amb, q) {
    const usuario = String(q.taller || "");
    if (usuario !== "Admin" && !/^\d{6,20}$/.test(usuario)) throw new Aviso("El taller se identifica con su número de WhatsApp de ingreso.");
    const cuit = soloNumeros(q.cuit), pto = Number(q.pto);
    if (!cuitValido(cuit)) throw new Aviso("El CUIT del taller no es válido.");
    if (!Number.isInteger(pto) || pto < 1 || pto > 99998) throw new Aviso("El punto de venta no es válido.");
    if (!["monotributo", "inscripto", "exento"].includes(q.condicion)) throw new Aviso("Elegí la condición del taller.");
    const razon = texto(q.razon, 120), domicilio = texto(q.domicilio, 160);
    if (!razon || !domicilio) throw new Aviso("Completá el nombre y el domicilio del taller.");
    await env.DB.prepare("INSERT INTO arca_talleres (ambiente, usuario, cuit, pto, condicion, razon, domicilio, iibb, inicio, activo) " +
      "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ON CONFLICT(ambiente, usuario) DO UPDATE SET cuit = ?3, pto = ?4, condicion = ?5, " +
      "razon = ?6, domicilio = ?7, iibb = ?8, inicio = ?9, activo = ?10")
      .bind(amb, usuario, cuit, pto, q.condicion, razon, domicilio, texto(q.iibb, 30), texto(q.inicio, 10), q.activo ? 1 : 0).run();
    return { ok: true };
  },

  // Controla toda la cadena sin emitir nada.
  async probar(env, amb, q) {
    if (!(await estadoServidor(amb))) throw new Aviso("ARCA informa que su sistema está caído. Probá más tarde.", 503);
    const acceso = await accesoArca(env, amb);
    const t = await env.DB.prepare("SELECT * FROM arca_talleres WHERE ambiente = ? AND usuario = ?").bind(amb, String(q.taller || "")).first();
    if (!t) return { ok: true };
    const tipo = t.condicion === "inscripto" ? 6 : 11;
    return { ok: true, ultima: await ultimoNumero(amb, acceso, { cuit: t.cuit, pto: t.pto, tipo }) };
  },
};

export async function onRequestPost({ request, env, params }) {
  try {
    const accion = params.accion;
    const admin = Object.hasOwn(ADMIN, accion);
    if (!admin && !Object.hasOwn(TALLER, accion)) return json({ error: "No existe." }, 404);
    let q;
    try { q = await request.json(); } catch { q = null; }
    if (!q || typeof q !== "object") return json({ error: "Datos inválidos." }, 400);
    const usuario = String(q.usuario || "");
    await controlarSesion(request, env, usuario, admin);
    await prepararTablas(env);
    const amb = ambienteDe(env);
    return json(await (admin ? ADMIN[accion](env, amb, q) : TALLER[accion](env, amb, usuario, q)));
  } catch (e) {
    if (e instanceof Aviso || e instanceof ErrorArca) return json({ error: e.message }, e.status);
    console.error("arca:", e && e.stack);
    return json({ error: "Algo falló en el servidor. Probá de nuevo." }, 500);
  }
}
