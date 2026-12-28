-- Tabla donde se guarda el acceso del admin (Cloudflare D1).
-- Este archivo NO lleva usuario ni clave: el repositorio es público.
-- Ejecutar una vez: wrangler d1 execute licencias --file=credenciales-schema.sql --remote
-- (o pegarlo en el panel de D1 > Console)
--
-- Para crear el acceso inicial en una instalación nueva:
--   1. En Cloudflare Pages > Settings > Variables and Secrets, cargar los secretos
--      ADMIN_USER y ADMIN_PASS, y volver a publicar el sitio.
--   2. Entrar a Configuración > acceso de Virus Killer con esos datos y cambiar la clave.
--      La nueva queda guardada en esta tabla y desde ahí reemplaza a los secretos.
CREATE TABLE IF NOT EXISTS config (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
