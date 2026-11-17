import "server-only";
import { jourParis } from "@/lib/format";
import type { Seance } from "@/types";
import { lirePlanning } from "@/server/sources/planning-ics";

// Chargé une fois par processus serveur. À remplacer par la base de données (règle 03).
let cache: Promise<Seance[]> | null = null;

export function getSeances(): Promise<Seance[]> {
  cache ??= lirePlanning();
  return cache;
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
