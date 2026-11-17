export interface Etudiant {
  id: string;
  nom: string;
  prenom: string;
  /** Groupe de TP, ex. « BUT1-G2 » */
  groupeId: string;
}
