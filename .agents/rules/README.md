# Règles du projet Présences

Règles permanentes à respecter pour **tout** changement dans ce dépôt, en plus des skills de `.agents/skills/`.
Les skills expliquent *comment faire* une tâche ; les règles fixent *ce qui est autorisé*.

| Fichier | Contenu | À lire quand… |
|---|---|---|
| `01-structure.md` | Arborescence, où placer chaque fichier, découpage par domaine | on crée ou déplace un fichier |
| `02-domaine.md` | Entités métier (étudiants, enseignants, matières, groupes, cours, appels, absences, retards), vocabulaire, règles métier | on touche à la logique ou aux écrans métier |
| `03-donnees.md` | Base de données, synchronisation du planning, imports, dates | on touche aux données, à l'API ou au schéma |
| `04-developpement.md` | TypeScript, Next.js 16, composants serveur/client, nommage, qualité, git | toujours |
| `05-securite-rgpd.md` | Identification sans mot de passe, droits par rôle, données personnelles | on touche à la connexion, aux droits ou aux données des étudiants |

En cas de conflit : **sécurité et RGPD > domaine > données > structure > développement**.
Si une règle empêche vraiment d'avancer, le signaler à l'utilisateur au lieu de la contourner.
