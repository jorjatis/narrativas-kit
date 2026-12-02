/**
 * ÍNDICE DE MEDIOS — fuente única para HBS, SCSS y JS.
 *
 * - HBS:  {{medio.nombre}}, {{medio.css}} (visual) / {{medio.cssStandard}} (noticia estándar) / {{medio.cssFotoTexto}} (foto texto), {{#if medio.esPpll}}, {{#ifMedio "correo"}}, {{#ifTema "azul"}}
 * - SCSS: $medio, $grupo (abc|ppll), $tema (rojo|azul|null), $color-medio, $color-medio-2  (vía @use 'variables' as *)
 *         y en CSS: var(--color-medio), var(--color-medio-2)
 * - JS:   __MEDIO__ (objeto con id, nombre, grupo, tema, colores)
 *
 * Para añadir un medio: copia una entrada, cambia la clave (id) y los valores.
 * Los valores 'TODO' hacen que `npm run export` avise.
 */

const ABC_FTP = { cdn: 'https://s1.abcstatics.com', rutaFtp: '/comun/narrativas/redaccion' };

module.exports = {
  abc: {
    nombre: 'ABC',
    dominio: 'abc.es',
    siteName: 'Diario ABC',
    grupo: 'abc',
    tema: null,
    css: 'https://static1.vocstatic.com/voc26/latest/voc26-detail-special-visual.css',
    cssStandard: 'https://static.vocstatic.com/voc26/1.0.219/voc26-detail-standard.css',
    cssFotoTexto: 'https://static.vocstatic.com/voc26/1.0.225/voc26-detail-special-photo-text.css',
    colores: { primario: '#0e3a6f', secundario: '#2185ff' },
    logo: 'logo-abc.svg',
    logoFooter: 'logo-abc-2.svg',
    copyright: 'Copyright © DIARIO ABC, S.L.',
    headerClase: 'v-h--t3',
    // Selector de edición de la cabecera (solo se pinta en la noticia estándar)
    ediciones: [
      { nombre: 'Nacional', url: 'https://www.abc.es/' },
      { nombre: 'Sevilla', url: 'https://www.abc.es/sevilla/' },
    ],
    avisoLegal: 'https://www.abc.es/contacto/aviso-legal.html',
    suscripcion: 'https://www.abc.es/suscripcion/',
    ...ABC_FTP,
  },

  // Medio ROJO (PPLL)
  correo: {
    nombre: 'El Correo',
    dominio: 'elcorreo.com',
    siteName: 'El Correo',
    grupo: 'ppll',
    tema: 'rojo',
    css: 'https://static.vocstatic.com/voc26/latest/voc26-detail-special-visual-ppll.css',
    cssStandard: 'https://static.vocstatic.com/voc26/1.0.219/voc26-detail-standard-ppll.css',
    cssFotoTexto: 'https://static.vocstatic.com/voc26/1.0.225/voc26-detail-special-photo-text-ppll.css',
    colores: { primario: '#c90022', secundario: '#df667a' },
    logo: 'logo-elcorreo.svg',
    logoFooter: 'logo-elcorreo.svg',
    copyright: 'Copyright © DIARIO EL CORREO, S.A.<span>Sociedad Unipersonal.</span><span>C/ Gran Vía 45, 3ª planta, 48011 Bilbao</span>',
    headerClase: 'v-h--t3',
    avisoLegal: 'https://www.elcorreo.com/aviso-legal/',
    suscripcion: 'https://secure.elcorreo.com/suscripcion',
    // TODO: confirmar dónde se suben los especiales de PPLL. Mientras, se usa el FTP de ABC.
    ...ABC_FTP,
  },

  // Medio AZUL (PPLL)
  montanes: {
    nombre: 'El Diario Montañés',
    dominio: 'eldiariomontanes.es',
    siteName: 'El Diario Montañés',
    grupo: 'ppll',
    tema: 'azul',
    css: 'https://static.vocstatic.com/voc26/latest/voc26-detail-special-visual-ppll-blue.css',
    cssStandard: 'https://static.vocstatic.com/voc26/1.0.219/voc26-detail-standard-ppll-blue.css',
    cssFotoTexto: 'https://static.vocstatic.com/voc26/1.0.225/voc26-detail-special-photo-text-ppll-blue.css',
    colores: { primario: '#1694d5', secundario: '#73bfe6' },
    logo: 'logo-eldiariomontanes.svg',
    logoFooter: 'logo-eldiariomontanes.svg',
    copyright: 'Copyright © EDITORIAL CANTABRIA, S.A.',
    headerClase: 'v-h--t3',
    avisoLegal: 'TODO',
    suscripcion: 'https://secure.eldiariomontanes.es/suscripcion',
    // TODO: confirmar dónde se suben los especiales de PPLL. Mientras, se usa el FTP de ABC.
    ...ABC_FTP,
  },
};
