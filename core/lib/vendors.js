/**
 * Librerías de core/vendors (gsap, ScrollTrigger, d3, three, lottie…).
 * En especial.json: "vendors": ["gsap", "ScrollTrigger", "three"]  (sin extensión vale).
 * - Fichero .js clásico → se copia a vendors/ y se carga con <script> antes de scripts.js (en el orden de la lista).
 * - Carpeta (three, lil-gui) o módulo ESM → se copia, pero sin <script> (se importa desde tu código).
 */
const fs = require('fs');
const path = require('path');
const { CORE } = require('./especial');

const DIR = path.join(CORE, 'vendors');

function resolverVendor(nombre) {
  for (const c of [nombre, `${nombre}.min.js`, `${nombre}.js`]) {
    const p = path.join(DIR, c);
    if (fs.existsSync(p)) {
      const carpeta = fs.statSync(p).isDirectory();
      const esModulo = carpeta || /\.(esm|module)\./.test(c) || c.endsWith('.mjs');
      return { nombre, fichero: c, ruta: p, carpeta, conScript: !esModulo };
    }
  }
  const hay = fs.readdirSync(DIR).join(', ');
  throw new Error(`Vendor "${nombre}" no está en core/vendors (hay: ${hay})`);
}

const resolverVendors = (lista = []) => lista.map(resolverVendor);

function listarVendors() {
  return fs.readdirSync(DIR).map((f) => {
    const p = path.join(DIR, f);
    const st = fs.statSync(p);
    let version = '';
    if (!st.isDirectory()) {
      const cabecera = fs.readFileSync(p, 'utf8').slice(0, 600);
      const m = cabecera.match(/(?:v|version[:\s"']*)(\d+\.\d+\.\d+)/i);
      if (m) version = m[1];
    }
    return { nombre: f, carpeta: st.isDirectory(), kb: st.isDirectory() ? null : Math.round(st.size / 1024), version };
  });
}

module.exports = { DIR, resolverVendor, resolverVendors, listarVendors };
