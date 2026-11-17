export type Annee = 1 | 2 | 3;

/** Groupe de TP d'une promo, ex. BUT2-G3. Un TD = plusieurs groupes de TP. */
export interface Groupe {
  /** Identifiant tel qu'écrit dans le planning : « BUT2-G3 » */
  id: string;
  annee: Annee;
  numero: number;
  /** Numéro du TD auquel le groupe appartient (fiche d'appel « TD1 - G1 ») */
  td: number;
}
