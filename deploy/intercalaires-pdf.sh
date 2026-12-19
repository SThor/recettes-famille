#!/usr/bin/env bash
# Intercalaires du livre en PDF (A4, une page par section), imprimés par le site lui-même via un Chromium
# headless (Edge sur le PC). Depuis Git Bash :
#   deploy/intercalaires-pdf.sh                 → intercalaires.pdf, toutes les sections qui ont des recettes
#   deploy/intercalaires-pdf.sh dessert         → intercalaires-dessert.pdf (aperitif, entree, soupe, plat, dessert)
#   SITE=http://localhost:3000 deploy/intercalaires-pdf.sh
# Pages publiques (rien que des noms de section) : pas besoin de connexion.
set -euo pipefail

SITE="${SITE:-https://recettes.touco.top}"
SECTION="${1:-}"
SORTIE="${2:-intercalaires${SECTION:+-$SECTION}.pdf}"
CHROME="${CHROME:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"

case "$SORTIE" in /*|?:*) ;; *) SORTIE="$PWD/$SORTIE" ;; esac
command -v cygpath >/dev/null && SORTIE_NATIVE="$(cygpath -w "$SORTIE")" || SORTIE_NATIVE="$SORTIE"

# --virtual-time-budget : laisse charger la police et dessiner les brins avant d'imprimer.
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --virtual-time-budget=15000 \
  --print-to-pdf="$SORTIE_NATIVE" "$SITE/intercalaires${SECTION:+/$SECTION}" 2>/dev/null
[ -s "$SORTIE" ] || { echo "échec : $SORTIE n'a pas été écrit" >&2; exit 1; }
echo "écrit : $SORTIE"
