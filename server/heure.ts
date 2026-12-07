import "server-only";
import { connection } from "next/server";
import { FUSEAU, jourParis } from "@/lib/format";
import type { Seance } from "@/types";

/*
 * MODULE HEURE — « quelle heure est-il, et quel cours a lieu maintenant ? »
 *
 * - maintenant()       : l'instant courant (ou simulé avec DEMO_MAINTENANT) ;
 * - estEnCours()       : la séance a-t-elle lieu maintenant (15 min avant le début → fin) ;
 * - estVerrouille()    : l'appel est-il verrouillé (après 23:59, heure de Paris, le jour du cours) ;
 * - dateIcsVersIso()   : convertit une date du planning ICS en ISO UTC.
 *
 * Toutes les dates circulent en ISO 8601 UTC ; la conversion en heure de Paris
 * ne se fait qu'à l'affichage (lib/format.ts).
 */

/** Le cours est proposé 15 minutes avant son début (règle 02). */
export const MARGE_AVANT_DEBUT_MIN = 15;
/** Les appels non faits sont signalés sur cette période. */
export const JOURS_RAPPEL_NON_SAISIS = 14;

export const MINUTE_MS = 60_000;
export const JOUR_MS = 24 * 60 * MINUTE_MS;

/** Délai laissé à un étudiant pour justifier une absence (cahier des charges : 48 h). */
export const DELAI_JUSTIFICATION_H = 48;
export const DELAI_JUSTIFICATION_MS = DELAI_JUSTIFICATION_H * 60 * MINUTE_MS;

/**
 * Heure courante. À appeler uniquement dans un composant enveloppé de <Suspense>
 * (lire l'heure rend la page dynamique).
 * DEMO_MAINTENANT (ISO 8601, .env.local) permet de simuler un autre instant en développement.
 */
export async function maintenant(): Promise<Date> {
  await connection();
  const simule = process.env.DEMO_MAINTENANT;
  return simule ? new Date(simule) : new Date();
}

/** La séance a lieu maintenant : de 15 min avant le début jusqu'à la fin. */
export function estEnCours(seance: Pick<Seance, "debut" | "fin">, instant: Date): boolean {
  const t = instant.getTime();
  return t >= Date.parse(seance.debut) - MARGE_AVANT_DEBUT_MIN * MINUTE_MS && t <= Date.parse(seance.fin);
}

/** La séance n'a pas encore commencé (marge non comprise). */
export function estAVenir(seance: Pick<Seance, "debut">, instant: Date): boolean {
  return instant.getTime() < Date.parse(seance.debut);
}

/** Verrouillé après 23:59 (heure de Paris) le jour de la séance. */
export function estVerrouille(seance: Pick<Seance, "debut">, instant: Date): boolean {
  return jourParis(instant) > jourParis(seance.debut);
}

/** Décalage (ms) entre l'heure de Paris et UTC à un instant donné (gère le changement d'heure). */
function decalageParis(instant: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSEAU,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const v = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - instant;
}

/**
 * Date ICS → ISO UTC.
 * « 20260901T083000Z » est déjà en UTC ; « 20260901T083000 » est en heure de Paris.
 * Renvoie null pour une journée entière (« 20260901 »), qui n'est pas un cours.
 */
export function dateIcsVersIso(valeur: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(valeur);
  if (!m) return null;
  const [, a, mo, j, h, mi, s, z] = m;
  const commeUtc = Date.UTC(+a, +mo - 1, +j, +h, +mi, +s);
  if (z) return new Date(commeUtc).toISOString();
  const premier = commeUtc - decalageParis(commeUtc);
  return new Date(commeUtc - decalageParis(premier)).toISOString();
}
