// Copia todo el proyecto a /dist y minifica los <script> inline de index.html.
// El index.html original NO se modifica.
const fs = require('fs'), path = require('path');
const { minify } = require('terser');
const OUT = 'dist';
const IGNORE = new Set(['node_modules', '.git', OUT, 'build.js', 'package.json', 'package-lock.json', '.github', 'README.md', 'functions', 'demo-src', 'pruebas']);
// Archivos internos que nunca se publican, estén en la carpeta que estén.
const INTERNO = /\.(sql|md|toml|env|sh|log|bak)$/i;
const esInterno = (f) => IGNORE.has(f) || INTERNO.test(f) || (f.startsWith('.') && f !== '.well-known');

function copy(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    if (esInterno(f)) continue;
    const s = path.join(src, f), d = path.join(dst, f);
    fs.statSync(s).isDirectory() ? copy(s, d) : fs.copyFileSync(s, d);
  }
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  copy('.', OUT);
  const original = fs.readFileSync('index.html', 'utf8');
  await minificar('index.html', original);
  await minificar('demo.html', armarDemo(original));
})().catch(e => { console.error(e); process.exit(1); });

// demo.html es el mismo index.html con Firebase reemplazado por una base de mentira
// (demo-src/). Así la demo siempre muestra la versión actual del sistema.
function armarDemo(html) {
  const leer = (f) => fs.readFileSync(path.join('demo-src', f), 'utf8');
  // Además de no cargar Firebase, el navegador tiene prohibido conectarse a otros servidores.
  const csp = "default-src 'self' data: blob:; connect-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob: https://cdnjs.cloudflare.com; "
    + "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; object-src 'none'; form-action 'self'";
  const cabeza = '<meta http-equiv="Content-Security-Policy" content="' + csp + '">\n<meta name="robots" content="noindex">\n<script>' + leer('antes.js') + '</script>\n';
  const cambiar = (s, busca, pone) => {
    if (!busca.test(s)) throw new Error('No se pudo armar la demo: falta ' + busca);
    return s.replace(busca, () => pone);
  };
  html = html.replace(/<script[^>]*\ssrc="https:\/\/www\.gstatic\.com\/firebasejs\/[^>]*><\/script>\s*/g, '');
  if (html.includes('gstatic.com/firebasejs')) throw new Error('La demo no puede cargar Firebase');
  html = html.replace(/<!-- compartir -->[\s\S]*?<!-- \/compartir -->\s*/, '');
  html = cambiar(html, /<title>[^<]*<\/title>/, '<title>Demo | Mi Taller Web</title>');
  html = cambiar(html, /<meta charset="UTF-8">\s*/, '<meta charset="UTF-8">\n' + cabeza);
  const fin = html.lastIndexOf('</body>');
  return html.slice(0, fin) + leer('despues.html') + html.slice(fin);
}

async function minificar(nombre, html) {
  const file = path.join(OUT, nombre);
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let out = '', last = 0, m, ok = 0;
  while ((m = re.exec(html))) {
    const attrs = m[1] || '', body = m[2];
    out += html.slice(last, m.index); last = m.index + m[0].length;
    const skip = /\ssrc\s*=/.test(attrs) || (/type\s*=/.test(attrs) && !/javascript|module/i.test(attrs)) || !body.trim();
    if (skip) { out += m[0]; continue; }
    const r = await minify(body, { compress: { passes: 1 }, mangle: { toplevel: false }, format: { comments: false } });
    if (!r.code) throw new Error('Fallo al minificar un script');
    out += '<script' + attrs + '>' + r.code.replace(/<\/script/gi, '<\\/script') + '</script>';
    ok++;
  }
  out += html.slice(last);
  fs.writeFileSync(file, out);
  console.log('OK: ' + ok + ' scripts minificados -> ' + file + ' (' + html.length + ' -> ' + out.length + ' bytes)');
}
