import "server-only";
import { jourParis } from "@/lib/format";
import type { Seance } from "@/types";
import { lirePlanning } from "@/server/sources/planning-ics";

/** Le planning en ligne est relu au plus toutes les 15 minutes (règle 03). */
export const DUREE_CACHE_PLANNING_MS = 15 * 60_000;

// À remplacer par la synchronisation en base de données (règle 03).
let cache: { seances: Promise<Seance[]>; chargeLe: number } | null = null;

export function getSeances(): Promise<Seance[]> {
  const instant = Date.now();
  if (!cache || instant - cache.chargeLe > DUREE_CACHE_PLANNING_MS) {
    const precedent = cache?.seances;
    // GitHub indisponible : on garde le dernier planning connu plutôt que de tout perdre.
    const seances = lirePlanning().catch((erreur: unknown) => {
      if (precedent) return precedent;
      throw erreur;
    });
    const entree = { seances, chargeLe: instant };
    cache = entree;
    // Premier chargement en échec : on réessaiera au prochain appel.
    seances.catch(() => {
      if (cache === entree) cache = null;
    });
  }
  return cache.seances;
}

export async function getSeance(id: string): Promise<Seance | undefined> {
  return (await getSeances()).find((s) => s.id === id);
}

export async function getSeancesEnseignant(enseignantId: string): Promise<Seance[]> {
  return (await getSeances()).filter((s) => s.enseignantIds.includes(enseignantId));
}

export async function getSeancesDuJour(enseignantId: string, jour: string): Promise<Seance[]> {
  return (await getSeancesEnseignant(enseignantId)).filter((s) => jourParis(s.debut) === jour);
}

/** Jours (AAAA-MM-JJ) où l'enseignant a au moins une séance, triés. */
export async function getJoursEnseignant(enseignantId: string): Promise<string[]> {
  const jours = new Set((await getSeancesEnseignant(enseignantId)).map((s) => jourParis(s.debut)));
  return Array.from(jours).sort();
}
