// Haut de l'accueil sans en-tête : « + Proposer » ne décale pas le titre, reste lisible sur les bandeaux
// colorés (pastel, vichy), et une recette en vichy n'a qu'une bande de nappe en tête.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = f => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const regle = (src, sel) => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp('(?:^|[}\\s,])' + esc + '\\s*\\{([^}]*)\\}', 'm').exec(src);
  return m ? m[1] : '';
};

test('« + Proposer » est posé dans le coin, hors du flux du titre', () => {
  const base = css('style.css');
  assert.doesNotMatch(regle(base, '.propose-action'), /float/);
  assert.match(base, /\.propose-action\s*\{[^}]*position:\s*absolute/);
  assert.match(regle(base, '.intro'), /position:\s*relative/);
});

test('« + Proposer » a un fond plein sur les bandeaux colorés', () => {
  assert.match(regle(css('themes/vichy.css'), '.theme-vichy .propose-action'), /background:\s*var\(--surface\)/);
  assert.match(regle(css('themes/pastel.css'), '.theme-pastel .propose-action'), /background:\s*var\(--surface\)/);
});

test('vichy : pas de seconde bande de nappe en tête d\'une recette', () => {
  assert.match(css('themes/vichy.css'), /body\.theme-vichy\.page-recipe::before\s*\{[^}]*display:\s*none/);
});
