import "server-only";
import { jourParis, libelleGroupes } from "@/lib/format";
import type { Appel, ChangementHistorique, Enseignant, EtatSeance, Marques, Seance, SeanceVue, Statut } from "@/types";
import { enregistrerAppel, getAppel, getAppels } from "@/server/repositories/appels";
import { getEtudiantsDeSeance, getNombreGroupes } from "@/server/repositories/etudiants";
import { getSeance, getSeancesEnseignant } from "@/server/repositories/seances";

/** Le cours est proposé 15 minutes avant son début (règle 02). */
export const MARGE_AVANT_DEBUT_MIN = 15;
/** Les appels non faits sont signalés sur cette période. */
export const JOURS_RAPPEL_NON_SAISIS = 14;

const MINUTE = 60_000;

export function estEnCours(seance: Seance, maintenant: Date): boolean {
  const t = maintenant.getTime();
  return t >= Date.parse(seance.debut) - MARGE_AVANT_DEBUT_MIN * MINUTE && t <= Date.parse(seance.fin);
}

/** Verrouillé après 23:59 (heure de Paris) le jour de la séance. */
export function estVerrouille(seance: Seance, maintenant: Date): boolean {
  return jourParis(maintenant) > jourParis(seance.debut);
}

/** Un appel non fait est validé automatiquement (tous présents) une fois la journée passée. */
export function estAutoValide(seance: Seance, appel: Appel | undefined, maintenant: Date): boolean {
  return !appel && seance.appelable && !seance.annulee && estVerrouille(seance, maintenant);
}

export function etatSeance(seance: Seance, appel: Appel | undefined, maintenant: Date): EtatSeance {
  if (seance.annulee) return "annule";
  if (!seance.appelable) return "sans-appel";
  if (appel || estVerrouille(seance, maintenant)) return "saisi";
  if (estEnCours(seance, maintenant)) return "en-cours";
  return maintenant.getTime() < Date.parse(seance.debut) ? "a-venir" : "non-saisi";
}

/** L'enseignant anime la séance, ou il la remplace pendant qu'elle a lieu, ou il a déjà fait cet appel. */
export function peutFaireAppel(enseignant: Enseignant, seance: Seance, appel: Appel | undefined, maintenant: Date): boolean {
  if (!seance.appelable) return false;
  if (seance.enseignantIds.includes(enseignant.id)) return true;
  if (appel?.enseignantId === enseignant.id) return true;
  return estEnCours(seance, maintenant);
}

/** Séance de l'enseignant qui a lieu maintenant (marge comprise). */
export async function getSeanceEnCours(enseignant: Enseignant, maintenant: Date): Promise<Seance | undefined> {
  return (await getSeancesEnseignant(enseignant.id)).find((s) => s.appelable && estEnCours(s, maintenant));
}

export async function getProchaineSeance(enseignant: Enseignant, maintenant: Date): Promise<Seance | undefined> {
  return (await getSeancesEnseignant(enseignant.id)).find((s) => s.appelable && Date.parse(s.debut) > maintenant.getTime());
}

export async function getSeancesNonSaisies(enseignant: Enseignant, maintenant: Date): Promise<Seance[]> {
  const appels = await getAppels();
  const depuis = maintenant.getTime() - JOURS_RAPPEL_NON_SAISIS * 24 * 60 * MINUTE;
  return (await getSeancesEnseignant(enseignant.id))
    .filter((s) => Date.parse(s.debut) >= depuis && etatSeance(s, appels[s.id], maintenant) === "non-saisi")
    .reverse();
}

export type ResultatAppel =
  | { ok: true }
  | { ok: false; erreur: string; statut: 400 | 403 | 404 | 409 };

/**
 * Enregistre l'appel complet d'une séance (opération idempotente, règle 02) :
 * remplace l'état précédent et trace chaque changement dans l'historique.
 */
export async function validerAppel(
  enseignant: Enseignant,
  seanceId: string,
  marquesRecues: Marques,
  motif: string | null,
  maintenant: Date,
): Promise<ResultatAppel> {
  const seance = await getSeance(seanceId);
  if (!seance) return { ok: false, erreur: "Séance introuvable.", statut: 404 };

  const precedent = await getAppel(seanceId);
  if (!peutFaireAppel(enseignant, seance, precedent, maintenant)) {
    return { ok: false, erreur: "Vous ne pouvez pas faire l'appel de cette séance.", statut: 403 };
  }
  if (estVerrouille(seance, maintenant) && !motif?.trim()) {
    return { ok: false, erreur: "Cet appel est verrouillé : indiquez un motif pour le modifier.", statut: 409 };
  }

  // On ne garde que les étudiants de la liste d'appel.
  const inscrits = new Set((await getEtudiantsDeSeance(seance)).map((e) => e.id));
  const marques: Marques = {};
  for (const [id, statut] of Object.entries(marquesRecues)) {
    if (inscrits.has(id) && (statut === "absent" || statut === "retard")) marques[id] = statut;
  }

  const le = maintenant.toISOString();
  const avant = precedent?.marques ?? {};
  const changements: ChangementHistorique[] = [];
  for (const id of new Set([...Object.keys(avant), ...Object.keys(marques)])) {
    const a: Statut = avant[id] ?? "present";
    const b: Statut = marques[id] ?? "present";
    if (a !== b) {
      changements.push({ seanceId, etudiantId: id, avant: a, apres: b, enseignantId: enseignant.id, motif: motif?.trim() || null, le });
    }
  }

  await enregistrerAppel(
    {
      seanceId,
      enseignantId: precedent?.enseignantId ?? enseignant.id,
      valideLe: precedent?.valideLe ?? le,
      modifieLe: precedent || estVerrouille(seance, maintenant) ? le : null,
      marques,
    },
    changements,
  );
  return { ok: true };
}

/** Prépare des séances pour l'affichage (état + libellé des groupes). */
export async function versVues(seances: Seance[], maintenant: Date): Promise<SeanceVue[]> {
  const appels = await getAppels();
  const parAnnee = new Map<number, number>();
  for (const annee of [1, 2, 3] as const) parAnnee.set(annee, await getNombreGroupes(annee));
  return seances.map((seance) => ({
    seance,
    etat: etatSeance(seance, appels[seance.id], maintenant),
    groupes: libelleGroupes(seance, parAnnee.get(seance.annee) ?? 0),
  }));
}
