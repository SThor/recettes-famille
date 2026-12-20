#!/usr/bin/env bash
# Intercalaires du livre en PDF (A4, une page par section), imprimés par le site lui-même via un Chromium
# headless (Edge sur le PC). Depuis Git Bash :
#   deploy/intercalaires-pdf.sh                 → intercalaires.pdf : la page d'accès, puis les sections qui ont des recettes
#   deploy/intercalaires-pdf.sh dessert         → intercalaires-dessert.pdf (aperitif, entree, soupe, plat, dessert)
#   deploy/intercalaires-pdf.sh acces           → intercalaires-acces.pdf, la page d'accès (QR code, adresse, mot de passe)
#   SITE=http://localhost:3000 deploy/intercalaires-pdf.sh
# Les intercalaires sont réservés à la famille (la page d'accès donne le mot de passe) : le script demande toujours
# le mot de passe (ou le lit dans FAMILLE_MDP), passe par /entrer?cle=…&suite=… et ne l'écrit nulle part.
set -euo pipefail
# Git Bash ne voit pas toujours Node (installé après coup, ou PATH limité) : on le cherche à sa place habituelle.
command -v node >/dev/null || export PATH="$PATH:/c/Program Files/nodejs"

SITE="${SITE:-https://recettes.touco.top}"
SECTION="${1:-}"
SORTIE="${2:-intercalaires${SECTION:+-$SECTION}.pdf}"
CHROME="${CHROME:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"

if [ -z "${FAMILLE_MDP:-}" ]; then read -rsp "Mot de passe famille : " FAMILLE_MDP; echo; fi
MDP="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$FAMILLE_MDP")"
URL="$SITE/entrer?cle=$MDP&suite=/intercalaires${SECTION:+/$SECTION}"
# Mauvais mot de passe : /entrer renverrait vers /connexion, et on imprimerait la page de connexion.
node -e 'fetch(process.argv[1], { redirect: "manual" }).then(r => process.exit(/\/connexion$/.test(r.headers.get("location") || "") ? 1 : 0), () => process.exit(2))' "$URL" \
  || { echo "échec : mot de passe refusé (ou site injoignable)" >&2; exit 1; }

case "$SORTIE" in /*|?:*) ;; *) SORTIE="$PWD/$SORTIE" ;; esac
command -v cygpath >/dev/null && SORTIE_NATIVE="$(cygpath -w "$SORTIE")" || SORTIE_NATIVE="$SORTIE"

# --virtual-time-budget : laisse charger la police et dessiner les brins avant d'imprimer.
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --virtual-time-budget=15000 \
  --print-to-pdf="$SORTIE_NATIVE" "$URL" 2>/dev/null
[ -s "$SORTIE" ] || { echo "échec : $SORTIE n'a pas été écrit" >&2; exit 1; }
echo "écrit : $SORTIE"
