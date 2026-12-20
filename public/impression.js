// Fiche imprimée : tenir sur une page A4 (Impression et éditions). Juste avant l'impression, on mesure la
// fiche avec les règles d'impression et on prend le premier palier (dense-1, dense-2…) qui tient.
// Livre complet (/livre) : chaque fiche, dès le chargement (l'impression headless n'attend pas beforeprint).
(function () {
  const PALIERS = 4;
  const MM = 96 / 25.4;
  const LARGEUR = 188 * MM; // A4 moins deux marges de 11 mm
  const HAUTEUR = (275 - 9) * MM; // moins la place du pied de page

  function choisirPalier(mesurer, max, paliers = PALIERS) {
    for (let n = 0; n <= paliers; n++) if (mesurer(n) <= max) return { palier: n, deborde: false };
    return { palier: paliers, deborde: true };
  }

  // Stickers gardés s'ils coûtent au plus un cran de resserrage (sans faire déborder la fiche) ; sinon, noms écrits.
  function garderStickers(sans, avec) {
    return avec.palier <= sans.palier + 1 && (!avec.deborde || sans.deborde);
  }

  if (typeof module !== 'undefined') { module.exports = { choisirPalier, PALIERS, garderStickers }; return; }

  const fiches = [...document.querySelectorAll('body.page-recipe .recipe')];
  if (!fiches.length) return;
  const classes = [...Array(PALIERS)].map((_, i) => `dense-${i + 1}`);

  function ajuster() {
    // Le temps de la mesure (synchrone, donc invisible), les règles @media print s'appliquent à l'écran.
    const regles = [];
    for (const feuille of document.styleSheets) {
      try {
        for (const r of feuille.cssRules) if (r.media && r.media.mediaText === 'print') regles.push(r);
      } catch { /* feuille illisible */ }
    }
    const x = window.scrollX, y = window.scrollY;
    try {
      regles.forEach(r => { r.media.mediaText = 'all'; });
      fiches.forEach(ajusterFiche);
    } finally {
      regles.forEach(r => { r.media.mediaText = 'print'; });
      window.scrollTo(x, y);
    }
  }

  function ajusterFiche(fiche) {
    const style = fiche.getAttribute('style');
    let choix;
    try {
      fiche.style.width = `${LARGEUR}px`;
      fiche.classList.remove('fiche-longue');
      const chercher = () => choisirPalier(n => {
        fiche.classList.remove(...classes);
        if (n) fiche.classList.add(...classes.slice(0, n)); // les paliers s'ajoutent
        return fiche.getBoundingClientRect().height;
      }, HAUTEUR);
      // Les stickers ne prennent que la place libre, à un cran de resserrage près ; au-delà, on écrit les noms.
      fiche.classList.add('sans-stickers');
      const sans = chercher();
      fiche.classList.remove('sans-stickers');
      choix = chercher();
      if (!garderStickers(sans, choix)) {
        fiche.classList.add('sans-stickers');
        choix = chercher();
      }
    } finally {
      if (style === null) fiche.removeAttribute('style'); else fiche.setAttribute('style', style);
    }
    fiche.classList.toggle('fiche-longue', choix.deborde);
  }
  window.addEventListener('beforeprint', ajuster);
  if (document.body.classList.contains('page-livre')) {
    window.addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(ajuster));
  }
})();
