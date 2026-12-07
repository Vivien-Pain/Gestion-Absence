/*
 * Types du domaine, partagés par le serveur et l'interface.
 * Vocabulaire : règle .agents/rules/02-domaine.md.
 */

/** Promo du BUT : 1, 2 ou 3. */
export type Annee = 1 | 2 | 3;

/* ---------- Enseignants (module server/enseignants.ts) ---------- */

export interface Enseignant {
  /** Identifiant stable dérivé du nom, ex. « mora-frederic » : c'est lui qui relie la liste au planning. */
  id: string;
  nom: string;
  prenom: string;
  /** Libellé tel qu'écrit dans le planning : « MORA Frédéric » */
  libellePlanning: string;
  /** E-mail de la liste des enseignants ; null si l'enseignant n'y figure pas. */
  email: string | null;
}

/* ---------- Étudiants (module server/etudiants.ts) ---------- */

export interface Etudiant {
  /** Identifiant dérivé du groupe, du nom et du prénom, ex. « but3-g3-dupont-jean » */
  id: string;
  nom: string;
  prenom: string;
  /** Groupe de TP, ex. « BUT1-G2 » */
  groupeId: string;
}

/* ---------- Séances (module server/planning.ts) ---------- */

export type TypeSeance = "cm" | "td" | "tp" | "autonomie" | "autre";

/** Une séance du planning (un « cours » dans l'interface). */
export interface Seance {
  /** UID de l'événement ICS */
  id: string;
  /** Début et fin en ISO 8601 UTC */
  debut: string;
  fin: string;
  /** Code de la matière, ex. « R5.DWeb-DI.05 » ou « SAÉ 5.Crea.01 » */
  matiere: string;
  type: TypeSeance;
  annee: Annee;
  /** Identifiants des enseignants (même format que Enseignant.id) */
  enseignantIds: string[];
  /** Libellés bruts du planning, pour l'affichage (« MORA Frédéric ») */
  enseignants: string[];
  /** Groupes de TP concernés, ex. ["BUT3-G1", "BUT3-G2"] */
  groupeIds: string[];
  /** Options éventuelles indiquées par le planning (ex. « JS », « CSS ») */
  options: string[];
  salle: string;
  annulee: boolean;
  evaluation: boolean;
  /** Un appel peut être fait : CM, TD ou TP avec au moins un groupe, non annulé */
  appelable: boolean;
}

/** État d'une séance pour l'enseignant, calculé à l'instant T. */
export type EtatSeance = "en-cours" | "a-venir" | "non-saisi" | "saisi" | "annule" | "sans-appel";

/** Séance prête à afficher : état calculé et libellé des groupes. */
export interface SeanceVue {
  seance: Seance;
  etat: EtatSeance;
  /** « BUT3 · G1, G2 » */
  groupes: string;
}

/* ---------- Appels, absences, retards (module server/absences.ts) ---------- */

export type Statut = "present" | "absent" | "retard";
/** Seuls statuts enregistrés : un étudiant présent n'est jamais stocké. */
export type StatutMarque = Exclude<Statut, "present">;

/** Étudiants marqués d'un appel : { [etudiantId]: "absent" | "retard" }. Pas d'entrée = présent. */
export type Marques = Record<string, StatutMarque>;

/** « L'appel a été fait » pour une séance, avec ses absents et retards. */
export interface Appel {
  seanceId: string;
  enseignantId: string;
  valideLe: string;
  modifieLe: string | null;
  marques: Marques;
}

/** Une ligne d'historique : un étudiant change de statut dans un appel. */
export interface ChangementHistorique {
  seanceId: string;
  etudiantId: string;
  avant: Statut;
  apres: Statut;
  enseignantId: string;
  motif: string | null;
  le: string;
}

/* ---------- Connexion (module server/connexion.ts) ---------- */

/** Espace auquel donne accès un lien ou un appareil reconnu. */
export type EspaceConnexion = "enseignant" | "admin";

/* ---------- Administration (module server/administration.ts) ---------- */

/** État de justification d'une absence (un retard n'en a pas). */
export type EtatJustification = "en_attente" | "justifiee" | "non_justifiee";

/** Action horodatée de l'administration sur une absence. */
export interface ActionAdmin {
  action: "ajout" | "changement_etat";
  adminEmail: string;
  etatAvant: EtatJustification | null;
  etatApres: EtatJustification | null;
  texte: string;
  le: string;
}

/** Une absence ou un retard tel que la liste d'administration l'affiche. */
export interface AbsenceAdmin {
  id: number;
  etudiantId: string;
  etudiantNom: string;
  etudiantPrenom: string;
  groupe: string;
  /** Début du cours, ISO UTC */
  dateCours: string;
  matiere: string;
  salle: string;
  type: StatutMarque;
  /** État réel à l'instant T (« en attente » dépassée = non justifiée), null pour un retard */
  etat: EtatJustification | null;
  limiteJustification: string | null;
  /** « S5 », déduit du code de la ressource (R5.xx) ou de la promo et de la date */
  semestre: string;
  /** « 2026-2027 » */
  anneeUniversitaire: string;
  rappelsEnvoyes: number;
  actions: ActionAdmin[];
}

/** Filtres de la liste d'administration (tous facultatifs). */
export interface FiltresAbsences {
  anneeUniversitaire?: string;
  semestre?: string;
  nom?: string;
  ressource?: string;
  etat?: EtatJustification;
  type?: StatutMarque;
}

/** Un compte administrateur. */
export interface Administrateur {
  email: string;
  /** Déclaré dans ADMIN_EMAILS (.env.local) : ne peut pas être retiré depuis l'interface. */
  configure: boolean;
  creeLe: string | null;
  creePar: string | null;
}
