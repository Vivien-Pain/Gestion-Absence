/*
 * Données de démonstration.
 * À remplacer par les vraies sources : planning ICS (séances),
 * listes d'intervenants et d'étudiants par groupe (base de données).
 */
import type { Etudiant, Intervenant, Marques, Seance } from "./types";

export const AUJOURDHUI = "2026-11-17";

export const intervenantConnecte: Intervenant = {
  id: "i1",
  prenom: "Jean",
  nom: "Dupont",
  email: "jean.dupont@exemple.fr",
};

export const seances: Seance[] = [
  { id: "s-1116-1", jour: "2026-11-16", debut: "10:00", fin: "12:00", code: "R3.01", matiere: "Développement web", groupe: "TP3", salle: "B204", etat: "saisi" },
  { id: "s-1116-2", jour: "2026-11-16", debut: "14:00", fin: "16:00", code: "R3.04", matiere: "Qualité de développement", groupe: "TD1", salle: "A110", etat: "saisi" },
  { id: "s-1116-3", jour: "2026-11-16", debut: "16:00", fin: "18:00", code: "R3.04", matiere: "Qualité de développement", groupe: "TD2", salle: "A110", etat: "non-saisi" },
  { id: "s-1117-1", jour: "2026-11-17", debut: "08:00", fin: "10:00", code: "R3.01", matiere: "Développement web", groupe: "TP1", salle: "B204", etat: "saisi" },
  { id: "s-1117-2", jour: "2026-11-17", debut: "10:00", fin: "12:00", code: "R3.01", matiere: "Développement web", groupe: "TP2", salle: "B204", etat: "en-cours" },
  { id: "s-1117-3", jour: "2026-11-17", debut: "14:00", fin: "16:00", code: "R3.04", matiere: "Qualité de développement", groupe: "TD1", salle: "A110", etat: "a-venir" },
  { id: "s-1117-4", jour: "2026-11-17", debut: "16:00", fin: "18:00", code: "R3.04", matiere: "Qualité de développement", groupe: "TD2", salle: "A110", etat: "a-venir" },
  { id: "s-1118-1", jour: "2026-11-18", debut: "08:00", fin: "10:00", code: "R3.01", matiere: "Développement web", groupe: "TP3", salle: "B204", etat: "a-venir" },
];

const noms: Array<[string, string]> = [
  ["Inès", "Belkacem"], ["Lucas", "Bernard"], ["Chloé", "Blanchard"], ["Yanis", "Boucher"],
  ["Emma", "Caron"], ["Hugo", "Chevalier"], ["Sarah", "Da Silva"], ["Mathis", "Durand"],
  ["Léa", "Fontaine"], ["Rayan", "Garnier"], ["Camille", "Hubert"], ["Nathan", "Lambert"],
  ["Manon", "Lefèvre"], ["Adam", "Mercier"], ["Jade", "Moreau"], ["Enzo", "Perrin"],
  ["Lina", "Robin"], ["Théo", "Roussel"],
];

export const etudiants: Etudiant[] = noms.map(([prenom, nom], i) => ({
  id: `e${i + 1}`,
  prenom,
  nom,
}));

/** Appels déjà enregistrés (pour pré-remplir une modification). */
const appelsEnregistres: Record<string, Marques> = {
  "s-1116-1": { e2: "absent" },
  "s-1116-2": { e5: "retard", e9: "absent" },
  "s-1117-1": { e14: "absent" },
};

export function getSeance(id: string): Seance | undefined {
  return seances.find((s) => s.id === id);
}

export function getSeancesDuJour(jour: string): Seance[] {
  return seances.filter((s) => s.jour === jour);
}

export function getSeanceEnCours(): Seance {
  return seances.find((s) => s.etat === "en-cours") ?? seances[0];
}

export function getSeancesNonSaisies(): Seance[] {
  return seances.filter((s) => s.etat === "non-saisi");
}

export function getEtudiants(seanceId: string): Etudiant[] {
  // Démo : même liste pour toutes les séances (à filtrer par groupe avec la BDD).
  void seanceId;
  return etudiants;
}

export function getMarques(seanceId: string): Marques {
  return appelsEnregistres[seanceId] ?? {};
}

export function getProchaineSeance(seanceId: string): Seance | undefined {
  const index = seances.findIndex((s) => s.id === seanceId);
  return seances.slice(index + 1).find((s) => s.etat === "a-venir");
}

export const joursDisponibles = Array.from(new Set(seances.map((s) => s.jour)));
