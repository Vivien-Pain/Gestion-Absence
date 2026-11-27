---
name: mobile-first-tailwind
description: Règles obligatoires pour tout code d'interface du projet Présences (pages, composants, styles) — mobile first, Tailwind v4 limité aux tokens de app/globals.css, aucune valeur arbitraire, réutilisation des composants de components/ui. À lire avant de créer ou modifier un fichier .tsx ou .css.
---

# Mobile first + Tailwind par tokens

Ces règles s'appliquent à **tout** code d'interface : pages (`app`), composants (`components`), styles (`app/globals.css`).
Elles ne sont pas négociables : un code qui ne les respecte pas est à corriger avant d'être rendu.

## 1. Mobile first

On écrit d'abord l'écran téléphone (390 px), puis on l'agrandit.

- **Les classes sans préfixe = mobile.** Les préfixes `sm:` `md:` `lg:` `xl:` ne servent qu'à **agrandir** la mise en page.
- **Interdit : les variantes `max-*:`** (`max-md:`, `max-lg:`…). On ne « rétrécit » jamais un design ordinateur.
- Ordre des breakpoints utilisés dans le projet :
  - base : téléphone (une colonne, pleine largeur)
  - `sm:` 640 px : petits ajustements (texte secondaire qui apparaît…)
  - `md:` 768 px : tablette, grilles à 2 colonnes, recherche visible
  - `lg:` 1024 px : ordinateur, colonne latérale (`aside`)
  - `xl:` 1280 px : rarement nécessaire
- Contenu centré dans `mx-auto w-full max-w-7xl px-4 md:px-6`.
- Une colonne latérale est masquée sur mobile (`hidden lg:flex`) **seulement** si son contenu reste accessible autrement (lien, page dédiée).
- Pour afficher / masquer un bloc, **envelopper** le composant dans un `div` (`<div className="hidden md:block">`) plutôt que de mélanger `hidden` et `flex` sur le même élément.
- **Zones tactiles ≥ 44 px** : boutons et liens d'action en `h-11` minimum (`size-11` pour les boutons icône).
- Texte des champs en `text-base` minimum (évite le zoom automatique sur iOS).
- Actions principales accessibles au pouce sur mobile : barre `sticky bottom-0`.
- Rien ne doit déborder horizontalement à 390 px : `min-w-0` sur les enfants flex qui contiennent du texte, `flex-wrap` sur les barres d'outils, tableaux larges dans un conteneur `overflow-x-auto`.

## 2. Tailwind : uniquement les tokens de globals.css

La palette par défaut de Tailwind est **désactivée** (`--color-*: initial;` dans `@theme`).
Conséquence : `bg-red-500`, `text-gray-600`, `bg-blue-600`… **n'existent pas** et ne génèrent aucun style — l'erreur est silencieuse.

### Tokens disponibles (app/globals.css)

| Rôle | Tokens (`bg-*`, `text-*`, `border-*`) |
|---|---|
| Fonds | `background`, `surface`, `surface-muted`, `surface-sunken`, `white` |
| Texte | `ink`, `ink-soft`, `ink-muted` |
| Bordures | `line`, `line-strong` |
| Principale (bordeaux) | `primary`, `primary-hover`, `primary-deep`, `primary-deep-soft`, `on-primary-deep`, `on-primary-deep-muted` |
| Absent | `absent`, `absent-soft`, `absent-line` |
| Retard | `retard`, `retard-soft`, `retard-line` |
| États | `success`, `success-soft`, `live`, `neutral-soft`, `avatar` |
| Police | `font-sans` (Inter) |

Toujours relire `app/globals.css` avant d'écrire : c'est la source de vérité, ce tableau peut être en retard.

### Interdits

- **Aucune valeur arbitraire** : pas de crochets dans les classes (`w-[312px]`, `bg-[#7a2e3a]`, `text-[13px]`, `grid-cols-[1fr_2fr]`…).
- **Aucune couleur en dur** (`#…`, `rgb(…)`) dans les fichiers `.tsx`.
- **Pas d'attribut `style={{…}}`** pour la mise en forme.
- Pas de nouvelle police importée ailleurs que dans `globals.css`.

