// Cotización del dólar en pesos para Licencias > Precios: GET /dolar?casa=oficial|blue
// Consulta dos fuentes públicas. Ante cualquier duda contesta con error y no con un número
// raro: la app, si no recibe una cotización, deja los precios como estaban.
const CASAS = { oficial: "oficial", blue: "blue" };
const DIAS_VIEJA = 7; // cubre fines de semana largos
const DIFERENCIA_MAXIMA = 0.1; // entre una fuente y la otra

const pedir = async (url) => {
  const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(url + " " + r.status);
  return r.json();
};

function controlar(valor, fecha, fuente) {
  const t = Date.parse(fecha);
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) throw new Error(fuente + ": valor inválido");
  if (!t || Date.now() - t > DIAS_VIEJA * 86400000) throw new Error(fuente + ": cotización vieja");
  return { valor, fecha: new Date(t).toISOString(), fuente };
}

const responder = (datos, status) => new Response(JSON.stringify(datos), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

export async function onRequestGet({ request }) {
  const casa = new URL(request.url).searchParams.get("casa") || "oficial";
  if (!Object.hasOwn(CASAS, casa)) return responder({ error: "Dólar desconocido." }, 400);

  const pedidos = await Promise.allSettled([
    pedir("https://dolarapi.com/v1/dolares/" + casa).then((d) => controlar(d.venta, d.fechaActualizacion, "DolarApi")),
    pedir("https://api.bluelytics.com.ar/v2/latest").then((d) => controlar(d[casa].value_sell, d.last_update, "Bluelytics")),
  ]);
  const buenas = pedidos.filter((p) => p.status === "fulfilled").map((p) => p.value);
  pedidos.forEach((p) => { if (p.status === "rejected") console.error("[dolar]", p.reason && p.reason.message); });

  if (!buenas.length) return responder({ error: "No se pudo consultar la cotización." }, 502);
  if (buenas.length === 2 && Math.abs(buenas[0].valor / buenas[1].valor - 1) > DIFERENCIA_MAXIMA) {
    return responder({ error: "Las dos fuentes no coinciden en la cotización." }, 502);
  }
  return responder({ casa, ...buenas[0] }, 200);
}
