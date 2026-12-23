const fs = require('fs');
const path = require('path');

const DESTINO = path.join(__dirname, '../partials/dover-estilos-ondas.hbs');
const DESDE = 1995;
const HASTA = 2015;
const TOTAL = 214;
const LADO = 1000;
const MINIMO = 0.08;
const SANGRE = 120;

const ESTILOS = [
  { id: 'grunge', nombre: 'Grunge', rotulo: 'Grunge<br>Seattle Sound', texto: '#FFF', color: '#5E2A1F', sitios: [[1996.75, 1996.5]] },
  { id: 'africana', nombre: 'Fusión africana', rotulo: 'Fusión<br>africana', texto: '#000', color: '#3089B3', sitios: [[2010.85, 2010.5]] },
  { id: 'electro', nombre: 'Electro pop', rotulo: 'Electro pop', texto: '#000', color: '#F58CBF', sitios: [[2006.15, 2006.35]] },
  { id: 'rock', nombre: 'Rock', rotulo: 'Rock', texto: '#000', color: '#E5D937', sitios: [[1999.2, 1999.5], [2014.35, 2014.4]] },
  { id: 'melodico', nombre: 'Giro melódico', rotulo: 'Giro<br>melódico', texto: '#000', color: '#8CB5B1', sitios: [[2002.75, 2002.5]] },
];

const GROSOR = [
  { anno: 1995, grunge: 168, africana: 0, electro: 0, rock: 12, melodico: 0 },
  { anno: 1997, grunge: 160, africana: 0, electro: 0, rock: 43, melodico: 7 },
  { anno: 1999, grunge: 43, africana: 0, electro: 0, rock: 70, melodico: 25 },
  { anno: 2001, grunge: 48, africana: 0, electro: 0, rock: 35, melodico: 18 },
  { anno: 2003, grunge: 7, africana: 0, electro: 2, rock: 16, melodico: 72 },
  { anno: 2004.4, grunge: 0, africana: 0, electro: 28, rock: 15, melodico: 40 },
  { anno: 2006, grunge: 0, africana: 0, electro: 146, rock: 23, melodico: 21 },
  { anno: 2007, grunge: 0, africana: 0, electro: 92, rock: 12, melodico: 32 },
  { anno: 2008.7, grunge: 0, africana: 14, electro: 32, rock: 6, melodico: 3 },
  { anno: 2010, grunge: 0, africana: 63, electro: 17, rock: 13, melodico: 0 },
  { anno: 2011, grunge: 0, africana: 87, electro: 14, rock: 20, melodico: 0 },
  { anno: 2012.8, grunge: 0, africana: 9, electro: 3, rock: 30, melodico: 9 },
  { anno: 2015, grunge: 0, africana: 0, electro: 0, rock: 80, melodico: 36 },
];

const DISCOS = [
  { anno: 1995, nombre: 'Sister', portada: '01' },
  { anno: 1997, nombre: 'Devil Came to Me', portada: '02' },
  { anno: 1999, nombre: 'Late At Night', portada: '03' },
  { anno: 2001, nombre: 'I Was Dead For 7 Weeks In The City Of Angels', corto: 'I Was Dead For 7 Weeks…', portada: '04' },
  { anno: 2003, nombre: 'The Flame', portada: '05' },
  { anno: 2006, nombre: 'Follow The City Lights', portada: '06' },
  { anno: 2007, nombre: '2', tipo: 'Recopilatorio', portada: 'recopilatorio' },
  { anno: 2010, nombre: 'I Ka Kené', portada: '07', estrecho: true },
  { anno: 2011, nombre: 'I Ka Kené: The Remixes', corto: 'The Remixes', tipo: 'Remezclas', portada: 'remixes', estrecho: true },
  { anno: 2015, nombre: 'Complications', portada: '08' },
];
const INICIAL = 2006;

const redondo = (n) => Number(n.toFixed(1));
const tiempo = (anno) => (LADO * (anno - DESDE)) / (HASTA - DESDE);

function pendientes(xs, ys) {
  const pasos = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  return xs.map((_, i) => {
    if (!i || i === xs.length - 1) return 0;
    const [a, b] = [pasos[i - 1], pasos[i]];
    if (a * b <= 0) return 0;
    const [ha, hb] = [xs[i] - xs[i - 1], xs[i + 1] - xs[i]];
    return (3 * (ha + hb)) / ((2 * hb + ha) / a + (hb + 2 * ha) / b);
  });
}

const xs = GROSOR.map(({ anno }) => tiempo(anno));
const capas = ESTILOS.map(({ id }) => {
  const y = GROSOR.map((fila) => (fila[id] * LADO) / TOTAL);
  return { y, m: pendientes(xs, y) };
});

const sumar = (listas) => xs.map((_, i) => listas.reduce((total, lista) => total + lista[i], 0));
const altos = sumar(capas.map(({ y }) => y));
const inclinaciones = sumar(capas.map(({ m }) => m));

if (Math.max(...altos) > LADO) throw new Error('Alguna fila de GROSOR suma más que TOTAL');

