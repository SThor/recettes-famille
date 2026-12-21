// Livre complet à imprimer (un seul PDF A4, deploy/livre-pdf.sh) : la page d'accès, puis pour chaque section
// de l'accueil son intercalaire et ses recettes, avec la mise en page d'impression des fiches.
// Réservé à la famille : la page d'accès donne le mot de passe, et nulle part ailleurs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startApp, FAMILY } = require('./helpers');
const { COURSES, slugify } = require('../src/recipes');

const livreCss = fs.readFileSync(path.join(__dirname, '..', 'public', 'livre.css'), 'utf8');

// Suite des pages du livre : intercalaires (data-section), fiches (data-recette), pages blanches.
const pages = html => [...html.matchAll(/<(?:section class="intercalaire" data-section="([^"]+)"|div class="fiche-livre" data-recette="([^"]+)"|div class="page-blanche")/g)]
  .map(m => (m[1] ? `§${m[1]}` : m[2] || 'blanche'));

test('CSS : fiches en A4 à 11 mm de marge, intercalaires en page nommée sans marge', () => {
  assert.match(livreCss, /@page\s*\{\s*size:\s*A4;\s*margin:\s*11mm;?\s*\}/);
  assert.match(livreCss, /@page intercalaire\s*\{[^}]*margin:\s*0/);
  assert.match(livreCss, /\.intercalaire[^{]*\{[^}]*page:\s*intercalaire/);
  assert.match(livreCss, /\.fiche-livre[^{]*\{[^}]*break-before:\s*page/);
});

test.describe('/livre', () => {
  let t, cookie;
  const page = async url => (await t.req(url, { headers: { cookie } }));
  test.before(async () => {
    t = await startApp();
    cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
  });
  test.after(async () => { await t.close(); });

  test('réservé à la famille : sans connexion, renvoi vers /connexion, sans le mot de passe', async () => {
    for (const url of ['/livre', '/livre?recto-verso=1', '/livre/plat', '/livre/autre']) {
      const res = await t.req(url);
      assert.equal(res.status, 302, url);
      assert.equal(res.headers.get('location'), '/connexion', url);
      assert.ok(!(await res.text()).includes(FAMILY), url);
    }
  });

  test('connecté : la page d\'accès, puis chaque section (ordre de l\'accueil) et ses recettes', async () => {
    // App à part : le store garde les recettes en cache quelques secondes.
    const t = await startApp();
    const cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
    const page = url => t.req(url, { headers: { cookie } });
    fs.writeFileSync(path.join(t.recipesDir, 'Tarte.cook'), '---\ntitle: Tarte aux pommes\ncourse: dessert\n---\n\nCuire.\n');
    fs.writeFileSync(path.join(t.recipesDir, 'Olives.cook'), '---\ntitle: Olives marinées\ncourse: apéritif\n---\n\nMariner.\n');
    fs.writeFileSync(path.join(t.recipesDir, 'Pain.cook'), '---\ntitle: Pain\ncourse: boulangerie\n---\n\nPétrir.\n');
    const res = await page('/livre');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.deepEqual(pages(html), [
      '§acces',
      '§apéritif', 'olives',
      '§plat', 'pounty',
      '§dessert', 'galette-seche', 'tarte',
      '§autre', 'pain',
    ]);
    // Mise en page d'impression des fiches : celle de la page recette, avec le verso des fiches d'origine.
    assert.match(html, /<body class="theme-\w+ page-recipe page-livre/);
    assert.match(html, /\/static\/style\.css/);
    assert.match(html, /\/static\/intercalaires\/intercalaires\.css[\s\S]*\/static\/livre\.css/); // livre.css a le dernier mot sur @page
    assert.match(html, /\/static\/impression\.js/);
    assert.match(html, /\/static\/intercalaires\/intercalaires\.js/);
    assert.equal((html.match(/<article class="recipe"/g) || []).length, 5);
    assert.equal((html.match(/<footer class="print-foot">/g) || []).length, 5);
    assert.match(html, /data-recette="galette-seche">[\s\S]*?<section class="print-verso" data-n="1"[^>]*><img src="\/photos\/Originaux\/galette\.jpg"/);
    assert.match(html, /<span class="nom">Les à-côtés<\/span>/);
    await t.close();
  });

  test('le mot de passe n\'apparaît que sur la page d\'accès', async () => {
    const html = await (await page('/livre')).text();
    assert.equal(html.split(FAMILY).length - 1, 1);
    const acces = html.slice(html.indexOf('data-section="acces"'), html.indexOf('data-section="plat"'));
    assert.ok(acces.includes(`<span class="mot-de-passe">${FAMILY}</span>`));
    for (const [key] of COURSES) assert.ok(!(await (await page(`/livre/${slugify(key)}`)).text()).includes(FAMILY), key);
  });

  test('/livre/:section : l\'intercalaire et les recettes d\'une seule section, sans page d\'accès', async () => {
    assert.deepEqual(pages(await (await page('/livre/dessert')).text()), ['§dessert', 'galette-seche']);
    assert.deepEqual(pages(await (await page('/livre/plat')).text()), ['§plat', 'pounty']);
    assert.deepEqual(pages(await (await page('/livre/soupe')).text()), ['§soupe']); // section vide : son intercalaire seul
    assert.equal((await page('/livre/inconnue')).status, 404);
  });

  test('?recto-verso=1 : chaque intercalaire et chaque fiche sans verso commencent une nouvelle feuille', async () => {
    assert.deepEqual(pages(await (await page('/livre?recto-verso=1')).text()), [
      '§acces', 'blanche',
      '§plat', 'blanche', 'pounty', 'blanche',
      '§dessert', 'blanche', 'galette-seche', // le verso de la galette : sa fiche d'origine
    ]);
    assert.deepEqual(pages(await (await page('/livre/plat?recto-verso=1')).text()), ['§plat', 'blanche', 'pounty', 'blanche']);
  });

  // Intercalaires sur papier épais (retour d'Alexia) : deux PDF, les intercalaires d'un côté, les fiches de l'autre,
  // dans le même ordre que le livre complet pour les intercaler à la main.
  test('?contenu=intercalaires / ?contenu=fiches : le livre en deux parts', async () => {
    assert.deepEqual(pages(await (await page('/livre?contenu=intercalaires')).text()), ['§acces', '§plat', '§dessert']);
    const fiches = await (await page('/livre?contenu=fiches')).text();
    assert.deepEqual(pages(fiches), ['pounty', 'galette-seche']);
    assert.ok(!fiches.includes(FAMILY), 'pas de mot de passe sans page d\'accès');
    assert.deepEqual(pages(await (await page('/livre/plat?contenu=fiches')).text()), ['pounty']);
    assert.deepEqual(pages(await (await page('/livre/plat?contenu=intercalaires')).text()), ['§plat']);
    assert.deepEqual(pages(await (await page('/livre?contenu=fiches&recto-verso=1')).text()), ['pounty', 'blanche', 'galette-seche']);
    assert.deepEqual(pages(await (await page('/livre?contenu=autre')).text()), pages(await (await page('/livre')).text()));
  });

  test('/entrer?suite= accepte le livre (pour le script PDF), pas ailleurs', async () => {
    const loc = async suite => (await t.req(`/entrer?cle=${FAMILY}&suite=${encodeURIComponent(suite)}`)).headers.get('location');
    for (const ok of ['/livre', '/livre/dessert', '/livre?recto-verso=1', '/livre/plat?recto-verso=1', '/livre?theme=vichy', '/livre?recto-verso=1&theme=pastel',
      '/livre?theme=vichy&contenu=fiches', '/livre?theme=vichy&recto-verso=1&contenu=intercalaires']) assert.equal(await loc(ok), ok);
    for (const ailleurs of ['/livre/../admin', '/livre?x=//exemple.test', '//livre']) assert.equal(await loc(ailleurs), '/', ailleurs);
  });

  test('?theme= : le livre s\'imprime dans le style demandé, sans toucher au style choisi sur le site', async () => {
    const html = await (await t.req('/livre?theme=vichy', { headers: { cookie } })).text();
    assert.match(html, /<body class="theme-vichy /);
    assert.match(html, /themes\/vichy\.css/);
    assert.match(await (await t.req('/livre', { headers: { cookie } })).text(), /<body class="theme-simple /);
    assert.match(await (await t.req('/livre?theme=inconnu', { headers: { cookie } })).text(), /<body class="theme-simple /);
  });

  test('aucune image en chargement différé : tout doit être chargé avant l\'impression', async () => {
    const html = await (await t.req('/livre', { headers: { cookie } })).text();
    assert.match(html, /<img /);
    assert.doesNotMatch(html, /loading="lazy"/);
  });
});
