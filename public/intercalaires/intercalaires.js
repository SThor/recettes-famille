// Intercalaires : un brin de chaque côté du nom de la section, dessiné à la mesure de la place libre.
// Le texte garde sa taille (il ne rétrécit qu'en dernier recours) ; le brin s'allonge ou raccourcit et sa
// courbure, ses feuilles varient d'une section à l'autre (graine = nom de la section : toujours le même dessin).
(function () {
  const HAUTEUR = 20; // repère du brin : 20 unités de haut, départ près du mot (à droite), pointe à gauche
  const BRIN_EM = .72; // hauteur du brin, en em du nom
  const MIN_EM = .9, MAX_EM = 2.6; // largeur d'un brin, en em
  const ESPACES = .24; // espace entre le nom et ses brins (deux fois .12 em), par côté

  function graine(texte) {
    let h = 1779033703;
    for (const c of String(texte)) h = Math.imul(h ^ c.codePointAt(0), 3432918353) >>> 0;
    return () => { // mulberry32
      h = (h + 0x6D2B79F5) >>> 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Tige (courbe de Bézier quadratique qui remonte vers la pointe) et feuilles en amande, alternées.
  function geometrie(W, rnd) {
    const montee = 5 + rnd() * 4;
    const P = [[W - 1.5, 12.5], [W * (.4 + rnd() * .25), 13 + rnd() * 2], [4.5, 12.5 - montee]];
    const pt = t => [0, 1].map(k => (1 - t) ** 2 * P[0][k] + 2 * (1 - t) * t * P[1][k] + t * t * P[2][k]);
    const angle = t => {
      const d = [0, 1].map(k => 2 * (1 - t) * (P[1][k] - P[0][k]) + 2 * t * (P[2][k] - P[1][k]));
      return Math.atan2(d[1], d[0]) * 180 / Math.PI;
    };
    const ouverture = 32 + rnd() * 12, ampleur = .9 + rnd() * .25;
    const feuille = (t, cote, L) => {
      const [x, y] = pt(t);
      return { x, y, angle: angle(t) + cote * (ouverture + (rnd() - .5) * 10), L, w: 2 * L * (.34 + rnd() * .08) / 2 };
    };
    const n = Math.max(3, Math.round((W - 8) / (5.5 + rnd() * 2)));
    let cote = rnd() < .5 ? 1 : -1;
    const feuilles = [];
    for (let k = 0; k < n; k++, cote = -cote) {
      const t = .16 + (.72 * k) / Math.max(1, n - 1);
      feuilles.push(feuille(t, cote, Math.min(7.5, (8 - 3.2 * t) * ampleur * (.9 + rnd() * .2))));
    }
    feuilles.push(feuille(1, 0, 4.5 * ampleur));
    return { tige: P, feuilles };
  }

  const n2 = x => +x.toFixed(2);
  function brin(W, rnd) {
    const { tige: P, feuilles } = geometrie(W, rnd);
    return `<path d="M${P[0].map(n2)}Q${P[1].map(n2)} ${P[2].map(n2)}" stroke-width=".8"/>` + feuilles.map(f =>
      `<path transform="translate(${n2(f.x)} ${n2(f.y)}) rotate(${f.angle.toFixed(1)})" d="M0 0Q${n2(f.L / 2)} ${n2(-f.w)} ${n2(f.L)} 0Q${n2(f.L / 2)} ${n2(f.w)} 0 0Z" fill="currentColor" stroke="none"/>`).join('');
  }

  // place : largeur utile de l'étiquette ; mot : largeur du nom au corps em. Renvoie le corps et la largeur d'un brin.
  function mesure({ place, mot, em }) {
    const libre = e => (place - mot * e / em) / 2 - ESPACES * e;
    let e = em;
    while (libre(e) < MIN_EM * e && e > 8) e *= .97;
    return { em: e, largeur: Math.min(libre(e), MAX_EM * e) };
  }

  if (typeof module !== 'undefined') { module.exports = { graine, geometrie, brin, mesure, HAUTEUR }; return; }

  function dessiner() {
    document.querySelectorAll('.etiquette-section .texte').forEach(t => {
      const nom = t.querySelector('.nom'), brins = t.querySelectorAll('svg.brin');
      t.style.fontSize = '';
      const em = parseFloat(getComputedStyle(t).fontSize);
      const place = t.clientWidth - 2 * parseFloat(getComputedStyle(t).paddingLeft);
      const m = mesure({ place, mot: nom.offsetWidth, em });
      if (m.em !== em) t.style.fontSize = `${m.em}px`;
      const W = m.largeur / (BRIN_EM * m.em / HAUTEUR);
      const dessin = brin(W, graine(nom.textContent));
      brins.forEach(b => {
        b.setAttribute('viewBox', `0 0 ${n2(W)} ${HAUTEUR}`);
        b.style.width = `${m.largeur}px`;
        b.innerHTML = dessin;
      });
    });
  }
  // Mesurer une fois la police chargée (sinon la largeur du nom est celle de la police de secours).
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(dessiner);
})();
