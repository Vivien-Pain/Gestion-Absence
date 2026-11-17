# Structure du dépôt

Ce document explique **à quoi sert chaque dossier et chaque fichier**, et **comment ils travaillent ensemble** quand un prof fait l'appel.
Pour le fonctionnement général de l'appli et la base de données, voir le [README](README.md).

---

## 1. Vue d'ensemble en 30 secondes

Le dépôt est rangé en trois couches. Chaque couche n'utilise que celle du dessous.

```
┌───────────────────────────────────────────────────────────────┐
│  app/          LES PAGES          ce que voit le navigateur   │
│                (une URL = un dossier)                         │
├───────────────────────────────────────────────────────────────┤
│  components/   L'AFFICHAGE        boutons, listes, cartes     │
│                (reçoit des données, ne les cherche jamais)    │
├───────────────────────────────────────────────────────────────┤
│  server/       LA LOGIQUE         qui ? quand ? quel cours ?  │
│                (lit le planning et les fichiers, enregistre)  │
└───────────────────────────────────────────────────────────────┘
        ▲ lit                                  ▲ écrit
   data/ + planning ICS en ligne          .data/appels.json
```

À côté : `types.ts` (la forme des données), `lib/` (petits outils de formatage) et `.agents/` (les règles du projet pour les agents IA).

---

## 2. L'arborescence complète

```
.
├── app/                                   PAGES (Next.js App Router)
│   ├── layout.tsx                         Squelette HTML commun : <html lang="fr">, titre, couleur du thème
│   ├── globals.css                        Couleurs, police et tokens Tailwind (source unique du design)
│   ├── page.tsx                           « / » → redirige vers /dashboard
│   ├── not-found.tsx                      Page 404 (« Ce cours n'existe pas »)
│   ├── favicon.ico
│   ├── connexion/
│   │   └── page.tsx                       /connexion : saisie de l'e-mail (lien magique à venir)
│   └── dashboard/
│       ├── page.tsx                       /dashboard : l'appel du cours en cours, sinon le prochain cours
│       ├── cours/
│       │   └── page.tsx                   /dashboard/cours : mes cours d'un jour, appels oubliés, remplacement
│       └── appel/[seanceId]/
│           ├── page.tsx                   /dashboard/appel/… : faire ou corriger l'appel d'une séance précise
│           └── confirmation/
│               └── page.tsx               /dashboard/appel/…/confirmation : récapitulatif après l'appel
│
├── components/                            AFFICHAGE
│   ├── ui/                                Briques génériques, sans rien de métier
│   │   ├── index.ts                       Point d'import unique : import { Button } from "@/components/ui"
│   │   ├── button.tsx                     Button et ButtonLink (variantes primary, secondary, inverse, ghost)
│   │   ├── toggle-button.tsx              Bouton à deux états (les boutons Absent / Retard)
│   │   ├── badge.tsx                      Pastille de statut (« Saisi », « En cours »…)
│   │   ├── card.tsx                       Bloc encadré
│   │   ├── avatar.tsx                     Photo ou initiales, avec contour coloré selon le statut
│   │   ├── stat.tsx                       Grand chiffre + libellé (récapitulatif)
│   │   ├── text-field.tsx                 Champ de saisie avec son libellé
│   │   └── icons.tsx                      Icônes SVG
│   ├── layout/
│   │   ├── app-header.tsx                 Bandeau du haut : logo, date du jour, initiales du prof
│   │   ├── logo.tsx                       Logo « Présences »
│   │   └── page-loading.tsx               Squelette affiché pendant le chargement
│   ├── appel/                             Tout l'écran d'appel
│   │   ├── appel-screen.tsx               Mise en page de l'écran : carte du cours + feuille d'appel (+ colonne du jour sur ordi)
│   │   ├── course-card.tsx                Carte bordeaux du cours : matière, horaire, salle, groupes
│   │   ├── attendance-sheet.tsx           ★ La feuille d'appel interactive : recherche, taps, envoi au serveur
│   │   ├── student-row.tsx                Une ligne étudiant : photo, nom, boutons Absent / Retard
│   │   ├── no-course.tsx                  Accueil quand il n'y a pas de cours en ce moment
│   │   └── recap.tsx                      Récapitulatif : présents, absents, retards, prochain cours
│   ├── cours/                             Écran « Mes cours »
│   │   ├── day-nav.tsx                    Flèches jour précédent / suivant
│   │   ├── missed-calls.tsx               Liste des appels oubliés
│   │   └── replacement-search.tsx         Recherche d'un cours en cours pour remplacer un collègue
│   ├── seances/
│   │   └── session-item.tsx               Une séance dans une liste (heure, matière, état, bouton d'action)
│   └── connexion/
│       └── login-form.tsx                 Formulaire e-mail de la page de connexion
│
├── server/                                LOGIQUE (exécutée uniquement sur le serveur)
│   ├── enseignants.ts                     ① Qui est le prof ?
│   ├── heure.ts                           ② Quelle heure est-il ?
│   ├── planning.ts                        ③ Quel cours, quels groupes, quels étudiants ?
│   ├── etudiants.ts                       Étudiants des groupes et leurs photos
│   ├── absences.ts                        Enregistrer les absences et retards + règles de l'appel
│   ├── ecrans.ts                          Préparer les données de chaque page
│   └── actions.ts                         Point d'entrée des enregistrements envoyés par le navigateur
│
├── types.ts                               Forme des données : Enseignant, Etudiant, Seance, Appel, Marques…
├── lib/
│   ├── format.ts                          Dates en heure de Paris, « BUT3 · G1, G2 », initiales, pluriels…
│   └── cn.ts                              Assemble des classes CSS en ignorant les vides
│
├── data/                                  SOURCES (données réelles — dépôt privé uniquement)
│   ├── Fiche Appel - … MMI1/2/3 ….xlsx    Listes d'étudiants par groupe
│   ├── ListeEnseignants.csv               NOM, Prénom, Email des profs
│   └── trombinoscopes/MMI1, MMI2, MMI3/   Une photo « NOM Prénom.jpg » par étudiant
│
├── .data/appels.json                      Appels enregistrés (créé automatiquement, jamais commité)
├── schema.sql                             Future base MySQL : appel, absence, absence_historique
│
├── .agents/                               Consignes pour les agents IA
│   ├── rules/01 … 05                      Règles : structure, domaine, données, développement, sécurité/RGPD
│   └── skills/                            guide-skills (par où commencer), mobile-first-tailwind (+ script check.sh)
├── AGENTS.md                              Résumé du projet pour les agents IA
├── README.md                              Fonctionnement de l'appli et base de données
├── STRUCTURE.md                           Ce fichier
│
├── package.json                           Dépendances et scripts (dev, build, lint)
├── next.config.ts                         Config Next.js (Cache Components, Tailwind via Turbopack)
├── tsconfig.json                          TypeScript strict, alias @/ = racine du projet
└── eslint.config.mjs                      Règles de lint Next.js
```

