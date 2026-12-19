// Intercalaires du livre (Impression et éditions) : une page A4 par section (COURSES), la nappe vichy
// à bord cranté dans les marges blanches et, au tiers de la hauteur, l'étiquette de la couverture
// (coins en creux, liseré concentrique, Linux Libertine Display) avec un brin de chaque côté du nom.
// Pas de donnée de recette : la page est publique, comme /composants, pour que le script PDF la récupère.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startApp } = require('./helpers');
const { COURSES, slugify } = require('../src/recipes');
const { graine, brin, geometrie, mesure } = require('../public/intercalaires/intercalaires');

const DOSSIER = path.join(__dirname, '..', 'public', 'intercalaires');
const css = fs.readFileSync(path.join(DOSSIER, 'intercalaires.css'), 'utf8');

test.describe('brins', () => {
  test('la graine dépend du nom et redonne toujours le même tirage', () => {
    const a = graine('Plats'), b = graine('Plats'), c = graine('Desserts');
    const ta = [a(), a(), a()];
    assert.deepEqual(ta, [b(), b(), b()]);
    assert.notDeepEqual(ta, [c(), c(), c()]);
    assert.ok(ta.every(x => x >= 0 && x < 1));
  });

  test('plus de place, plus de feuilles ; une feuille à la pointe', () => {
    const feuilles = W => (brin(W, graine('Apéro')).match(/<path transform=/g) || []).length;
    assert.ok(feuilles(30) >= 4);
    assert.ok(feuilles(70) > feuilles(30));
  });

  test('le dessin reste dans son cadre (pas de feuille coupée)', () => {
    for (const nom of [...COURSES.map(([, l]) => l), 'Et aussi', 'Petits plats du dimanche']) for (const W of [20, 25, 45, 70]) {
      for (const f of geometrie(W, graine(nom)).feuilles) {
        const a = f.angle * Math.PI / 180;
        // bout de la feuille, et ses flancs (demi-largeur au milieu)
        for (const [px, py] of [[f.L, 0], [f.L / 2, f.w / 2], [f.L / 2, -f.w / 2]]) {
          const x = f.x + px * Math.cos(a) - py * Math.sin(a), y = f.y + px * Math.sin(a) + py * Math.cos(a);
          assert.ok(x > -.5 && x < W + .5 && y > -.5 && y < 20.5, `${nom}, W=${W} : feuille hors cadre (${x.toFixed(1)}, ${y.toFixed(1)})`);
        }
      }
    }
  });

  test('le texte garde sa taille, le brin prend la place libre (plafonnée)', () => {
    const large = mesure({ place: 600, mot: 150, em: 70 });
    assert.equal(large.em, 70);
    assert.ok(Math.abs(large.largeur - 2.6 * 70) < 1e-9); // plafond
    const juste = mesure({ place: 400, mot: 220, em: 70 });
    assert.equal(juste.em, 70);
    assert.ok(juste.largeur < 2.6 * 70 && juste.largeur >= .9 * 70);
  });

  test('le texte ne rétrécit que si même un brin court ne tient pas', () => {
    const serre = mesure({ place: 400, mot: 340, em: 70 });
    assert.ok(serre.em < 70);
    assert.ok(serre.largeur >= .9 * serre.em - 1e-9);
  });
});

test('CSS : A4 sans marge d\'imprimante, nappe dans 11 mm de blanc, étiquette au tiers', () => {
  assert.match(css, /@page\s*\{\s*size:\s*A4;\s*margin:\s*0;?\s*\}/);
  assert.match(css, /\.nappe\s*\{[^}]*inset:\s*11mm/);
  assert.match(css, /\.etiquette-section\s*\{[^}]*top:\s*33\.33/);
  assert.match(css, /print-color-adjust:\s*exact/);
  assert.match(css, /font-family:\s*"Libertine Display"/);
});

test('assets : police Libertine Display (woff2) et tissu en haute résolution', () => {
  const police = fs.readFileSync(path.join(DOSSIER, 'libertine-display.woff2'));
  assert.equal(police.subarray(0, 4).toString('latin1'), 'wOF2');
  const png = fs.readFileSync(path.join(DOSSIER, 'tissu.png'));
  assert.equal(png.readUInt32BE(16), 392 * 8); // 8 px par fil : net à l'impression (≈ 380 ppi)
});

