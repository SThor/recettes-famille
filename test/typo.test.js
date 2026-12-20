// Typographie : les guillemets français ne se séparent pas de leur texte en fin de ligne (espace insécable),
// sans toucher aux champs de saisie ni aux attributs (ce qu'on y écrit doit rester tel quel dans les fichiers).
const test = require('node:test');
const assert = require('node:assert/strict');
const { insecables, layout } = require('../src/views');

test('espaces insécables à l\'intérieur des guillemets', () => {
  assert.equal(insecables('<p>on dit « potage au riz » ici</p>'), '<p>on dit «\u00a0potage au riz\u00a0» ici</p>');
});

test('ni dans les champs de saisie, ni dans les attributs', () => {
  const champ = '<textarea name="t">« garder »</textarea><input value="« garder »"><a title="« garder »">x</a>';
  assert.equal(insecables(champ), champ);
});

test('appliqué aux pages', () => {
  assert.match(layout({ title: 't', theme: 'simple', body: '<p>« potage »</p>' }), /«\u00a0potage\u00a0»/);
});