Les dossiers `node_modules/` et `.next/` sont générés automatiquement : on n'y touche jamais.

---

## 3. Le dossier `server/` en détail

C'est le cœur de l'appli. **Un fichier = une question.**

| Fichier | La question | Ce qu'il lit | Ce qu'il fournit |
|---|---|---|---|
| **`enseignants.ts`** | Qui est le prof ? | `data/ListeEnseignants.csv` | `enseignantConnecte()` → le prof qui utilise l'appli · `idEnseignant("MORA Frédéric")` → `mora-frederic` |
| **`heure.ts`** | Quelle heure est-il ? | l'horloge (ou `DEMO_MAINTENANT`) | `maintenant()` · `estEnCours(seance, heure)` · `estVerrouille(seance, heure)` · les constantes (15 min, 14 jours) |
| **`planning.ts`** | Quel cours maintenant ? | les fichiers ICS sur GitHub | `seanceEnCours(prof, heure)` · `listeAppel(seance)` · `seancesDuJour()` · `prochaineSeance()` |
| **`etudiants.ts`** | Qui est dans ce groupe ? | les fiches Excel et les photos de `data/` | `etudiantsDesGroupes(["BUT3-G3"])` · `photos(ids)` |
| **`absences.ts`** | Qui était absent ou en retard ? | `.data/appels.json` | `validerAppel()` · `getAppel()` · `peutFaireAppel()` · `seancesNonSaisies()` |
| **`ecrans.ts`** | Que faut-il afficher sur cette page ? | les modules ci-dessus | `donneesEcranAppel()` · `donneesMesCours()` · `donneesRecap()` · `donneesAccueil()` |
| **`actions.ts`** | Le navigateur veut enregistrer | les données envoyées (revérifiées) | `enregistrerAppelAction(seanceId, marques, motif)` |

### Qui utilise qui

```
   enseignants.ts      heure.ts      etudiants.ts        ← ne dépendent de personne
            ╲             │              ╱
             ╲            │             ╱
              ▼           ▼            ▼
                    planning.ts                         ← croise prof + heure → séance → étudiants
                         │
                         ▼
                    absences.ts                         ← enregistre, applique les règles
                         │
              ┌──────────┴──────────┐
              ▼                     ▼
          ecrans.ts             actions.ts              ← assemblent pour les pages / le navigateur
```

Les flèches vont toujours vers le bas : un module du haut n'importe jamais un module du bas.

### Comment le planning trouve le cours

Un titre d'événement dans le fichier ICS ressemble à :

