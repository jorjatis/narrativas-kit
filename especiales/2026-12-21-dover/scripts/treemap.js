const fs = require('fs');
const path = require('path');

const DESTINO = path.join(__dirname, '..', 'partials', 'dover-treemap-discos.hbs');

const DISCOS = [
  {
    nombre: 'Devil Came to Me',
    anno: 1997,
    colores: ['#5E2A1F', '#FFF', '#E3C4B6'],
    total: 82893575,
    canciones: [
      ['Serenade', 37054366, '3:54'],
      ['Devil Came to Me', 30838380, '4:36'],
      ['Loli Jackson', 5801880, '3:26'],
      ['Winter Song', 1902678, '2:45'],
      ['Rain of the Times', 1457900, '3:14'],
      ['La Monja Mellada', 1147963, '1:46'],
      ['Judas', 1142586, '3:58'],
      ['Spectrum', 985512, '3:38'],
      ['Sick Girl', 678243, '2:39'],
      ['Nightmare', 641515, '2:50'],
      ['Pangea', 627840, '1:58'],
      ['Push', 614712, '1:57'],
    ],
  },
  {
    nombre: 'Follow The City Lights',
    anno: 2006,
    colores: ['#F58CBF', '#000', '#FBDCEB'],
    total: 31377462,
    canciones: [
      ['Let Me Out', 25399307, '4:23'],
      ['Do Ya', 2883535, '3:00'],
      ['Keep on Moving', 653731, '3:26'],
      ['Madrid', 567891, '2:52'],
      ['Salvation', 500701, '3:42'],
      ['Dear McCartney', 334544, '1:58'],
      ['Tonight', 327037, '4:01'],
      ['Shine on Me', 316859, '2:42'],
      ['You & Me', 248218, '3:36'],
      ['Denial', 145639, '3:40'],
    ],
  },
  {
    nombre: 'I Was Dead For 7 Weeks In The City Of Angels',
    anno: 2001,
    colores: ['#C91517', '#FFF', '#F7C4C2'],
    total: 25582418,
    canciones: [
      ['King George', 16889520, '2:56'],
      ['Better Day', 2643620, '3:17'],
      ['The Weak Hour of the Rooster', 1459965, '4:31'],
      ['My Secret People', 991295, '4:23'],
      ['Big Mistake', 673988, '3:43'],
      ['I Hate Everybody', 521862, '3:10'],
      ['Lady Barbuda', 390576, '3:26'],
      ['Surrender', 354047, '4:12'],
      ['Recluser', 326538, '3:15'],
      ['Cold', 286453, '3:48'],
      ['Astroman', 239590, '3:34'],
      ['Love Is a Bitch', 218523, '3:12'],
      ['Death Rocker', 208395, '3:28'],
      ['As I Said', 197921, '2:09'],
      ['The Last Word', 180125, '3:47'],
    ],
  },
  {
    nombre: 'Late At Night',
    anno: 1999,
    colores: ['#1A2534', '#FFF', '#BFD0D6'],
    total: 24272980,
    canciones: [
      ['Cherry Lee', 11336776, '3:32'],
      ['DJ', 3271225, '3:13'],
      ['The Hitter', 2056228, '2:41'],
      ['Four Graves', 1633060, '3:38'],
      ['Flashback', 1217372, '3:18'],
      ['Far', 953368, '3:13'],
      ['Free Kitten', 912287, '3:13'],
      ['Downtown', 622390, '3:28'],
      ['Late at Night', 535331, '3:36'],
      ['Sea Witch', 510705, '3:11'],
      ['Straight to Jail', 486316, '2:51'],
      ['Me And My Mulón', 432162, '2:37'],
      ['The Real Me', 305760, '3:02'],
    ],
  },
  {
    nombre: 'Complications',
    anno: 2015,
    colores: ['#E5D937', '#000'],
    total: 6736044,
    canciones: [
      ['Sisters of Mercy', 1597438, '3:11'],
      ['Too Late', 1187801, '2:48'],
      ['Complications', 875891, '3:13'],
      ['Like a Man', 594443, '2:22'],
      ['Building a Fire', 486226, '2:39'],
      ['Four to the Floor', 467481, '3:51'],
      ['Mystified', 345072, '2:38'],
      ['Crash', 329359, '2:21'],
      ['Tragedy', 299603, '3:59'],
      ['New Wave Mechanics', 277995, '3:11'],
      ['There Is a Place', 274735, '3:11'],
    ],
  },
  {
    nombre: 'The Flame',
    anno: 2003,
    colores: ['#8CB5B1', '#000'],
    total: 4758286,
    canciones: [
      ['The Flame', 1880729, '2:23'],
      ['Die for Rock & Roll', 571758, '2:35'],
      ['Leave Me Alone', 407842, '2:34'],
      ['27 Years', 315141, '2:12'],
      ['Mi sombrero', 300628, '2:40'],
      ["Someone Else's Bed", 298727, '2:24'],
      ['All My Money', 284045, '2:19'],
      ['Honest', 212462, '3:36'],
      ['Afterhours', 178169, '1:40'],
      ['On My Knees', 124372, '3:08'],
      ['My Fault', 109860, '2:24'],
      ['One Black Day', 74553, '2:07'],
    ],
  },
  {
    nombre: 'I Ka Kené',
    anno: 2010,
    colores: ['#3089B3', '#000'],
    total: 4301960,
    canciones: [
      ['Dannaya', 2295748, '3:07'],
      ['Under Your Spell', 636341, '3:07'],
      ['Solitaire', 246605, '2:54'],
      ['Junette', 236906, '3:22'],
      ['Any Love', 224943, '3:14'],
      ['I Ka Kene', 209706, '2:59'],
      ['La Reponse Divine', 129850, '2:15'],
      ['Yafama', 103104, '4:43'],
      ['A Bullet To The Heart', 94260, '3:48'],
      ['Diarabi', 83410, '3:09'],
      ['Dannaya - Dani Moreno Remix', 41087, '3:37'],
    ],
  },
  {
    nombre: 'Sister',
    anno: 1995,
    colores: ['#934A37', '#FFF'],
    total: 3945747,
    canciones: [
      ['Angelus', 1044729, '3:39'],
      ['The Morning After', 721271, '2:41'],
      ['Stamber', 375436, '2:26'],
      ['Anacrusa', 359401, '1:36'],
      ['Come With Me', 232179, '2:44'],
      ['El Perro Loco', 223686, '1:57'],
      ['Grey', 136689, '2:34'],
      ['She Will', 123902, '2:14'],
      ['Jane Below', 120227, '2:07'],
      ['In Hole', 118949, '2:25'],
      ['Her Bed Star', 105121, '2:54'],
      ['La Turmis', 104776, '1:56'],
      ['Distorsion She', 100010, '1:36'],
      ['Green', 90891, '2:07'],
      ['Three Cowboys', 88480, '0:57'],
    ],
  },
];

