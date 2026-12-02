// CSV mínimo (RFC 4180): comillas, comas y saltos de línea dentro de campos.
export function parseCSV(texto) {
  const filas = [];
  let fila = [], campo = '', enComillas = false;
  texto = texto.replace(/^﻿/, '');
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') enComillas = false;
      else campo += c;
    } else if (c === '"') enComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.length > 1 || f[0] !== '');
}

/** Filas → objetos usando la cabecera */
export function csvAObjetos(texto) {
  const [cab, ...filas] = parseCSV(texto);
  return filas.map((f) => Object.fromEntries(cab.map((k, i) => [k, f[i] ?? ''])));
}

export function aCSV(objetos, columnas = Object.keys(objetos[0] || {})) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columnas.join(','), ...objetos.map((o) => columnas.map((k) => esc(o[k])).join(','))].join('\n');
}
