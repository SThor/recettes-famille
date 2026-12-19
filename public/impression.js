// Fiche imprimée : tenir sur une page A4 (Impression et éditions). Juste avant l'impression, on mesure la
// fiche avec les règles d'impression et on prend le premier palier (dense-1, dense-2…) qui tient.
(function () {
  const PALIERS = 4;
  const MM = 96 / 25.4;
  const LARGEUR = 188 * MM; // A4 moins deux marges de 11 mm
  const HAUTEUR = (275 - 9) * MM; // moins la place du pied de page

  function choisirPalier(mesurer, max, paliers = PALIERS) {
    for (let n = 0; n <= paliers; n++) if (mesurer(n) <= max) return { palier: n, deborde: false };
    return { palier: paliers, deborde: true };
  }

  if (typeof module !== 'undefined') { module.exports = { choisirPalier, PALIERS }; return; }

  const fiche = document.querySelector('body.page-recipe .recipe');
  if (!fiche) return;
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
    const style = fiche.getAttribute('style');
    let choix;
    try {
      regles.forEach(r => { r.media.mediaText = 'all'; });
      fiche.style.width = `${LARGEUR}px`;
      fiche.classList.remove('fiche-longue');
      const chercher = () => choisirPalier(n => {
        fiche.classList.remove(...classes);
        if (n) fiche.classList.add(...classes.slice(0, n)); // les paliers s'ajoutent
        return fiche.getBoundingClientRect().height;
      }, HAUTEUR);
      // Les stickers ne prennent que la place libre : s'ils obligent à resserrer davantage, on écrit les noms.
      fiche.classList.add('sans-stickers');
      const sans = chercher();
      fiche.classList.remove('sans-stickers');
      choix = chercher();
      if (choix.palier > sans.palier || (choix.deborde && !sans.deborde)) {
        fiche.classList.add('sans-stickers');
        choix = chercher();
      }
    } finally {
      regles.forEach(r => { r.media.mediaText = 'print'; });
      if (style === null) fiche.removeAttribute('style'); else fiche.setAttribute('style', style);
      window.scrollTo(x, y);
    }
    fiche.classList.toggle('fiche-longue', choix.deborde);
  }
  window.addEventListener('beforeprint', ajuster);
})();
