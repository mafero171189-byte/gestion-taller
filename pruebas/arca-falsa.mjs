// ARCA de mentira + la base D1 en memoria. Corre el código real de functions/arca/.
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SITIO = 'https://mitallerweb.pages.dev';
const BASE = 'http://127.0.0.1:9000', NS = 'demo-taller-default-rtdb';

// Lo que functions/arca usa de D1, sobre SQLite.
function d1() {
  const db = new DatabaseSync(':memory:');
  const preparar = (sql, args = []) => ({
    bind: (...a) => preparar(sql, a),
    first: async (col) => { const f = db.prepare(sql).get(...args); return f ? (col ? f[col] : { ...f }) : null; },
    all: async () => ({ results: db.prepare(sql).all(...args).map((f) => ({ ...f })) }),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  });
  return {
    prepare: (sql) => preparar(sql),
    batch: async (pasos) => {
      db.exec('BEGIN');
      try { const r = []; for (const p of pasos) r.push(await p.run()); db.exec('COMMIT'); return r; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

const dato = (xml, n) => (new RegExp(`<${n}>([^<]*)</${n}>`).exec(xml) || [])[1];
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function crearArca() {
  const dir = mkdtempSync(join(tmpdir(), 'arca-'));
  const archivo = (n) => join(dir, n);
  const ssl = (...a) => execFileSync('openssl', a, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', archivo('ca.key'), '-out', archivo('ca.pem'), '-subj', '/CN=Autoridad de mentira', '-days', '30');

  const emitidas = [];   // lo que ARCA recibió y autorizó
  const env = { DB: d1(), ARCA_CLAVE: 'clave-inventada' };

  function facturas(op, xml) {
    const listo = (r) => new Response(`<soap:Envelope><${op}Response><${op}Result>${r}</${op}Result></${op}Response></soap:Envelope>`);
    if (dato(xml, 'Token') !== 'PERMISO') return new Response('<faultstring>sin permiso</faultstring>', { status: 500 });
    const cuit = dato(xml, 'Cuit'), pto = dato(xml, 'PtoVta'), tipo = dato(xml, 'CbteTipo');
    const suyas = emitidas.filter((f) => f.cuit === cuit && f.pto === pto && f.tipo === tipo);
    if (op === 'FECompUltimoAutorizado') return listo(`<PtoVta>${pto}</PtoVta><CbteTipo>${tipo}</CbteTipo><CbteNro>${suyas.length}</CbteNro>`);
    if (op === 'FECAESolicitar') {
      if (Number(dato(xml, 'CbteDesde')) !== suyas.length + 1) return listo('<Errors><Err><Code>10016</Code><Msg>numero</Msg></Err></Errors>');
      const cae = '76' + String(100000000000 + emitidas.length);
      emitidas.push({ cuit, pto, tipo, cae, importe: dato(xml, 'ImpTotal') });
      return listo(`<FeDetResp><FECAEDetResponse><Resultado>A</Resultado><CAE>${cae}</CAE><CAEFchVto>20991231</CAEFchVto></FECAEDetResponse></FeDetResp>`);
    }
    throw new Error('Operación sin simular: ' + op);
  }

  function acceso(xml) {
    // Como ARCA, solo da el permiso si la firma es de un certificado suyo.
    writeFileSync(archivo('pedido.der'), Buffer.from(dato(xml, 'in0'), 'base64'));
    ssl('cms', '-verify', '-inform', 'DER', '-in', archivo('pedido.der'), '-CAfile', archivo('ca.pem'), '-purpose', 'any');
    const ta = `<loginTicketResponse><header><expirationTime>${new Date(Date.now() + 43200000).toISOString()}</expirationTime></header>` +
      '<credentials><token>PERMISO</token><sign>FIRMA</sign></credentials></loginTicketResponse>';
    return new Response(`<soapenv:Envelope><loginCmsReturn>${escapar(ta)}</loginCmsReturn></soapenv:Envelope>`);
  }

  // Todo lo que el servidor intenta buscar afuera cae acá. Lo que no está previsto, falla.
  const salir = globalThis.fetch;
  globalThis.fetch = async (url, op = {}) => {
    const u = new URL(String(url));
    if (u.hostname === '127.0.0.1') return salir(url, op);
    if (u.hostname.endsWith('.firebaseio.com')) {
      // La base de mentira da sesiones sin firma; ver llamar().
      const sesion = u.searchParams.get('auth');
      return salir(`${BASE}${u.pathname}?ns=${NS}${sesion ? '&auth=' + sesion.replace(/firma$/, '') : ''}`);
    }
    if (u.hostname === 'wsaa.afip.gov.ar') return acceso(op.body);
    if (u.hostname === 'servicios1.afip.gov.ar') return facturas(op.headers.SOAPAction.replace(/"/g, '').split('/').pop(), op.body);
    throw new Error('Las pruebas no salen a internet: ' + u.hostname);
  };

  const { onRequestPost } = await import('../functions/arca/[accion].js');
  // La sesión del emulador termina en punto (sin firma) y el servidor exige las tres partes.
  async function llamar(accion, cuerpo, autorizacion) {
    const r = await onRequestPost({
      env, params: { accion },
      request: new Request(`${SITIO}/arca/${accion}`, { method: 'POST', body: cuerpo, headers: { Authorization: String(autorizacion || '').replace(/\.$/, '.firma') } }),
    });
    return { status: r.status, body: await r.text() };
  }

  // Deja al taller con su certificado y sus datos, como si hubiera seguido la guía.
  async function habilitar(usuario, cuit, sesion) {
    const pedir = async (accion, datos) => {
      const r = await llamar(accion, JSON.stringify({ usuario, ...datos }), 'Bearer ' + sesion);
      if (r.status !== 200) throw new Error(`ARCA de mentira, ${accion}: ${r.status} ${r.body}`);
      return JSON.parse(r.body);
    };
    const { pedido } = await pedir('pedido', { cuit });
    writeFileSync(archivo('taller.csr'), pedido);
    ssl('x509', '-req', '-in', archivo('taller.csr'), '-CA', archivo('ca.pem'), '-CAkey', archivo('ca.key'), '-set_serial', '0x5A1B2C3D', '-days', '30', '-out', archivo('taller.pem'));
    await pedir('certificado', { certificado: readFileSync(archivo('taller.pem'), 'utf8') });
    await pedir('datos', { pto: '3', condicion: 'monotributo', razon: 'Taller de Prueba', domicilio: 'Calle Falsa 123', iibb: cuit, inicio: '01/03/2020' });
  }

  return { llamar, habilitar, emitidas, cerrar: () => { globalThis.fetch = salir; rmSync(dir, { recursive: true, force: true }); } };
}
