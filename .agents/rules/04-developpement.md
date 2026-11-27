# 04 — Développement

## TypeScript

- Mode `strict`, **aucun `any`** (utiliser `unknown` puis affiner).
- Types du domaine dans `types.ts`, réutilisés partout (pas de redéfinition locale d'un `Etudiant`).
- Statuts sous forme d'unions de chaînes (`"absent" | "retard"`), pas d'`enum`.
- Pas de `// @ts-ignore` ni `eslint-disable` sans commentaire expliquant pourquoi.

## Next.js 16 (App Router, Cache Components activé)

Cette version diffère des habitudes : en cas de doute, lire `node_modules/next/dist/docs/` avant d'écrire (voir `AGENTS.md`).

- **Composants serveur par défaut.** `"use client"` uniquement pour l'état local, les événements ou les hooks navigateur, et le plus bas possible dans l'arbre.
- `params` et `searchParams` sont des **promesses** : `const { seanceId } = await params`.
- Typage des pages et layouts avec les aides générées `PageProps<"/route">` et `LayoutProps<"/route">`.
- Une route dynamique avec `generateStaticParams` doit renvoyer **au moins un** paramètre.
- Lire `searchParams`, des cookies ou l'heure courante rend le rendu dynamique : l'isoler dans un composant enveloppé de `<Suspense>`.
- Mutations : Server Actions uniquement (`server/actions.ts`), jamais de route handler ni d'accès base depuis le client.
- Chaque page a ses `metadata` (`title` au minimum).

## Composants

- Interface : suivre le skill `.agents/skills/mobile-first-tailwind` (mobile first, tokens uniquement, composants `ui`).
- Props typées avec une `interface` nommée `<Composant>Props`.
- Pas de logique métier dans un composant : il reçoit des données prêtes à afficher et des callbacks.
- Textes de l'interface **en français**, avec les bons accents et apostrophes (`&apos;` en JSX).

## Nommage

| Élément | Convention | Exemple |
|---|---|---|
| Fichiers | `kebab-case` | `student-row.tsx`, `appel.ts` |
| Composants | `PascalCase` | `StudentRow` |
| Fonctions, variables | `camelCase`, en français pour le métier | `getSeancesDuJour`, `basculerStatut` |
| Types du domaine | `PascalCase`, français | `Etudiant`, `Seance`, `Appel` |
| Constantes de configuration | `SCREAMING_SNAKE_CASE` | `MARGE_AVANT_DEBUT_MIN` |
| Routes | français, minuscules, sans accent | `/cours`, `/appel/[seanceId]`, `/admin/matieres` |

Les noms de composants d'interface génériques peuvent rester en anglais (`Button`, `Card`) ; tout ce qui est métier est en français.

## Qualité

- Code **complet et fonctionnel** : pas de fichier à moitié écrit, pas de `TODO` sans explication de ce qui manque.
- Avant de rendre : `npm run lint`, `npm run build` et `bash .agents/skills/mobile-first-tailwind/scripts/check.sh` doivent passer.
- Les règles métier de `server/absences.ts` et `server/heure.ts` sont couvertes par des tests (verrouillage, remplacement, idempotence de l'appel).
- Pas de nouvelle dépendance sans raison claire ; jamais de bibliothèque de composants d'interface.
- Dépendances retenues pour la stack : **Next.js**, **Tailwind CSS v4**, **`lucide-react`** (icônes, seule bibliothèque d'icônes autorisée), **`mysql2`** (base MySQL). Pas d'autre bibliothèque d'icônes, pas d'ORM sans accord.
- Pas de `console.log` laissé dans le code rendu.

## Git

- Une branche par fonctionnalité : `feat/saisie-appel`, `fix/verrouillage-appel`.
- Messages de commit en français, à l'impératif, préfixés : `feat:`, `fix:`, `refactor:`, `style:`, `docs:`, `chore:`.
  Exemple : `feat: enregistrer les retards dans l'historique`.
- Ne jamais commiter `node_modules/`, `.next/`, `.env*`, ni de données réelles d'étudiants en dehors de `data/` (règle 05).
