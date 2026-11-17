export interface Enseignant {
  /** Identifiant stable dérivé du nom, ex. « mora-frederic » */
  id: string;
  nom: string;
  prenom: string;
  /** Libellé tel qu'écrit dans le planning : « MORA Frédéric » */
  libellePlanning: string;
  /** E-mail de la liste des enseignants (lien magique) ; null si l'enseignant n'y figure pas. */
  email: string | null;
}
