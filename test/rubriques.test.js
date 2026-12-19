// Rubriques de l'accueil (clé `course`) : apéritif en premier (« apéro » reste accepté),
// les catégories hors liste regroupées dans « Les à-côtés », en dernier.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../src/recipes');

test('apéritif en tête, catégories inconnues dans « Les à-côtés »', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rubriques-'));
  const cook = (name, course) => fs.writeFileSync(path.join(dir, `${name}.cook`), `---\ntitle: ${name}\ncourse: ${course}\n---\nMélanger.\n`);
  cook('Tarte', 'dessert');
  cook('Sauce tomate', 'sauce');
  cook('Gougères', 'apéritif');
  cook('Olives', 'Apéro');
  cook('Gratin', 'plat');
  try {
    const groups = createStore(dir).grouped();
    assert.deepEqual(groups.map(g => g.label), ['Apéritifs', 'Plats', 'Desserts', 'Les à-côtés']);
    assert.deepEqual(groups[0].recipes.map(r => r.title).sort(), ['Gougères', 'Olives']);
    assert.deepEqual(groups.at(-1).recipes.map(r => r.title), ['Sauce tomate']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