const bordes = Array.from({ length: ESTILOS.length + 1 }, (_, k) => {
  const y = sumar(capas.slice(0, k).map((capa) => capa.y));
  const m = sumar(capas.slice(0, k).map((capa) => capa.m));
  return {
    y: y.map((v, i) => LADO / 2 - altos[i] / 2 + v),
    m: m.map((v, i) => v - inclinaciones[i] / 2),
  };
});

function altura({ y, m }, anno) {
  const x = tiempo(anno);
  const i = Math.max(xs.findIndex((v) => v >= x) - 1, 0);
  const h = xs[i + 1] - xs[i];
  const t = (x - xs[i]) / h;
  return y[i] * (2 * t ** 3 - 3 * t ** 2 + 1) + h * m[i] * (t ** 3 - 2 * t ** 2 + t)
    + y[i + 1] * (3 * t ** 2 - 2 * t ** 3) + h * m[i + 1] * (t ** 3 - t ** 2);
}

function curva({ y, m }, orden, punto) {
  return orden.slice(1).map((j, k) => {
    const i = orden[k];
    const tercio = (xs[j] - xs[i]) / 3;
    return `C${punto(xs[i] + tercio, y[i] + m[i] * tercio)} ${punto(xs[j] - tercio, y[j] - m[j] * tercio)} ${punto(xs[j], y[j])}`;
  }).join('');
}

function trazo(k, vertical) {
  const punto = (x, y) => (vertical ? [LADO - y, x] : [x, y]).map(redondo).join(' ');
  const con = xs.map((_, i) => i).filter((i) => capas[k].y[i] > 0);
  const primero = Math.max(con[0] - 1, 0);
  const ultimo = Math.min(con[con.length - 1] + 1, xs.length - 1);
  const ida = xs.map((_, i) => i).slice(primero, ultimo + 1);
  const vuelta = [...ida].reverse();
  const [arriba, abajo] = [bordes[k], bordes[k + 1]];
  const sangra = (i) => !vertical && capas[k].y[i] > 0;
  const salida = sangra(ultimo) ? `L${punto(LADO + SANGRE, arriba.y[ultimo])}L${punto(LADO + SANGRE, abajo.y[ultimo])}` : '';
  const cierre = sangra(primero) ? `L${punto(-SANGRE, abajo.y[primero])}L${punto(-SANGRE, arriba.y[primero])}` : '';
  return `M${punto(xs[primero], arriba.y[primero])}${curva(arriba, ida, punto)}${salida}L${punto(xs[ultimo], abajo.y[ultimo])}${curva(abajo, vuelta, punto)}${cierre}Z`;
}

const pintarOndas = (vertical) => `<svg class="dover-estilos__ondas dover-estilos__ondas--${vertical ? 'v' : 'h'}" viewBox="0 0 ${LADO} ${LADO}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
${ESTILOS.map(({ id, color }, k) => `  <path class="dover-estilos__onda" data-estilo="${id}" fill="${color}" d="${trazo(k, vertical)}" vector-effect="non-scaling-stroke"/>`).join('\n')}
</svg>`;

const centro = (k, anno) => (altura(bordes[k], anno) + altura(bordes[k + 1], anno)) / 2;

const pintarRotulos = ({ rotulo, texto, color, sitios }, k) => sitios.map(([sitio, movil]) => `  <span class="dover-estilos__rotulo" style="--a: ${sitio}; --c: ${redondo(centro(k, sitio) / 10)}%; --am: ${movil}; --cm: ${redondo(100 - centro(k, movil) / 10)}%; color: ${texto}; --halo: ${color}">${rotulo}</span>`).join('\n');

function pintarDisco({ anno, nombre, corto, tipo, portada, estrecho }) {
  const fila = GROSOR.find((f) => f.anno === anno);
  const total = ESTILOS.reduce((suma, { id }) => suma + fila[id], 0);
  const [domina, ...resto] = ESTILOS
    .filter(({ id }) => fila[id] / total >= MINIMO)
    .sort((a, b) => fila[b.id] - fila[a.id]);
  const tambien = resto.map((e) => e.nombre).join(', ');
  const sub = tipo ? `${anno}. ${tipo}` : String(anno);
  return `  <li class="dover-estilos__disco${estrecho ? ' dover-estilos__disco--s' : ''}" style="--a: ${anno}">
    <button class="dover-estilos__b" type="button" aria-pressed="${anno === INICIAL}" aria-label="${nombre}, ${sub}. Estilo dominante: ${domina.nombre}${tambien ? `. También: ${tambien}` : ''}"
      data-titulo="${nombre}" data-sub="${sub}" data-domina="${domina.nombre}" data-color="${domina.color}" data-tambien="${tambien}"${portada ? ` data-portada="images/dover-vinilo-${portada}.webp"` : ''}>
      <strong>${anno}</strong><span class="dover-estilos__nombre">${corto || nombre}</span>
    </button>
  </li>`;
}

fs.writeFileSync(DESTINO, `<div class="dover-estilos__dibujo" aria-hidden="true">
${pintarOndas(false)}
${pintarOndas(true)}
${ESTILOS.map(pintarRotulos).join('\n')}
</div>
<ol class="dover-estilos__discos" aria-label="Discos de Dover">
${DISCOS.map(pintarDisco).join('\n')}
</ol>
`);
