# 02 — Domaine métier

## Vocabulaire (à utiliser partout : code, interface, base, commits)

| Terme | Définition | Nom dans le code |
|---|---|---|
| **Étudiant** | Personne inscrite, appartient à plusieurs groupes (promo, TD, TP) | `Etudiant` / `etudiant` |
| **Enseignant** | Personne qui fait cours : titulaire **ou vacataire** | `Enseignant` / `enseignant` |
| **Matière** | Ressource ou module, ex. `R3.01 Développement web` (code + libellé) | `Matiere` / `matiere` |
| **Promo** | Une année du BUT : `BUT1`, `BUT2`, `BUT3` | `Groupe` de type `promo` |
| **Groupe de TD** | 2 par promo : `TD1`, `TD2` | `Groupe` de type `td` |
| **Groupe de TP** | 4 par promo : `TP1` à `TP4` | `Groupe` de type `tp` |
| **Séance** (le « cours ») | Un créneau du planning : matière, enseignant, groupes, salle, début, fin | `Seance` / `seance` |
| **Appel** | Le fait d'avoir fait l'appel pour une séance (un seul par séance) | `Appel` / `appel` |
| **Absence** | Un étudiant absent à une séance | type `absent` |
| **Retard** | Un étudiant arrivé en retard à une séance | type `retard` |
| **Présent** | Statut par défaut : **pas d'enregistrement** | `present` |
| **Justification** | Absence ou retard justifié, géré par la scolarité | `justifiee` |

- Dans l'interface, on dit « cours » ; dans le code et la base, on dit **séance**.
- Les données de démo actuelles notent les groupes `TP2`, `TD1` sans l'année : à corriger en `BUT2-TP2`… quand elles sont modifiées.
- Le code de départ utilise `Intervenant` : le renommer en `Enseignant` lors de la prochaine modification du fichier concerné. Ne plus créer de nouveau code avec `Intervenant`.
- Pas d'anglais pour les entités métier (`Student`, `Teacher`, `Course`…) : le domaine est en français.

## Organisation des groupes

Les étudiants sont répartis par **année de BUT**, puis en **TD**, puis en **TP** :

```
BUT1 / BUT2 / BUT3            (promo : 3 au total)
├── TD1
│   ├── TP1
│   └── TP2
└── TD2
    ├── TP3
    └── TP4
```

- Chaque promo a **2 groupes de TD** et **4 groupes de TP** ; chaque TD contient **2 TP** (TD1 = TP1 + TP2, TD2 = TP3 + TP4).
- Soit **3 promos, 6 TD et 12 TP** au total.
- Un étudiant appartient à **exactement une promo, un TD et un TP**, cohérents entre eux (son TP est dans son TD, son TD dans sa promo).
- Les noms `TD1` ou `TP2` ne sont **pas uniques** seuls : un groupe est toujours identifié avec son année. Code unique : `BUT2-TD1`, `BUT2-TP3`. Affichage : « BUT 2 · TP3 ».
- La liste d'appel dépend du type de séance :
  | Séance | Groupe concerné | Étudiants appelés |
  |---|---|---|
  | **CM** | la promo | toute la promo (≈ 4 TP) |
  | **TD** | un TD | les 2 TP de ce TD |
  | **TP** | un TP | ce TP uniquement |
- Une séance peut exceptionnellement concerner plusieurs groupes (deux TP regroupés) : la liste d'appel est l'union de ces groupes, sans doublon.
- Changement de groupe en cours d'année : on met à jour l'appartenance de l'étudiant ; ses absences passées restent rattachées aux appels déjà faits.

## Entités et relations

```
Matiere 1 ──── n Seance n ──── 1 Enseignant
                 │  n
                 │
                 n
               Groupe n ──── n Etudiant
               (promo ⊃ TD ⊃ TP : parent_id)
Seance 1 ──── 0..1 Appel 1 ──── n Absence n ──── 1 Etudiant
```

- Une **séance** a une matière, un type (`cm`, `td`, `tp`), un enseignant prévu (peut être inconnu si le planning n'est pas reconnu) et un ou plusieurs groupes.
- La **liste d'appel** d'une séance = étudiants **actifs** de tous ses groupes **et de leurs sous-groupes** (une promo inclut ses TD et TP), sans doublon, triés par nom puis prénom.
- Un **appel** appartient à une séance et à l'enseignant qui l'a fait (qui peut être un remplaçant).
- Une **absence** relie un appel et un étudiant, avec un type `absent` ou `retard`. Un étudiant a au plus une absence par appel.

## Règles métier

### Saisie
1. Le cours proposé à l'ouverture est la séance de l'enseignant connecté qui a lieu maintenant, de **15 min avant le début** jusqu'à la fin.
2. Tous les étudiants sont **présents par défaut**. On n'enregistre que les absents et les retards.
3. Un étudiant est soit présent, soit absent, soit en retard — jamais deux à la fois.
4. Valider un appel **remplace** l'état précédent (opération idempotente) : valider deux fois ne crée aucun doublon.
5. Valider un appel où tout le monde est présent crée quand même l'**appel** (sans absence) : c'est ce qui distingue « tous présents » de « appel non fait ».

### Modification
6. Jusqu'à **23:59 le jour de la séance** : modification libre.
7. Après : l'appel est **verrouillé** ; une modification exige un **motif**.
8. Chaque changement (présent → absent, absent → retard…) est enregistré dans l'**historique** : qui, quand, avant, après, motif.
9. Un enseignant modifie uniquement les séances qu'il anime **ou** dont il a fait l'appel.

### Remplacement
10. Un enseignant peut faire l'appel d'une séance qui n'est pas la sienne **uniquement si elle a lieu maintenant**. L'appel est enregistré à son nom.

### Justification
11. Seule la **scolarité (admin)** peut marquer une absence ou un retard comme justifié. L'enseignant ne voit ni ne modifie ce champ.

### Séances
12. Une séance disparue du planning est marquée **annulée**, jamais supprimée (on garde les appels déjà faits).
13. Une séance annulée n'apparaît plus dans « Mes cours » et ne peut plus recevoir d'appel.

Les délais (15 min, 23:59) sont des constantes à centraliser dans `src/server/services/appel.ts`, jamais écrites en dur ailleurs.
