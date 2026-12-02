// Prefijo de código postal (2 dígitos) → provincia y comunidad autónoma.
// Los nombres de provincia son los mismos que usa la lista de municipios (buscador.csv, INE).
export const PROVINCIAS = {
  '01': ['Araba/Álava', 'País Vasco'],
  '02': ['Albacete', 'Castilla-La Mancha'],
  '03': ['Alacant/Alicante', 'Comunitat Valenciana'],
  '04': ['Almería', 'Andalucía'],
  '05': ['Ávila', 'Castilla y León'],
  '06': ['Badajoz', 'Extremadura'],
  '07': ['Illes Balears', 'Illes Balears'],
  '08': ['Barcelona', 'Cataluña'],
  '09': ['Burgos', 'Castilla y León'],
  '10': ['Cáceres', 'Extremadura'],
  '11': ['Cádiz', 'Andalucía'],
  '12': ['Castelló/Castellón', 'Comunitat Valenciana'],
  '13': ['Ciudad Real', 'Castilla-La Mancha'],
  '14': ['Córdoba', 'Andalucía'],
  '15': ['A Coruña', 'Galicia'],
  '16': ['Cuenca', 'Castilla-La Mancha'],
  '17': ['Girona', 'Cataluña'],
  '18': ['Granada', 'Andalucía'],
  '19': ['Guadalajara', 'Castilla-La Mancha'],
  '20': ['Gipuzkoa', 'País Vasco'],
  '21': ['Huelva', 'Andalucía'],
  '22': ['Huesca', 'Aragón'],
  '23': ['Jaén', 'Andalucía'],
  '24': ['León', 'Castilla y León'],
  '25': ['Lleida', 'Cataluña'],
  '26': ['La Rioja', 'La Rioja'],
  '27': ['Lugo', 'Galicia'],
  '28': ['Madrid', 'Comunidad de Madrid'],
  '29': ['Málaga', 'Andalucía'],
  '30': ['Murcia', 'Región de Murcia'],
  '31': ['Navarra', 'Navarra'],
  '32': ['Ourense', 'Galicia'],
  '33': ['Asturias', 'Asturias'],
  '34': ['Palencia', 'Castilla y León'],
  '35': ['Las Palmas', 'Canarias'],
  '36': ['Pontevedra', 'Galicia'],
  '37': ['Salamanca', 'Castilla y León'],
  '38': ['Santa Cruz de Tenerife', 'Canarias'],
  '39': ['Cantabria', 'Cantabria'],
  '40': ['Segovia', 'Castilla y León'],
  '41': ['Sevilla', 'Andalucía'],
  '42': ['Soria', 'Castilla y León'],
  '43': ['Tarragona', 'Cataluña'],
  '44': ['Teruel', 'Aragón'],
  '45': ['Toledo', 'Castilla-La Mancha'],
  '46': ['València/Valencia', 'Comunitat Valenciana'],
  '47': ['Valladolid', 'Castilla y León'],
  '48': ['Bizkaia', 'País Vasco'],
  '49': ['Zamora', 'Castilla y León'],
  '50': ['Zaragoza', 'Aragón'],
  '51': ['Ceuta', 'Ceuta'],
  '52': ['Melilla', 'Melilla'],
};

const CCAA_DE = Object.fromEntries(Object.values(PROVINCIAS).map(([p, c]) => [p, c]));
export const ccaaDeProvincia = (prov) => CCAA_DE[prov] || '';

/** Último código postal español (5 dígitos) de una dirección: "Plaza Mayor 9, Ráfales, 44589, España" → "44589" */
export function cpDeDireccion(dir = '') {
  const m = [...String(dir).matchAll(/\b(\d{5})\b/g)].pop();
  return m && PROVINCIAS[m[1].slice(0, 2)] ? m[1] : '';
}

export function provinciaDeCP(cp) {
  const p = cp && PROVINCIAS[cp.slice(0, 2)];
  return p ? { provincia: p[0], ccaa: p[1] } : null;
}

/** Fallback sin CP: provincia del municipio más cercano (lista [{nombre, provincia, lat, lng}]) */
export function provinciaMasCercana(lat, lng, municipios) {
  let mejor = null, dMin = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const m of municipios) {
    const d = (m.lat - lat) ** 2 + ((m.lng - lng) * k) ** 2;
    if (d < dMin) { dMin = d; mejor = m; }
  }
  return mejor ? { provincia: mejor.provincia, ccaa: ccaaDeProvincia(mejor.provincia), municipio: mejor.nombre } : null;
}
