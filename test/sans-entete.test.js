// Plus d'en-tête de site : le nom n'apparaît qu'une fois, en titre de l'accueil, avec l'accroche
// et le bouton « + Proposer » en haut du contenu ; les autres pages ramènent à l'accueil par un lien.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, FAMILY } = require('./helpers');

test.describe('Sans en-tête', () => {
  let t, cookie;
  test.before(async () => {
    t = await startApp();
    const ok = await t.req('/connexion', { method: 'POST', body: t.form({ prenom: 'Paul', motdepasse: FAMILY }) });
    cookie = ok.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  });
  test.after(async () => { await t.close(); });
  const page = async url => (await t.req(url, { headers: { cookie } })).text();

  test('aucune page n\'a d\'en-tête de site', async () => {
    for (const url of ['/', '/proposer', '/etiquettes', '/essais']) assert.doesNotMatch(await page(url), /site-header|class="brand"/, url);
  });

  test('accueil : un seul titre, l\'accroche, et « + Proposer » en haut du contenu', async () => {
    const html = await page('/');
    assert.doesNotMatch(html, /Le livre de recettes de la famille Givel/);
    const intro = /<section class="intro">([\s\S]*?)<\/section>/.exec(html)[1];
    assert.match(intro, /<a class="propose-action" href="\/proposer">\+ Proposer<\/a>/);
    assert.match(intro, /<h1>Recettes de la Givellerie<\/h1>/);
    assert.match(intro, /<p class="accroche">Les recettes de Maman, de Grand-Maman et de la Givellerie étendue\.<\/p>/);
    assert.equal((html.match(/>Recettes de la Givellerie</g) || []).length, 1, 'le nom une seule fois dans la page (hors <title>)');
  });

  test('les pages sans retour ramènent à l\'accueil', async () => {
    for (const url of ['/proposer', '/essais']) assert.match(await page(url), /<a class="back" href="\/">← Toutes les recettes<\/a>/, url);
  });
});
