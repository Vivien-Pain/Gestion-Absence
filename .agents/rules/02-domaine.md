# 02 — Domaine métier

## Vocabulaire (à utiliser partout : code, interface, base, commits)

| Terme | Définition | Nom dans le code |
|---|---|---|
| **Étudiant** | Personne inscrite, appartient à plusieurs groupes (promo, TD, TP) | `Etudiant` / `etudiant` |
| **Enseignant** | Personne qui fait cours : titulaire **ou vacataire** | `Enseignant` / `enseignant` |
| **Matière** | Ressource ou module, ex. `R3.01 Développement web` (code + libellé) | `Matiere` / `matiere` |
| **Promo** | Une année du BUT : `BUT1`, `BUT2`, `BUT3` | `annee` (1, 2, 3) |
| **Groupe** | Groupe de TP d'une promo, nommé comme dans le planning : `BUT2-G3` | `Groupe` / `groupe` |
| **TD** | Réunion de deux groupes (TD1 = G1 + G2) | `Groupe.td` |
| **Séance** (le « cours ») | Un créneau du planning : matière, enseignant, groupes, salle, début, fin | `Seance` / `seance` |
| **Appel** | Le fait d'avoir fait l'appel pour une séance (un seul par séance) | `Appel` / `appel` |
| **Absence** | Un étudiant absent à une séance | type `absent` |
| **Retard** | Un étudiant arrivé en retard à une séance | type `retard` |
| **Présent** | Statut par défaut : **pas d'enregistrement** | `present` |
| **Justification** | Absence ou retard justifié, géré par la scolarité | `justifiee` |

- Dans l'interface, on dit « cours » ; dans le code et la base, on dit **séance**.
- Ne jamais utiliser `Intervenant` : le terme est **enseignant**.
- Pas d'anglais pour les entités métier (`Student`, `Teacher`, `Course`…) : le domaine est en français.

## Organisation des groupes

Source de vérité : les plannings ICS du dépôt GitHub de F. Mora et les fiches d'appel de `data/`.

| Promo | Groupes | TD1 | TD2 |
|---|---|---|---|
| BUT1 | G1, G2, G3, G4 | G1 + G2 | G3 + G4 |
| BUT2 | G1, G2, G3 | G1 + G2 | G3 |
| BUT3 | G1, G2, G3 | G1 + G2 | G3 |

- Le nombre de groupes **change selon l'année** : ne jamais le coder en dur, le lire dans les données.
- Un étudiant appartient à **un seul groupe** (son TD et sa promo s'en déduisent).
- Identifiant d'un groupe = libellé du planning : `BUT2-G3`. Affichage : « BUT2 · G3 », ou « BUT1 · toute la promo » quand la séance réunit tous les groupes.
- La **liste d'appel** d'une séance = les étudiants de **tous les groupes cités dans son titre** : un CM cite tous les groupes, un TD en cite deux (ou un), un TP en cite un.
- Certains titres BUT2 précisent une option (`JS`, `CSS`) : elle est affichée, mais la liste d'appel reste celle des groupes (on ne sait pas encore qui suit quelle option).
- Changement de groupe en cours d'année : on met à jour l'étudiant ; ses absences passées restent rattachées aux appels déjà faits.

## Entités et relations

```
Matiere 1 ──── n Seance n ──── 1 Enseignant
                 │  n
                 │
                 n
               Groupe n ──── n Etudiant
Seance 1 ──── 0..1 Appel 1 ──── n Absence n ──── 1 Etudiant
```

- Une **séance** a une matière (son code : `R5.DWeb-DI.05`, `SAÉ 5.Crea.01`), un type (`cm`, `td`, `tp`, `autonomie`, `autre`), un ou plusieurs enseignants prévus (peut être inconnu si le planning n'est pas reconnu) et un ou plusieurs groupes.
- La **liste d'appel** d'une séance = étudiants **actifs** de tous ses groupes, sans doublon, triés par nom puis prénom.
- Seules les séances **CM, TD et TP** avec au moins un groupe et non annulées donnent lieu à un appel (`appelable`). Les séances « Autonomie » et les événements (rentrée, forum…) n'en ont pas.
- Les titres marqués `[ANNULÉ]` sont des séances annulées ; `[EVAL]` signale une évaluation.
- Un **appel** appartient à une séance et à l'enseignant qui l'a fait (qui peut être un remplaçant).
- Une **absence** relie un appel et un étudiant, avec un type `absent` ou `retard`. Un étudiant a au plus une absence par appel.

## Règles métier

### Saisie
1. Le cours proposé à l'ouverture est la séance de l'enseignant connecté qui a lieu maintenant, de **15 min avant le début** jusqu'à la fin.
2. Tous les étudiants sont **présents par défaut**. On n'enregistre que les absents et les retards.
3. Un étudiant est soit présent, soit absent, soit en retard — jamais deux à la fois.
4. Valider un appel **remplace** l'état précédent (opération idempotente) : valider deux fois ne crée aucun doublon.
5. Valider un appel où tout le monde est présent crée quand même l'**appel** (sans absence) : c'est ce qui distingue « tous présents » de « appel non fait » pendant la journée du cours.
5 bis. **Validation automatique** : une séance appelable dont l'appel n'a pas été fait à 23:59 le jour du cours est considérée « tous présents » (état `saisi`, `estAutoValide()` dans `server/absences.ts`). Rien n'est écrit en base ; l'appel n'est créé que si un enseignant le corrige ensuite, avec un motif. Les « appels non faits » rappelés ne concernent donc que les séances terminées du jour.

### Modification
6. Jusqu'à **23:59 le jour de la séance** : modification libre.
7. Après : l'appel est **verrouillé** (qu'il ait été fait ou validé automatiquement) ; une modification exige un **motif**.
8. Chaque changement (présent → absent, absent → retard…) est enregistré dans l'**historique** : qui, quand, avant, après, motif.
9. Un enseignant modifie uniquement les séances qu'il anime **ou** dont il a fait l'appel.

### Remplacement
10. Un enseignant peut faire l'appel d'une séance qui n'est pas la sienne **uniquement si elle a lieu maintenant**. L'appel est enregistré à son nom.

### Justification
11. Seule la **scolarité (admin)** peut marquer une absence ou un retard comme justifié. L'enseignant ne voit ni ne modifie ce champ.

### Séances
12. Une séance disparue du planning est marquée **annulée**, jamais supprimée (on garde les appels déjà faits).
13. Une séance annulée n'apparaît plus dans « Mes cours » et ne peut plus recevoir d'appel.

Les délais (15 min, 23:59, rappel des appels non faits sur 14 jours) sont des constantes de `server/heure.ts`, jamais écrites en dur ailleurs.
