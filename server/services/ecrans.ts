import "server-only";
import { jourParis } from "@/lib/format";
import { getAppel } from "@/server/repositories/appels";
import { getEtudiantsDeSeance, getPhotos } from "@/server/repositories/etudiants";
import { getJoursEnseignant, getSeances, getSeancesDuJour } from "@/server/repositories/seances";
import { estAutoValide, estEnCours, estVerrouille, getProchaineSeance, getSeancesNonSaisies, versVues } from "@/server/services/appel";
import type { Appel, Enseignant, Etudiant, Seance, SeanceVue } from "@/types";

/*
 * Chargement des données de chaque écran. Les pages appellent ces fonctions
 * puis passent le résultat à des composants d'affichage (règle 01).
 */

export interface DonneesEcranAppel {
  vue: SeanceVue;
  vuesDuJour: SeanceVue[];
  etudiants: Etudiant[];
  /** Photos (data URI) des étudiants de la liste. Uniquement sur l'écran d'appel, dont l'accès est déjà vérifié (règle 05). */
  photos: Record<string, string>;
  appel: Appel | undefined;
  verrouille: boolean;
  autoValide: boolean;
}

export async function donneesEcranAppel(seance: Seance, enseignant: Enseignant, maintenant: Date): Promise<DonneesEcranAppel> {
  const [etudiants, appel, duJour] = await Promise.all([
    getEtudiantsDeSeance(seance),
    getAppel(seance.id),
    getSeancesDuJour(enseignant.id, jourParis(seance.debut)),
  ]);
  const [vue] = await versVues([seance], maintenant);
  const autoValide = estAutoValide(seance, appel, maintenant);
  return {
    vue,
    vuesDuJour: await versVues(duJour, maintenant),
    etudiants,
    photos: await getPhotos(etudiants.map((e) => e.id)),
    appel,
    verrouille: (Boolean(appel) || autoValide) && estVerrouille(seance, maintenant),
    autoValide,
  };
}

export interface DonneesMesCours {
  jour: string;
  jourPrecedent: string | null;
  jourSuivant: string | null;
  vues: SeanceVue[];
  nonSaisies: SeanceVue[];
  remplacements: SeanceVue[] | null;
}

/** Mes cours d'un jour, navigation vers les jours voisins qui ont des cours, appels non faits, recherche de remplacement. */
export async function donneesMesCours(
  enseignant: Enseignant,
  maintenant: Date,
  jourDemande: string | undefined,
  recherche: string | undefined,
): Promise<DonneesMesCours> {
  const aujourdhui = jourParis(maintenant);
  const jour = jourDemande && /^\d{4}-\d{2}-\d{2}$/.test(jourDemande) ? jourDemande : aujourdhui;
  const jours = await getJoursEnseignant(enseignant.id);

  const q = recherche?.trim().toLowerCase();
  let remplacements: SeanceVue[] | null = null;
  if (q) {
    const enCours = (await getSeances()).filter(
      (s) =>
        s.appelable &&
        estEnCours(s, maintenant) &&
        [s.matiere, s.salle, ...s.groupeIds].some((v) => v.toLowerCase().includes(q)),
    );
    remplacements = await versVues(enCours, maintenant);
  }

  return {
    jour,
    jourPrecedent: jours.filter((j) => j < jour).at(-1) ?? null,
    jourSuivant: jours.find((j) => j > jour) ?? null,
    vues: await versVues(await getSeancesDuJour(enseignant.id, jour), maintenant),
    nonSaisies: await versVues(await getSeancesNonSaisies(enseignant, maintenant), maintenant),
    remplacements,
  };
}

export async function donneesAccueil(enseignant: Enseignant, maintenant: Date) {
  const prochaine = await getProchaineSeance(enseignant, maintenant);
  return {
    prochaine: prochaine ? (await versVues([prochaine], maintenant))[0] : undefined,
    nonSaisies: await versVues(await getSeancesNonSaisies(enseignant, maintenant), maintenant),
  };
}

export interface DonneesRecap {
  vue: SeanceVue;
  appel: Appel;
  absents: Etudiant[];
  retards: Etudiant[];
  total: number;
  prochaine: SeanceVue | undefined;
}

export async function donneesRecap(seance: Seance, enseignant: Enseignant, maintenant: Date): Promise<DonneesRecap | null> {
  const appelExistant = await getAppel(seance.id);
  const appel =
    appelExistant ??
    (estAutoValide(seance, appelExistant, maintenant)
      ? {
          seanceId: seance.id,
          enseignantId: seance.enseignantIds[0] ?? enseignant.id,
          valideLe: seance.fin,
          modifieLe: null,
          marques: {},
        }
      : undefined);
  if (!appel) return null;
  const etudiants = await getEtudiantsDeSeance(seance);
  const prochaine = await getProchaineSeance(enseignant, maintenant);
  const [vue] = await versVues([seance], maintenant);
  return {
    vue,
    appel,
    absents: etudiants.filter((e) => appel.marques[e.id] === "absent"),
    retards: etudiants.filter((e) => appel.marques[e.id] === "retard"),
    total: etudiants.length,
    prochaine: prochaine ? (await versVues([prochaine], maintenant))[0] : undefined,
  };
}
