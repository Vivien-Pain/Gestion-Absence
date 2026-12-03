<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Présences — guide pour les agents IA

Application web (mobile et ordinateur) qui permet aux enseignants et aux vacataires de faire l'appel **en moins de 30 secondes**, à partir du planning existant, sans mot de passe.
Principe : le planning fait le travail. L'enseignant arrive directement sur son cours en cours, tous les étudiants sont présents par défaut, il ne touche que les **absents** et les **retards** (un tap, enregistrement immédiat).

Documentation détaillée : `README.md` (fonctionnel, base de données cible, charte graphique).

## 1. Avant toute tâche

1. Lire `.agents/skills/guide-skills/SKILL.md` : il indique quelles règles et quels skills charger.
2. Lire `.agents/rules/README.md`, puis les règles concernées :

   | Fichier | Contenu | À lire quand… |
   |---|---|---|
   | `01-structure.md` | Arborescence, où placer chaque fichier | on crée ou déplace un fichier |
   | `02-domaine.md` | Vocabulaire, entités, règles métier | on touche à la logique ou aux écrans métier |
   | `03-donnees.md` | Sources, base de données, planning ICS, dates, Server Actions | on touche aux données |
   | `04-developpement.md` | TypeScript, Next.js 16, nommage, qualité, git | **toujours** |
   | `05-securite-rgpd.md` | Identification, droits, données personnelles | connexion, droits, données étudiants |

   En cas de conflit : **sécurité/RGPD > domaine > données > structure > développement**. Si une règle bloque vraiment, le signaler au lieu de la contourner.
3. Pour **tout code d'interface** (pages, composants, classes Tailwind, `app/globals.css`), le skill `.agents/skills/mobile-first-tailwind/SKILL.md` est obligatoire.
4. Annoncer en une ligne les règles et skills suivis (ex. « Règles 02, 04 · Skill mobile-first-tailwind »).

## 2. Stack

