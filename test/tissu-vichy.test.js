// Motif du thème vichy : le tissu du projet d'art génératif (openFrameworks, apps/generative-of/vichy),
// reproduit en SVG à partir de la même séquence de fils.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { expandSequence, tissuSvg, motif } = require('../src/tissu');

const pub = path.join(__dirname, '..', 'public', 'themes');

test('la séquence de fils se développe comme dans openFrameworks', () => {
  const fils = expandSequence(motif);
  assert.strictEqual(fils.length, 392); // K1 + 3 × (R20 + 5 × 20 + R10) + R1
  assert.deepStrictEqual(fils.slice(0, 3), ['#000000', '#D91B18', '#D91B18']); // entre #FF0000 et le rouge du thème : les ombres l'assombrissent
  assert.strictEqual(fils[21], '#000000'); // début de la première bande : K1 W9 K1 R9
  assert.strictEqual(fils[22], '#FFFFFF');
  assert.strictEqual(fils[31], '#000000');
  assert.throws(() => expandSequence({ ...motif, sequence: 'X3' }), /inconnu/);
  assert.throws(() => expandSequence({ ...motif, blocks: { a: 'a' }, sequence: 'a' }), /lui-même/);
});

test('le SVG est une toile : chaîne et trame, la chaîne dessus une case sur deux', () => {
  const svg = tissuSvg(motif);
  assert.match(svg, /viewBox="0 0 392 392"/);
  assert.match(svg, /<pattern id="toile" width="2" height="2"/);
  assert.match(svg, /<g mask="url\(#dessus\)">/);
  // Fils voisins de même couleur fusionnés : bien moins de rectangles que de fils.
  const rects = (svg.match(/<rect /g) || []).length;
  assert.ok(rects < 220, `${rects} rectangles`);
});

test('dégradés du shader : ombrage en travers (0.1) et le long du fil (0.4), lumière ±20 % raccordée', () => {
  const svg = tissuSvg(motif);
  assert.deepStrictEqual(motif.shading, { across: 0.1, along: 0.4 });
  assert.match(svg, /<pattern id="relief" width="2" height="2"/);
  assert.match(svg, /id="travers-x"[^>]*>.*stop-opacity="0.1"/s);
  assert.match(svg, /id="long-y"[^>]*>.*stop-opacity="0.4"/s);
  assert.match(svg, /<rect width="392" height="392" fill="url\(#relief\)"\/>/);
  assert.match(svg, /<feTurbulence[^>]*stitchTiles="stitch"/);
  assert.match(svg, /<feComposite[^>]*operator="arithmetic" k1="0.4" k2="0.8"/); // couleur × (1 + 0.2 × (2n − 1))
});

test('public/themes/vichy-tissu.svg est à jour et utilisé par vichy.css', () => {
  const fichier = fs.readFileSync(path.join(pub, 'vichy-tissu.svg'), 'utf8');
  assert.strictEqual(fichier, tissuSvg(motif), 'régénérer avec : node src/tissu.js');
  const css = fs.readFileSync(path.join(pub, 'vichy.css'), 'utf8');
  assert.match(css, /--gingham:[^;]*url\(vichy-tissu\.svg\)/);
  assert.match(css, /--gingham-small:[^;]*url\(vichy-tissu\.svg\)/);
  assert.doesNotMatch(css, /rgb\(179 53 47 \/ \.55\) 50%/, 'ancien motif à deux bandes');
});

test('raccord : nombre pair de fils, noir isolé centré dans le rouge, carreau à 2 px par fil', () => {
  const fils = expandSequence(motif);
  const n = fils.length;
  assert.strictEqual(n % 2, 0, 'sinon l\'alternance dessus/dessous se casse au raccord');
  const avant = [...fils].reverse().findIndex(c => c !== fils[1]);
  const apres = fils.slice(1).findIndex(c => c !== fils[1]);
  assert.deepStrictEqual([avant, apres], [20, 20]);
  const css = fs.readFileSync(path.join(pub, 'vichy.css'), 'utf8');
  const tailles = [...css.matchAll(/url\(vichy-tissu\.svg\)[^,;]*\/ (\d+)px (\d+)px/g)].map(m => [+m[1], +m[2]]);
  assert.strictEqual(tailles.length, 3);
  for (const t of tailles) assert.deepStrictEqual(t, [2 * n, 2 * n]);
});
