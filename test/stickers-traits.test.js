// Les têtes exportées d'Affinity ont des traits de 1 px quelle que soit leur taille : invisibles une fois
// réduites. Chaque dessin doit avoir des traits proches de ceux de maman.svg (7.5 pour 329 de large).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dossier = path.join(__dirname, '..', 'public', 'personnes');

test('les traits des têtes sont épais relativement à la taille du dessin', () => {
  for (const f of fs.readdirSync(dossier).filter(f => f.endsWith('.svg') && !f.startsWith('_'))) {
    const s = fs.readFileSync(path.join(dossier, f), 'utf8');
    const [, , w, h] = /viewBox="([^"]+)"/.exec(s)[1].split(/[\s,]+/).map(Number);
    const traits = [...s.matchAll(/stroke-width(?::|=")\s*([\d.]+)/g)].map(m => +m[1]);
    assert.ok(traits.length, f + ' : aucun trait');
    const ratio = Math.max(...traits) / Math.max(w, h);
    assert.ok(ratio > 0.015, `${f} : traits trop fins (${ratio.toFixed(4)}), à épaissir comme maman.svg`);
  }
});
