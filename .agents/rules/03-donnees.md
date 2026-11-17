# 03 — Données

## Sources actuelles

| Donnée | Fichier | Lu par |
|---|---|---|
| Séances, matières, enseignants | `mmi1.ics`, `mmi2.ics`, `mmi3.ics` du dépôt GitHub [frederic-mora/edt-ics](https://github.com/frederic-mora/edt-ics/tree/main/ics), téléchargés directement (jamais copiés dans le projet) | `server/sources/planning-ics.ts` |
| Étudiants et groupes | `data/Fiche Appel - … MMIn ….xlsx` (blocs « TD1 - G1 » avec NOM / Prénom) | `server/sources/fiches-appel.ts` |
| Enseignants (nom, prénom, e-mail) | `data/ListeEnseignants.csv` (colonnes `NOM,Prénom,Email`) | `server/sources/liste-enseignants.ts` |
| Photos des étudiants | `data/trombinoscopes/MMI1…3/NOM Prénom.jpg` | `server/sources/trombinoscopes.ts` |
| Appels et historique | `.data/appels.json` (provisoire, non commité) | `server/repositories/appels.ts` |

- Ces fichiers contiennent des **données réelles** : commités uniquement parce que le dépôt est privé (conditions en règle 05).
- Le planning est relu sur GitHub au plus toutes les **15 minutes** (`DUREE_CACHE_PLANNING_MS`, `server/repositories/seances.ts`). Si GitHub ne répond pas, le dernier planning chargé reste utilisé. `PLANNING_ICS_URL` (`.env.local`) permet de pointer vers un autre dossier d'ICS.
- Les fichiers de `data/` sont lus une fois par processus serveur ; relancer le serveur après les avoir remplacés.
- Titre d'une séance dans l'ICS : `<matière> <type> <enseignant(s)>\, <groupes>`, avec d'éventuels préfixes `[ANNULÉ]` / `[EVAL]`. Tout nouveau format rencontré doit être ajouté dans `analyserTitre`, pas contourné ailleurs.
- Enseignants « NON AFFECTE », « A TROUVER » : séance sans enseignant.
- Rapprochement planning ↔ liste des enseignants : identifiant `slug("NOM Prénom")` (ex. `mora-frederic`). Un enseignant du planning absent de la liste est gardé, sans e-mail.
- Rapprochement fiche d'appel ↔ photo : mots du nom et du prénom sans accents, sans ordre, suffixe « - CA » (alternants) ignoré (`clePhoto`). Un étudiant sans photo garde ses initiales.


## Base de données

- **MySQL 8**, InnoDB, `utf8mb4`. Le schéma de référence est décrit dans `README.md` (section Base de données).
- Tables : `enseignant`, `etudiant`, `groupe`, `matiere`, `seance`, `seance_groupe`, `appel`, `absence`, `absence_historique`, `lien_connexion`, `appareil`.
- Le README (première version) nomme la table `intervenant` et ne prévoit pas de table `matiere` : la cible est **`enseignant`** et une table **`matiere`** (`id`, `code` unique, `libelle`, `alias_planning`), référencée par `seance.matiere_id`.
- Table **`groupe`** : `id` = code du planning (`BUT2-G3`), `annee` (1, 2, 3), `numero`, `td` (numéro du TD), `alias_planning`.
- Table **`etudiant`** : rattachée à **un** groupe (`groupe_id`).
- Table **`seance`** : `type` ENUM(`cm`, `td`, `tp`, `autonomie`, `autre`), `evaluation`, `options` (ex. `JS`), déduits du titre ICS.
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
| `UNIQUE (annee, numero)` sur `groupe` | Pas deux « BUT2-G3 » |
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
- Import étudiants : depuis les fiches d'appel (un bloc par groupe). Le numéro étudiant n'y figure pas : en attendant, l'identifiant est dérivé du groupe, du nom et du prénom.

## Mutations (pas d'API)

- **Aucun route handler** (`app/api/`, `route.ts`) : le client modifie les données uniquement via des **Server Actions** de `server/actions/`.
- Les arguments reçus par une Server Action sont typés `unknown` et **validés** (schéma explicite) avant tout traitement ; sinon résultat `{ ok: false, statut: 400, erreur }` avec un message clair.
- Enregistrer un appel : `enregistrerAppelAction(seanceId, marques, motif)` avec la liste complète des absences et retards ; le serveur calcule la différence, met à jour `absence` et écrit `absence_historique` dans **une seule transaction**.
- Codes d'erreur renvoyés dans `statut` : `400` données invalides, `401` non identifié, `403` pas le droit, `404` introuvable, `409` appel verrouillé sans motif.
