// Stickers des personnes : la tête dessinée au trait (public/personnes/<prénom>.svg ou .png) sur un papier uni,
// un coin décollé (pli droit) et une ombre. Le texte suit la courbure du sticker.
//  - source et transmission : tête et nom de la source, « transmise par Untel » autour ;
//  - source seule : son nom ; transmission seule : « transmise par Untel » à l'intérieur.
// Que des dégradés, pas de filtre : le PDF reste vectoriel.
const fs = require('fs');
const path = require('path');
const { slugify } = require('./recipes');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = 100; // rayon du sticker
const D = 88, H = +Math.sqrt(R * R - D * D).toFixed(2); // pli : corde à D du centre, demi-longueur H
const CADRE = 'x="-63" y="-76" width="126" height="126"'; // place du dessin, au-dessus du texte
let compteur = 0;

// SVG du disque → <svg> à intégrer : mis à la couleur du texte, sans script, identifiants rendus uniques.
function integrer(source) {
  const m = /<svg\b([^>]*)>([\s\S]*)<\/svg>/i.exec(source);
  if (!m) return null;
  const attr = nom => new RegExp(`\\s${nom}="([^"]*)"`, 'i').exec(m[1])?.[1];
  const id = `dessin-${++compteur}-`;
  const contenu = (x => x
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(\sid=")/g, `$1${id}`).replace(/(href="#)/g, `$1${id}`).replace(/(url\(#)/g, `$1${id}`)
    .replace(/\b(stroke|fill)(:\s*|=")(black|#000000|#000|rgb\(0,\s*0,\s*0\))(?=[;"])/gi, '$1$2currentColor'))(m[2]);
  const viewBox = attr('viewBox') || `0 0 ${parseFloat(attr('width')) || 100} ${parseFloat(attr('height')) || 100}`;
  return `<svg ${CADRE} viewBox="${viewBox}" style="${attr('style') || ''}" fill="currentColor">${contenu}</svg>`;
}

const corps = (texte, place) => +Math.min(20, place / (Math.max(1, texte.length) * .53)).toFixed(1);

function stickerSvg({ dedans, autour = '', dessin }) {
  const id = `sticker-${++compteur}`;
  // Repère tourné de -45° : le coin décollé est en haut à droite.
  return `<svg class="sticker" viewBox="-125 -125 250 250" role="img" aria-label="${esc([dedans, autour].filter(Boolean).join(', '))}"><defs>
<radialGradient id="${id}-ombre"><stop offset=".86" stop-color="#3b2a20" stop-opacity=".3"/><stop offset="1" stop-color="#3b2a20" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-sous" gradientUnits="userSpaceOnUse" x1="${D}" x2="${D - 22}"><stop offset=".3" stop-color="#3b2a20" stop-opacity=".28"/><stop offset="1" stop-color="#3b2a20" stop-opacity="0"/></linearGradient>
<linearGradient id="${id}-pli-degrade" gradientUnits="userSpaceOnUse" x1="${D}" x2="${2 * D - R}"><stop offset="0" stop-color="#3b2a20" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
<clipPath id="${id}-avant-pli"><rect transform="rotate(-45)" x="-150" y="-150" width="${150 + D}" height="300"/></clipPath>
<clipPath id="${id}-forme"><path transform="rotate(-45)" d="M${D} ${-H} A${R} ${R} 0 1 0 ${D} ${H} Z"/></clipPath>
<path id="${id}-nom" d="M-91 0 A91 91 0 0 0 91 0"/><path id="${id}-role" d="M-106 0 A106 106 0 0 1 106 0"/></defs>
<circle cx="-1" cy="4" r="105" fill="url(#${id}-ombre)" clip-path="url(#${id}-avant-pli)"/>
<g clip-path="url(#${id}-forme)"><circle class="sticker-papier" r="${R}"/>${dessin}
<text class="sticker-nom" font-size="${corps(dedans, 275)}"><textPath href="#${id}-nom" startOffset="50%" text-anchor="middle">${esc(dedans)}</textPath></text>
<rect transform="rotate(-45)" x="${D - 22}" y="${-R}" width="22" height="${2 * R}" fill="url(#${id}-sous)"/></g>
<path class="sticker-pli" transform="rotate(-45)" d="M${D} ${-H} A${R} ${R} 0 0 0 ${D} ${H} Z"/>
<path transform="rotate(-45)" d="M${D} ${-H} A${R} ${R} 0 0 0 ${D} ${H} Z" fill="url(#${id}-pli-degrade)"/>
${autour ? `<g transform="rotate(-30)"><text class="sticker-role" font-size="${corps(autour, 320)}"><textPath href="#${id}-role" startOffset="50%" text-anchor="middle">${esc(autour)}</textPath></text></g>` : ''}</svg>`;
}

// Plusieurs noms pour une même personne : le dessin est rangé sous un seul nom
const MEMES_PERSONNES = { papa: 'brice' };

function createStickers({ dossier = path.join(__dirname, '..', 'public', 'personnes'), provisoire = false } = {}) {
  function dessin(nom) {
    const brut = /[\\/]/.test(nom) ? '' : slugify(String(nom)); // ni chemin, ni sortie du dossier
    const slug = MEMES_PERSONNES[brut] || brut;
    for (const f of [...(slug ? [`${slug}.svg`, `${slug}.png`] : []), ...(provisoire ? ['_provisoire.svg'] : [])]) {
      try {
        const fichier = path.join(dossier, f);
        if (f.endsWith('.svg')) { const svg = integrer(fs.readFileSync(fichier, 'utf8')); if (svg) return svg; continue; }
        return `<image href="/static/personnes/${f}?v=${Math.round(fs.statSync(fichier).mtimeMs).toString(36)}" ${CADRE}/>`;
      } catch { /* pas de dessin */ }
    }
    return null;
  }
  const liste = v => (Array.isArray(v) ? v : [v]).filter(Boolean).map(String);
  const roles = meta => {
    const sources = liste(meta.author);
    return { sources, passeurs: liste(meta['shared by']).filter(n => !sources.includes(n)) };
  };
  // Tous les noms tiennent-ils dans les stickers ? Sinon ils restent écrits, rien ne se perd.
  const complet = meta => {
    const { sources, passeurs } = roles(meta);
    const tetes = sources.length ? sources : passeurs;
    return tetes.length > 0 && tetes.every(n => dessin(n));
  };
  // Prénoms (slugs) des dessins du dossier, sans le dessin provisoire.
  const dessins = () => {
    try { return [...new Set(fs.readdirSync(dossier).filter(f => /\.(svg|png)$/.test(f) && !f.startsWith('_')).map(f => f.replace(/\.\w+$/, '')))].sort(); }
    catch { return []; }
  };
  return {
    dessin,
    dessins,
    complet,
    html(meta) {
      const { sources, passeurs } = roles(meta);
      // Sans auteur, ou aucun auteur dessiné (José Andrés…) : le sticker de qui l'a transmise.
      if (!sources.some(n => dessin(n))) return passeurs.map(n => [n, dessin(n)]).filter(([, d]) => d).map(([n, d]) => stickerSvg({ dedans: `transmise par ${n}`, dessin: d })).join('');
      const tetes = sources.map(n => [n, dessin(n)]).filter(([, d]) => d);
      const par = passeurs.length && complet(meta) ? `transmise par ${passeurs.join(' et ')}` : '';
      return tetes.map(([n, d], i) => stickerSvg({ dedans: n, autour: i === 0 ? par : '', dessin: d })).join('');
    },
  };
}

module.exports = { createStickers, stickerSvg };
