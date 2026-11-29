// Source d'une recette : « Nom (https://…) » dans le .cook devient un lien sur le nom ; l'URL n'est pas affichée.
const test = require('node:test');
const assert = require('node:assert/strict');
const { sourceHtml } = require('../src/views');

const a = (url, nom) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${nom}</a>`;

test('nom cliquable, URL cachée', () => {
  assert.equal(sourceHtml('Marmiton (https://www.marmiton.org/a_1.aspx)'), a('https://www.marmiton.org/a_1.aspx', 'Marmiton'));
  assert.equal(sourceHtml('Marmiton https://m.org/x'), a('https://m.org/x', 'Marmiton'));
  assert.equal(sourceHtml('Wiki (https://w.org/A_(b))'), a('https://w.org/A_(b)', 'Wiki'));
});
test('URL seule : nom du site ; sans URL : texte inchangé', () => {
  assert.equal(sourceHtml('https://www.marmiton.org/x'), a('https://www.marmiton.org/x', 'marmiton.org'));
  assert.equal(sourceHtml("la mamie d'Annie (Auvergne)"), "la mamie d'Annie (Auvergne)".replace("'", require('../src/views').esc("'")));
});
test('texte autour gardé, liste, échappement, liens web seulement', () => {
  assert.equal(sourceHtml('Livre (https://l.org/x), p. 12'), `${a('https://l.org/x', 'Livre')}, p. 12`);
  assert.equal(sourceHtml(['Livre', 'M (https://m.org)']), `Livre, ${a('https://m.org', 'M')}`);
  assert.ok(!sourceHtml('<b> (https://m.org/?a=1&b="2)').includes('<b>'));
  assert.ok(!sourceHtml('x (javascript:alert(1))').includes('<a'));
});
