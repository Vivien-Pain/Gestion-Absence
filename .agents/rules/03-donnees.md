# 03 — Données

## Sources actuelles

| Donnée | Fichier | Lu par |
|---|---|---|
| Séances, matières, enseignants | `mmi1.ics`, `mmi2.ics`, `mmi3.ics` du dépôt GitHub [frederic-mora/edt-ics](https://github.com/frederic-mora/edt-ics/tree/main/ics), téléchargés directement (jamais copiés dans le projet) | `server/planning.ts` |
| Étudiants et groupes | `data/Fiche Appel - … MMIn ….xlsx` (blocs « TD1 - G1 » avec NOM / Prénom) | `server/etudiants.ts` |
| Enseignants (nom, prénom, e-mail) | `data/ListeEnseignants.csv` (colonnes `NOM,Prénom,Email`) | `server/enseignants.ts` |
| Photos des étudiants | `data/trombinoscopes/MMI1…3/NOM Prénom.jpg` | `server/etudiants.ts` |
| Appels, absences, retards, historique | Base **MySQL** (`schema.sql`) ; en local : `docker compose up -d` | `server/absences.ts` |

- Ces fichiers contiennent des **données réelles** : commités uniquement parce que le dépôt est privé (conditions en règle 05).
- Le planning est relu sur GitHub au plus toutes les **15 minutes** (`DUREE_CACHE_PLANNING_MS`, `server/planning.ts`). Si GitHub ne répond pas, le dernier planning chargé reste utilisé. `PLANNING_ICS_URL` (`.env.local`) permet de pointer vers un autre dossier d'ICS.
- Les fichiers de `data/` sont lus une fois par processus serveur ; relancer le serveur après les avoir remplacés.
- Titre d'une séance dans l'ICS : `<matière> <type> <enseignant(s)>\, <groupes>`, avec d'éventuels préfixes `[ANNULÉ]` / `[EVAL]`. Tout nouveau format rencontré doit être ajouté dans `analyserTitre` (`server/planning.ts`), pas contourné ailleurs.
- Enseignants « NON AFFECTE », « A TROUVER » : séance sans enseignant.
- Rapprochement planning ↔ liste des enseignants : identifiant `slug("NOM Prénom")` (ex. `mora-frederic`). Un enseignant du planning absent de la liste est gardé, sans e-mail.
- Rapprochement fiche d'appel ↔ photo : mots du nom et du prénom sans accents, sans ordre, suffixe « - CA » (alternants) ignoré (`clePhoto`). Un étudiant sans photo garde ses initiales.


## Base de données

Schéma de référence : **`schema.sql`** (expliqué dans `README.md`, section 5).

- **MySQL 8**, InnoDB, `utf8mb4` (`utf8mb4_0900_ai_ci`). Noms de tables et colonnes en **français**, `snake_case`, au singulier.
- Pilote **`mysql2`** (API `mysql2/promise`). Aucun ORM sans accord de l'équipe.
- Connexion par **`DATABASE_URL`** (`.env.local`), un seul **pool** créé une fois par processus dans `server/absences.ts` (réutilisé entre les requêtes, y compris en développement avec le rechargement à chaud).
- **Requêtes paramétrées uniquement** : `pool.execute("… WHERE seance_uid = ?", [seanceId])`. Jamais de valeur concaténée dans une chaîne SQL.
- Les lignes lues sont converties en types de `types.ts` (`Appel`, `Marques`…) dans `server/absences.ts` : le reste de l'application ne voit jamais une ligne SQL brute.
- Les `DATETIME` sont lus et écrits en UTC (option `timezone: "Z"` du pool).
- **La base ne stocke que ce que l'application produit.** Étudiants, enseignants et séances ne sont **pas** copiés en base : ils viennent toujours du planning ICS et des fichiers de `data/`.
- **Pas de ligne = présent.** On n'enregistre jamais un étudiant présent.
- Tables métier d'appel :

  | Table | Une ligne = |
  |---|---|
  | `appel` | une séance dont l'appel a été fait (même si tous présents) |
  | `absence` | un étudiant **absent** ou **en retard** (`type` ENUM(`absent`, `retard`)) |
  | `absence_historique` | un changement de statut (qui, quand, avant, après, motif) |

- `appel` et `absence` gardent une **copie** des informations utiles au moment de l'appel (matière, groupes, horaires, nom de l'étudiant) pour que l'export reste juste si le planning ou les fiches changent.
- Authentification : `lien_connexion` stocke uniquement le hash SHA-256 du lien temporaire ; `appareil` stocke uniquement le hash du cookie reconnu ; `limite_connexion` stocke des clés hashées, jamais l'e-mail ou l'IP en clair.
- Le SMTP de développement est Mailpit (`compose.yaml`) : aucun e-mail n'est envoyé sur Internet. Les paramètres d'un SMTP de production restent à valider avec l'Université.
- Toute modification du schéma passe par une **migration** versionnée (fichier SQL numéroté, et `schema.sql` mis à jour en même temps), jamais par une modification manuelle de la base.
- Le stockage est entièrement dans `server/absences.ts`, qui exporte `getAppel(seanceId)`, `getAppels(seanceIds)` (seulement les séances demandées, jamais toute la table) et `validerAppel(…)`.

### Contraintes obligatoires

| Contrainte | Pourquoi |
|---|---|
| `UNIQUE (seance_uid)` sur `appel` | Un seul appel par séance |
| `UNIQUE (appel_id, etudiant_id)` sur `absence` | Un étudiant a au plus une absence par appel |
| `type` limité à `absent` / `retard` | On ne stocke pas les présences |
| Clés étrangères vers `appel` | Pas de donnée orpheline |

## Dates et heures

- Stockées en **UTC** (`DATETIME`), converties en **Europe/Paris** uniquement à l'affichage (`lib/format.ts`).
- Jamais de `new Date()` dans un composant serveur prérendu : passer par `maintenant()` de `server/heure.ts` (testable, simulable avec `DEMO_MAINTENANT`, compatible avec le cache de Next).
- Format d'échange : ISO 8601 (`2026-11-17T09:00:00Z`).

## Planning

- La séance est identifiée par l'**`UID`** de l'événement ICS (`appel.seance_uid`).
- Une séance qui disparaît du planning n'efface jamais l'appel déjà fait : l'appel garde sa copie de la séance.

## Mutations (pas d'API)

- **Aucun route handler** (`app/api/`, `route.ts`) : le client modifie les données uniquement via des **Server Actions** de `server/actions.ts`.
- Les arguments reçus par une Server Action sont typés `unknown` et **validés** (schéma explicite) avant tout traitement ; sinon résultat `{ ok: false, statut: 400, erreur }` avec un message clair.
- Enregistrer un appel : `enregistrerAppelAction(seanceId, marques, motif)` avec la liste complète des absences et retards ; le serveur calcule la différence, met à jour `appel` et `absence` et écrit `absence_historique` dans **une seule transaction** MySQL (`beginTransaction` / `commit`, `rollback` en cas d'erreur).
- Codes d'erreur renvoyés dans `statut` : `400` données invalides, `401` non identifié, `403` pas le droit, `404` introuvable, `409` appel verrouillé sans motif.
