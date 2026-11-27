# 01 — Structure du projet

## Arborescence

Structure Next.js **sans dossier `src/`** : tout est à la racine du projet.

```
.
├── app/                         # Routes Next.js uniquement (pages, layouts) — aucun dossier api/
│   ├── page.tsx                 # Redirige vers /dashboard
│   ├── connexion/               # Demande du lien magique
│   └── dashboard/               # Espace enseignant
│       ├── page.tsx             # Appel du cours en cours
│       ├── cours/               # Mes cours (par jour, non saisis, remplacement)
│       └── appel/[seanceId]/    # Saisie et confirmation d'un appel
├── components/
│   ├── ui/                      # Composants génériques sans logique métier
│   ├── layout/                  # En-têtes, navigation, logo
│   └── <domaine>/               # appel, cours, seances, connexion
├── server/                      # Code exécuté uniquement côté serveur : un fichier = un module
│   ├── enseignants.ts           # Qui est le prof ? (liste, identifiant, prof connecté)
│   ├── heure.ts                 # Quelle heure est-il ? (maintenant, en cours, verrouillé, dates ICS)
│   ├── planning.ts              # Quel cours ? (ICS, croisement prof + heure → séance → liste d'appel)
│   ├── etudiants.ts             # Étudiants des groupes et photos (fiches d'appel, trombinoscopes)
│   ├── absences.ts              # Stockage des absences et retards + règles de l'appel
│   ├── ecrans.ts                # Données prêtes à afficher pour chaque page
│   └── actions.ts               # Server Actions : seul moyen pour le client de modifier des données
├── types.ts                     # Types du domaine
├── lib/                         # Utilitaires purs, utilisables partout (cn, format)
├── data/                        # Sources locales (données réelles, dépôt privé uniquement)
└── schema.sql                   # Schéma de la base MySQL
```

## Règles

1. **`app/` ne contient que des pages et layouts.** Pas de route handler (`route.ts`) ni de dossier `app/api/`. Une page lit l'enseignant (`server/enseignants.ts`) et l'heure (`server/heure.ts`), récupère ses données via `server/ecrans.ts` ou `server/planning.ts`, puis délègue l'affichage à des composants.
2. **Un module serveur = un fichier = une question** (voir l'arborescence). Avant de créer un nouveau fichier dans `server/`, vérifier qu'aucun module existant ne répond déjà à la question. Pas de sous-dossiers tant qu'un module ne dépasse pas ~300 lignes.
3. **Sens des dépendances** : `enseignants`, `heure` et `etudiants` ne dépendent d'aucun autre module serveur ; `planning` les utilise ; `absences` utilise `planning` ; `ecrans` et `actions` assemblent le tout. Jamais d'import dans l'autre sens.
4. **`components/ui/`** : uniquement des composants réutilisables qui ignorent le métier. Chaque composant est exporté dans `components/ui/index.ts`.
   Les icônes ne sont pas des composants maison : elles viennent de `lucide-react`, importées directement là où elles servent.
5. **`server/`** : chaque fichier commence par `import "server-only";` et n'est jamais importé depuis un composant client. Seule exception : `server/actions.ts`, qui commence par `"use server";`.
6. **Accès à la base uniquement dans `server/absences.ts`** : c'est le seul fichier qui importe `mysql2` et crée le pool de connexions. Aucun autre module, page ou composant n'écrit de SQL. Changer de stockage ne modifie que ce fichier.
7. **Règles métier côté serveur** (validation d'un appel, verrouillage, remplacement…). Les composants ne font qu'afficher et envoyer.
8. **Types du domaine dans `types.ts`**, réutilisés partout.
9. **`lib/`** : fonctions pures, sans accès réseau ni disque.
10. **Imports** avec l'alias `@/` (`@/components/ui`, `@/server/planning`), jamais de chemins relatifs qui remontent (`../../`).
11. **Un composant par fichier**, nom de fichier en `kebab-case.tsx`, composant exporté en `PascalCase`.
12. **Les composants ne chargent pas de données.**

## À venir

- Identification par lien magique : dans `server/enseignants.ts` (`enseignantConnecte()` lira le cookie de l'appareil), avec les tables `lien_connexion` et `appareil`.
- Espace admin / scolarité (`app/admin/`) : justifications, export CSV.
