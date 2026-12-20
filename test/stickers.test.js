// Stickers des personnes : tête dans un cercle, prénom en arc dans le bord, « transmise par » en arc autour.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStickers, stickerSvg } = require('../src/stickers');
const { recipeArticle } = require('../src/views');
const { fromSource } = require('../src/recipes');

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'stickers-'));
const DESSIN = '<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "a" "b">\n<svg width="100%" viewBox="0 0 329 312" style="stroke-linecap:round;"><script>alert(1)</script><path id="nez" onclick="x()" d="M0 0L9 9" style="fill:none;stroke:black;"/><use href="#nez" fill="url(#nez)"/><ellipse rx="7" ry="13"/></svg>';
for (const f of ['maman.svg', 'catherine.svg', '_provisoire.svg']) fs.writeFileSync(path.join(dossier, f), DESSIN);
fs.writeFileSync(path.join(dossier, 'grand-maman.png'), '');
test.after(() => fs.rmSync(dossier, { recursive: true }));
const S = createStickers({ dossier });
const recette = meta => fromSource(`---\ntitle: T\n${meta}\n---\nCuire.`, 't.cook', null);
const html = meta => recipeArticle(recette(meta), { stickers: S });
const nb = (h, re) => (h.match(re) || []).length;
const impression = h => /<div class="stickers stickers-impression"[^>]*>([\s\S]*?)<\/div>\s*<\/section>\s*<section class="steps">/.exec(h)?.[1];

test('dessin trouvé par prénom (svg ou png) ; sans dessin : rien, sauf smiley provisoire demandé', () => {
  assert.match(S.dessin('Maman'), /<path/);
  assert.match(S.dessin('Grand-Maman'), /<image href="\/static\/personnes\/grand-maman\.png/);
  assert.equal(S.dessin('Inconnue'), null);
  assert.equal(S.dessin('../maman'), null);
  assert.match(createStickers({ dossier, provisoire: true }).dessin('Inconnue'), /<path/);
});

test('dessin SVG intégré : cadrage et bouts ronds gardés, noir → couleur du texte, rien d’exécutable', () => {
  const d = S.dessin('Maman');
  assert.match(d, /viewBox="0 0 329 312"/);
  assert.match(d, /stroke-linecap:round/);
  assert.match(d, /stroke:currentColor/);
  assert.doesNotMatch(d, /black|<script|alert|onclick|<\?xml|DOCTYPE/);
  // Deux exemplaires sur la page : identifiants internes différents, références suivies.
  const e = S.dessin('Maman');
  const id = x => / id="([^"]+)"/.exec(x)[1];
  assert.notEqual(id(d), id(e));
  assert.ok(d.includes(`href="#${id(d)}"`) && d.includes(`url(#${id(d)})`));
});

