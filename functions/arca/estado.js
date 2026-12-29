// Temporal: confirma que el sitio publicado tiene lo necesario antes de abrir la facturación.
export const onRequestGet = ({ env }) =>
  Response.json({ base: !!env.DB, secreto: !!(env.ARCA_CLAVE || env.PRIVATE_KEY) }, { headers: { "cache-control": "no-store" } });
