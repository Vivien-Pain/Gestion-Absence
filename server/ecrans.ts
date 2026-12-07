import "server-only";
import { anneeUniversitaire, jourParis, libelleGroupes } from "@/lib/format";
import { statistiques, type FiltreJustification, type Statistiques } from "@/server/administration";
import { estAutoValide, etatSeance, getAppel, getAppels, seancesNonSaisies } from "@/server/absences";
import { nombreGroupes, photos } from "@/server/etudiants";
import { estVerrouille } from "@/server/heure";
import { joursDuProf, listeAppel, prochaineSeance, seancesDuJour, seancesEnCoursRecherche } from "@/server/planning";
import type { Appel, Enseignant, Etudiant, Seance, SeanceVue } from "@/types";

/*
 * DONNÉES DES ÉCRANS — assemble les modules (enseignants, heure, planning, étudiants, absences)
 * pour chaque page. Les pages appellent ces fonctions puis passent le résultat aux composants.
 */

/** Prépare des séances pour l'affichage : état (saisi, en cours…) et libellé des groupes. */
async function versVues(seances: Seance[], instant: Date): Promise<SeanceVue[]> {
  const appels = await getAppels(seances.map((s) => s.id));
  const groupesParPromo = await Promise.all([nombreGroupes(1), nombreGroupes(2), nombreGroupes(3)]);
  return seances.map((seance) => ({
    seance,
    etat: etatSeance(seance, appels[seance.id], instant),
    groupes: libelleGroupes(seance, groupesParPromo[seance.annee - 1]),
  }));
}

async function versVue(seance: Seance | undefined, instant: Date): Promise<SeanceVue | undefined> {
  return seance ? (await versVues([seance], instant))[0] : undefined;
}

/* ---------- Écran d'appel ---------- */

export interface DonneesEcranAppel {
  vue: SeanceVue;
  vuesDuJour: SeanceVue[];
  etudiants: Etudiant[];
  /** Photos (data URI) des étudiants de la liste : l'accès à la séance est déjà vérifié (règle 05). */
  photos: Record<string, string>;
  appel: Appel | undefined;
  verrouille: boolean;
  /** Appel non fait, validé automatiquement (tous présents) après la journée du cours. */
  autoValide: boolean;
}

export async function donneesEcranAppel(seance: Seance, enseignant: Enseignant, instant: Date): Promise<DonneesEcranAppel> {
  const [etudiants, appel, duJour] = await Promise.all([
    listeAppel(seance),
    getAppel(seance.id),
    seancesDuJour(enseignant, jourParis(seance.debut)),
  ]);
  const [vue, ...vuesDuJour] = await versVues([seance, ...duJour], instant);
  const autoValide = estAutoValide(seance, appel, instant);
  return {
    vue,
    vuesDuJour,
    etudiants,
    photos: await photos(etudiants.map((e) => e.id)),
    appel,
    verrouille: (Boolean(appel) || autoValide) && estVerrouille(seance, instant),
    autoValide,
  };
}

/* ---------- Accueil sans cours en cours ---------- */

export async function donneesAccueil(enseignant: Enseignant, instant: Date) {
  return {
    prochaine: await versVue(await prochaineSeance(enseignant, instant), instant),
    nonSaisies: await versVues(await seancesNonSaisies(enseignant, instant), instant),
  };
}

/* ---------- Mes cours ---------- */

export interface DonneesMesCours {
  jour: string;
  jourPrecedent: string | null;
  jourSuivant: string | null;
  vues: SeanceVue[];
  nonSaisies: SeanceVue[];
  remplacements: SeanceVue[] | null;
}

/** Cours d'un jour, jours voisins qui ont des cours, appels non faits, recherche de remplacement. */
export async function donneesMesCours(
  enseignant: Enseignant,
  instant: Date,
  jourDemande: string | undefined,
  recherche: string,
): Promise<DonneesMesCours> {
  const jour = jourDemande && /^\d{4}-\d{2}-\d{2}$/.test(jourDemande) ? jourDemande : jourParis(instant);
  const jours = await joursDuProf(enseignant);
  return {
    jour,
    jourPrecedent: jours.filter((j) => j < jour).at(-1) ?? null,
    jourSuivant: jours.find((j) => j > jour) ?? null,
    vues: await versVues(await seancesDuJour(enseignant, jour), instant),
    nonSaisies: await versVues(await seancesNonSaisies(enseignant, instant), instant),
    remplacements: recherche.trim() ? await versVues(await seancesEnCoursRecherche(recherche, instant), instant) : null,
  };
}

/* ---------- Récapitulatif ---------- */

export interface DonneesRecap {
  vue: SeanceVue;
  absents: Etudiant[];
  retards: Etudiant[];
  total: number;
  prochaine: SeanceVue | undefined;
}

/** Null si l'appel de cette séance n'a pas encore été fait (ni validé automatiquement). */
export async function donneesRecap(seance: Seance, enseignant: Enseignant, instant: Date): Promise<DonneesRecap | null> {
  const enregistre = await getAppel(seance.id);
  const appel: Appel | undefined =
    enregistre ??
    (estAutoValide(seance, enregistre, instant)
      ? { seanceId: seance.id, enseignantId: seance.enseignantIds[0] ?? enseignant.id, valideLe: seance.fin, modifieLe: null, marques: {} }
      : undefined);
  if (!appel) return null;
  const etudiants = await listeAppel(seance);
  const [vue] = await versVues([seance], instant);
  return {
    vue,
    absents: etudiants.filter((e) => appel.marques[e.id] === "absent"),
    retards: etudiants.filter((e) => appel.marques[e.id] === "retard"),
    total: etudiants.length,
    prochaine: await versVue(await prochaineSeance(enseignant, instant), instant),
  };
}

/* ---------- Administration : statistiques par semestre ---------- */

export interface DonneesStatistiques extends Statistiques {
  /** Année universitaire affichée (« 2026-2027 ») */
  annee: string;
  justification: FiltreJustification;
}

const JUSTIFICATIONS: FiltreJustification[] = ["toutes", "justifiees", "non_justifiees"];

/**
 * Statistiques d'un semestre. Les paramètres viennent de l'URL : tout ce qui n'a pas la bonne forme est ignoré.
 * Par défaut : l'année universitaire en cours, tous les semestres, justifiées ou non.
 */
export async function donneesStatistiques(
  params: { annee?: unknown; semestre?: unknown; justification?: unknown },
  instant: Date,
): Promise<DonneesStatistiques> {
  const annee =
    typeof params.annee === "string" && /^\d{4}-\d{4}$/.test(params.annee) ? params.annee : anneeUniversitaire(instant.toISOString());
  const semestre = typeof params.semestre === "string" && /^S[1-6]$/.test(params.semestre) ? params.semestre : undefined;
  const justification = JUSTIFICATIONS.find((j) => j === params.justification) ?? "toutes";

  const stats = await statistiques(semestre, annee, justification, instant);
  const annees = stats.options.annees.includes(annee) ? stats.options.annees : [annee, ...stats.options.annees].sort().reverse();
  return { ...stats, options: { ...stats.options, annees }, annee, justification };
}
