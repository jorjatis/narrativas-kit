const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const ORIGEN = path.join(RAIZ, 'docs', 'AUDIOS SERENADE (POR PISTAS)', 'TEMA COMPLETO (POR PISTAS)');

const INICIO = 46.48415;
const BUCLE = 27.154;
const MARGEN = 0.1;
const FUNDIDO = 0.03;
const HZ = 44100;
const BARRAS = 48;

const PISTAS = {
  voz: { fichero: 'DOVER_SERENADE_VOCES.mp3', canales: 1, kbps: 80 },
  bajo: { fichero: 'DOVER_SERENADE_BAJO.mp3', canales: 1, kbps: 64 },
  bateria: { fichero: 'DOVER_SERENADE_BATERIA.mp3', canales: 2, kbps: 112 },
  guitarras: { fichero: 'DOVER_SERENADE_GUITARRAS.mp3', canales: 2, kbps: 128 },
};

const muestras = (segundos) => Math.round(segundos * HZ);
const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 28 });

function leer(fichero, canales) {
  const crudo = ffmpeg([
    '-i', path.join(ORIGEN, fichero),
    '-ss', String(INICIO - FUNDIDO), '-t', String(BUCLE + FUNDIDO * 2),
    '-f', 'f32le', '-ac', String(canales), '-ar', String(HZ), '-',
  ]);
  return new Float32Array(crudo.buffer, crudo.byteOffset, crudo.length / 4);
}

function cerrarBucle(pcm, canales) {
  const total = muestras(BUCLE);
  const fundido = muestras(FUNDIDO);
  const bucle = new Float32Array(total * canales);
  for (let i = 0; i < total; i += 1) {
    const k = Math.max(0, (i - (total - fundido)) / fundido) * (Math.PI / 2);
    for (let c = 0; c < canales; c += 1) {
      const previa = k ? pcm[(i - (total - fundido)) * canales + c] : 0;
      bucle[i * canales + c] = pcm[(i + fundido) * canales + c] * Math.cos(k) + previa * Math.sin(k);
    }
  }
  return bucle;
}

function conMargenes(bucle, canales) {
  const total = bucle.length / canales;
  const margen = muestras(MARGEN);
  const salida = new Float32Array((total + margen * 2) * canales);
  for (let i = 0; i < total + margen * 2; i += 1) {
    const origen = (i - margen + total) % total;
    for (let c = 0; c < canales; c += 1) salida[i * canales + c] = bucle[origen * canales + c];
  }
  return salida;
}

function dibujarOnda(bucle) {
  const paso = bucle.length / BARRAS;
  const niveles = Array.from({ length: BARRAS }, (_, i) => {
    const tramo = bucle.subarray(Math.floor(i * paso), Math.floor((i + 1) * paso));
    return Math.sqrt(tramo.reduce((suma, x) => suma + x * x, 0) / tramo.length);
  });
  const maximo = Math.max(...niveles);
  const barras = niveles.map((nivel, i) => {
    const alto = Math.max(1, Math.round((nivel / maximo) * 36));
    return `M${i * 3 + 1.5} ${20 - alto / 2}v${alto}`;
  });
  return `<svg viewBox="0 0 ${BARRAS * 3} 40" preserveAspectRatio="none" focusable="false"><path d="${barras.join('')}"/></svg>\n`;
}

for (const [pista, { fichero, canales, kbps }] of Object.entries(PISTAS)) {
  const bucle = cerrarBucle(leer(fichero, canales), canales);
  const audio = conMargenes(bucle, canales);
  const destino = path.join(RAIZ, 'assets', 'audio', `dover-serenade-${pista}.mp3`);
  ffmpeg([
    '-y', '-f', 'f32le', '-ar', String(HZ), '-ac', String(canales), '-i', '-',
    '-map_metadata', '-1', '-b:a', `${kbps}k`, destino,
  ], Buffer.from(audio.buffer));
  fs.writeFileSync(path.join(RAIZ, 'partials', `dover-mesa-onda-${pista}.hbs`), dibujarOnda(bucle));
  console.log(`${pista.padEnd(10)} ${Math.round(fs.statSync(destino).size / 1024)} KB`);
}
