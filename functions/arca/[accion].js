// POST /arca/<accion> — facturación electrónica con ARCA. Todo pide la sesión de Mi Taller Web.
// Cada taller factura con su CUIT y su propio certificado de ARCA.
// Acciones: panel, pedido, certificado, datos, probar, quitar, orden, facturar, anular.
// En modo prueba solo entra el administrador, para que ningún taller haga facturas sin validez.
import { crearPedido, leerCertificado } from "./_firma.js";
import { ErrorArca, consultar, estadoServidor, pedirAcceso, solicitarCAE, ultimoNumero } from "./_arca.js";
import { Aviso, ambienteDe, cifrar, controlarSesion, cuitValido, descifrar, prepararTablas, topeDelPlan } from "./_base.js";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const texto = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
const soloNumeros = (v) => String(v ?? "").replace(/\D/g, "");
const hoy = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, "");   // hora argentina
const ESPERA = 90000;   // hasta acá, un pedido sin respuesta puede seguir en curso
const TOPE_SIN_IDENTIFICAR = 1000000000;   // $10.000.000 en centavos (RG 5700/2025)
const NOTA = { 1: 3, 6: 8, 11: 13 };       // factura -> su nota de crédito
const CONDICIONES = [1, 4, 5, 6, 13, 16];  // condición de IVA del cliente, con los códigos de ARCA

const certDe = (env, amb, usuario) => env.DB.prepare("SELECT * FROM arca_certs WHERE ambiente = ? AND usuario = ?").bind(amb, usuario).first();
const datosDe = (env, amb, usuario) => env.DB.prepare("SELECT * FROM arca_talleres WHERE ambiente = ? AND usuario = ?").bind(amb, usuario).first();

