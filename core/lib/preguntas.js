/**
 * Preguntas interactivas en terminal, sin dependencias.
 *   texto({ mensaje, defecto, validar })   → string
 *   elegir({ mensaje, opciones, defecto }) → value de la opción  (flechas ↑↓ + Enter, o número)
 *   confirmar({ mensaje, defecto })        → boolean
 * Si stdin no es una terminal (CI, tubería) se usa el valor por defecto en elegir/confirmar.
 */
const readline = require('readline');

const c = {
  gris: (s) => `\x1b[90m${s}\x1b[0m`,
  cian: (s) => `\x1b[36m${s}\x1b[0m`,
  verde: (s) => `\x1b[32m${s}\x1b[0m`,
  rojo: (s) => `\x1b[31m${s}\x1b[0m`,
  negrita: (s) => `\x1b[1m${s}\x1b[0m`,
};

const esTTY = () => Boolean(process.stdin.isTTY && process.stdout.isTTY);

class Cancelado extends Error {
  constructor() { super('Cancelado'); this.cancelado = true; }
}

// Un solo lector de líneas para todas las preguntas (si no, con stdin por tubería
// el primero se queda todo el texto). Se cierra antes de cada `elegir` (modo raw).
let rl = null;
let finEntrada = false;
const cola = [];
const esperando = [];

function lector() {
  if (rl) return rl;
  rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: esTTY() });
  rl.on('line', (l) => { const w = esperando.shift(); if (w) w.ok(l); else cola.push(l); });
  rl.on('SIGINT', () => { finEntrada = true; cerrarLector(); });
  rl.on('close', () => {
    rl = null;
    if (!esTTY()) finEntrada = true;
    if (finEntrada) for (const w of esperando.splice(0)) w.ko(new Cancelado());
  });
  return rl;
}

function cerrarLector() {
  if (rl) rl.close();
}

function preguntarLinea(prompt) {
  process.stdout.write(prompt);
  if (cola.length) {
    const l = cola.shift();
    if (!esTTY()) process.stdout.write(`${l}\n`);
    return Promise.resolve(l);
  }
  if (finEntrada) return Promise.reject(new Cancelado());
  return new Promise((ok, ko) => {
    esperando.push({ ok, ko });
    lector();
  });
}

async function texto({ mensaje, defecto = '', validar }) {
  for (;;) {
    const pista = defecto ? c.gris(` (${defecto})`) : '';
    const r = (await preguntarLinea(`${c.cian('?')} ${c.negrita(mensaje)}${pista} `)).trim() || defecto;
    const error = validar ? validar(r) : null;
    if (!error) return r;
    console.log(`  ${c.rojo('✖')} ${error}`);
  }
}

async function confirmar({ mensaje, defecto = true }) {
  if (!esTTY()) return defecto;
  const r = (await preguntarLinea(`${c.cian('?')} ${c.negrita(mensaje)} ${c.gris(defecto ? '(S/n)' : '(s/N)')} `)).trim().toLowerCase();
  if (!r) return defecto;
  return ['s', 'si', 'sí', 'y', 'yes'].includes(r);
}

/**
 * opciones: [{ value, label, pista? }]
 * Con muchas opciones se muestra una ventana de `visibles` filas que se desplaza con el cursor.
 */
function elegir({ mensaje, opciones, defecto, visibles = 10 }) {
  if (!opciones.length) return Promise.reject(new Error(`No hay opciones para "${mensaje}"`));
  let i = Math.max(0, opciones.findIndex((o) => o.value === defecto));
  const titulo = `${c.cian('?')} ${c.negrita(mensaje)}`;
  const final = (o) => `${titulo} ${c.verde(o.label)}`;

  if (!esTTY()) {
    console.log(final(opciones[i]));
    return Promise.resolve(opciones[i].value);
  }

  cerrarLector();
  return new Promise((ok, ko) => {
    const out = process.stdout;
    const alto = Math.max(1, Math.min(opciones.length, visibles, (out.rows || 24) - 3));
    const paginado = alto < opciones.length;
    const filas = alto + (paginado ? 1 : 0); // + línea "x/n"
    let inicio = 0;

    // Recorta al ancho de la terminal: si una línea se parte, el repintado se descuadra
    const linea = (o, k) => {
      const activo = k === i;
      const ancho = (out.columns || 80) - 5;
      const label = o.label.slice(0, ancho);
      const pista = o.pista ? `  ${o.pista}`.slice(0, Math.max(0, ancho - label.length)) : '';
      return `  ${activo ? c.cian('❯') : ' '} ${activo ? c.cian(label) : label}${pista ? c.gris(pista) : ''}`;
    };
    const pintar = (primera) => {
      if (i < inicio) inicio = i;
      if (i >= inicio + alto) inicio = i - alto + 1;
      if (!primera) readline.moveCursor(out, 0, -filas);
      for (let k = inicio; k < inicio + alto; k++) { readline.clearLine(out, 0); out.write(`${linea(opciones[k], k)}\n`); }
      if (paginado) { readline.clearLine(out, 0); out.write(`${c.gris(`    ${i + 1}/${opciones.length}`)}\n`); }
    };

    out.write(`${titulo} ${c.gris('(↑↓ y Enter)')}\n\x1b[?25l`);
    pintar(true);

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    const terminar = (fn) => {
      process.stdin.removeListener('keypress', tecla);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      // Borra la lista y deja una sola línea con la respuesta
      readline.moveCursor(out, 0, -(filas + 1));
      readline.clearScreenDown(out);
      out.write('\x1b[?25h');
      fn();
    };

    function tecla(str, key = {}) {
      if (key.ctrl && key.name === 'c') return terminar(() => ko(new Cancelado()));
      if (key.name === 'up' || key.name === 'k') i = (i - 1 + opciones.length) % opciones.length;
      else if (key.name === 'down' || key.name === 'j' || key.name === 'tab') i = (i + 1) % opciones.length;
      else if (key.name === 'pageup') i = Math.max(0, i - alto);
      else if (key.name === 'pagedown') i = Math.min(opciones.length - 1, i + alto);
      else if (key.name === 'home') i = 0;
      else if (key.name === 'end') i = opciones.length - 1;
      else if (/^[1-9]$/.test(str || '') && Number(str) <= opciones.length) i = Number(str) - 1;
      else if (key.name === 'return' || key.name === 'enter') {
        return terminar(() => { out.write(`${final(opciones[i])}\n`); ok(opciones[i].value); });
      } else return;
      pintar(false);
    }
    process.stdin.on('keypress', tecla);
  });
}

module.exports = { texto, elegir, confirmar, cerrar: cerrarLector, Cancelado, c };
