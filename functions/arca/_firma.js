// Pedido de certificado (CSR) y firma del acceso a ARCA (CMS), sin librerías externas.
// Los dos son estructuras DER: tipo + largo + contenido.

const enc = new TextEncoder();
export const aB64 = (b) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
export const deB64 = (s) => Uint8Array.from(atob(String(s).replace(/\s+/g, "")), (c) => c.charCodeAt(0));

function unir(...partes) {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
}
function der(tipo, ...partes) {
  const c = unir(...partes);
  const largo = [];
  if (c.length < 128) largo.push(c.length);
  else { for (let n = c.length; n; n = Math.floor(n / 256)) largo.unshift(n % 256); largo.unshift(128 + largo.length); }
  return unir(Uint8Array.of(tipo, ...largo), c);
}
const SEQ = 0x30, SET = 0x31, OCTETOS = 0x04, BITS = 0x03, UTF8 = 0x0c, IMPRIMIBLE = 0x13;
function oid(texto) {
  const [a, b, ...resto] = texto.split(".").map(Number);
  const out = [a * 40 + b];
  for (let n of resto) {
    const p = [n & 127];
    while ((n = Math.floor(n / 128))) p.unshift((n & 127) | 128);
    out.push(...p);
  }
  return der(0x06, Uint8Array.from(out));
}
const entero = (n) => der(0x02, Uint8Array.of(n));
const NULO = Uint8Array.of(5, 0);
const RSA_SHA256 = () => der(SEQ, oid("1.2.840.113549.1.1.11"), NULO);
const SHA256 = () => der(SEQ, oid("2.16.840.1.101.3.4.2.1"), NULO);

const ALGORITMO = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const firmar = async (llave, datos) => new Uint8Array(await crypto.subtle.sign(ALGORITMO.name, llave, datos));

const pem = (nombre, bytes) => `-----BEGIN ${nombre}-----\n${aB64(bytes).match(/.{1,64}/g).join("\n")}\n-----END ${nombre}-----\n`;

// Crea la llave privada y el pedido de certificado para un CUIT.
export async function crearPedido({ cuit, nombre, alias }) {
  const par = await crypto.subtle.generateKey(
    { ...ALGORITMO, modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1) }, true, ["sign", "verify"]);
  const publica = new Uint8Array(await crypto.subtle.exportKey("spki", par.publicKey));
  const campo = (id, tipo, v) => der(SET, der(SEQ, oid(id), der(tipo, enc.encode(v))));
  const sujeto = der(SEQ,
    campo("2.5.4.6", IMPRIMIBLE, "AR"), campo("2.5.4.10", UTF8, nombre),
    campo("2.5.4.3", UTF8, alias), campo("2.5.4.5", IMPRIMIBLE, "CUIT " + cuit));
  const info = der(SEQ, entero(0), sujeto, publica, Uint8Array.of(0xa0, 0));
  const firma = await firmar(par.privateKey, info);
  return {
    llave: aB64(new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey))),
    publica: aB64(publica),
    csr: pem("CERTIFICATE REQUEST", der(SEQ, info, RSA_SHA256(), der(BITS, Uint8Array.of(0), firma))),
  };
}

function leer(b, i) {
  if (i + 2 > b.length) throw new Error("certificado cortado");
  let largo = b[i + 1], ini = i + 2;
  if (largo & 128) {
    const n = largo & 127;
    if (n > 4) throw new Error("certificado inválido");
    largo = 0;
    for (let k = 0; k < n; k++) largo = largo * 256 + b[ini + k];
    ini += n;
  }
  if (ini + largo > b.length) throw new Error("certificado cortado");
  return { tipo: b[i], todo: b.subarray(i, ini + largo), dato: b.subarray(ini, ini + largo), ini, fin: ini + largo };
}
function hora(t) {
  let s = new TextDecoder().decode(t.dato);
  if (t.tipo === 0x17) s = (s.slice(0, 2) < "50" ? "20" : "19") + s;
  return Date.UTC(+s.slice(0, 4), s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14));
}

// Saca del certificado lo que hace falta para firmar y para controlarlo.
export function leerCertificado(texto) {
  const m = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/.exec(String(texto || ""));
  if (!m) throw new Error("no es un certificado");
  const bytes = deB64(m[1]);
  const cert = leer(bytes, 0);
  const tbs = leer(bytes, cert.ini);
  let i = tbs.ini;
  const partes = [];
  while (i < tbs.fin) { const p = leer(bytes, i); partes.push(p); i = p.fin; }
  if (partes[0].tipo === 0xa0) partes.shift();               // versión
  const [serie, , emisor, validez, , publica] = partes;
  const desde = leer(bytes, validez.ini);
  return {
    der: bytes.subarray(0, cert.fin), serie: serie.todo, emisor: emisor.todo,
    desde: hora(desde), vence: hora(leer(bytes, desde.fin)), publica: aB64(publica.todo),
  };
}

// Firma un texto como CMS (SignedData) con el contenido adentro. Devuelve base64.
export async function firmarCMS(texto, llaveB64, certPem) {
  const cert = leerCertificado(certPem);
  const llave = await crypto.subtle.importKey("pkcs8", deB64(llaveB64), ALGORITMO, false, ["sign"]);
  const datos = enc.encode(texto);
  const resumen = new Uint8Array(await crypto.subtle.digest("SHA-256", datos));
  const ahora = new Date().toISOString().replace(/[-:T]/g, "").slice(2, 14) + "Z";
  const DATA = oid("1.2.840.113549.1.7.1");
  const attr = (id, v) => der(SEQ, oid(id), der(SET, v));
  // En un SET los elementos van ordenados; estos tres ya quedan en orden por su largo.
  const attrs = unir(
    attr("1.2.840.113549.1.9.3", DATA),
    attr("1.2.840.113549.1.9.5", der(0x17, enc.encode(ahora))),
    attr("1.2.840.113549.1.9.4", der(OCTETOS, resumen)));
  const firma = await firmar(llave, der(SET, attrs));
  const firmante = der(SEQ, entero(1), der(SEQ, cert.emisor, cert.serie), SHA256(), der(0xa0, attrs),
    der(SEQ, oid("1.2.840.113549.1.1.1"), NULO), der(OCTETOS, firma));
  const cms = der(SEQ, oid("1.2.840.113549.1.7.2"), der(0xa0, der(SEQ,
    entero(1), der(SET, SHA256()), der(SEQ, DATA, der(0xa0, der(OCTETOS, datos))),
    der(0xa0, cert.der), der(SET, firmante))));
  return aB64(cms);
}
