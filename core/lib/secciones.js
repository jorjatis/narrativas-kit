/**
 * Secciones de la noticia local (plantillas standard y foto-texto): nombre de la sección y su menú (v-hsc)
 * y el último paso del breadcrumb. Solo maqueta: no afecta a los includes.
 *
 * especial.json → "seccion":
 *   "Gastronomía"                                  una de las de abajo (sin importar tildes ni mayúsculas)
 *   { "nombre": "Cultura", "temas": ["Libros", …] } cualquier otra, con su menú
 *   (sin "seccion")                                España
 */
const SECCIONES = {
  espana: {
    nombre: 'España',
    temas: ['Elecciones', 'Casa Real', 'Castilla y León', 'Madrid', 'Cataluña', 'Andalucía', 'C. Valenciana', 'País Vasco', 'Galicia', 'Aragón', 'Baleares'],
  },
  gastronomia: {
    nombre: 'Gastronomía',
    temas: ['Vinos', 'Madrid Fusion', 'Estrella Michelin', 'Recetas de Rechupete'],
  },
};

const POR_DEFECTO = 'espana';

const clave = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function resolverSeccion(valor) {
  if (!valor) return SECCIONES[POR_DEFECTO];
  if (typeof valor === 'object') {
    const conocida = valor.nombre && SECCIONES[clave(valor.nombre)];
    return { nombre: valor.nombre || '', temas: valor.temas || (conocida ? conocida.temas : []) };
  }
  // Una sección que no está en la lista sale con su nombre y sin menú
  return SECCIONES[clave(valor)] || { nombre: String(valor), temas: [] };
}

module.exports = { SECCIONES, resolverSeccion };
