// Protege /admin, /admin.html y /api/* con usuario y contraseña (HTTP Basic).
// Las credenciales salen de la tabla "config" de D1 (clave pbkdf2). Si la tabla
// no tiene datos, se usan los secretos ADMIN_USER / ADMIN_PASS como respaldo.
// Todo lo demás del sitio sigue público.

const PROTECTED = (p) => p === "/admin" || p === "/admin.html" || p.startsWith("/api/");

// Comparación en tiempo constante.
function safeEqual(a, b) {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  const n = Math.max(ea.length, eb.length);
  for (let i = 0; i < n; i++) diff |= (ea[i] || 0) ^ (eb[i] || 0);
  return diff === 0;
}

const b64decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Verifica una clave contra "pbkdf2$iter$saltB64$hashB64".
async function verifyPass(pass, stored) {
  const [alg, iterS, saltB64, hashB64] = String(stored).split("$");
  if (alg !== "pbkdf2" || !iterS || !saltB64 || !hashB64) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: b64decode(saltB64), iterations: parseInt(iterS, 10) }, key, 256));
  return safeEqual(btoa(String.fromCharCode(...bits)), hashB64);
}

async function loadDbCreds(env) {
  if (!env.DB) return null;
  try {
    const { results } = await env.DB.prepare(
      "SELECT clave, valor FROM config WHERE clave IN ('admin_user', 'admin_pass_hash')").all();
    const m = Object.fromEntries(results.map((r) => [r.clave, r.valor]));
    return m.admin_user && m.admin_pass_hash ? { user: m.admin_user, passHash: m.admin_pass_hash } : null;
  } catch { return null; }
}

// Para la API no se manda WWW-Authenticate: si no, el navegador muestra su propio
// cuadro de "Iniciar sesión" en cada llamada. Solo la página /admin lo pide.
function unauthorized(path) {
  if (path.startsWith("/api/")) {
    return new Response(JSON.stringify({ error: "Usuario o clave incorrectos." }), {
      status: 401,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response("Acceso restringido.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Mi Taller Web - admin", charset="UTF-8"', "cache-control": "no-store" },
  });
}

// Los links que el taller le manda a su cliente (?id=…&u=… / ?presid=…&u=…) usan la misma
// página que la portada. A los robots que arman la vista previa de WhatsApp y otros chats
// les damos un título que hable de la reparación, no la publicidad del sistema.
const ROBOT_PREVIA = /^WhatsApp\/|facebookexternalhit|TelegramBot|Twitterbot/i;

function previaCliente(url) {
  const q = url.searchParams;
  if (url.pathname !== "/" || !q.get("u") || !(q.get("id") || q.get("presid"))) return null;
  const [titulo, texto] = q.get("presid")
    ? ["Tu presupuesto", "Tocá para verlo y responderle al taller."]
    : ["Seguimiento de tu reparación", "Tocá para ver el estado de tu equipo."];
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title><meta name="robots" content="noindex">` +
    `<meta property="og:title" content="${titulo}"><meta property="og:description" content="${texto}"></head><body></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (request.method === "GET" && ROBOT_PREVIA.test(request.headers.get("User-Agent") || "")) {
    const previa = previaCliente(url);
    if (previa) return previa;
  }
  if (!PROTECTED(url.pathname)) return next();

  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Basic ")) return unauthorized(url.pathname);

  let user = "", pass = "";
  try {
    const decoded = atob(auth.slice(6));
    const i = decoded.indexOf(":");
    user = decoded.slice(0, i);
    pass = decoded.slice(i + 1);
  } catch { return unauthorized(url.pathname); }

  const db = await loadDbCreds(env);
  let ok;
  if (db) {
    const okUser = safeEqual(user, db.user);
    const okPass = await verifyPass(pass, db.passHash);
    ok = okUser && okPass;
  } else if (env.ADMIN_USER && env.ADMIN_PASS) {
    ok = safeEqual(user, env.ADMIN_USER) && safeEqual(pass, env.ADMIN_PASS);
  } else {
    ok = false;
  }
  if (!ok) return unauthorized(url.pathname);

  return next();
}
