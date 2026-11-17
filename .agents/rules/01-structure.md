# 01 — Structure du projet

## Arborescence cible

Structure Next.js **sans dossier `src/`** : tout est à la racine du projet.

```
.
├── app/                         # Routes Next.js uniquement (pages, layouts) — aucun dossier api/
│   ├── page.tsx                 # Redirige vers /dashboard
│   ├── connexion/               # Demande et vérification du lien magique
│   ├── dashboard/               # Espace enseignant
│   │   ├── page.tsx             # Appel du cours en cours
│   │   ├── cours/               # Mes cours (par jour, non saisis, remplacement)
│   │   └── appel/[seanceId]/    # Saisie et confirmation d'un appel
│   └── admin/                   # (à venir) Espace administration / scolarité
│       ├── enseignants/
│       ├── etudiants/
│       ├── groupes/
│       ├── matieres/
│       ├── seances/             # Séances du planning, correspondances non reconnues
│       └── absences/            # Consultation, justification, export
├── components/
│   ├── ui/                      # Composants génériques sans logique métier
│   ├── layout/                  # En-têtes, navigation, logo
│   └── <domaine>/               # appel, cours, etudiants, enseignants, matieres, groupes, absences, connexion
├── data/                        # Sources locales : fiches d'appel Excel, ListeEnseignants.csv, trombinoscopes/ (données réelles, dépôt privé uniquement)
├── server/                      # Code exécuté uniquement côté serveur
│   ├── sources/                 # Lecture des sources (planning ICS sur GitHub, fichiers de data/)
│   ├── repositories/            # Accès aux données : un fichier par entité
│   ├── services/                # Règles métier (appel), contexte (heure, enseignant), données des écrans
│   ├── actions/                 # Server Actions : seul moyen pour le client de modifier des données
│   ├── db/                      # (à venir) client base de données, migrations
│   └── auth/                    # (à venir) session, appareil reconnu, droits
├── types/                       # Types du domaine : un fichier par entité
├── lib/                         # Utilitaires purs, utilisables partout (cn, format)
└── public/                      # Fichiers statiques publics (jamais de donnée personnelle)
```

## Règles

1. **`app/` ne contient que des pages et layouts.** Pas de route handler (`route.ts`) ni de dossier `app/api/` : les mutations passent par des Server Actions (`server/actions/`), les lectures par les pages. Une page récupère les données, puis délègue l'affichage à des composants. Pas de logique métier ni de gros balisage dans `page.tsx`.
2. **Un dossier par domaine** dans `components/`, `server/repositories/` et `types/`, avec les **mêmes noms** : `etudiants`, `enseignants`, `matieres`, `groupes`, `seances`, `appels`, `absences`.
3. **`components/ui/`** : uniquement des composants réutilisables qui ignorent le métier (pas de `Etudiant`, pas de `Seance` dans leurs props). Chaque composant est exporté dans `components/ui/index.ts`.
4. **`server/`** : chaque fichier commence par `import "server-only";` et n'est jamais importé depuis un composant client. Seule exception : `server/actions/`, qui commence par `"use server";` et que les composants client peuvent appeler.
5. **Accès aux données uniquement via `server/repositories/`.** Une page ou un service n'écrit jamais de requête SQL directement.
6. **Règles métier uniquement dans `server/services/`** (validation d'un appel, verrouillage, remplacement…). Les composants ne font qu'afficher et envoyer.
7. **`lib/`** : fonctions pures, sans accès réseau ni base. Pas de code spécifique à un écran.
8. **Imports** avec l'alias `@/` (`@/components/ui`, `@/server/services/appel`), jamais de chemins relatifs qui remontent (`../../`).
9. **Un composant par fichier**, nom de fichier en `kebab-case.tsx`, composant exporté en `PascalCase`.
10. **Les composants ne chargent pas de données.** Les pages appellent `server/services/ecrans.ts` (ou un repository) puis passent le résultat aux composants.

## État actuel → cible

- Le planning vient du dépôt GitHub de F. Mora, les autres données des fichiers de `data/` (lus par `server/sources/`), et les appels sont stockés dans `.data/appels.json` (non commité). Le passage à MySQL (règle 03) ne doit modifier que `server/repositories/`.
- `server/auth/` et `app/admin/` restent à créer.
