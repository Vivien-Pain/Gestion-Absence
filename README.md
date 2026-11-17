# Présences — saisie des absences en moins de 30 secondes

Application web (mobile et ordinateur) qui permet aux enseignants et aux vacataires de faire l'appel le plus vite possible, sans identifiant ni mot de passe, à partir du planning existant.

---

## Sommaire

1. [Le problème](#1-le-problème)
2. [La solution](#2-la-solution)
3. [Parcours utilisateur](#3-parcours-utilisateur)
4. [Écrans](#4-écrans)
5. [Identification sans mot de passe](#5-identification-sans-mot-de-passe)
6. [Sources de données](#6-sources-de-données)
7. [Architecture technique](#7-architecture-technique)
8. [Structure du projet](#8-structure-du-projet)
9. [Base de données](#9-base-de-données)
10. [Règles métier](#10-règles-métier)
11. [Routes et API](#11-routes-et-api)
12. [Points techniques sensibles](#12-points-techniques-sensibles)
13. [Charte graphique](#13-charte-graphique)
14. [Installation](#14-installation)
15. [Feuille de route](#15-feuille-de-route)
16. [Questions ouvertes](#16-questions-ouvertes)

---

## 1. Le problème

| Utilisateur | Situation actuelle |
|---|---|
| **Vacataires** | N'utilisent pas l'outil de l'université (pas de compte, outil jugé pénible). Les absences ne sont pas saisies. |
| **Enseignants** | Trop de tâches, saisie longue et ennuyeuse. Ils veulent **30 secondes maximum**. |

**Objectif :** que la saisie demande le moins d'actions possible, sur téléphone comme sur ordinateur.

## 2. La solution

L'idée centrale : **le planning fait le travail à la place de l'enseignant.**

- L'application lit le planning (URL iCal/ICS) : elle sait quel cours a lieu, pour quel groupe, dans quelle salle et avec quel intervenant.
- À l'ouverture, l'enseignant arrive **directement sur son cours en cours**, avec la liste du groupe.
- **Tous les étudiants sont présents par défaut.** On ne touche que les absents et les retards.
- Chaque étudiant a deux boutons : **Absent** et **Retard**. Un tap suffit ; chaque changement est enregistré immédiatement, et retoucher le bouton actif remet l'étudiant présent.
- Une confirmation indique à l'enseignant que le statut de l'étudiant a été mis à jour. Si tout le monde est présent, un bouton permet de confirmer l'appel.

Résultat : une saisie typique, c'est 3 à 5 taps, soit moins de 15 secondes.

## 3. Parcours utilisateur

```
Première fois :  e-mail → lien reçu → clic → appareil reconnu (une seule fois)

Chaque cours :   ouvrir l'appli → cours déjà sélectionné → Absent / Retard → mise à jour immédiate
```

Cas particuliers prévus :

- **Pas le bon cours** (changement de dernière minute) → liste des cours du jour.
- **Remplacement d'un collègue** → recherche par groupe ou salle parmi les cours en cours.
- **Appel oublié** → les cours passés non saisis sont signalés et rouverts en un clic.
- **Correction** → l'appel se rouvre sur le même écran, prérempli.

## 4. Écrans

Les maquettes sont sur le canvas **« Appli absences – maquettes »**.

| # | Écran | Mobile | Ordinateur |
|---|---|---|---|
| 1 | Première ouverture (lien par e-mail) | ✔ | ✔ |
| 2 | Saisie de l'appel | ✔ | ✔ |
| 3 | Choix d'un autre cours / mes cours (avec navigation par jour) | ✔ | ✔ |
| 4 | Appel enregistré (récapitulatif, modifier, prochain cours) | ✔ | ✔ |

À venir : écran d'administration (correspondances planning, intervenants, appareils, export).

## 5. Identification sans mot de passe

Contrainte du projet : **pas d'authentification classique, mais on doit savoir qui est qui.**

### Fonctionnement : lien magique + appareil reconnu

1. L'intervenant saisit son e-mail (il doit figurer dans la liste des intervenants).
2. Le serveur génère un **jeton aléatoire** (32 octets), en stocke le **hash SHA-256** dans `lien_connexion` avec une expiration courte (15 min) et envoie le lien par e-mail.
3. Au clic, le jeton est vérifié (existe, non expiré, non utilisé) puis marqué comme utilisé.
4. Un second jeton, longue durée, est créé pour **l'appareil** (`appareil`) et déposé dans un **cookie `HttpOnly`, `Secure`, `SameSite=Lax`**.
5. Ensuite, chaque requête est identifiée par ce cookie. Plus rien à taper.

### Pourquoi ce choix

- **Vacataires** : ils n'ont pas de compte universitaire, mais ils ont un e-mail.
- **Pas de mot de passe** à retenir, à réinitialiser ou à voler.
- **Les jetons ne sont jamais stockés en clair** : une fuite de la base ne permet pas de se connecter.

### Ce qu'on évite

- Un lien secret permanent dans l'URL (`/prof/abc123`) : il finit dans l'historique, les captures d'écran et les mails transférés.
- Un QR code seul dans la salle : il identifie un lieu, pas une personne.

### Sécurité complémentaire

- Un administrateur peut **révoquer un appareil**.
- Limitation du nombre de demandes de lien par e-mail et par IP.
- Message identique que l'e-mail existe ou non (pas d'énumération des comptes).

## 6. Sources de données

| Donnée | Source | Fréquence |
|---|---|---|
| Séances (matière, début, fin, salle, intervenant, groupes) | URL du planning au format **ICS** | Synchronisation toutes les 15 à 30 min |
| Intervenants (nom, prénom, e-mail, statut vacataire) | Fichier fourni par l'administration (CSV) | Import ponctuel |
| Étudiants et groupes (TP, TD, promo) | Fichier fourni par l'administration (CSV) | Import en début de semestre + mises à jour |

### Synchronisation du planning

- Chaque événement ICS a un **`UID`** unique : c'est la clé de synchronisation (`seance.uid_ics`).
- Nouvel UID → création. UID connu → mise à jour. UID disparu → `annulee = true` (**jamais de suppression**, pour ne pas perdre les absences déjà saisies).
- Les dates sont converties et stockées en **UTC**.
- Le nom de l'intervenant et des groupes dans l'ICS est rapproché grâce aux colonnes `alias_planning` (voir plus bas).

## 7. Architecture technique

Proposition (à valider) :

| Couche | Choix proposé | Raison |
|---|---|---|
| Back-end | **Symfony 7** + Doctrine | Robuste, sécurité intégrée, commandes console pour la synchro |
| Base de données | **MySQL 8** (InnoDB, utf8mb4) | Standard, contraintes d'unicité et clés étrangères |
| Front-end | Twig + Stimulus (ou Turbo) | Pages légères, rapides sur mobile |
| Style | Tailwind CSS, tokens dans le CSS global | Cohérence, responsive, pas de valeurs arbitraires |
| Mobile | **PWA** (manifest + service worker) | Raccourci sur l'écran d'accueil, fonctionnement hors-ligne |
| E-mails | Symfony Mailer | Envoi du lien magique |
| Tâches planifiées | Commande `app:sync-planning` lancée par cron | Synchronisation ICS |

Alternative possible : Next.js + Prisma + MySQL. Le schéma de base de données reste le même.

```
Navigateur / PWA ──HTTPS──▶ Symfony ──▶ MySQL
                               ▲
          cron ──▶ app:sync-planning ──▶ URL ICS du planning
```

## 8. Structure du projet

Structure proposée (Symfony) :

```
presences/
├── assets/
│   ├── controllers/          # Stimulus : saisie, recherche, file hors-ligne
│   ├── styles/app.css        # tokens Tailwind (couleurs, typo, espacements)
│   └── sw.js                 # service worker (PWA)
├── config/
├── migrations/
├── public/
│   └── manifest.webmanifest
├── src/
│   ├── Command/
│   │   ├── SyncPlanningCommand.php     # lit l'ICS, met à jour les séances
│   │   ├── ImportEtudiantsCommand.php  # import CSV étudiants / groupes
│   │   └── ImportIntervenantsCommand.php
│   ├── Controller/
│   │   ├── ConnexionController.php     # demande de lien, vérification
│   │   ├── AppelController.php         # cours en cours, saisie, validation
│   │   ├── CoursController.php         # mes cours, historique
│   │   └── Admin/                      # correspondances, appareils, export
│   ├── Entity/                         # Intervenant, Groupe, Etudiant, Seance, Appel, Absence…
│   ├── Repository/
│   ├── Security/
│   │   └── AppareilAuthenticator.php   # authentifie via le cookie appareil
│   └── Service/
│       ├── IcsParser.php
│       ├── LienMagique.php
│       └── AppelService.php            # règles de modification, historique
├── templates/
│   ├── connexion/
│   ├── appel/
│   ├── cours/
│   └── admin/
├── tests/
├── schema.sql                          # schéma de référence
└── README.md
```

## 9. Base de données

Le schéma complet (MySQL) est dans **`schema.sql`**, avec les requêtes principales en commentaires.

### Diagramme

```mermaid
erDiagram
    INTERVENANT ||--o{ LIEN_CONNEXION : demande
    INTERVENANT ||--o{ APPAREIL : possede
    INTERVENANT ||--o{ SEANCE : anime
    INTERVENANT ||--o{ APPEL : realise
    GROUPE ||--o{ ETUDIANT_GROUPE : contient
    ETUDIANT ||--o{ ETUDIANT_GROUPE : appartient
    SEANCE ||--o{ SEANCE_GROUPE : concerne
    GROUPE ||--o{ SEANCE_GROUPE : suit
    SEANCE ||--o| APPEL : "a un"
    APPEL ||--o{ ABSENCE : contient
    ETUDIANT ||--o{ ABSENCE : concerne
    APPEL ||--o{ ABSENCE_HISTORIQUE : trace
```

### Tables

| Table | Rôle |
|---|---|
| `intervenant` | Enseignants et vacataires (e-mail unique, `alias_planning`, `est_vacataire`, `est_admin`) |
| `groupe` | Promo, TD, TP (`code`, `type`, `alias_planning`) |
| `etudiant` | Étudiants (`numero_etudiant` unique) |
| `etudiant_groupe` | Un étudiant appartient à plusieurs groupes (promo + TD + TP) |
| `lien_connexion` | Liens magiques : hash du jeton, expiration, date d'utilisation |
| `appareil` | Appareils reconnus : hash du jeton, dernier usage, révocation |
| `seance` | Séances issues de l'ICS (`uid_ics` unique, dates en UTC, `annulee`) |
| `seance_groupe` | Une séance peut concerner plusieurs groupes (CM) |
| `appel` | « L'appel a été fait » pour une séance (une seule ligne par séance) |
| `absence` | Uniquement les absents et retards d'un appel |
| `absence_historique` | Journal de toutes les modifications (qui, quand, avant/après, motif) |

### Choix de conception importants

1. **Table `appel` séparée.** Sans elle, impossible de distinguer « tout le monde était présent » de « l'appel n'a pas été fait ». Elle permet aussi de lister les cours non saisis.
2. **Pas de ligne = présent.** On ne stocke que les absences et retards. La contrainte `UNIQUE (appel_id, etudiant_id)` empêche les doublons.
3. **Valider et modifier = la même opération** (upsert). Valider deux fois ne crée rien en double.
4. **`uid_ics` comme clé de synchro**, et marquage `annulee` au lieu de supprimer.
5. **`alias_planning`** pour faire correspondre les libellés du planning (« DUPONT J. », « TP2 ») aux données.
6. **Jetons hachés** (SHA-256), jamais en clair.
7. **Dates en UTC**, converties en heure de Paris à l'affichage.
8. **Historique complet** pour la traçabilité (RGPD, contestations).

### Requêtes clés

```sql
-- Cours en cours d'un intervenant (15 min de marge avant le début)
SELECT s.* FROM seance s
WHERE s.intervenant_id = :prof AND s.annulee = FALSE
  AND UTC_TIMESTAMP() BETWEEN s.debut - INTERVAL 15 MINUTE AND s.fin
ORDER BY s.debut LIMIT 1;

-- Valider / modifier un appel
INSERT INTO appel (seance_id, intervenant_id) VALUES (:seance, :prof)
  ON DUPLICATE KEY UPDATE modifie_le = UTC_TIMESTAMP(), id = LAST_INSERT_ID(id);

INSERT INTO absence (appel_id, etudiant_id, type) VALUES (:appel, :etu, :type)
  ON DUPLICATE KEY UPDATE type = VALUES(type);

DELETE FROM absence WHERE appel_id = :appel AND etudiant_id = :etu;  -- remettre présent

-- Cours passés non saisis
SELECT s.* FROM seance s
LEFT JOIN appel ap ON ap.seance_id = s.id
WHERE s.intervenant_id = :prof AND s.annulee = FALSE
  AND s.fin < UTC_TIMESTAMP() AND ap.id IS NULL
ORDER BY s.debut DESC;
```

## 10. Règles métier

### Saisie

- Le cours proposé est celui de l'intervenant connecté entre **début − 15 min** et **fin**.
- La liste est celle de tous les groupes de la séance, étudiants actifs uniquement, triée par nom.
- Tous présents par défaut ; deux états possibles en plus : **absent**, **retard**.

### Modification d'un appel passé

| Période | Règle |
|---|---|
| Jusqu'à 23:59 le jour du cours | Modification libre |
| Après | Appel verrouillé (`verrouille_le`) : modification possible avec **motif obligatoire** |
| Toujours | Chaque changement est enregistré dans `absence_historique` |

- Un intervenant ne modifie que les séances qu'il anime **ou** dont il a fait l'appel (remplacement).
- Les **justificatifs** (`absence.justifiee`) sont gérés par la scolarité, pas par l'enseignant.
- Ces délais sont des propositions, à valider avec l'encadrant.

### Remplacement

- Un intervenant peut faire l'appel d'une séance qui n'est pas la sienne, **uniquement si elle a lieu maintenant**.
- L'appel est alors enregistré à son nom (`appel.intervenant_id`).

## 11. Routes et API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/connexion` | Formulaire e-mail |
| POST | `/connexion` | Envoi du lien magique |
| GET | `/connexion/verifier/{jeton}` | Vérifie le lien, crée l'appareil, pose le cookie |
| GET | `/` | Redirige vers le cours en cours (ou « Mes cours ») |
| GET | `/seances/{id}/appel` | Écran de saisie, prérempli si l'appel existe |
| PUT | `/api/seances/{id}/appel` | Enregistre l'appel complet (idempotent) |
| GET | `/cours?jour=AAAA-MM-JJ` | Mes cours d'un jour (statuts saisi / non saisi / à venir) |
| GET | `/cours/remplacement?q=` | Séances en cours par groupe ou salle |
| GET | `/api/seances/{id}/etudiants/{id}/photo` | Photo d'un étudiant de la liste d'appel (enseignant de la séance uniquement) |
| GET | `/admin/...` | Correspondances, intervenants, appareils, export |

Exemple de corps pour `PUT /api/seances/{id}/appel` :

```json
{
  "absences": [
    { "etudiant_id": 4, "type": "absent" },
    { "etudiant_id": 8, "type": "retard" }
  ],
  "motif": null
}
```

L'appel envoyé remplace l'état précédent : le serveur calcule la différence, met à jour `absence` et écrit l'historique.

## 12. Points techniques sensibles

### Gestion des données

- **Correspondance planning ↔ données** : c'est le piège principal. Les libellés de l'ICS ne correspondent pas forcément aux listes (« TP2 » contre « BUT2-G1A », « DUPONT J. » contre « Jean Dupont »). Prévoir une page admin pour gérer les `alias_planning`, et lister les séances dont l'intervenant ou le groupe n'a pas été reconnu.
- **Planning qui change** : synchroniser régulièrement, ne jamais supprimer une séance qui a un appel.
- **Étudiant qui change de groupe** : les absences passées restent liées à l'appel, pas au groupe.
- **Fuseau horaire** : tout en UTC en base, attention au changement d'heure.

### Identifiants

- Jetons aléatoires cryptographiques (`random_bytes(32)`), hachés en base.
- Lien magique à usage unique, expiration courte.
- Cookie appareil `HttpOnly`, `Secure`, `SameSite=Lax`, révocable.
- Limitation des demandes de lien (anti-spam).

### Hors-ligne

- Le réseau en salle de TP peut être mauvais.
- La liste du cours est mise en cache par le service worker.
- Si l'envoi échoue, l'appel est stocké dans **IndexedDB** et renvoyé automatiquement au retour du réseau.
- L'API étant idempotente, un double envoi ne crée pas de doublon.

### RGPD

- Les absences sont des **données personnelles** d'étudiants.
- À définir avec l'université (et son DPO) : durée de conservation, personnes ayant accès, information des étudiants.
- L'historique permet de savoir qui a saisi ou modifié quoi.
- Ne collecter que le nécessaire (pas de géolocalisation). La photo du trombinoscope est affichée à l'appel, uniquement à l'enseignant de la séance, via une route protégée (voir `.agents/rules/05-securite-rgpd.md`).

### Performance

- Index sur `seance (intervenant_id, debut)` pour trouver le cours en cours instantanément.
- Pages légères : objectif d'affichage de la liste en moins d'une seconde sur mobile.

## 13. Charte graphique

| Élément | Valeur |
|---|---|
| Couleur principale (bordeaux) | `#7A2E3A` (survol `#5E2230`) |
| Bordeaux foncé (carte du cours) | `#4A1F27` |
| Fond | `#F4F2EE` |
| Surface | `#FFFFFF` |
| Texte | `#23262B` · secondaire `#5E636B` |
| Absent | `#A4553D` (fond de ligne `#F6E7E1`) |
| Retard | `#7D611C` (fond de ligne `#F4ECD6`) |
| Police | Inter |
| Zones tactiles | 44 px minimum |

Tons sourds, pas de couleurs néon. Ces valeurs sont à déclarer comme tokens dans le CSS global (Tailwind), sans valeurs arbitraires dans les classes.

> À surveiller : le terracotta « Absent » est proche du bordeaux principal. Si la confusion se confirme en test, passer « Absent » sur une teinte plus distincte.

## 14. Installation

Stack : **Next.js 16 (full stack) + TypeScript + Tailwind CSS v4**.

```bash
# 1. Dépendances
npm install

# 2. Données sources dans src/data/ (réelles, dépôt privé uniquement, voir règle 05) :
#    mmi1.ics, mmi2.ics, mmi3.ics
#    Fiche Appel - TD TP - MMI1 … .xlsx, MMI2 …, MMI3 …
#    ListeEnseignants.csv (NOM,Prénom,Email)
#    trombinoscopes/MMI1, MMI2, MMI3 : une photo « NOM Prénom.jpg » par étudiant

# 3. Lancer
npm run dev          # http://localhost:3000
```

Variables d'environnement facultatives (`.env.local`) :

| Variable | Rôle | Défaut |
|---|---|---|
| `DEMO_ENSEIGNANT` | Enseignant « connecté » tant que le lien magique n'existe pas (libellé du planning) | `MORA Frédéric` |
| `DEMO_MAINTENANT` | Simuler un autre instant (ISO 8601), pour tester un cours précis | heure réelle |

Exemple : `DEMO_MAINTENANT=2026-11-17T09:30:00Z npm run dev` affiche le TD R5.DWeb-DI.05 du BUT3-G3.

Les appels sont enregistrés dans `.data/appels.json` (provisoire, en attendant MySQL).

Vérifications avant de rendre :

```bash
npm run lint
npm run build
bash .agents/skills/mobile-first-tailwind/scripts/check.sh
```

## 15. Feuille de route

1. **Données** : schéma, imports CSV, synchronisation ICS, page de correspondances.
2. **Identification** : lien magique, appareil reconnu, révocation.
3. **Saisie** : cours en cours, liste, Absent / Retard, validation idempotente.
4. **Mes cours** : navigation par jour, cours non saisis, modification avec règles de verrouillage.
5. **PWA et hors-ligne** : manifest, service worker, file d'envoi.
6. **Administration** : intervenants, appareils, export CSV pour la scolarité.
7. **Tests et retours** : test réel avec quelques enseignants et vacataires, mesure du temps de saisie.

## 16. Questions ouvertes

À clarifier avec l'encadrant ou l'administration :

- Format exact de l'URL du planning et des fichiers intervenants / étudiants.
- Qui utilise les absences ensuite (scolarité ?) et sous quel format (export CSV, autre outil) ?
- Délai de modification libre et règles de verrouillage.
- Durée de conservation des données et validation RGPD.
- Hébergement (serveur de l'université ou autre) et envoi d'e-mails.
- Gestion des CM avec beaucoup d'étudiants (appel complet ou non ?).

