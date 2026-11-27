---
name: guide-skills
description: Point d'entrée des agents IA sur le projet Présences — indique quelles règles de .agents/rules et quels skills de .agents/skills charger selon la tâche, dans quel ordre, et comment en ajouter un. À lire au début de chaque tâche sur ce dépôt, avant d'écrire du code.
---

# Guide d'utilisation des skills

> Les **règles** (`.agents/rules/`) disent ce qui est autorisé et s'appliquent toujours. Les **skills** (`.agents/skills/`) disent comment faire une tâche précise. Les deux se cumulent.

Ce dépôt contient des skills dans `.agents/skills/`. Chaque skill est un dossier avec un `SKILL.md` (règles et méthode) et parfois des scripts.
**Un skill qui s'applique à la tâche doit être lu en entier avant d'écrire du code, puis suivi.** Les règles d'un skill priment sur les habitudes par défaut de l'agent.

## 1. Démarrer une tâche

1. Lire ce fichier.
2. Lire les règles permanentes : `.agents/rules/README.md`, puis les fichiers de règles concernés (au minimum `04-developpement.md` ; `02-domaine.md` dès que la tâche touche aux étudiants, enseignants, matières, groupes, séances, appels, absences ou retards).
3. Lire `README.md` (le projet, la base de données) si la tâche touche au fonctionnement de l'appli.
4. Repérer dans le tableau ci-dessous les skills qui s'appliquent, et les lire **tous** avant de commencer.
5. Annoncer en une ligne les règles et skills suivis (ex. : « Règles 02, 04 · Skill mobile-first-tailwind »).
6. Faire la tâche en respectant chaque règle et chaque skill.
7. Exécuter les vérifications demandées par les skills (section « Vérifier ») et corriger tant qu'elles échouent.

## 2. Quel skill pour quelle tâche

| Tâche | Skill(s) à lire |
|---|---|
| Créer ou modifier une page (`app/**`) | `mobile-first-tailwind` |
| Créer ou modifier un composant (`components/**`) | `mobile-first-tailwind` |
| Modifier les styles, couleurs, polices (`app/globals.css`) | `mobile-first-tailwind` |
| Toute classe Tailwind, même une seule | `mobile-first-tailwind` |
| Logique pure sans interface (`lib/**`, `server/**`, Server Actions, base de données MySQL) | aucun skill d'interface ; règles `02-domaine`, `03-donnees`, `05-securite-rgpd` |
| Ajouter ou modifier un skill | ce fichier, section 4 |

En cas de doute, lire le skill : c'est plus rapide que de corriger après coup.

## 3. Skills disponibles

| Skill | Rôle | Vérification |
|---|---|---|
| `mobile-first-tailwind` | Mobile first ; Tailwind limité aux tokens de `app/globals.css` (palette par défaut désactivée, aucune valeur arbitraire) ; réutilisation des composants `components/ui` ; accessibilité minimale | `bash .agents/skills/mobile-first-tailwind/scripts/check.sh` puis `npm run lint` |
| `guide-skills` | Ce guide : aiguillage vers les bons skills | — |

## 4. Ajouter un skill

1. Créer `.agents/skills/<nom-en-kebab-case>/SKILL.md`.
2. Commencer par l'en-tête :
   ```markdown
   ---
   name: <nom-en-kebab-case>
   description: <ce que couvre le skill et QUAND le lire, en une phrase>
   ---
   ```
   La `description` est ce qui permet à un agent de savoir s'il doit lire le skill : dire précisément quand il s'applique.
3. Écrire des règles **vérifiables** (interdits explicites, exemples de bon et de mauvais code), en français.
4. Si une règle peut être contrôlée automatiquement, ajouter un script dans `.agents/skills/<nom>/scripts/` et l'indiquer dans une section « Vérifier ».
5. Ajouter le skill dans les tableaux des sections 2 et 3 de ce fichier.

## 5. Règles générales pour l'agent

- Ne pas contourner une règle de skill, même « temporairement ». Si une règle bloque vraiment, le dire à l'utilisateur au lieu de la contourner.
- Ne pas installer de bibliothèque d'interface (shadcn, MUI, etc.) sans accord : les composants vivent dans `components/ui`. Les icônes viennent de `lucide-react`, la base de données est MySQL via `mysql2` (règles 03 et 04).
- Ne pas écrire de code partiel : rendre des fichiers complets et fonctionnels.
- Lancer `npm run lint` et `npm run build` avant de considérer une tâche terminée, quand c'est possible.
