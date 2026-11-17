import type { Annee } from "./groupe";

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
