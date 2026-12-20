// Fiche imprimée (Impression et éditions, 2026-11-28) : seulement à l'impression, l'écran ne change pas.
// A4, marges égales 10-12 mm ; en haut titre, auteur·ice / transmis par, temps et portions, photo à droite ;
// dessous deux colonnes ingrédients (≈ 30 %) et étapes, puis notes ; pied de page : catégorie, édition.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startApp, FAMILY } = require('./helpers');
const { EDITION } = require('../src/views');

const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'style.css'), 'utf8');
const print = css.slice(css.indexOf('@media print'));

test('@page A4 avec des marges égales entre 10 et 12 mm', () => {
  const m = /@page\s*\{\s*size:\s*A4;\s*margin:\s*(\d+)mm;\s*\}/.exec(css);
  assert.ok(m, '@page { size: A4; margin: …mm; }');
  assert.ok(Number(m[1]) >= 10 && Number(m[1]) <= 12);
});

test('à l\'impression : pied du site, colonnes latérales et boutons masqués ; pied de fiche affiché', () => {
  assert.ok(css.indexOf('@media print') > 0);
  for (const sel of ['.site-footer', '.side', '.back', '.servings button']) {
    assert.ok(print.includes(sel), `${sel} masqué à l'impression`);
  }
  assert.match(print, /\.print-foot\s*\{[^}]*display:\s*flex/);
  assert.match(print, /grid-template-columns:\s*30% 1fr 75mm/); // ingrédients ≈ 30 %, photo ≈ 7,5 cm
  // À l'écran, le pied de fiche reste caché.
  assert.match(css.slice(0, css.indexOf('@media print')), /\.print-foot\s*\{\s*display:\s*none;?\s*\}/);
});

test.describe('page recette', () => {
  let t, cookie;
  test.before(async () => {
    t = await startApp();
    cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
  });
  test.after(async () => { await t.close(); });

  test('« Recette de » et « Transmise par » repérables pour être côte à côte', async () => {
    fs.writeFileSync(path.join(t.recipesDir, 'Duo.cook'), '---\ntitle: Duo\nauthor: Andrea\nsource: un livre\nshared by: Catherine\n---\n\nCuire.\n');
    const html = await (await t.req('/recette/duo', { headers: { cookie } })).text();
    assert.match(html, /<div class="fact-personne"><dt>Recette de<\/dt>/);
    assert.match(html, /<div class="fact-personne"><dt>Transmise par<\/dt>/);
    assert.match(html, /<div><dt>Source<\/dt>/);
  });

  test('pied de fiche : catégorie et édition', async () => {
    const html = await (await t.req('/recette/pounty', { headers: { cookie } })).text();
    assert.equal(EDITION, 'v1 · édition Noël 2026');
    assert.match(html, /<footer class="print-foot"><span>Plats<\/span><span>v1 · édition Noël 2026<\/span><\/footer>\s*<\/article>/);
  });
});

test('à l\'impression, les personnes passent ensemble sur une ligne à part', () => {
  assert.match(print, /\.facts::before\s*\{[^}]*flex-basis:\s*100%[^}]*order:\s*1/);
  assert.match(print, /\.facts > \.fact-personne\s*\{\s*order:\s*1;?\s*\}/);
  assert.match(print, /\.ingredients \.section-head\s*\{\s*margin:\s*0/);
});

// Tenir sur une page : au moment d'imprimer, public/impression.js resserre la fiche par paliers.
const { choisirPalier, PALIERS, remontee } = require('../public/impression');

test('paliers : le premier qui tient ; sinon le plus serré, signalé comme débordant', () => {
  const hauteurs = [1500, 1200, 1000, 900];
  assert.deepEqual(choisirPalier(n => hauteurs[n], 1600, 3), { palier: 0, deborde: false });
  assert.deepEqual(choisirPalier(n => hauteurs[n], 1010, 3), { palier: 2, deborde: false });
  assert.deepEqual(choisirPalier(n => hauteurs[n], 800, 3), { palier: 3, deborde: true });
});

test('photo plus haute que les infos : les ingrédients remontent sous les infos, avec leur écart habituel', () => {
  assert.equal(remontee(300, 500, 20), 180); // 200 px de vide sous les infos, moins l'écart de 20 px
  assert.equal(remontee(300, 320, 20), 0); // pas de vide : alignés sur la préparation, comme d'habitude
  assert.equal(remontee(300, 310, 20), 0);
  assert.match(print, /\.ingredients \{[^}]*margin-top:\s*calc\(6mm - var\(--remontee, 0px\)\)/);
  assert.match(print, /\.dense-1 :is\(\.ingredients, \.steps\) \{[^}]*\}\s*[^\n]*\.dense-1 \.ingredients \{[^}]*calc\(3mm - var\(--remontee, 0px\)\)/);
});

test('paliers : chacun a ses règles d\'impression, texte jamais sous 9 pt', () => {
  for (let n = 1; n <= PALIERS; n++) assert.ok(print.includes(`.dense-${n}`), `dense-${n}`);
  for (const [, t] of print.matchAll(/font-size:\s*([\d.]+)pt/g)) assert.ok(Number(t) >= 9, `${t}pt`);
  // Fiche de plusieurs pages : le pied suit le texte au lieu de passer par-dessus.
  assert.match(print, /\.fiche-longue \.print-foot\s*\{\s*position:\s*static/);
});

test('le script d\'impression est chargé sur la page', async () => {
  const t = await startApp();
  try {
    const cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
    assert.match(await (await t.req('/recette/pounty', { headers: { cookie } })).text(), /src="\/static\/impression\.js\?v=/);
  } finally { await t.close(); }
});

// Verso : les images d'origine, centrées, sur une seule page après la fiche.

test('verso : toutes les images d\'origine sur une seule page, hors de la fiche ; rien sans image', async () => {
  const t = await startApp();
  try {
    const cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
    const ecrire = (nom, original) => fs.writeFileSync(path.join(t.recipesDir, `${nom}.cook`), `---\ntitle: ${nom}\noriginal: ${original}\n---\n\nCuire.\n`);
    ecrire('Deux', '[Originaux/a b.jpg, Originaux/c.jpg]');
    ecrire('Aucune', '[]');
    const get = async u => (await t.req(u, { headers: { cookie } })).text();
    const html = await get('/recette/deux');
    const verso = /<section class="print-verso" data-n="2"[^>]*>([\s\S]*?)<\/section>/.exec(html);
    assert.ok(verso, 'section verso');
    assert.ok(html.indexOf('</article>') < verso.index, 'après la fiche');
    assert.equal((verso[1].match(/<img /g) || []).length, 2);
    assert.match(verso[1], /src="\/photos\/Originaux\/a%20b\.jpg"/);
    assert.doesNotMatch(verso[1], /loading="lazy"/); // cachée à l'écran : en lazy, elle manquerait à l'impression
    assert.doesNotMatch(await get('/recette/aucune'), /print-verso/);
  } finally { await t.close(); }
});

test('verso : caché à l\'écran, page à part à l\'impression ; pied de page au recto seulement', () => {
  assert.match(css.slice(0, css.indexOf('@media print')), /\.print-verso\s*\{\s*display:\s*none;?\s*\}/);
  assert.match(print, /\.print-verso\s*\{[^}]*display:\s*grid[^}]*break-before:\s*page/);
  assert.match(print, /\.print-verso img\s*\{[^}]*object-fit:\s*contain/);
  assert.doesNotMatch(print, /position:\s*fixed/); // « fixed » se répète sur chaque page
});