test('sticker : papier uni, texte en arc dedans et, au besoin, dehors ; pas de filtre', () => {
  const a = stickerSvg({ dedans: 'Maman', dessin: S.dessin('Maman') });
  const b = stickerSvg({ dedans: 'Zoé <3', dessin: S.dessin('Maman'), autour: 'transmise par Catherine' });
  assert.match(a, /<textPath href="#[^"]+-nom"[^>]*>Maman<\/textPath>/);
  assert.equal(nb(a, /class="sticker-papier"/g), 1);
  assert.doesNotMatch(a, /transmise|<filter|class="sticker-role"/); // un filtre serait rasterisé dans le PDF
  assert.match(b, /<textPath href="#[^"]+-role"[^>]*>transmise par Catherine<\/textPath>/);
  assert.match(b, /Zoé &lt;3/);
  const ids = [...(a + b).matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test('les deux rôles : un seul sticker, tête et nom de la source, « transmise par Untel » autour', () => {
  for (const passeur of ['Catherine', 'Inconnue']) { // pas besoin du dessin de qui transmet
    const h = html(`author: Maman\nshared by: ${passeur}`);
    const i = impression(h);
    assert.ok(i, 'fin de la colonne des ingrédients');
    assert.equal(nb(h, /<svg class="sticker"/g), 2); // écran + impression
    assert.match(i, /-nom"[^>]*>Maman<\/textPath>/);
    assert.match(i, new RegExp(`-role"[^>]*>transmise par ${passeur}</textPath>`));
    assert.equal(nb(h, /class="fact-personne fact-sticker"/g), 2); // les noms écrits cèdent la place à l'impression
  }
});

test('plusieurs sources : un sticker chacune, « transmise par » une seule fois', () => {
  const i = impression(html('author: [Maman, Grand-Maman]\nshared by: Catherine'));
  assert.equal(nb(i, /<svg class="sticker"/g), 2);
  assert.equal(nb(i, />transmise par Catherine</g), 1);
});

test('un seul rôle : le nom dedans, précédé de « transmise par » si la personne a seulement transmis', () => {
  assert.doesNotMatch(impression(html('author: Maman')), /transmise/);
  const i = impression(html('shared by: Catherine'));
  assert.match(i, /-nom"[^>]*>transmise par Catherine<\/textPath>/);
  assert.doesNotMatch(i, /class="sticker-role"/);
  assert.doesNotMatch(impression(html('author: Maman\nshared by: Maman')), /transmise/); // même personne
});

test('source sans dessin : les noms restent écrits, rien ne se perd ; le sticker de qui l\'a transmise', () => {
  const h = html('author: Inconnue\nshared by: Catherine');
  assert.match(h, /transmise par Catherine/);
  assert.equal(nb(h, /<div class="fact-personne">/g), 2);
  const deux = html('author: [Maman, Inconnue]\nshared by: Catherine');
  assert.equal(nb(deux, /<div class="fact-personne">/g), 2);
  assert.doesNotMatch(impression(deux), /transmise/);
  assert.doesNotMatch(recipeArticle(recette('author: Maman')), /class="sticker"/); // sans l'option : rien
});

test('styles : pas de doublon à l’impression, noms remplacés par les stickers, repli si ça ne rentre pas', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'style.css'), 'utf8');
  const print = css.slice(css.indexOf('@page'));
  assert.match(print, /\.stickers-ecran\s*\{\s*display:\s*none/);
  assert.match(print, /\.recipe:not\(\.sans-stickers\) \.fact-sticker\s*\{\s*display:\s*none/);
  assert.match(print, /\.sans-stickers \.stickers-impression\s*\{\s*display:\s*none/);
});

test('Papa et Brice sont la même personne : même dessin', () => {
  const P = createStickers();
  assert.ok(P.dessin('Brice'));
  assert.equal(P.dessin('Papa'), P.dessin('Brice'));
});

test('l\'ombre portée s\'arrête au pli : rien dans le coin décollé', () => {
  const svg = stickerSvg({ dedans: 'Maman', dessin: '' });
  const id = /id="(sticker-\d+)-ombre"/.exec(svg)[1];
  assert.match(svg, new RegExp(`<clipPath id="${id}-avant-pli"><rect transform="rotate\\(-45\\)"`));
  assert.match(svg, new RegExp(`<circle [^>]*fill="url\\(#${id}-ombre\\)" clip-path="url\\(#${id}-avant-pli\\)"`));
});

test('le coin décollé a un léger dégradé', () => {
  const svg = stickerSvg({ dedans: 'Maman', dessin: '' });
  const id = /id="(sticker-\d+)-ombre"/.exec(svg)[1];
  assert.match(svg, new RegExp(`<linearGradient id="${id}-pli-degrade"`));
  assert.match(svg, new RegExp(`<path class="sticker-pli"[^>]*/>\\s*<path transform="rotate\\(-45\\)" d="[^"]+" fill="url\\(#${id}-pli-degrade\\)"/>`));
});

test('auteur sans dessin : le sticker de qui l\'a transmise, et le nom de l\'auteur reste écrit', () => {
  const meta = { author: 'Inconnue', 'shared by': 'Maman' };
  assert.match(S.html(meta), /transmise par Maman/);
  assert.equal(S.complet(meta), false);
  assert.equal(S.html({ author: 'Inconnue' }), '');
});