```
R5.DWeb-DI.05 TD MORA Frédéric, BUT3-G3
└── matière ─┘ └┬┘ └── prof ──┘  └groupe┘
              type
```

1. `planning.ts` découpe ce titre (fonction `analyserTitre`).
2. Le nom du prof devient `mora-frederic`, le même identifiant que celui calculé par `enseignants.ts` : c'est ce qui relie le prof à ses cours.
3. `heure.ts` dit si la séance a lieu maintenant (de 15 min avant le début jusqu'à la fin).
4. Les groupes du titre (`BUT3-G3`) sont passés à `etudiants.ts`, qui renvoie la liste d'appel.

---

## 4. Suivre une action de bout en bout

### A. Le prof ouvre l'appli

```
navigateur ── GET /dashboard ──▶ app/dashboard/page.tsx
                                   │
                                   ├─ enseignantConnecte()        server/enseignants.ts   → MORA Frédéric
                                   ├─ maintenant()                server/heure.ts         → mardi 10:30
                                   ├─ seanceEnCours(prof, heure)  server/planning.ts      → TD R5.DWeb-DI.05, BUT3-G3
                                   └─ donneesEcranAppel(…)        server/ecrans.ts
                                         ├─ listeAppel(seance)    → 14 étudiants
                                         ├─ photos(…)             → miniatures
                                         └─ getAppel(seance)      → appel déjà fait ? (pour préremplir)
                                   │
                                   ▼
                    components/appel/appel-screen.tsx
                       ├─ course-card.tsx          (la carte du cours)
                       └─ attendance-sheet.tsx     (la feuille d'appel)
                            └─ student-row.tsx × 14
```

S'il n'y a pas de cours en ce moment, la page affiche `no-course.tsx` (prochain cours et appels oubliés) à la place.

### B. Le prof tape « Absent » sur un étudiant

```
student-row.tsx ── clic ──▶ attendance-sheet.tsx  (met à jour l'écran tout de suite)
                                   │
                                   │  enregistrerAppelAction(seanceId, { "but3-g3-dupont-jean": "absent" }, motif)
                                   ▼
                            server/actions.ts      vérifie le format des données reçues
                                   │
                                   ▼
                            server/absences.ts     validerAppel() :
                                   │                 · le prof a-t-il le droit ? (sa séance, ou remplacement en cours)
                                   │                 · l'appel est-il verrouillé ? (après 23:59 → motif obligatoire)
                                   │                 · les étudiants sont-ils bien dans la liste ?
                                   │                 · calcule ce qui a changé → historique
                                   ▼
                            .data/appels.json      on écrit SEULEMENT les absents et les retards
```

Seuls les absents et les retards partent au serveur : un étudiant qui n'apparaît pas est présent.

---

## 5. « Je veux modifier… » → quel fichier ?

| Je veux… | Fichier |
|---|---|
| changer le délai « 15 min avant le cours » | `server/heure.ts` (`MARGE_AVANT_DEBUT_MIN`) |
| gérer un nouveau format de titre dans le planning | `server/planning.ts` (`analyserTitre`) |
| changer l'adresse du planning | `.env.local` → `PLANNING_ICS_URL` |
| ajouter un prof | `data/ListeEnseignants.csv`, puis relancer le serveur |
| mettre à jour les listes d'étudiants | les fiches `.xlsx` de `data/`, puis relancer le serveur |
| changer une règle de l'appel (droits, verrouillage) | `server/absences.ts` |
| passer à la base MySQL | `server/absences.ts` uniquement, selon `schema.sql` |
| brancher le lien magique | `server/enseignants.ts` (`enseignantConnecte()`) |
| changer ce qu'affiche une page | le composant dans `components/…`, ses données dans `server/ecrans.ts` |
| changer une couleur | `app/globals.css` (jamais de couleur écrite dans un composant) |
| ajouter un bouton, un badge… | réutiliser `components/ui/` |

---

## 6. Conventions à retenir

- **Les pages ne calculent rien** : elles demandent leurs données à `server/` puis les passent aux composants.
- **Les composants ne cherchent jamais de données** : ils affichent ce qu'on leur donne.
- **Seuls 3 composants tournent dans le navigateur** (`"use client"`) : `attendance-sheet.tsx`, `toggle-button.tsx`, `login-form.tsx`. Tout le reste est rendu sur le serveur.
- **Pas d'API** : le navigateur enregistre uniquement via `server/actions.ts`.
- **Vocabulaire en français** : séance (= « cours » à l'écran), enseignant, étudiant, appel, absence, retard.
- **Imports avec `@/`** : `import { seanceEnCours } from "@/server/planning"`.
- **Données réelles** : `data/` reste dans un dépôt privé, `.data/` n'est jamais commité.

Règles complètes : `.agents/rules/`.