test.describe('pages', () => {
  const { FAMILY } = require('./helpers');
  let t, cookie;
  const page = async url => t.req(url, { headers: { cookie } });
  test.before(async () => {
    t = await startApp();
    cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
  });
  test.after(async () => { await t.close(); });

  test('/intercalaires : la page d\'accès puis une page par section qui a des recettes', async () => {
    const res = await page('/intercalaires');
    assert.equal(res.status, 200);
    const html = await res.text();
    // Fixtures : un plat et un dessert.
    assert.deepEqual([...html.matchAll(/<section class="intercalaire" data-section="([^"]+)"/g)].map(m => m[1]), ['acces', 'plat', 'dessert']);
    assert.match(html, /<span class="nom">Plats<\/span>/);
    assert.match(html, /intercalaires\.css/);
    assert.match(html, /intercalaires\.js/);
    assert.equal((html.match(/class="nappe"/g) || []).length, 3);
    assert.equal((html.match(/<svg class="brin"/g) || []).length, 4); // un de chaque côté
  });

  test('/intercalaires/:section : chaque section de COURSES, même vide', async () => {
    for (const [key, label] of COURSES) {
      const res = await page(`/intercalaires/${slugify(key)}`);
      assert.equal(res.status, 200, key);
      const html = await res.text();
      assert.equal((html.match(/<section class="intercalaire"/g) || []).length, 1);
      assert.ok(html.includes(`<span class="nom">${label}</span>`), label);
    }
    assert.equal((await page('/intercalaires/inconnue')).status, 404);
  });

  test('assets servis', async () => {
    for (const f of ['intercalaires.css', 'intercalaires.js', 'libertine-display.woff2', 'tissu.png']) {
      assert.equal((await t.req(`/static/intercalaires/${f}`)).status, 200, f);
    }
  });

  test('/composants montre l\'étiquette d\'intercalaire', async () => {
    const html = await (await t.req('/composants')).text();
    assert.match(html, /data-part="intercalaire"/);
    assert.match(html, /class="etiquette-section"/);
  });
});

// Page d'accès au site : QR code vers /entrer?cle=<mot de passe>, l'adresse et le mot de passe en clair.
// Le mot de passe n'est jamais dans le code : la page le lit à l'exécution (ici celui des tests).
test.describe('page d\'accès', () => {
  const { FAMILY } = require('./helpers');
  const { qrSvg } = require('../src/views');
  let t, cookie;
  test.before(async () => {
    t = await startApp();
    cookie = (await t.req(`/entrer?cle=${FAMILY}`)).headers.get('set-cookie').split(';')[0];
  });
  test.after(async () => { await t.close(); });

  test('réservée à la famille connectée : sans connexion, renvoi vers /connexion, sans le mot de passe', async () => {
    const res = await t.req('/intercalaires/acces');
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/connexion');
    assert.ok(!(await res.text()).includes(FAMILY));
  });

  test('/intercalaires et chaque section : réservés à la famille, jamais le mot de passe sans connexion', async () => {
    for (const url of ['/intercalaires', ...COURSES.map(([key]) => `/intercalaires/${slugify(key)}`)]) {
      const res = await t.req(url);
      assert.equal(res.status, 302, url);
      assert.equal(res.headers.get('location'), '/connexion', url);
      assert.ok(!(await res.text()).includes(FAMILY), url);
    }
  });

  test('connecté : /intercalaires commence par la page d\'accès (QR code et mot de passe)', async () => {
    const html = await (await t.req('/intercalaires', { headers: { cookie } })).text();
    assert.match(html, /<section class="intercalaire" data-section="acces">[\s\S]*data-section="plat"/);
    assert.ok(html.includes(`<span class="mot-de-passe">${FAMILY}</span>`));
    assert.ok(html.includes(qrSvg(`http://${new URL(t.base).host}/entrer?cle=${FAMILY}`)));
  });

  test('connecté : étiquette carrée avec QR code, adresse et mot de passe', async () => {
    const res = await t.req('/intercalaires/acces', { headers: { cookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<section class="intercalaire" data-section="acces"/);
    assert.match(html, /class="etiquette-acces"/);
    const hote = new URL(t.base).host;
    assert.ok(html.includes(qrSvg(`http://${hote}/entrer?cle=${FAMILY}`)), 'QR code du lien d\'entrée');
    assert.ok(html.includes(`<span class="adresse">${hote}</span>`));
    assert.ok(html.includes(`<span class="mot-de-passe">${FAMILY}</span>`));
  });

  test('QR code : un seul chemin SVG, net (modules entiers, sans image)', () => {
    const svg = qrSvg('https://exemple.test/entrer?cle=abc');
    assert.match(svg, /^<svg class="qr" viewBox="0 0 (\d+) \1"[^>]*shape-rendering="crispEdges"/);
    assert.equal((svg.match(/<path /g) || []).length, 1);
    assert.ok(!/<image/.test(svg));
  });

  test('/entrer?suite= : seulement vers un intercalaire du site (pour le script PDF)', async () => {
    const loc = async suite => (await t.req(`/entrer?cle=${FAMILY}&suite=${encodeURIComponent(suite)}`)).headers.get('location');
    assert.equal(await loc('/intercalaires/acces'), '/intercalaires/acces');
    assert.equal(await loc('/intercalaires'), '/intercalaires');
    for (const ailleurs of ['https://exemple.test/', '//exemple.test/intercalaires', '/admin', '/intercalaires/../admin']) {
      assert.equal(await loc(ailleurs), '/', ailleurs);
    }
    assert.equal((await t.req('/entrer?cle=faux&suite=/intercalaires/acces')).headers.get('location'), '/connexion');
  });
});
