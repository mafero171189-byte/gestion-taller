// Conversación con los servidores de ARCA: acceso (WSAA) y facturas (WSFEv1).
import { firmarCMS } from "./_firma.js";

const SERVIDORES = {
  prueba: { acceso: "https://wsaahomo.afip.gov.ar/ws/services/LoginCms", facturas: "https://wswhomo.afip.gov.ar/wsfev1/service.asmx" },
  real: { acceso: "https://wsaa.afip.gov.ar/ws/services/LoginCms", facturas: "https://servicios1.afip.gov.ar/wsfev1/service.asmx" },
};
const NS = "http://ar.gov.afip.dif.FEV1/";

// Error que se le puede mostrar a la persona tal cual. "dudoso" = no sabemos si ARCA llegó a hacerlo.
export class ErrorArca extends Error {
  constructor(mensaje, datos) { super(mensaje); Object.assign(this, { status: 502 }, datos); }
}

export const xmlSeguro = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const deXml = (s) => s.replace(/&(#x?[0-9a-f]+|lt|gt|quot|apos|amp);/gi, (_, e) => {
  const fijo = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[e.toLowerCase()];
  return fijo || String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
});
export const dato = (xml, n) => {
  const m = new RegExp(`<(?:\\w+:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${n}>`).exec(xml || "");
  return m ? m[1].trim() : "";
};
const lista = (xml, n) => [...(xml || "").matchAll(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`, "g"))]
  .map((m) => ({ codigo: dato(m[1], "Code"), texto: deXml(dato(m[1], "Msg")) }));

async function soap(url, accion, cuerpo, espera) {
  let r, texto;
  try {
    r = await fetch(url, {
      method: "POST", signal: AbortSignal.timeout(espera || 20000),
      headers: { "content-type": "text/xml; charset=utf-8", SOAPAction: `"${accion}"` },
      body: '<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body>' +
        cuerpo + "</soapenv:Body></soapenv:Envelope>",
    });
    texto = await r.text();
  } catch {
    throw new ErrorArca("ARCA no está contestando. Probá de nuevo en unos minutos.", { dudoso: true });
  }
  const falla = deXml(dato(texto, "faultstring"));
  if (falla || !r.ok) throw new ErrorArca(falla ? explicar(falla) : "ARCA tuvo un problema (error " + r.status + ").", { falla, dudoso: true });
  return texto;
}

// Pide el permiso de acceso, que dura unas 12 horas.
export async function pedirAcceso(ambiente, llave, cert) {
  const ahora = Date.now();
  const hora = (t) => new Date(t).toISOString().slice(0, 19) + "Z";
  const pedido = '<?xml version="1.0" encoding="UTF-8"?><loginTicketRequest version="1.0"><header>' +
    `<uniqueId>${Math.floor(ahora / 1000)}</uniqueId><generationTime>${hora(ahora - 600000)}</generationTime>` +
    `<expirationTime>${hora(ahora + 600000)}</expirationTime></header><service>wsfe</service></loginTicketRequest>`;
  const cms = await firmarCMS(pedido, llave, cert);
  const xml = deXml(dato(await soap(SERVIDORES[ambiente].acceso, "",
    `<loginCms xmlns="http://wsaa.view.sua.dvadac.desein.afip.gov"><in0>${cms}</in0></loginCms>`), "loginCmsReturn"));
  const acceso = { token: dato(xml, "token"), sign: dato(xml, "sign"), vence: Date.parse(dato(xml, "expirationTime")) };
  if (!acceso.token || !acceso.sign || !acceso.vence) throw new ErrorArca("ARCA no dio el permiso de acceso.");
  return acceso;
}

async function facturas(ambiente, operacion, acceso, cuit, cuerpo, espera) {
  const xml = await soap(SERVIDORES[ambiente].facturas, NS + operacion,
    `<${operacion} xmlns="${NS}">` + (acceso ? `<Auth><Token>${xmlSeguro(acceso.token)}</Token><Sign>${xmlSeguro(acceso.sign)}</Sign><Cuit>${cuit}</Cuit></Auth>` : "") +
    cuerpo + `</${operacion}>`, espera);
  const r = dato(xml, operacion + "Result");
  if (!r) throw new ErrorArca("ARCA contestó algo que no se entiende.", { dudoso: true });
  return r;
}
// Los errores más comunes al configurar, explicados.
function explicar(falla) {
  if (/no autorizado a acceder/i.test(falla)) return "ARCA reconoce tu certificado, pero falta autorizarlo para facturar. Es el paso \"Autorizar el certificado\" de la guía.";
  if (/untrusted|no emitido por AC de confianza/i.test(falla)) return "Ese certificado no es de la página de certificados reales de ARCA. Sacá uno nuevo siguiendo la guía.";
  if (/expired|expirado/i.test(falla)) return "El certificado está vencido. Sacá uno nuevo siguiendo la guía.";
  return "ARCA contestó: " + falla.slice(0, 300);
}
const errores = (r) => lista(dato(r, "Errors"), "Err");
const juntar = (l) => l.map((e) => `${e.texto} (código ${e.codigo})`).join(" · ");

export async function estadoServidor(ambiente) {
  const r = await facturas(ambiente, "FEDummy", null, "", "");
  return ["AppServer", "DbServer", "AuthServer"].every((n) => dato(r, n) === "OK");
}

export async function ultimoNumero(ambiente, acceso, c) {
  const r = await facturas(ambiente, "FECompUltimoAutorizado", acceso, c.cuit, `<PtoVta>${c.pto}</PtoVta><CbteTipo>${c.tipo}</CbteTipo>`);
  const e = errores(r);
  if (e.some((x) => /punto de venta/i.test(x.texto))) {
    throw new ErrorArca(`ARCA no encuentra el punto de venta ${c.pto} para Web Services. Fijate que sea del tipo que dice la guía. Si lo creaste recién, esperá un rato.`, { status: 409 });
  }
  if (e.length) throw new ErrorArca("ARCA contestó: " + juntar(e));
  const n = dato(r, "CbteNro");
  if (!/^\d+$/.test(n)) throw new ErrorArca("ARCA no dijo cuál fue el último número.");
  return parseInt(n, 10);
}

const plata = (centavos) => (centavos / 100).toFixed(2);

// c: fila de arca_comprobantes. asociado: la factura que anula una nota de crédito.
export async function solicitarCAE(ambiente, acceso, c, asociado) {
  const servicio = c.concepto !== 1 ? `<FchServDesde>${c.fecha}</FchServDesde><FchServHasta>${c.fecha}</FchServHasta><FchVtoPago>${c.fecha}</FchVtoPago>` : "";
  const r = await facturas(ambiente, "FECAESolicitar", acceso, c.cuit,
    `<FeCAEReq><FeCabReq><CantReg>1</CantReg><PtoVta>${c.pto}</PtoVta><CbteTipo>${c.tipo}</CbteTipo></FeCabReq><FeDetReq><FECAEDetRequest>` +
    `<Concepto>${c.concepto}</Concepto><DocTipo>${c.doc_tipo}</DocTipo><DocNro>${c.doc_nro}</DocNro><CbteDesde>${c.numero}</CbteDesde><CbteHasta>${c.numero}</CbteHasta>` +
    `<CbteFch>${c.fecha}</CbteFch><ImpTotal>${plata(c.importe)}</ImpTotal><ImpTotConc>0.00</ImpTotConc><ImpNeto>${plata(c.neto)}</ImpNeto><ImpOpEx>0.00</ImpOpEx>` +
    `<ImpTrib>0.00</ImpTrib><ImpIVA>${plata(c.iva)}</ImpIVA>${servicio}<MonId>PES</MonId><MonCotiz>1</MonCotiz><CondicionIVAReceptorId>${c.cond_iva}</CondicionIVAReceptorId>` +
    (asociado ? `<CbtesAsoc><CbteAsoc><Tipo>${asociado.tipo}</Tipo><PtoVta>${asociado.pto}</PtoVta><Nro>${asociado.numero}</Nro><Cuit>${asociado.cuit}</Cuit><CbteFch>${asociado.fecha}</CbteFch></CbteAsoc></CbtesAsoc>` : "") +
    (c.iva ? `<Iva><AlicIva><Id>5</Id><BaseImp>${plata(c.neto)}</BaseImp><Importe>${plata(c.iva)}</Importe></AlicIva></Iva>` : "") +
    "</FECAEDetRequest></FeDetReq></FeCAEReq>", 30000);
  const det = dato(r, "FECAEDetResponse");
  const avisos = lista(dato(det, "Observaciones"), "Obs");
  const cae = dato(det, "CAE");
  if (dato(det, "Resultado") === "A" && cae) return { cae, cae_vto: dato(det, "CAEFchVto"), avisos: juntar(avisos) };
  const motivos = [...avisos, ...errores(r)];
  // Sin motivo escrito no se puede asegurar que la haya rechazado.
  if (!motivos.length) throw new ErrorArca("ARCA contestó algo que no se entiende.", { dudoso: true });
  throw new ErrorArca("ARCA rechazó el comprobante: " + juntar(motivos), { status: 422 });
}

// Busca un comprobante por número. null = ARCA asegura que no existe.
export async function consultar(ambiente, acceso, c) {
  const r = await facturas(ambiente, "FECompConsultar", acceso, c.cuit,
    `<FeCompConsReq><CbteTipo>${c.tipo}</CbteTipo><CbteNro>${c.numero}</CbteNro><PtoVta>${c.pto}</PtoVta></FeCompConsReq>`);
  const e = errores(r);
  if (e.some((x) => x.codigo === "602")) return null;
  if (e.length) throw new ErrorArca("ARCA contestó: " + juntar(e), { dudoso: true });
  const g = dato(r, "ResultGet");
  const cae = dato(g, "CodAutorizacion");
  if (!cae) throw new ErrorArca("ARCA contestó algo que no se entiende.", { dudoso: true });
  return {
    cae, cae_vto: dato(g, "FchVto"), importe: Math.round(parseFloat(dato(g, "ImpTotal")) * 100),
    doc_tipo: +dato(g, "DocTipo"), doc_nro: dato(g, "DocNro"), fecha: dato(g, "CbteFch"),
  };
}
