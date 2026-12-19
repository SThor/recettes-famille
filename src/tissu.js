// Tissu du thème vichy : même motif que le fond de couverture du livre
// (openFrameworks, apps/generative-of/vichy, bin/data/pattern.json), avec un rouge entre le pur #FF0000
// et celui du thème (#B3352F) : l'ombrage l'assombrit.
// Une seule séquence de fils sert pour la chaîne (verticale) et la trame (horizontale) ;
// armure toile [1, 1] : la chaîne passe dessus quand (i + j) est pair.
// Le SVG fait un fil par unité ; vichy.css fixe la taille d'un fil en pixels.
// Régénérer public/themes/vichy-tissu.svg : node src/tissu.js

const motif = {
  colors: { R: '#D91B18', W: '#FFFFFF', K: '#000000' },
  blocks: { band: 'K1 W9 K1 R9', group: 'R20 band*5 R10' },
  // R1 final, comme sur la couverture : nombre pair de fils (raccord de la toile)
  sequence: 'K1 group*3 R1',
  // Rendu du shader (weave.frag) : on garde l'ombrage et la lumière ; pas le déplacement des fils,
  // qui casserait le raccord des carreaux.
  shading: { across: 0.1, along: 0.4 },
  light: { amplitude: 0.2, wavelength_mm: 250 },
  thread_mm: 0.7,
};

function expandSequence(def, sequence = def.sequence, ouverts = []) {
  const fils = [];
  for (const jeton of sequence.split(/\s+/).filter(Boolean)) {
    const couleur = /^([A-Za-z]+)(\d+)$/.exec(jeton);
    if (couleur && def.colors[couleur[1]]) {
      for (let k = 0; k < Number(couleur[2]); k++) fils.push(def.colors[couleur[1]]);
      continue;
    }
    const bloc = /^([A-Za-z_][\w-]*)(?:\*(\d+))?$/.exec(jeton);
    if (bloc && def.blocks?.[bloc[1]] !== undefined) {
      const nom = bloc[1];
      if (ouverts.includes(nom)) throw new Error(`le bloc « ${nom} » s'appelle lui-même`);
      for (let k = 0; k < Number(bloc[2] || 1); k++) fils.push(...expandSequence(def, def.blocks[nom], [...ouverts, nom]));
      continue;
    }
    throw new Error(`jeton inconnu « ${jeton} »`);
  }
  return fils;
}

// Suites de fils voisins de même couleur : [{ debut, n, couleur }]
function passages(fils) {
  const out = [];
  fils.forEach((couleur, i) => {
    const dernier = out[out.length - 1];
    if (dernier && dernier.couleur === couleur) dernier.n++;
    else out.push({ debut: i, n: 1, couleur });
  });
  return out;
}

// Dégradé noir d'opacité a × edge(t), edge(t) = (2t − 1)² : sombre aux deux bouts, clair au milieu.
const bords = (id, a, vertical) => `<linearGradient id="${id}"${vertical ? ' x2="0" y2="1"' : ''}>${
  [0, .25, .5, .75, 1].map(t => `<stop offset="${t}" stop-opacity="${+(a * (2 * t - 1) ** 2).toFixed(3)}"/>`).join('')}</linearGradient>`;

function tissuSvg(def) {
  const fils = expandSequence(def);
  const n = fils.length;
  const runs = passages(fils);
  const trame = runs.map(r => `<rect y="${r.debut}" width="${n}" height="${r.n}" fill="${r.couleur}"/>`).join('');
  const chaine = runs.map(r => `<rect x="${r.debut}" width="${r.n}" height="${n}" fill="${r.couleur}"/>`).join('');
  const { across = 0, along = 0 } = def.shading || {};
  // Relief : la chaîne (dessus en (0,0) et (1,1)) est ronde en x et plonge en y ; la trame, l'inverse.
  const cellule = (x, y, travers, long) => `<rect x="${x}" y="${y}" width="1" height="1" fill="url(#${travers})"/><rect x="${x}" y="${y}" width="1" height="1" fill="url(#${long})"/>`;
  const relief = `${bords('travers-x', across, false)}${bords('travers-y', across, true)}${bords('long-x', along, false)}${bords('long-y', along, true)}
<pattern id="relief" width="2" height="2" patternUnits="userSpaceOnUse">${
    cellule(0, 0, 'travers-x', 'long-y')}${cellule(1, 1, 'travers-x', 'long-y')}${cellule(1, 0, 'travers-y', 'long-x')}${cellule(0, 1, 'travers-y', 'long-x')}</pattern>`;
  // Lumière : couleur × (1 + A (2n − 1)), n = bruit raccordé aux bords du carreau (stitchTiles).
  const A = def.light?.amplitude || 0;
  const freq = def.light ? +(def.thread_mm / def.light.wavelength_mm).toFixed(4) : 0;
  const lumiere = A ? `<filter id="lumiere" filterUnits="userSpaceOnUse" x="0" y="0" width="${n}" height="${n}" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="2" stitchTiles="stitch"/>
<feColorMatrix values="2 0 0 0 -.5  2 0 0 0 -.5  2 0 0 0 -.5  0 0 0 0 1" result="bruit"/>
<feComposite in="SourceGraphic" in2="bruit" operator="arithmetic" k1="${+(2 * A).toFixed(3)}" k2="${+(1 - A).toFixed(3)}" k3="0" k4="0"/></filter>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">
<defs><pattern id="toile" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#fff"/><rect x="1" y="1" width="1" height="1" fill="#fff"/></pattern>
<mask id="dessus"><rect width="${n}" height="${n}" fill="url(#toile)"/></mask>
${relief}
${lumiere}</defs>
<g${A ? ' filter="url(#lumiere)"' : ''} shape-rendering="crispEdges">
${trame}
<g mask="url(#dessus)">${chaine}</g>
<rect width="${n}" height="${n}" fill="url(#relief)"/>
</g>
</svg>
`;
}

module.exports = { motif, expandSequence, tissuSvg };

if (require.main === module) {
  const path = require('node:path');
  const fichier = path.join(__dirname, '..', 'public', 'themes', 'vichy-tissu.svg');
  require('node:fs').writeFileSync(fichier, tissuSvg(motif));
  console.log(`écrit : ${fichier}`);
  // --png : le même tissu en image, 8 px par fil, pour les intercalaires imprimés. Le filtre de lumière
  // empêche le navigateur de garder le SVG vectoriel dans un PDF : il le pixellise à ~70 ppi (flou).
  // Rendu par un Chromium (Edge par défaut, sinon variable CHROME).
  if (process.argv.includes('--png')) {
    const png = path.join(__dirname, '..', 'public', 'intercalaires', 'tissu.png');
    const chrome = process.env.CHROME || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const n = expandSequence(motif).length;
    require('node:child_process').execFileSync(chrome, ['--headless', '--disable-gpu', '--hide-scrollbars',
      '--force-device-scale-factor=8', `--window-size=${n},${n}`, '--default-background-color=ffffffff',
      `--screenshot=${png}`, require('node:url').pathToFileURL(fichier).href], { stdio: 'ignore' });
    console.log(`écrit : ${png}`);
  }
}
