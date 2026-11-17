export interface Enseignant {
  /** Identifiant stable dérivé du nom, ex. « mora-frederic » */
  id: string;
  nom: string;
  prenom: string;
  /** Libellé tel qu'écrit dans le planning : « MORA Frédéric » */
  libellePlanning: string;
}
