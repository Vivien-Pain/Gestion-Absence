# 01 — Structure du projet

## Arborescence cible

```
src/
├── app/                         # Routes Next.js uniquement (pages, layouts, route handlers)
│   ├── page.tsx                 # Appel du cours en cours
│   ├── connexion/               # Demande et vérification du lien magique
│   ├── cours/                   # Mes cours (par jour, non saisis, remplacement)
│   ├── appel/[seanceId]/        # Saisie et confirmation d'un appel
│   ├── admin/                   # Espace administration / scolarité
│   │   ├── enseignants/
│   │   ├── etudiants/
│   │   ├── groupes/
│   │   ├── matieres/
│   │   ├── seances/             # Séances du planning, correspondances non reconnues
│   │   └── absences/            # Consultation, justification, export
│   └── api/                     # Route handlers (JSON) — un dossier par ressource
├── components/
│   ├── ui/                      # Composants génériques sans logique métier
│   ├── layout/                  # En-têtes, navigation, logo
│   └── <domaine>/               # appel, cours, etudiants, enseignants, matieres, groupes, absences, connexion
├── server/                      # Code exécuté uniquement côté serveur
│   ├── db/                      # Client base de données, migrations
│   ├── repositories/            # Accès aux données : un fichier par entité
│   ├── services/                # Règles métier : appel, synchro-planning, lien-magique, export
│   └── auth/                    # Session, appareil reconnu, droits
├── types/                       # Types du domaine : un fichier par entité
└── lib/                         # Utilitaires purs, utilisables partout (cn, format)
```

## Règles

1. **`src/app/` ne contient que des routes.** Une page récupère les données, puis délègue l'affichage à des composants. Pas de logique métier ni de gros balisage dans `page.tsx`.
2. **Un dossier par domaine** dans `components/`, `server/repositories/` et `types/`, avec les **mêmes noms** : `etudiants`, `enseignants`, `matieres`, `groupes`, `seances`, `appels`, `absences`.
3. **`components/ui/`** : uniquement des composants réutilisables qui ignorent le métier (pas de `Etudiant`, pas de `Seance` dans leurs props). Chaque composant est exporté dans `components/ui/index.ts`.
4. **`server/`** : chaque fichier commence par `import "server-only";`. Jamais importé depuis un composant client.
5. **Accès aux données uniquement via `server/repositories/`.** Une page ou un service n'écrit jamais de requête SQL directement.
6. **Règles métier uniquement dans `server/services/`** (validation d'un appel, verrouillage, remplacement…). Les composants ne font qu'afficher et envoyer.
7. **`lib/`** : fonctions pures, sans accès réseau ni base. Pas de code spécifique à un écran.
8. **Imports** avec l'alias `@/` (`@/components/ui`, `@/server/services/appel`), jamais de chemins relatifs qui remontent (`../../`).
9. **Un composant par fichier**, nom de fichier en `kebab-case.tsx`, composant exporté en `PascalCase`.
10. **Données de démonstration** : uniquement dans `src/lib/mock-data.ts`, à supprimer quand les repositories sont branchés. Aucun composant ne doit importer `mock-data` directement une fois la base en place.

## État actuel → cible

Le code de départ ne suit pas encore entièrement cette structure. À corriger au fil des modifications :

- `src/lib/types.ts` → découper en `src/types/<entite>.ts`.
- `src/lib/mock-data.ts` → remplacer par `src/server/repositories/*`.
- `src/components/seance/` → renommer en `src/components/seances/` (nom de domaine au pluriel).
