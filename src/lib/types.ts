export type Statut = "present" | "absent" | "retard";

/** Statuts enregistrés : un étudiant sans entrée est présent. */
export type Marques = Record<string, Exclude<Statut, "present">>;

export type EtatSeance = "saisi" | "en-cours" | "a-venir" | "non-saisi";

export interface Intervenant {
  id: string;
  prenom: string;
  nom: string;
  email: string;
}

export interface Etudiant {
  id: string;
  prenom: string;
  nom: string;
}

export interface Seance {
  id: string;
  /** Date au format AAAA-MM-JJ */
  jour: string;
  debut: string;
  fin: string;
  code: string;
  matiere: string;
  groupe: string;
  salle: string;
  etat: EtatSeance;
}
