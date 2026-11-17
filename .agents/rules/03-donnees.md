# 03 — Données

## Base de données

- **MySQL 8**, InnoDB, `utf8mb4`. Le schéma de référence est décrit dans `README.md` (section Base de données).
- Tables : `enseignant`, `etudiant`, `groupe`, `etudiant_groupe`, `matiere`, `seance`, `seance_groupe`, `appel`, `absence`, `absence_historique`, `lien_connexion`, `appareil`.
- Le README (première version) nomme la table `intervenant` et ne prévoit pas de table `matiere` : la cible est **`enseignant`** et une table **`matiere`** (`id`, `code` unique, `libelle`, `alias_planning`), référencée par `seance.matiere_id`.
- Table **`groupe`** : `id`, `code` unique (`BUT2-TP3`), `libelle` (« BUT 2 · TP3 »), `type` ENUM(`promo`, `td`, `tp`), `annee` (1, 2 ou 3), `numero` (NULL pour une promo, 1–2 pour un TD, 1–4 pour un TP), `parent_id` (TP → son TD, TD → sa promo, NULL pour une promo), `alias_planning`.
  - Contraintes : `UNIQUE (annee, type, numero)` ; un TP a pour parent un TD de la même année ; un TD a pour parent la promo de la même année.
  - Données de base à créer une fois : 3 promos, 6 TD, 12 TP.
- Table **`etudiant_groupe`** : l'étudiant est rattaché à son **TP**, son **TD** et sa **promo** (3 lignes), vérifiées cohérentes à l'import. La liste d'appel d'une séance de promo ou de TD se calcule aussi via `parent_id`.
- Table **`seance`** : ajouter `type` ENUM(`cm`, `td`, `tp`), déduit du planning.
- Noms de tables et colonnes en **français**, `snake_case`, au singulier.
- Toute modification du schéma passe par une **migration** versionnée, jamais par une modification manuelle de la base.

### Contraintes obligatoires

| Contrainte | Pourquoi |
|---|---|
| `UNIQUE (appel_id, etudiant_id)` sur `absence` | Un étudiant a au plus une absence par appel |
| `UNIQUE (seance_id)` sur `appel` | Un seul appel par séance |
| `UNIQUE (uid_ics)` sur `seance` | Clé de synchronisation du planning |
| `UNIQUE (email)` sur `enseignant` | Identification par lien magique |
| `UNIQUE (numero_etudiant)` sur `etudiant` | Import sans doublon |
| `UNIQUE (code)` sur `matiere` et `groupe` | Correspondance avec le planning |
| `UNIQUE (annee, type, numero)` sur `groupe` | Pas deux « BUT2 TP3 » |
| Clés étrangères partout | Pas de donnée orpheline |

## Dates et heures

- Stockées en **UTC** (`DATETIME`), converties en **Europe/Paris** uniquement à l'affichage.
- Jamais de `new Date()` dans un composant serveur prérendu : passer par un service qui fournit « maintenant » (testable, compatible avec le cache de Next).
- Format d'échange API : ISO 8601 (`2026-11-17T09:00:00Z`).

## Synchronisation du planning (ICS)

1. La séance est identifiée par l'**`UID`** de l'événement ICS.
2. UID nouveau → création ; UID connu → mise à jour ; UID disparu → `annulee = true`.
3. Enseignant, matière et groupes sont reconnus via leur colonne **`alias_planning`**. Si un libellé n'est pas reconnu, la séance est quand même enregistrée avec la valeur `NULL` et listée dans `admin/seances` pour correction.
4. La synchronisation est **idempotente** : la relancer ne change rien si le planning n'a pas changé.

## Imports (enseignants, étudiants, groupes, matières)

- Fichiers CSV fournis par l'administration, importés par un service dédié.
- Import idempotent : on met à jour par clé unique (`email`, `numero_etudiant`, `code`), on ne duplique jamais.
- Un étudiant qui n'est plus dans l'import est passé `actif = false`, pas supprimé (ses absences passées restent).
- Import étudiants : colonnes minimales `numero_etudiant`, `nom`, `prenom`, `annee`, `td`, `tp`. Rejeter la ligne (avec message clair) si le TP n'appartient pas au TD indiqué.

## API

- Route handlers dans `src/app/api/<ressource>/`, réponses JSON.
- Le corps reçu est **validé** (schéma explicite) avant tout traitement ; réponse `400` avec message clair sinon.
- Enregistrer un appel : `PUT /api/seances/{id}/appel` avec la liste complète des absences et retards ; le serveur calcule la différence, met à jour `absence` et écrit `absence_historique` dans **une seule transaction**.
- Codes de réponse : `200`/`204` succès, `400` données invalides, `401` non identifié, `403` pas le droit, `404` introuvable, `409` appel verrouillé sans motif.
