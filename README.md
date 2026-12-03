# Présences — l'appel en moins de 30 secondes

Application web (mobile et ordinateur) qui permet aux enseignants et aux vacataires de faire l'appel le plus vite possible, sans identifiant ni mot de passe, à partir du planning existant.

---

## Sommaire

1. [Le problème](#1-le-problème)
2. [L'idée](#2-lidée)
3. [Comment fonctionne l'appli](#3-comment-fonctionne-lappli)
4. [Les modules du serveur](#4-les-modules-du-serveur)
5. [La base de données : appels, absences et authentification](#5-la-base-de-données--appels-absences-et-authentification)
6. [Règles métier](#6-règles-métier)
7. [Écrans et routes](#7-écrans-et-routes)
8. [Structure du projet](#8-structure-du-projet)
9. [Installation](#9-installation)
10. [Identification sans mot de passe (à venir)](#10-identification-sans-mot-de-passe-à-venir)
11. [Charte graphique](#11-charte-graphique)
12. [Feuille de route et questions ouvertes](#12-feuille-de-route-et-questions-ouvertes)

---

## 1. Le problème

| Utilisateur | Situation actuelle |
|---|---|
| **Vacataires** | N'utilisent pas l'outil de l'université (pas de compte, outil jugé pénible). Les absences ne sont pas saisies. |
| **Enseignants** | Trop de tâches, saisie longue et ennuyeuse. Ils veulent **30 secondes maximum**. |

## 2. L'idée

**Le planning fait le travail à la place de l'enseignant.**

- L'appli sait **qui** est le prof et **quelle heure** il est.
- Elle regarde dans le **planning** quel cours ce prof a maintenant, donc **quels groupes**, donc **quels étudiants**.
- Tous les étudiants sont **présents par défaut**. Le prof touche seulement les **absents** et les **retards** : un tap, enregistré tout de suite.

Une saisie typique : 3 à 5 taps, moins de 15 secondes.

## 3. Comment fonctionne l'appli

### Le parcours, de l'ouverture à l'enregistrement

```mermaid
flowchart LR
    A["Qui est le prof ?<br/><b>enseignants.ts</b><br/>MORA Frédéric → mora-frederic"] --> C
    B["Quelle heure est-il ?<br/><b>heure.ts</b><br/>mardi 10:30"] --> C
    C["Quel cours maintenant ?<br/><b>planning.ts</b><br/>R5.DWeb-DI.05 · TD · BUT3-G3"] --> D
    D["Quels étudiants ?<br/><b>etudiants.ts</b><br/>liste du groupe BUT3-G3"] --> E
    E["Écran d'appel<br/>tous présents par défaut"] -->|tap Absent / Retard| F
    F["Enregistrer<br/><b>actions.ts → absences.ts</b><br/>seulement absents et retards"]
```

En clair :

1. **Le prof ouvre l'appli.** Il demande un lien par e-mail ; après confirmation, le module `connexion` retrouve son identité grâce au cookie de l'appareil reconnu. Chaque prof a un identifiant calculé à partir de son nom : `MORA Frédéric` → `mora-frederic`.
2. **L'appli lit l'heure.** Le module `heure` donne « maintenant » (on peut le simuler avec `DEMO_MAINTENANT`).
3. **L'appli cherche le cours.** Le module `planning` télécharge les fichiers ICS (un par promo) et découpe chaque titre :

   ```
   R5.DWeb-DI.05   TD    MORA Frédéric,   BUT3-G3
   └─ matière ─┘  └type┘ └── prof ──┘    └groupes┘
   ```

   Le nom du prof dans le planning donne le même identifiant `mora-frederic` : c'est ce qui relie le prof à ses séances. La séance retenue est celle de ce prof qui a lieu **entre 15 min avant le début et la fin**.
4. **L'appli construit la liste d'appel.** Les groupes cités dans le titre (`BUT3-G3`, ou plusieurs pour un TD ou un CM) donnent les étudiants, lus dans les fiches d'appel Excel par le module `etudiants`, avec leur photo.
5. **Le prof marque les absents et les retards.** Chaque tap appelle la Server Action `enregistrerAppelAction`. Le serveur revérifie tout (droit du prof, verrouillage, étudiants bien dans la liste) puis enregistre **uniquement les absents et les retards**.

S'il n'y a pas de cours en ce moment, l'accueil affiche le **prochain cours** et les **appels oubliés** du jour (après 23:59, un appel non fait est validé automatiquement « tous présents »).

### D'où viennent les données

| Donnée | Source | Lue par |
|---|---|---|
| Séances (matière, type, prof, groupes, salle, horaires) | Plannings ICS du dépôt GitHub [frederic-mora/edt-ics](https://github.com/frederic-mora/edt-ics/tree/main/ics), relus toutes les 15 min | `server/planning.ts` |
| Profs (nom, prénom, e-mail) | `data/ListeEnseignants.csv` | `server/enseignants.ts` |
| Étudiants et groupes | `data/Fiche Appel - … MMI1/2/3 ….xlsx` | `server/etudiants.ts` |
| Photos des étudiants | `data/trombinoscopes/MMI1…3/NOM Prénom.jpg` | `server/etudiants.ts` |
| **Absences et retards** | **produits par l'appli** : base MySQL | `server/absences.ts` |

Les quatre premières lignes sont des **données de référence** : l'appli les lit, ne les modifie jamais et ne les recopie pas. MySQL contient les appels/absences produits par l'appli et les empreintes nécessaires à l'authentification ; les données personnelles des étudiants ne sont pas utilisées pour se connecter.

## 4. Les modules du serveur

Tout le code serveur tient dans `server/`, un fichier par rôle :

| Fichier | Rôle | Fonctions principales |
|---|---|---|
| `enseignants.ts` | Lit la liste des profs et calcule leur identifiant à partir du nom | `idEnseignant()`, `getEnseignants()` |
| `connexion.ts` | Demande et valide les liens magiques ; lit le cookie de l'appareil | `enseignantConnecte()`, `demanderLienConnexion()` |
| `courriels.ts` | Envoie les e-mails de connexion par SMTP (Mailpit en local) | `envoyerLienConnexion()` |
| `heure.ts` | **Quelle heure est-il ?** L'instant courant et les comparaisons de temps | `maintenant()`, `estEnCours()`, `estVerrouille()`, `dateIcsVersIso()` |
| `planning.ts` | **Quel cours, quels groupes, quels étudiants ?** Lit le planning et croise prof + heure | `seanceEnCours(prof, heure)`, `listeAppel(seance)`, `seancesDuJour()` |
| `etudiants.ts` | Lit les fiches d'appel et les photos | `etudiantsDesGroupes()`, `photos()` |
| `absences.ts` | Enregistre l'appel (absents et retards seulement) et applique les règles | `validerAppel()`, `peutFaireAppel()`, `seancesNonSaisies()` |
| `ecrans.ts` | Assemble les modules pour chaque page | `donneesEcranAppel()`, `donneesMesCours()`, `donneesRecap()` |
| `actions.ts` | Server Action appelée par le navigateur (pas d'API) | `enregistrerAppelAction()` |

Le sens des dépendances est toujours le même : `enseignants` et `heure` ne dépendent de rien, `planning` les utilise, `absences` utilise `planning`, et `ecrans` et `actions` assemblent le tout.

Les types partagés (`Enseignant`, `Etudiant`, `Seance`, `Appel`…) sont tous dans `types.ts`.

## 5. La base de données : appels, absences et authentification

Schéma complet : **[`schema.sql`](schema.sql)**. Tout l'accès à la base est dans `server/absences.ts` (pilote `mysql2`, requêtes paramétrées, une transaction par enregistrement).

### Le principe

> **Pas de ligne = présent.**
> On n'enregistre jamais un étudiant présent. Une classe de 25 avec 2 absents et 1 retard = **1 appel + 3 lignes**, pas 25.

Les étudiants, les profs et les séances **ne sont pas stockés** en base : ils viennent toujours du planning et des fichiers. La base ne contient que ce que l'appli produit.

### Les tables métier d'appel

```mermaid
erDiagram
    APPEL ||--o{ ABSENCE : "contient (absents et retards seulement)"
    APPEL ||--o{ ABSENCE_HISTORIQUE : "trace chaque changement"

    APPEL {
        int id PK
        string seance_uid UK "UID de la séance dans l'ICS"
        string enseignant_id "mora-frederic"
        string matiere "copie : R5.DWeb-DI.05"
        string groupes "copie : BUT3-G3"
        string salle "copie : salle du cours"
        datetime debut "UTC"
        int nb_etudiants "taille de la liste"
        datetime valide_le
        datetime modifie_le
    }
    ABSENCE {
        int id PK
        int appel_id FK
        string etudiant_id "but3-g3-dupont-jean"
        string etudiant_nom "copie"
        string groupe "copie"
        datetime date_cours "copie de appel.debut"
        string matiere "copie de appel.matiere"
        string salle "copie de appel.salle"
        enum type "absent ou retard"
        bool justifiee "scolarité"
    }
    ABSENCE_HISTORIQUE {
        int id PK
        int appel_id FK
        string etudiant_id
        enum avant "present, absent, retard"
        enum apres "present, absent, retard"
        string enseignant_id
        string motif
        datetime le
    }
```

| Table | Une ligne = | Pourquoi |
|---|---|---|
| `appel` | une séance dont l'appel a été fait | Sans elle, impossible de distinguer « tout le monde était là » de « l'appel n'a pas été fait ». Elle permet aussi de lister les appels oubliés. |
| `absence` | un étudiant **absent** ou **en retard** dans un appel | Le cœur de la base. `type` ne peut valoir que `absent` ou `retard`. |
| `absence_historique` | un changement de statut | Traçabilité (RGPD, contestations) : qui a changé quoi, quand, et pourquoi. |

L'authentification ajoute `lien_connexion` (hash du jeton à usage unique), `appareil` (hash du cookie reconnu) et `limite_connexion` (compteurs associés à des clés hashées). Aucun jeton, e-mail ou adresse IP n'est stocké en clair dans ces tables.

### Exemple

TD R5.DWeb-DI.05, BUT3-G3, 14 étudiants : Jean Dupont absent, Léa Martin en retard.

```
appel     : id=1  seance_uid=_64rm…  enseignant_id=mora-frederic  matiere=R5.DWeb-DI.05  groupes=BUT3-G3  salle=SALLE 105  nb_etudiants=14
absence   : appel_id=1  etudiant_id=but3-g3-dupont-jean  date_cours=2026-11-17 09:00  matiere=R5.DWeb-DI.05  salle=SALLE 105  type=absent
absence   : appel_id=1  etudiant_id=but3-g3-martin-lea   date_cours=2026-11-17 09:00  matiere=R5.DWeb-DI.05  salle=SALLE 105  type=retard
```

→ 12 présents, **aucune ligne** pour eux. Si Léa est finalement remise présente, sa ligne d'`absence` est **supprimée** et l'historique garde `retard → present`.

### Choix de conception

1. **Pas de ligne = présent** : la base reste petite et une contrainte `UNIQUE (appel_id, etudiant_id)` empêche les doublons.
2. **Une ligne `appel` par séance** (`UNIQUE (seance_uid)`), même si tout le monde est présent.
3. **Enregistrer = remplacer** (opération idempotente) : renvoyer deux fois le même appel ne crée rien en double.
4. **Copies figées** (matière, groupes, nom de l'étudiant) : l'export pour la scolarité reste juste même si le planning ou les fiches changent ensuite.
5. **Dates en UTC**, converties en heure de Paris à l'affichage seulement.

## 6. Règles métier

- **Cours proposé** : celui du prof connecté, de **15 min avant le début** jusqu'à la fin.
- **Liste d'appel** : étudiants de tous les groupes cités dans le titre de la séance, triés par nom.
- **Séances concernées** : CM, TD et TP non annulés, avec au moins un groupe (pas l'autonomie, ni les événements).
- **Modification** : libre jusqu'à **23:59 le jour du cours**, puis l'appel est verrouillé et un **motif** est obligatoire.
- **Validation automatique** : un appel non fait à 23:59 le jour du cours est considéré « tous présents » ; le corriger ensuite demande un motif.
- **Remplacement** : un prof peut faire l'appel d'une séance qui n'est pas la sienne **seulement pendant qu'elle a lieu** ; l'appel est enregistré à son nom.
- **Justification** : réservée à la scolarité, jamais à l'enseignant.

Les délais (15 min, 14 jours de rappel) sont des constantes de `server/heure.ts`. Détail complet : `.agents/rules/02-domaine.md`.

## 7. Écrans et routes

| Route | Écran |
|---|---|
| `/` | Redirige vers `/dashboard` |
| `/connexion` | Demande d'un lien magique |
| `/connexion/validation` | Confirmation d'un lien magique |
| `/dashboard` | Appel du cours en cours ; sinon prochain cours et appels oubliés |
| `/dashboard/appel/{seanceId}` | Saisie d'un appel (prérempli s'il existe déjà), avec la photo des étudiants |
| `/dashboard/appel/{seanceId}/confirmation` | Récapitulatif : présents, absents, retards |
| `/dashboard/cours?jour=AAAA-MM-JJ&q=` | Mes cours d'un jour, appels oubliés, recherche de remplacement |

Pas d'API : l'enregistrement passe par la Server Action `enregistrerAppelAction(seanceId, marques, motif)`, avec par exemple :

```json
{ "but3-g3-dupont-jean": "absent", "but3-g3-martin-lea": "retard" }
```

## 8. Structure du projet

Next.js 16 (App Router), **sans dossier `src/`**. Le rôle de chaque fichier et le chemin d'une action de bout en bout sont expliqués dans **[STRUCTURE.md](STRUCTURE.md)** ; règles détaillées dans `.agents/rules/01-structure.md`.

```
.
├── app/             # pages : /connexion, /dashboard (appel, cours)
├── components/      # ui/ (génériques), layout/, appel/, cours/, seances/, connexion/
├── server/          # les 7 modules décrits plus haut
├── types.ts         # types du domaine
├── lib/             # utilitaires purs (cn, formatage des dates et libellés)
├── data/            # fiches d'appel, ListeEnseignants.csv, trombinoscopes/ (dépôt privé)
├── compose.yaml     # MySQL, phpMyAdmin et Mailpit locaux (docker compose up -d)
└── schema.sql       # base MySQL
```

## 9. Installation

Stack : **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + Lucide (icônes) + MySQL 8 (`mysql2`) + Nodemailer**.

```bash
npm install
docker compose up -d   # MySQL 8, phpMyAdmin et Mailpit
npm run dev            # http://localhost:3000
```

Mailpit reçoit les e-mails sans les transmettre sur Internet : la boîte de réception locale est sur http://localhost:8025 et le SMTP écoute sur `127.0.0.1:1025`.

phpMyAdmin permet de consulter la base sur http://localhost:8080 : il est connecté automatiquement avec l'utilisateur de l'application, sur la base `presences` uniquement. Il sert à **regarder et vérifier les données**. La structure des tables vient de `schema.sql` : on ne la modifie jamais depuis phpMyAdmin, toute évolution passe par une migration dans `migrations/`. phpMyAdmin n'écoute que sur la machine locale, car la base contient des données personnelles d'étudiants.

`schema.sql` n'est exécuté qu'au **premier** démarrage de MySQL (volume vide). Si votre base existait déjà, appliquez une fois chaque migration qu'elle n'a pas encore reçue, dans l'ordre :

| Migration | Contenu |
|---|---|
| `001-authentification.sql` | tables `lien_connexion`, `appareil`, `limite_connexion` |
| `002-cours-dans-absence.sql` | salle dans `appel` ; date, matière et salle du cours dans `absence` |

```bash
# macOS / Linux
docker compose exec -T mysql mysql -u root -ppresences-root presences < migrations/002-cours-dans-absence.sql
```

```powershell
# Windows
Get-Content .\migrations\002-cours-dans-absence.sql -Raw | docker compose exec -T mysql mysql -u root -ppresences-root presences
```

Une migration déjà appliquée échoue si on la relance (« already exists » ou « Duplicate column ») : ce n'est pas grave, rien n'est modifié.

Variables (`.env.local`, jamais commité) :

| Variable | Rôle | Défaut |
|---|---|---|
| `DATABASE_URL` | **Obligatoire.** Connexion MySQL ; avec `compose.yaml` : `mysql://presences:presences@localhost:3306/presences` | — |
| `DEMO_MAINTENANT` | Simuler un autre instant (ISO 8601) | heure réelle |
| `PLANNING_ICS_URL` | Dossier contenant `mmi1.ics`, `mmi2.ics`, `mmi3.ics` | dépôt GitHub de F. Mora |
| `APP_BASE_URL` | Origine utilisée dans les liens magiques | `http://localhost:3000` en développement |
| `SMTP_HOST`, `SMTP_PORT` | Serveur et port SMTP | `127.0.0.1`, `1025` en développement |
| `SMTP_SECURE` | TLS direct (`true`/`false`) | `false` |
| `SMTP_FROM` | Adresse d'expéditeur | `Présences <no-reply@presences.test>` en développement |
| `SMTP_USER`, `SMTP_PASSWORD` | Authentification SMTP si nécessaire ; à renseigner ensemble | non définis |

Exemple : `DEMO_MAINTENANT=2026-11-17T09:30:00Z npm run dev` affiche le TD R5.DWeb-DI.05 du BUT3-G3.

Vérifications avant de rendre :

```bash
npm run lint
npm run build
bash .agents/skills/mobile-first-tailwind/scripts/check.sh
```

## 10. Identification sans mot de passe

1. Le prof saisit son e-mail, qui doit figurer dans `ListeEnseignants.csv`.
2. Le serveur renvoie la même confirmation que l'adresse existe ou non et limite les demandes à 5 par heure et par e-mail, et 20 par heure et par IP.
3. En développement local, le message arrive dans Mailpit. Le lien est à usage unique, expire après 15 minutes et seul son hash SHA-256 est stocké.
4. Après confirmation, un cookie `HttpOnly`, `SameSite=Lax` et `Secure` en production reconnaît l'appareil pendant 30 jours. Seul le hash de son jeton est stocké ; la déconnexion révoque l'appareil.
5. `enseignantConnecte()` vérifie le cookie au lieu de `DEMO_ENSEIGNANT`.

Mailpit est réservé au développement local : aucun message n'est envoyé à un vrai destinataire. Le SMTP et l'expéditeur de production restent à valider avec l'Université. Détail : `.agents/rules/05-securite-rgpd.md`.

## 11. Charte graphique

| Élément | Valeur |
|---|---|
| Couleur principale (bordeaux) | `#7A2E3A` (survol `#5E2230`) |
| Bordeaux foncé (carte du cours) | `#4A1F27` |
| Fond / surface | `#F4F2EE` / `#FFFFFF` |
| Texte | `#23262B` · secondaire `#5E636B` |
| Absent | `#A4553D` (fond de ligne `#F6E7E1`) |
| Retard | `#7D611C` (fond de ligne `#F4ECD6`) |
| Police | Inter |
| Zones tactiles | 44 px minimum |

Ces valeurs sont des tokens de `app/globals.css` ; aucune valeur arbitraire dans les classes Tailwind.

## 12. Feuille de route et questions ouvertes

1. **Administration** : justifications, export CSV pour la scolarité et révocation des appareils par un admin.
2. **PWA et hors-ligne** : manifest, service worker, file d'envoi si le réseau coupe en salle.
3. **Tests réels** avec quelques enseignants et vacataires, mesure du temps de saisie.

À clarifier avec l'encadrant ou l'administration : qui utilise les absences ensuite et sous quel format, délai de modification libre, durée de conservation (RGPD), hébergement et envoi d'e-mails, appel complet ou non pour les CM.