- **Next.js 16.4** (App Router, `cacheComponents: true`, `partialPrefetching: true`, Turbopack), **React 19.3**, **TypeScript strict**.
- **Tailwind CSS v4** via `@tailwindcss/turbopack` ; palette par défaut désactivée, uniquement les tokens de `app/globals.css`.
- **Lucide** (`lucide-react`) : seule bibliothèque d'icônes, importée directement dans les composants (`import { Check } from "lucide-react"`). Plus de SVG écrit à la main.
- **MySQL 8** pour la base de données, via le pilote `mysql2` (API `mysql2/promise`, pool de connexions). Schéma dans `schema.sql` (appels, absences et empreintes d'authentification). Tout l'accès à la base est dans `server/absences.ts`. Base locale, phpMyAdmin et Mailpit : `docker compose up -d` (`compose.yaml`, charge `schema.sql` au premier démarrage). phpMyAdmin (http://localhost:8080, local uniquement) sert à consulter les données : jamais de modification de structure depuis phpMyAdmin, uniquement par migration dans `migrations/`.
- Police Inter (`@fontsource-variable/inter`), `read-excel-file` (fiches d'appel), `sharp` (miniatures photos), `server-only`.

## 3. Commandes

```bash
npm install
docker compose up -d # MySQL local, phpMyAdmin (http://localhost:8080) et Mailpit (http://localhost:8025)
npm run dev          # http://localhost:3000
npm run lint
npm run build
bash .agents/skills/mobile-first-tailwind/scripts/check.sh   # contrôle Tailwind / mobile first
```

Une tâche n'est terminée que si `lint`, `build` et `check.sh` passent.

Variables d'environnement (`.env.local`, jamais commité) :

| Variable | Rôle | Défaut |
|---|---|---|
| `DATABASE_URL` | **Obligatoire.** Connexion MySQL ; avec `compose.yaml` : `mysql://presences:presences@localhost:3306/presences` | — |
| `PLANNING_ICS_URL` | Dossier contenant `mmi1.ics`, `mmi2.ics`, `mmi3.ics` | `https://raw.githubusercontent.com/frederic-mora/edt-ics/main/ics` |
| `DEMO_MAINTENANT` | Simuler un autre instant (ISO 8601) | heure réelle |
| `APP_BASE_URL` | Origine utilisée dans les liens magiques | `http://localhost:3000` en développement |
| `SMTP_HOST`, `SMTP_PORT` | Serveur et port SMTP | `127.0.0.1`, `1025` en développement |
| `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` | Sécurité, expéditeur et authentification SMTP éventuelle | Mailpit local sans authentification |

Exemple : `DEMO_MAINTENANT=2026-11-17T09:30:00Z npm run dev` affiche le TD R5.DWeb-DI.05 du BUT3-G3.

## 4. Structure (sans dossier `src/`)

```
app/                    pages et layouts uniquement — aucun app/api/, aucun route.ts
  page.tsx              redirige vers /dashboard
  connexion/            formulaire e-mail et validation du lien magique
  dashboard/            appel du cours en cours
    cours/              mes cours d'un jour, appels non faits, recherche de remplacement
    appel/[seanceId]/   saisie, puis confirmation/ (récapitulatif)
components/
  ui/                   composants génériques (Button, Badge, Card, TextField, Avatar, ToggleButton, Stat) exportés dans index.ts
  layout/ appel/ cours/ seances/ connexion/   composants par domaine
server/                 un fichier = un module ; chacun commence par import "server-only";
  enseignants.ts        liste CSV et identifiants enseignants
  connexion.ts          lien magique, cookie d'appareil reconnu
  courriels.ts          envoi SMTP (Mailpit en local)
  heure.ts              quelle heure est-il ? maintenant(), estEnCours(), estVerrouille(), dates ICS, constantes
  planning.ts           quel cours ? ICS + croisement prof/heure : seanceEnCours(), listeAppel()
  etudiants.ts          étudiants des groupes (fiches Excel) et photos (trombinoscopes)
  absences.ts           stockage des absences et retards (MySQL, seul fichier qui accède à la base) + règles de l'appel
  ecrans.ts             données prêtes à afficher pour chaque page
  actions.ts            Server Action ("use server") : seul moyen pour le client de modifier des données
types.ts                tous les types du domaine
lib/                    fonctions pures : cn.ts, format.ts (fuseau Europe/Paris, libellés, slug)
data/                   données réelles (fiches d'appel .xlsx, ListeEnseignants.csv, trombinoscopes/MMI1..3) — dépôt privé
compose.yaml            MySQL 8, phpMyAdmin et Mailpit locaux pour le développement
schema.sql              schéma de la base (appel, absence, absence_historique)
```

Principes : une page lit les données via `server/ecrans.ts` puis délègue l'affichage aux composants ; les composants ne chargent pas de données et ne contiennent pas de logique métier ; imports avec l'alias `@/` ; un composant par fichier, fichier en `kebab-case.tsx`, composant en `PascalCase`.

## 5. Domaine (vocabulaire imposé, en français)

| Terme | Code |
|---|---|
| Étudiant | `Etudiant` |
| Enseignant (titulaire ou vacataire — jamais « intervenant ») | `Enseignant` |
| Matière (`R5.DWeb-DI.05`, `SAÉ 5.Crea.01`) | `Matiere` |
| Promo BUT1/2/3 | `annee` (1, 2, 3) |
| Groupe (libellé du planning, ex. `BUT2-G3`) ; TD = deux groupes | `Groupe`, `Groupe.td` |
| Séance (« cours » dans l'interface) | `Seance`, type `cm` \| `td` \| `tp` \| `autonomie` \| `autre` |
| Appel (un seul par séance) | `Appel` |
| Statut d'un étudiant | `"present"` (par défaut, non stocké) \| `"absent"` \| `"retard"` |

Règles clés :
- Cours proposé : séance de l'enseignant connecté de **15 min avant le début** à la fin.
- Liste d'appel : étudiants actifs de tous les groupes cités dans le titre de la séance, triés par nom puis prénom. Ne jamais coder le nombre de groupes en dur.
- Seules les séances CM/TD/TP non annulées avec au moins un groupe sont « appelables ».
- Enregistrer un appel remplace l'état précédent (idempotent) ; un appel « tous présents » crée quand même l'appel.
- Validation automatique : un appel non fait à 23:59 le jour du cours est considéré « tous présents » (`estAutoValide()`, rien n'est écrit en base).
- Modification libre jusqu'à 23:59 le jour de la séance, puis verrouillé (appel fait ou validé automatiquement) : **motif obligatoire**. Chaque changement est historisé.
- Remplacement : appel d'une séance qui n'est pas la sienne **uniquement si elle a lieu maintenant**, enregistré au nom du remplaçant.
- La justification des absences est réservée à la scolarité.
- Constantes (`MARGE_AVANT_DEBUT_MIN = 15`, `JOURS_RAPPEL_NON_SAISIS = 14`) dans `server/heure.ts`, jamais en dur ailleurs.

## 6. Données

**Base de données :** absences/retards (pas de ligne = présent) et empreintes des liens/appareils de connexion. Les étudiants, profs et séances ne sont pas copiés en base : ils viennent du planning et de `data/`. E-mails et IP ne sont pas conservés en clair dans les compteurs de limitation.

- **MySQL** : MySQL 8, InnoDB, `utf8mb4`, pilote `mysql2/promise`. Un seul pool créé dans `server/absences.ts` à partir de `DATABASE_URL`. **Requêtes paramétrées uniquement** (`?` avec `execute`), jamais de concaténation de chaînes SQL. Enregistrer un appel (`appel` + `absence` + `absence_historique`) se fait dans **une transaction**. Dates en `DATETIME` UTC. Schéma modifié uniquement par migration versionnée.

- **Planning** : ICS du dépôt GitHub `frederic-mora/edt-ics`, téléchargés (jamais copiés dans le projet), relus au plus toutes les 15 min (`DUREE_CACHE_PLANNING_MS`). Titre ICS : `<matière> <type> <enseignant(s)>\, <groupes>`, préfixes possibles `[ANNULÉ]`, `[EVAL]`. Tout nouveau format s'ajoute dans `analyserTitre` (`server/planning.ts`).
- **Étudiants / groupes** : fiches d'appel Excel de `data/` (blocs « TD1 - G1 »).
- **Enseignants** : `data/ListeEnseignants.csv` (`NOM,Prénom,Email`), rapprochés du planning par `idEnseignant("NOM Prénom")` → `mora-frederic`.
- **Photos** : `data/trombinoscopes/MMIn/NOM Prénom.jpg`, rapprochées par `clePhoto` (`server/etudiants.ts`).
- Les fichiers de `data/` sont lus une fois par processus : relancer le serveur après les avoir remplacés.
- Dates en UTC, affichées en Europe/Paris. Jamais de `new Date()` dans un composant prérendu : passer par `maintenant()` de `server/heure.ts`, dans un composant enveloppé de `<Suspense>`.
- Mutation unique actuelle : `enregistrerAppelAction(seanceId, marques, motif)` (`server/actions.ts`), arguments typés `unknown` et validés ; résultat `{ ok: false, statut, erreur }` avec `400`, `401`, `403`, `404`, `409`.

## 7. Next.js 16 — points d'attention

- Composants serveur par défaut ; `"use client"` le plus bas possible dans l'arbre.
- `params` et `searchParams` sont des **promesses** (`await params`).
- Typage avec `PageProps<"/route">` / `LayoutProps<"/route">`.
- Lire `searchParams`, cookies ou l'heure rend le rendu dynamique : isoler dans un composant sous `<Suspense>`.
- Chaque page exporte ses `metadata` (au moins `title`).
- En cas de doute, lire `node_modules/next/dist/docs/`.

## 8. Interface (résumé du skill mobile-first-tailwind)

- Mobile first (390 px) : classes sans préfixe = mobile, `sm:`/`md:`/`lg:` pour agrandir. **Interdit** : `max-*:`.
- **Uniquement les tokens** de `app/globals.css` (`primary`, `ink`, `surface`, `absent`, `retard`…). Interdit : valeurs arbitraires `[...]`, couleurs en dur, `style={{…}}`, palette Tailwind par défaut (`bg-red-500` ne génère rien).
- Réutiliser `@/components/ui` et `cn()` de `@/lib/cn` ; aucune bibliothèque de composants externe.
- Icônes : **Lucide uniquement** (`lucide-react`), taille par classe (`size-4`, `size-5`), couleur héritée (`text-*` avec un token). Interdit : props `color`/`size` en dur, SVG écrit à la main.
- Zones tactiles ≥ 44 px (`h-11`, `size-11`), champs en `text-base`, actions principales en `sticky bottom-0` sur mobile.
- Accessibilité : vrais `<button>`/`<a>`/`<label>`, `aria-label` sur les boutons icône.
- Textes de l'interface en français, avec accents (`&apos;` en JSX).

## 9. Sécurité et RGPD

- Identification locale : **lien magique** (jeton 32 octets, hash SHA-256 stocké, usage unique, 15 min) puis **appareil reconnu** par cookie `HttpOnly`, `Secure`, `SameSite=Lax`, 30 jours et révocable par déconnexion. Mailpit ne doit jamais envoyer de vrais e-mails ; relais et expéditeur de production à valider avec l'Université.
- Chaque accès serveur vérifie l'identité **et** le droit sur la séance ; un enseignant ne voit jamais les absences d'une séance qui ne le concerne pas.
- Photos des étudiants : jamais dans `public/`, envoyées en miniature (96 px, data URI) seulement après vérification du droit ; le chemin du fichier ne quitte jamais le serveur.
- `data/` contient des données réelles, commitées uniquement parce que le dépôt est **privé** ; jamais de vraies données dans les tests, captures ou démos (noms fictifs). La base (même locale) contient des données personnelles : jamais exportée, partagée ni committée.
- Secrets (dont `DATABASE_URL`) uniquement dans `.env.local`. Utilisateur MySQL de l'application limité aux droits `SELECT`, `INSERT`, `UPDATE`, `DELETE` sur la base `presences`.

## 10. Code et git

- TypeScript strict, **aucun `any`**, unions de chaînes plutôt qu'`enum`, pas de `@ts-ignore`/`eslint-disable` sans justification, pas de `console.log` laissé.
- Nommage : fonctions et variables métier en français `camelCase` (`getSeancesDuJour`), constantes en `SCREAMING_SNAKE_CASE`, routes en français sans accent.
- Code complet et fonctionnel, pas de `TODO` sans explication ; pas de nouvelle dépendance sans raison claire.
- Une branche par fonctionnalité (`feat/…`, `fix/…`, `refactor/…`) ; commits en français, à l'impératif, préfixés `feat:`, `fix:`, `refactor:`, `style:`, `docs:`, `chore:`.

## 11. À venir

Administration (`app/admin/`, justifications, export CSV et révocation administrative des appareils), PWA hors-ligne (service worker, file d'envoi IndexedDB), tests des règles de `server/absences.ts` et `server/heure.ts` (verrouillage, remplacement, idempotence).