const ESCRITORIO = {
  ancho: 985,
  alto: 640,
  reparto: ['x', [0], ['y', ['x', [1], [2]], ['x', [3], ['y', ['x', [4], [5]], ['x', [6], [7]]]]]],
};
const MOVIL = {
  ancho: 335,
  alto: 1040,
  reparto: ['y', [0], ['y', [1], ['y', ['x', [2], [3]], ['y', ['x', [4], [5]], ['x', [6], [7]]]]]],
};

const CON_CANCIONES = 4;
const GRANDE = 1e7;
const NOMBRE_CORTO = { 2001: 'I Was Dead For 7 Weeks…' };

const numero = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const redondo = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} mill.` : numero(n));
const parte = (n, total) => `${((100 * n) / total).toFixed(1).replace('.', ',')}%`;
const html = (texto) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const pct = (n) => Number(n.toFixed(3));

function sumar(nodo) {
  return nodo.length === 1 ? DISCOS[nodo[0]].total : sumar(nodo[1]) + sumar(nodo[2]);
}

function repartir(nodo, caja, cajas = []) {
  if (nodo.length === 1) {
    cajas[nodo[0]] = caja;
    return cajas;
  }
  const [eje, a, b] = nodo;
  const lado = eje === 'x' ? 'w' : 'h';
  const corte = (caja[lado] * sumar(a)) / (sumar(a) + sumar(b));
  repartir(a, { ...caja, [lado]: corte }, cajas);
  repartir(b, { ...caja, [eje]: caja[eje] + corte, [lado]: caja[lado] - corte }, cajas);
  return cajas;
}

function encajar(valores, { w, h }) {
  const escala = (w * h) / valores.reduce((a, b) => a + b, 0);
  const areas = valores.map((v) => v * escala);
  const cajas = [];
  const libre = { x: 0, y: 0, w, h };

  const peor = (fila, lado) => {
    const suma = fila.reduce((a, b) => a + b, 0);
    return Math.max(...fila.map((a) => Math.max((lado * lado * a) / (suma * suma), (suma * suma) / (lado * lado * a))));
  };

  while (areas.length) {
    const lado = Math.min(libre.w, libre.h);
    const fila = [areas.shift()];
    while (areas.length && peor([...fila, areas[0]], lado) <= peor(fila, lado)) fila.push(areas.shift());

    const grueso = fila.reduce((a, b) => a + b, 0) / lado;
    const enColumna = libre.w >= libre.h;
    let avance = 0;
    fila.forEach((area) => {
      const largo = area / grueso;
      cajas.push(enColumna
        ? { x: libre.x, y: libre.y + avance, w: grueso, h: largo }
        : { x: libre.x + avance, y: libre.y, w: largo, h: grueso });
      avance += largo;
    });
    if (enColumna) {
      libre.x += grueso;
      libre.w -= grueso;
    } else {
      libre.y += grueso;
      libre.h -= grueso;
    }
  }
  return cajas;
}

function estilo(caja, marcoCaja, cajaMovil, marcoMovil) {
  const vars = (prefijo, c, m) => ['x', 'y', 'w', 'h'].map((k) => {
    const total = k === 'x' || k === 'w' ? m.w : m.h;
    return `--${prefijo}${k}: ${pct((100 * c[k]) / total)}%`;
  });
  return [...vars('', caja, marcoCaja), ...vars('m', cajaMovil, marcoMovil)].join('; ');
}

const marcoDe = ({ ancho, alto }) => ({ x: 0, y: 0, w: ancho, h: alto });
const marcos = [ESCRITORIO, MOVIL].map(marcoDe);
const discos = [ESCRITORIO, MOVIL].map((vista, i) => repartir(vista.reparto, marcos[i]));

function pintarCanciones(disco, i) {
  const valores = disco.canciones.map(([, n]) => n);
  const cajas = discos.map((d) => encajar(valores, d[i]));
  return disco.canciones.map(([nombre, n, duracion], k) => {
    const peso = parte(n, disco.total);
    let clase = '';
    if (n >= GRANDE) clase = ' dover-treemap__b--grande';
    if (!k) clase = ' dover-treemap__b--top';
    const cabecera = k ? '' : `
            <span class="dover-treemap__disco">${disco.anno}<br>${redondo(disco.total)}</span>`;
    return `
        <li class="dover-treemap__celda" style="${estilo(cajas[0][k], discos[0][i], cajas[1][k], discos[1][i])}">
          <button class="dover-treemap__b${clase}" type="button" aria-label="${html(nombre)}: ${numero(n)} reproducciones, el ${peso} del disco" data-titulo="${html(nombre)}" data-sub="${html(disco.nombre)}, ${disco.anno}" data-reproducciones="${numero(n)}" data-parte="${peso}" data-duracion="${duracion}">${cabecera}
            <span class="dover-treemap__nombre">${html(nombre)}</span>
            <span class="dover-treemap__valor">${redondo(n)}</span>
          </button>
        </li>`;
  }).join('');
}

function pintarDisco(disco, i) {
  const [fuerte, texto, suave] = disco.colores;
  const colores = `--fuerte: ${fuerte}; --texto: ${texto}${suave ? `; --suave: ${suave}` : ''}`;
  const caja = `${estilo(discos[0][i], marcos[0], discos[1][i], marcos[1])}; ${colores}`;
  if (i < CON_CANCIONES) {
    return `
    <li class="dover-treemap__album" style="${caja}">
      <h3 class="dover-treemap__celo"><span>${html(NOMBRE_CORTO[disco.anno] || disco.nombre)}</span></h3>
      <ol class="dover-treemap__canciones">${pintarCanciones(disco, i)}
      </ol>
    </li>`;
  }
  const [top] = disco.canciones[0];
  return `
    <li class="dover-treemap__album" style="${caja}">
      <button class="dover-treemap__b dover-treemap__b--disco" type="button" aria-label="${html(disco.nombre)}, ${disco.anno}: ${numero(disco.total)} reproducciones en ${disco.canciones.length} canciones. La más escuchada, ${html(top)}" data-titulo="${html(disco.nombre)}" data-sub="Disco de ${disco.anno}" data-reproducciones="${numero(disco.total)}" data-canciones="${disco.canciones.length}" data-top="${html(top)}">
        <span class="dover-treemap__nombre">${html(disco.nombre)}</span>
        <span class="dover-treemap__valor">${redondo(disco.total)}</span>
      </button>
    </li>`;
}

DISCOS.forEach(({ nombre, total, canciones }) => {
  const suma = canciones.reduce((a, [, n]) => a + n, 0);
  if (suma !== total) throw new Error(`${nombre}: las canciones suman ${suma} y el disco tiene ${total}`);
});

fs.writeFileSync(DESTINO, `<ol class="dover-treemap__albumes">${DISCOS.map(pintarDisco).join('')}\n</ol>\n`);

const total = sumar(ESCRITORIO.reparto);
console.log(`Total: ${numero(total)}`);
DISCOS.forEach((d) => console.log(`${d.nombre}: ${numero(d.total)} (${parte(d.total, total)})`));
