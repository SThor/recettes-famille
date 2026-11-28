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

test('à l\'impression : en-tête, pied du site, colonnes latérales et boutons masqués ; pied de fiche affiché', () => {
  assert.ok(css.indexOf('@media print') > 0);
  for (const sel of ['.site-header', '.site-footer', '.side', '.back', '.servings button']) {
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
    fs.writeFileSync(path.join(t.recipesDir, 'Duo.cook'), '---\ntitle: Duo\nauthor: Papa\nsource: un livre\nshared by: Catherine\n---\n\nCuire.\n');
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