### Autorisé

- L'échelle d'espacement et de tailles par défaut de Tailwind (`p-4`, `gap-3`, `h-11`, `h-13`, `max-w-5xl`, `text-sm`, `rounded-xl`…) : ce sont des valeurs du thème, pas des valeurs arbitraires.
- `bg-transparent`, `text-current`.

### Besoin d'une nouvelle valeur ?

1. L'ajouter dans le bloc `@theme` de `app/globals.css`, avec un nom **sémantique** (`--color-warning`, pas `--color-orange-2`).
2. L'utiliser ensuite via la classe générée (`bg-warning`).
3. Ne jamais contourner avec `[...]`.

## 3. Composants UI

Avant d'écrire du balisage, réutiliser `components/ui` (import depuis `@/components/ui`) :

| Besoin | Composant |
|---|---|
| Bouton / lien en forme de bouton | `Button`, `ButtonLink` (variants `primary`, `secondary`, `inverse`, `ghost` ; tailles `md`, `lg`), `buttonStyles()` |
| Étiquette de statut | `Badge` (tons `neutral`, `primary`, `success`, `absent`, `retard`, `warning`) |
| Bloc encadré | `Card` (tons `default`, `muted`, `sunken`, `deep`, `warning`) |
| Champ de saisie avec libellé | `TextField` (`hideLabel` pour un libellé lu seulement par les lecteurs d'écran) |
| Initiales | `Avatar` |
| Bouton à deux états | `ToggleButton` (`aria-pressed`) |
| Chiffre clé | `Stat` |
| Icônes | **Lucide** : `import { Check, Search, ChevronLeft } from "lucide-react"` (voir ci-dessous) |

- Fusionner les classes avec `cn()` de `@/lib/cn`.
- Un nouveau composant générique va dans `components/ui/`, est exporté dans `components/ui/index.ts`, et expose ses variantes par props (pas de classes de couleur passées depuis l'extérieur).
- Un composant propre à une fonctionnalité va dans `components/<fonctionnalité>/`.

### Icônes (Lucide)

- Uniquement `lucide-react`, importé icône par icône (`import { Check } from "lucide-react"`, jamais `import * as`).
- Taille par classe Tailwind : `size-4` (dans un texte), `size-5` (dans un bouton). Pas de prop `size={…}`.
- Couleur héritée du texte (`currentColor`) : placer un token sur le parent ou l'icône (`text-absent`). Interdit : prop `color="#…"`.
- `strokeWidth` laissé par défaut (2) pour rester homogène.
- Pas de SVG écrit à la main ; pas d'autre bibliothèque d'icônes.

```tsx
// ✓
<Button><Check className="size-5" />Tous présents</Button>
// ✗
<Check size={20} color="#7A2E3A" />
```

## 4. Accessibilité minimale

- Vrais éléments : `<button>`, `<a>`/`Link`, `<input>` + `<label>`. Jamais de `onClick` sur un `div`.
- `aria-label` sur les boutons qui n'ont qu'une icône.
- Icônes décoratives : `aria-hidden="true"` (Lucide l'ajoute par défaut ; ne pas lui donner d'`aria-label`, le mettre sur le bouton).
- Contraste texte ≥ 4.5:1 : utiliser `ink` / `ink-soft` / `ink-muted` sur les fonds clairs, `on-primary-deep*` sur `primary-deep`.

## 5. Vérifier avant de rendre

```bash
bash .agents/skills/mobile-first-tailwind/scripts/check.sh
npm run lint
```

Le script échoue s'il trouve une valeur arbitraire, une couleur en dur, un `style={{`, une variante `max-*:` ou une couleur de la palette Tailwind par défaut.
Puis contrôler visuellement à **390 px**, **768 px** et **1280 px**.