// Permiso de acceso guardado del taller; si venció, pide otro. Devuelve también su CUIT.
async function accesoArca(env, amb, usuario) {
  const c = await certDe(env, amb, usuario);
  if (!c || !c.cert) throw new Aviso("Todavía no está cargado el certificado de ARCA.", 409);
  if (c.vence < Date.now()) throw new Aviso("El certificado de ARCA está vencido. Hay que sacar uno nuevo.", 409);
  if (c.acceso && c.acceso_vence > Date.now() + 300000) return { ...JSON.parse(await descifrar(env, amb, c.acceso)), cuit: c.cuit };
  let a;
  try { a = await pedirAcceso(amb, await descifrar(env, amb, c.llave), c.cert); }
  catch (e) {
    if (!/ya posee un TA/i.test(e.falla || "")) throw e;
    // Otro pedido lo sacó recién: se usa ese.
    const otro = await certDe(env, amb, usuario);
    if (otro.acceso && otro.acceso_vence > Date.now()) return { ...JSON.parse(await descifrar(env, amb, otro.acceso)), cuit: c.cuit };
    throw new Aviso("ARCA pide esperar unos 10 minutos antes de volver a conectarse.", 503);
  }
  await env.DB.prepare("UPDATE arca_certs SET acceso = ?, acceso_vence = ? WHERE ambiente = ? AND usuario = ?")
    .bind(await cifrar(env, amb, JSON.stringify({ token: a.token, sign: a.sign })), a.vence, amb, usuario).run();
  return { ...a, cuit: c.cuit };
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
async function emitir(env, amb, acceso, d, asociado, tope = -1) {
  for (let intento = 0; ; intento++) {
    const numero = (await ultimoNumero(amb, acceso, d)) + 1;
    const n = { ...d, ambiente: amb, numero, estado: "pendiente", creada: Date.now(), fecha: hoy() };
    const cols = Object.keys(n);
    let id;
    try {
      // El tope se controla en la misma escritura: varios pedidos a la vez no lo pueden pasar.
      const { meta } = await env.DB.prepare(`INSERT INTO arca_comprobantes (${cols.join(", ")}) SELECT ${cols.map(() => "?").join(", ")} WHERE ? < 0 OR (${DEL_MES}) < ?`)
        .bind(...Object.values(n), tope, ...delMes(amb, d.usuario, d.cuit), tope).run();
      if (!meta.changes) throw avisoLleno(tope);
      id = meta.last_row_id;
    } catch (e) {
      if (e instanceof Aviso) throw e;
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

async function datosCompletos(env, amb, usuario) {
  const t = await datosDe(env, amb, usuario);
  if (!t) throw new Aviso("Primero completá los datos de tu taller en Mi Perfil > Facturación ARCA.", 409);
  return t;
}
const facturaVigente = (env, amb, usuario, orden) =>
  env.DB.prepare("SELECT * FROM arca_comprobantes WHERE ambiente = ? AND usuario = ? AND orden = ? AND asociada IS NULL AND anulada = 0")
    .bind(amb, usuario, orden).first();

// Facturas del mes contra el tope del plan. No cuentan las anuladas ni las notas de crédito.
// Se suman las de la cuenta y las del CUIT.
// Con UNION cada parte usa su índice; con OR se recorrían las facturas de todos los talleres.
const DEL_MES = "SELECT count(*) FROM arca_comprobantes WHERE id IN (SELECT id FROM arca_comprobantes WHERE ambiente = ? AND usuario = ? " +
  "UNION SELECT id FROM arca_comprobantes WHERE ambiente = ? AND cuit = ?) AND asociada IS NULL AND anulada = 0 AND fecha LIKE ?";
const delMes = (amb, usuario, cuit) => [amb, usuario, amb, cuit || "", hoy().slice(0, 6) + "%"];
const avisoLleno = (tope) => new Aviso(tope ? `Llegaste a las ${tope} facturas de este mes de tu plan. El 1 del mes que viene vas a poder hacer más.` : "Tu plan no incluye facturas.", 403);
async function cupoDe(env, amb, usuario, request) {
  const [p, c] = await Promise.all([topeDelPlan(request, usuario), certDe(env, amb, usuario)]);
  const n = await env.DB.prepare(DEL_MES).bind(...delMes(amb, usuario, c && c.cuit)).first("count(*)");
  return { plan: p.plan, tope: p.tope, vencida: p.vencida, usadas: n };
}
// Para mostrar: si no se puede saber, la pantalla sigue andando sin el contador.
const cupoVisible = (...a) => cupoDe(...a).catch(() => null);
const lleno = (c) => c.tope >= 0 && c.usadas >= c.tope;

const TALLER = {
  async orden(env, amb, usuario, q, request) {
    const [t, c] = await Promise.all([datosDe(env, amb, usuario), certDe(env, amb, usuario)]);
    if (!t || !c || !c.cert) return { falta: true };
    const { results } = await env.DB.prepare("SELECT * FROM arca_comprobantes WHERE ambiente = ? AND usuario = ? AND orden = ? ORDER BY id")
      .bind(amb, usuario, ordenDe(q)).all();
    const cupo = await cupoVisible(env, amb, usuario, request);
    // Si la factura de esta orden quedó a medias, su lugar ya está tomado: se tiene que poder terminar.
    if (cupo && results.some((f) => f.estado === "pendiente" && !f.asociada && f.fecha.startsWith(hoy().slice(0, 6)))) cupo.usadas--;
    return { ambiente: amb, condicion: t.condicion, comprobantes: results.map(publico), cupo };
  },

  async facturar(env, amb, usuario, q, request) {
    const t = await datosCompletos(env, amb, usuario);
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
    const acceso = await accesoArca(env, amb, usuario);
    const previa = await facturaVigente(env, amb, usuario, orden);
    if (previa) {
      if (previa.estado === "ok") return { comprobante: publico(previa), repetida: true };
      const r = await resolverPendiente(env, amb, acceso, previa);
      if (r) return { comprobante: publico(r), repetida: true };
    }
    const cupo = await cupoDe(env, amb, usuario, request);
    if (cupo.vencida) throw new Aviso("Tu licencia está vencida. Renovala para seguir facturando.", 403);
    if (lleno(cupo)) throw avisoLleno(cupo.tope);
    const f = await emitir(env, amb, acceso, {
      usuario, orden, cuit: acceso.cuit, pto: t.pto, tipo, concepto: q.venta ? 1 : 3, importe, neto, iva: importe - neto,
      doc_tipo: !doc ? 99 : doc.length === 11 ? 80 : 96, doc_nro: doc || "0", cond_iva: cond,
      cliente: texto(q.cliente, 120), detalle,
      emisor: JSON.stringify({ razon: t.razon, domicilio: t.domicilio, iibb: t.iibb, inicio: t.inicio, condicion: t.condicion }),
    }, null, cupo.tope);
    return { comprobante: publico(f), cupo: { ...cupo, usadas: cupo.usadas + 1 } };
  },

  // Una factura no se borra: se anula con una nota de crédito por el total.
  async anular(env, amb, usuario, q) {
    const f = await fila(env, Number(q.id) || 0);
    if (!f || f.ambiente !== amb || f.usuario !== usuario || f.asociada || f.estado !== "ok") throw new Aviso("No se encontró la factura.", 404);
    const acceso = await accesoArca(env, amb, usuario);
    if (acceso.cuit !== f.cuit) throw new Aviso("Esa factura se hizo con otro CUIT. Hay que anularla con el certificado de ese CUIT.", 409);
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

Object.assign(TALLER, {
  async panel(env, amb, usuario, q, request) {
    const [c, t, algo, cupo] = await Promise.all([certDe(env, amb, usuario), datosDe(env, amb, usuario),
      env.DB.prepare("SELECT 1 FROM arca_certs WHERE usuario = ? LIMIT 1").bind(usuario).first(), cupoVisible(env, amb, usuario, request)]);
    return {
      cupo, cargado: !!algo, ambiente: amb, cuit: (c && (c.cuit_nuevo || c.cuit)) || null, vence: (c && c.cert && c.vence) || null, pedido: (c && c.csr_nuevo) || null,
      datos: t && { pto: t.pto, condicion: t.condicion, razon: t.razon, domicilio: t.domicilio, iibb: t.iibb, inicio: t.inicio },
    };
  },

  async pedido(env, amb, usuario, q) {
    const cuit = soloNumeros(q.cuit);
    if (!cuitValido(cuit)) throw new Aviso("El CUIT no es válido.");
    const p = await crearPedido({ cuit, nombre: "Mi Taller Web", alias: "mitallerweb" });
    // El certificado en uso, si hay, sigue andando hasta que se cargue el nuevo.
    await env.DB.prepare("INSERT INTO arca_certs (ambiente, usuario, cuit_nuevo, llave_nueva, publica_nueva, csr_nuevo) VALUES (?1, ?2, ?3, ?4, ?5, ?6) " +
      "ON CONFLICT(ambiente, usuario) DO UPDATE SET cuit_nuevo = ?3, llave_nueva = ?4, publica_nueva = ?5, csr_nuevo = ?6")
      .bind(amb, usuario, cuit, await cifrar(env, amb, p.llave), p.publica, p.csr).run();
    return { pedido: p.csr };
  },

  async certificado(env, amb, usuario, q) {
    const c = await certDe(env, amb, usuario);
    if (!c || !c.llave_nueva) throw new Aviso("Primero creá el pedido de certificado.", 409);
    let datos;
    try { datos = leerCertificado(q.certificado); }
    catch { throw new Aviso("Eso no parece un certificado. Tiene que empezar con BEGIN CERTIFICATE."); }
    if (datos.publica !== c.publica_nueva) throw new Aviso("Ese certificado no corresponde al último pedido que creaste acá.");
    if (datos.vence < Date.now()) throw new Aviso("Ese certificado está vencido.");
    await env.DB.prepare("UPDATE arca_certs SET cuit = cuit_nuevo, llave = llave_nueva, cert = ?, vence = ?, cuit_nuevo = NULL, " +
      "llave_nueva = NULL, publica_nueva = NULL, csr_nuevo = NULL, acceso = NULL, acceso_vence = NULL WHERE ambiente = ? AND usuario = ?")
      .bind(String(q.certificado).trim(), datos.vence, amb, usuario).run();
    return { vence: datos.vence };
  },

  async datos(env, amb, usuario, q) {
    const c = await certDe(env, amb, usuario);
    if (!c || !c.cert) throw new Aviso("Primero cargá el certificado.", 409);
    const pto = Number(q.pto);
    if (!Number.isInteger(pto) || pto < 1 || pto > 99998) throw new Aviso("El punto de venta no es válido.");
    if (!["monotributo", "inscripto", "exento"].includes(q.condicion)) throw new Aviso("Elegí la condición del taller.");
    // Las facturas A y B todavía no se probaron contra ARCA.
    if (amb === "real" && q.condicion !== "monotributo") throw new Aviso("Por ahora la facturación es solo para monotributistas.");
    const razon = texto(q.razon, 120), domicilio = texto(q.domicilio, 160);
    if (!razon || !domicilio) throw new Aviso("Completá el nombre y el domicilio del taller.");
    await env.DB.prepare("INSERT INTO arca_talleres (ambiente, usuario, cuit, pto, condicion, razon, domicilio, iibb, inicio) " +
      "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(ambiente, usuario) DO UPDATE SET cuit = ?3, pto = ?4, condicion = ?5, " +
      "razon = ?6, domicilio = ?7, iibb = ?8, inicio = ?9")
      .bind(amb, usuario, c.cuit, pto, q.condicion, razon, domicilio, texto(q.iibb, 30), texto(q.inicio, 10)).run();
    return { ok: true };
  },

  // Borra el CUIT, el certificado (también el de prueba) y los datos. Las facturas hechas quedan guardadas.
  async quitar(env, amb, usuario) {
    await env.DB.batch(["arca_certs", "arca_talleres"].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE usuario = ?`).bind(usuario)));
    return { ok: true };
  },

  // Controla toda la cadena sin emitir nada.
  async probar(env, amb, usuario) {
    if (!(await estadoServidor(amb))) throw new Aviso("ARCA informa que su sistema está caído. Probá más tarde.", 503);
    const t = await datosCompletos(env, amb, usuario);
    const acceso = await accesoArca(env, amb, usuario);
    const tipo = t.condicion === "inscripto" ? 6 : 11;
    return { ok: true, ultima: await ultimoNumero(amb, acceso, { cuit: acceso.cuit, pto: t.pto, tipo }) };
  },
});

export async function onRequestPost({ request, env, params }) {
  try {
    const accion = params.accion;
    if (!Object.hasOwn(TALLER, accion)) return json({ error: "No existe." }, 404);
    let q;
    try { q = await request.json(); } catch { q = null; }
    if (!q || typeof q !== "object") return json({ error: "Datos inválidos." }, 400);
    const usuario = String(q.usuario || "");
    await controlarSesion(request, env, usuario);
    const amb = ambienteDe(request.url, env);
    if (amb === "prueba" && usuario !== "Admin") throw new Aviso("La facturación todavía está en prueba.", 403);
    await prepararTablas(env);
    return json(await TALLER[accion](env, amb, usuario, q, request));
  } catch (e) {
    if (e instanceof Aviso || e instanceof ErrorArca) return json({ error: e.message }, e.status);
    console.error("arca:", e && e.stack);
    return json({ error: "Algo falló en el servidor. Probá de nuevo." }, 500);
  }
}
