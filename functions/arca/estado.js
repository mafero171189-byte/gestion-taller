// GET /arca/estado -> dice si Cloudflare llega a los servidores de ARCA.
// Usa FEDummy, la consulta pública de estado de ARCA: no pide clave ni emite nada.

const SERVIDORES = {
  prueba: "https://wswhomo.afip.gov.ar/wsfev1/service.asmx",
  real: "https://servicios1.afip.gov.ar/wsfev1/service.asmx",
};
const ACCESO = {
  prueba: "https://wsaahomo.afip.gov.ar/ws/services/LoginCms?wsdl",
  real: "https://wsaa.afip.gov.ar/ws/services/LoginCms?wsdl",
};
const PEDIDO = '<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">' +
  '<soap:Body><FEDummy xmlns="http://ar.gov.afip.dif.FEV1/" /></soap:Body></soap:Envelope>';

async function probar(url, opciones, leer) {
  const t = Date.now();
  try {
    const r = await fetch(url, { ...opciones, signal: AbortSignal.timeout(15000) });
    return { http: r.status, ms: Date.now() - t, ...leer(await r.text()) };
  } catch (e) {
    return { error: String((e && e.message) || e).slice(0, 200), ms: Date.now() - t };
  }
}

export async function onRequestGet() {
  const dato = (xml, n) => (new RegExp(`<${n}>([^<]*)</${n}>`).exec(xml) || [])[1] || null;
  const salida = {};
  await Promise.all(Object.keys(SERVIDORES).flatMap((k) => [
    probar(SERVIDORES[k], {
      method: "POST", body: PEDIDO,
      headers: { "content-type": "text/xml; charset=utf-8", SOAPAction: "http://ar.gov.afip.dif.FEV1/FEDummy" },
    }, (x) => ({ app: dato(x, "AppServer"), base: dato(x, "DbServer"), acceso: dato(x, "AuthServer") }))
      .then((v) => { salida["facturas_" + k] = v; }),
    probar(ACCESO[k], {}, (x) => ({ responde: x.includes("loginCms") })).then((v) => { salida["acceso_" + k] = v; }),
  ]));
  return new Response(JSON.stringify(salida, null, 1), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
