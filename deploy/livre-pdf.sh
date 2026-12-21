#!/usr/bin/env bash
# Livre complet en un seul PDF A4, imprimé par le site lui-même (/livre) via un Chromium headless (Edge sur
# le PC) : la page d'accès, puis pour chaque section de l'accueil son intercalaire et ses recettes (fiches
# imprimées comme depuis la page recette, avec au verso les fiches d'origine). Depuis Git Bash :
#   deploy/livre-pdf.sh                  → livre.pdf
#   deploy/livre-pdf.sh dessert          → livre-dessert.pdf : l'intercalaire et les recettes d'une section
#                                          (aperitif, entree, soupe, plat, dessert, autre), sans page d'accès
#   RECTO_VERSO=1 deploy/livre-pdf.sh    → livre-recto-verso.pdf : un dos blanc derrière chaque intercalaire et
#                                          chaque fiche sans fiche d'origine, pour une impression recto-verso
#   SEPARE=1 deploy/livre-pdf.sh         → livre-intercalaires.pdf (page d'accès et intercalaires, pour le papier
#                                          épais) et livre-fiches.pdf (les recettes), dans l'ordre du livre ;
#                                          se combine avec une section et RECTO_VERSO=1
#   THEME=simple deploy/livre-pdf.sh     → dans un autre style que « nappe vichy » (simple, pastel, vichy)
#   SITE=http://localhost:3000 deploy/livre-pdf.sh
# Le livre est réservé à la famille (la page d'accès donne le mot de passe) : le script demande toujours le mot
# de passe (ou le lit dans FAMILLE_MDP), passe par /entrer?cle=…&suite=… et ne l'écrit nulle part.
set -euo pipefail
# Git Bash ne voit pas toujours Node (installé après coup, ou PATH limité) : on le cherche à sa place habituelle.
command -v node >/dev/null || export PATH="$PATH:/c/Program Files/nodejs"

SITE="${SITE:-https://recettes.touco.top}"
SECTION="${1:-}"
THEME="${THEME:-vichy}"
RV=""; [ "${RECTO_VERSO:-}" = 1 ] && RV="-recto-verso"
BASE="livre${SECTION:+-$SECTION}$RV"
CHROME="${CHROME:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"

if [ -z "${FAMILLE_MDP:-}" ]; then read -rsp "Mot de passe famille : " FAMILLE_MDP; echo; fi
MDP="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$FAMILLE_MDP")"
# (pas de « /livre » en argument d'un programme Windows : Git Bash le changerait en chemin C:/…)
URL="$SITE/entrer?cle=$MDP&suite=/livre${SECTION:+/$SECTION}%3Ftheme%3D$THEME${RV:+%26recto-verso%3D1}"
url() { echo "$URL${1:+%26contenu%3D$1}"; } # $1 : intercalaires, fiches, ou rien (le livre entier)
# Mauvais mot de passe : /entrer renverrait vers /connexion, et on imprimerait la page de connexion.
node -e 'fetch(process.argv[1], { redirect: "manual" }).then(r => process.exit(/\/connexion$/.test(r.headers.get("location") || "") ? 1 : 0), () => process.exit(2))' "$URL" \
  || { echo "échec : mot de passe refusé (ou site injoignable)" >&2; exit 1; }

# imprimer <contenu> <sortie>
imprimer() {
  local SORTIE="$2" SORTIE_NATIVE
  case "$SORTIE" in /*|?:*) ;; *) SORTIE="$PWD/$SORTIE" ;; esac
  rm -f "$SORTIE" # sinon un ancien PDF passerait pour le nouveau si Edge n'écrit rien
  command -v cygpath >/dev/null && SORTIE_NATIVE="$(cygpath -w "$SORTIE")" || SORTIE_NATIVE="$SORTIE"
  # --virtual-time-budget : laisse charger polices et photos, dessiner les brins et resserrer les fiches
  # (public/impression.js) avant d'imprimer ; plus long que pour les intercalaires, il y a toutes les photos.
  "$CHROME" --headless --disable-gpu --no-pdf-header-footer --virtual-time-budget="${BUDGET:-60000}" \
    --print-to-pdf="$SORTIE_NATIVE" "$(url "$1")" 2>/dev/null
  [ -s "$SORTIE" ] || { echo "échec : $SORTIE n'a pas été écrit" >&2; exit 1; }
  echo "écrit : $SORTIE"
}

if [ "${SEPARE:-}" = 1 ]; then
  imprimer intercalaires "$BASE-intercalaires.pdf"
  imprimer fiches "$BASE-fiches.pdf"
else
  imprimer "" "${2:-$BASE.pdf}"
fi
