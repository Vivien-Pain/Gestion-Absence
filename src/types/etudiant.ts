export interface Etudiant {
  id: string;
  nom: string;
  prenom: string;
  /** Groupe de TP, ex. « BUT1-G2 » */
  groupeId: string;
  /**
   * Une photo existe dans le trombinoscope. Elle n'est jamais envoyée telle quelle :
   * elle est servie par GET /api/seances/{seanceId}/etudiants/{etudiantId}/photo (règle 05).
   */
  photo: boolean;
}
