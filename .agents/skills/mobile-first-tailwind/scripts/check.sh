#!/usr/bin/env bash
# Vérifie le respect des règles mobile first + tokens Tailwind.
# Usage : bash .agents/skills/mobile-first-tailwind/scripts/check.sh [dossier…]
set -u
if [ "$#" -gt 0 ]; then DIRS=("$@"); else DIRS=(app components lib); fi
ERREURS=0

verifier() {
  local titre="$1" motif="$2" exclure="${3:-^$}"
  local resultats
  resultats=$(grep -rnE --include='*.tsx' --include='*.ts' "$motif" "${DIRS[@]}" | grep -vE "$exclure" || true)
  if [ -n "$resultats" ]; then
    echo "✗ $titre"
    echo "$resultats" | sed 's/^/    /'
    ERREURS=$((ERREURS + 1))
  else
    echo "✓ $titre"
  fi
}

verifier "Aucune valeur arbitraire Tailwind ([...])" '[a-z0-9:]-\[[^]]+\]'
# themeColor (app/layout.tsx) est un réglage Next du navigateur, pas une classe CSS : toléré.
verifier "Aucune couleur en dur dans les composants" '#[0-9a-fA-F]{3,8}\b|rgba?\(' 'themeColor:'
verifier "Aucun style inline" 'style=\{\{'
verifier "Aucune variante max-*: (mobile first)" '[" ]max-(sm|md|lg|xl|2xl):'
verifier "Aucune couleur de la palette Tailwind par défaut" '\b(bg|text|border|ring|fill|stroke|from|to|via|outline|divide|placeholder)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black)(-[0-9]+|[^-a-z0-9]|$)'

echo
if [ "$ERREURS" -gt 0 ]; then
  echo "$ERREURS règle(s) non respectée(s). Corriger avant de rendre."
  exit 1
fi
echo "Toutes les règles sont respectées."
