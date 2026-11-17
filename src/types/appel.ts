export type Statut = "present" | "absent" | "retard";
export type StatutMarque = Exclude<Statut, "present">;

/** Étudiants marqués : un étudiant sans entrée est présent. */
export type Marques = Record<string, StatutMarque>;

export interface Appel {
  seanceId: string;
  enseignantId: string;
  valideLe: string;
  modifieLe: string | null;
  marques: Marques;
}

export interface ChangementHistorique {
  seanceId: string;
  etudiantId: string;
  avant: Statut;
  apres: Statut;
  enseignantId: string;
  motif: string | null;
  le: string;
}
