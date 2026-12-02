# 05 — Sécurité et RGPD

## Identification sans mot de passe

> En local, les demandes de lien sont capturées par Mailpit. La configuration d'envoi et l'expéditeur de production restent à valider avec l'Université ; ne pas déployer avec Mailpit.

- Connexion par **lien magique** envoyé à l'e-mail de l'enseignant, puis **appareil reconnu** par cookie.
- Jetons générés avec un générateur **cryptographique** (32 octets minimum) ; seul leur **hash SHA-256** est stocké en base.
- Lien magique : **usage unique**, valable **15 minutes**.
- Cookie appareil : `HttpOnly`, `Secure`, `SameSite=Lax`, révocable par un admin.
- Réponse identique que l'e-mail existe ou non (aucune énumération des comptes).
- Les demandes sont limitées à 5 par heure et par e-mail, et à 20 par heure et par adresse IP.
- Interdit : identifiant ou jeton dans une URL permanente, mot de passe, connexion par simple QR code.

## Rôles et droits

| Rôle | Peut |
|---|---|
| **Enseignant** (titulaire ou vacataire) | Voir ses séances ; faire et modifier l'appel de ses séances ; faire l'appel d'une séance en cours qu'il remplace |
| **Admin / scolarité** | Tout ce qui précède ; gérer enseignants, étudiants, groupes, matières ; corriger les correspondances du planning ; justifier des absences ; révoquer des appareils ; exporter |

- **Chaque** route serveur vérifie l'identité **et** le droit sur la ressource demandée (ne jamais se fier à ce que l'interface masque).
- Un enseignant ne voit jamais les absences d'une séance qui ne le concerne pas.

## Données personnelles (RGPD)

- Les absences et retards sont des **données personnelles** d'étudiants.
- Ne collecter que le nécessaire : nom, prénom, numéro étudiant, groupes, absences, et la photo du trombinoscope (aide à reconnaître les étudiants pendant l'appel). Pas de géolocalisation.
- **Photos des étudiants** :
  - lues depuis `data/trombinoscopes/MMIn/` (jamais dans `public/`, aucune URL publique) ;
  - insérées dans la page d'appel sous forme de **miniatures** (96 px, data URI) uniquement après la vérification du droit de l'enseignant sur la séance ; seuls les étudiants de la liste sont concernés ;
  - le chemin du fichier ne quitte jamais le serveur ;
  - jamais dans un export, une capture ou des données de démonstration.
- Toute modification d'absence est **tracée** (`absence_historique`).
- Durée de conservation et accès à valider avec l'université ; ne rien coder qui conserve indéfiniment sans décision.
- **Jamais de vraies données d'étudiants** dans le dépôt, les tests, les captures ou les données de démonstration : uniquement des noms fictifs.
- Les fichiers de `data/` (fiches d'appel, liste des enseignants, trombinoscopes) sont **commités** pour que les deux membres de l'équipe travaillent sur les mêmes données. Conditions :
  - le dépôt GitHub reste **privé**, accès limité à l'équipe (et à l'encadrant si besoin) ; ne jamais le rendre public ni le forker en public ;
  - en fin de projet, supprimer ces données de l'historique (`git filter-repo --path data --path src/data --invert-paths`) ou supprimer le dépôt ;
  - pour une démo ou une capture, utiliser des noms fictifs.
- La base MySQL (y compris la base locale Docker) contient des données personnelles : jamais de dump commité ni partagé. `.env.local` (qui contient `DATABASE_URL`) n'est jamais commité.
- Les exports (CSV) sont réservés aux admins et ne contiennent que les colonnes nécessaires.

## Secrets

- Accès base (`DATABASE_URL`), configuration e-mail : uniquement dans `.env.local` (jamais commité).
- L'utilisateur MySQL de l'application n'a que les droits `SELECT`, `INSERT`, `UPDATE`, `DELETE` sur sa base (pas de `DROP`, pas d'`ALTER` : les migrations se lancent avec un autre compte).
- Requêtes SQL toujours paramétrées (protection contre l'injection SQL). Seule exception : l'URL **publique** du planning (dépôt GitHub de F. Mora), valeur par défaut dans `server/planning.ts`.
- Aucune clé ni URL privée écrite en dur dans le code.
