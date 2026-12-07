import "server-only";
import { dateHeureParis } from "@/lib/format";
import {
  absencesARappeler,
  absencesExpirees,
  avecVerrouRappels,
  noterFinDelai,
  noterRappel,
  reglageRappels,
  type AbsenceARelancer,
} from "@/server/administration";
import { envoyerFinDelaiJustification, envoyerRappelJustification, rappelsEtudiantsAutorises } from "@/server/courriels";
import { emailEtudiant } from "@/server/etudiants";
import { MINUTE_MS } from "@/server/heure";

/*
 * MODULE RAPPELS — e-mails automatiques aux étudiants absents :
 *   - pendant le délai de 48 h : un rappel toutes les X heures (X réglé par l'administration) ;
 *   - à la fin du délai : l'absence passe « non justifiée » et un dernier mail l'annonce.
 * Lancé toutes les 5 minutes par instrumentation.ts, ou à la demande depuis /admin/rappels.
 * Un verrou MySQL garantit qu'un seul serveur envoie à la fois (jamais deux fois le même mail).
 */

export const INTERVALLE_TACHE_MS = 5 * MINUTE_MS;

export interface BilanRappels {
  rappels: number;
  finsDeDelai: number;
  echecs: number;
  /** false : envois bloqués (SMTP non local en développement), seuls les états sont mis à jour */
  envoisAutorises: boolean;
}

function cours(a: AbsenceARelancer) {
  return { prenom: a.prenom, matiere: a.matiere, date: dateHeureParis(a.dateCours), limite: dateHeureParis(a.limite) };
}

export async function traiterRappels(instant: Date = new Date()): Promise<BilanRappels | null> {
  return avecVerrouRappels(async () => {
    const bilan: BilanRappels = { rappels: 0, finsDeDelai: 0, echecs: 0, envoisAutorises: rappelsEtudiantsAutorises() };

    // Fins de délai d'abord : l'état passe « non justifiée » même si l'envoi est bloqué.
    for (const a of await absencesExpirees(instant)) {
      if (!(await noterFinDelai(a.id, instant))) continue;
      bilan.finsDeDelai++;
      if (!bilan.envoisAutorises) continue;
      try {
        await envoyerFinDelaiJustification(emailEtudiant(a), cours(a));
      } catch {
        bilan.echecs++;
      }
    }

    if (!bilan.envoisAutorises) return bilan;

    const { intervalleHeures } = await reglageRappels();
    for (const a of await absencesARappeler(instant, intervalleHeures)) {
      try {
        await envoyerRappelJustification(emailEtudiant(a), cours(a));
        if (await noterRappel(a.id, instant)) bilan.rappels++;
      } catch {
        // Pas noté : il sera retenté au prochain passage.
        bilan.echecs++;
      }
    }
    return bilan;
  });
}

const globalPourTache = globalThis as typeof globalThis & { tacheRappels?: ReturnType<typeof setInterval> };

/** Démarre la tâche périodique (une seule par processus). */
export function demarrerTacheRappels(): void {
  if (globalPourTache.tacheRappels || !process.env.DATABASE_URL) return;
  const passage = () => {
    traiterRappels().catch((erreur: unknown) => {
      console.error("Rappels de justification : échec du passage.", erreur instanceof Error ? erreur.message : "Erreur inconnue");
    });
  };
  globalPourTache.tacheRappels = setInterval(passage, INTERVALLE_TACHE_MS);
  globalPourTache.tacheRappels.unref();
  passage();
}
