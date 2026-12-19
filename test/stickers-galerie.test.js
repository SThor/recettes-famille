// Galerie des stickers : chaque dessin de public/personnes/ en sticker, pour juger l'ensemble d'un coup d'œil,
// avec les personnes des recettes qui n'ont pas encore de dessin.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startApp, FAMILY } = require('./helpers');

const DESSINS = fs.readdirSync(path.join(__dirname, '..', 'public', 'personnes'))
  .filter(f => /\.(svg|png)$/.test(f) && !f.startsWith('_')).map(f => f.replace(/\.\w+$/, ''));

test.describe('Galerie des stickers', () => {
  let t, cookie, html;
  test.before(async () => {
    t = await startApp();
    const ok = await t.req('/connexion', { method: 'POST', body: t.form({ prenom: 'Paul', motdepasse: FAMILY }) });
    cookie = ok.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    const res = await t.req('/stickers', { headers: { cookie } });
    assert.equal(res.status, 200);
    html = await res.text();
  });
  test.after(async () => { await t.close(); });

  test('réservée à la famille', async () => {
    const res = await t.req('/stickers');
    assert.equal(res.headers.get('location'), '/connexion');
  });

  test('un sticker par dessin, sans le dessin provisoire', () => {
    assert.ok(DESSINS.length > 0);
    const figures = [...html.matchAll(/<figure class="sticker-fiche[^"]*" data-dessin="([^"]+)">/g)].map(m => m[1]);
    assert.deepEqual(figures.sort(), [...DESSINS].sort());
    assert.equal((html.match(/<svg class="sticker"/g) || []).length, DESSINS.length);
    assert.doesNotMatch(html, /_provisoire/);
  });

  test('nom lisible tiré du fichier, et dessins sans recette signalés', () => {
    assert.match(html, /data-dessin="louis-marie">[\s\S]*?<figcaption>Louis-Marie/);
    assert.match(html, /<figure class="sticker-fiche sans-recette" data-dessin="maman">/, 'aucune recette de Maman dans les données de test');
  });

  test('liste les personnes des recettes sans dessin', () => {
    assert.match(html, /<section class="sans-dessin">[\s\S]*Annie[\s\S]*<\/section>/);
  });
});
