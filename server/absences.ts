import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { estAVenir, estEnCours, estVerrouille, JOUR_MS, JOURS_RAPPEL_NON_SAISIS } from "@/server/heure";
import { listeAppel, seancesDuProf } from "@/server/planning";
import type { Appel, ChangementHistorique, Enseignant, EtatSeance, Marques, Seance, Statut } from "@/types";

/*
 * MODULE ABSENCES — « enregistrer l'appel »
 *
 * On ne stocke QUE les absents et les retards. Un étudiant sans ligne est présent.
 * L'« appel » (une ligne par séance) sert seulement à distinguer « tout le monde était là »
 * de « l'appel n'a pas été fait ».
 *
 * Stockage provisoire : .data/appels.json (non commité). La future base MySQL est décrite
 * dans schema.sql ; au passage à la base, seules les fonctions lire() / ecrire() changent.
 */

/* ---------- Stockage ---------- */

interface Stockage {
  /** seanceId → appel (avec uniquement ses absents et retards) */
  appels: Record<string, Appel>;
  historique: ChangementHistorique[];
}

const DOSSIER = path.join(process.cwd(), ".data");
const FICHIER = path.join(DOSSIER, "appels.json");

async function lire(): Promise<Stockage> {
  try {
    return JSON.parse(await readFile(FICHIER, "utf-8")) as Stockage;
  } catch {
    return { appels: {}, historique: [] };
  }
}

// Les écritures sont enchaînées pour éviter deux écritures simultanées du fichier.
let file: Promise<unknown> = Promise.resolve();

function ecrire(modifier: (s: Stockage) => void): Promise<void> {
  const tache = file.then(async () => {
    const stockage = await lire();
    modifier(stockage);
    await mkdir(DOSSIER, { recursive: true });
    const temporaire = `${FICHIER}.tmp`;
    await writeFile(temporaire, JSON.stringify(stockage, null, 2), "utf-8");
    await rename(temporaire, FICHIER);
  });
  file = tache.catch(() => undefined);
  return tache;
}

export async function getAppel(seanceId: string): Promise<Appel | undefined> {
  return (await lire()).appels[seanceId];
}

export async function getAppels(): Promise<Record<string, Appel>> {
  return (await lire()).appels;
}

/* ---------- Règles ---------- */

export function etatSeance(seance: Seance, appel: Appel | undefined, instant: Date): EtatSeance {
  if (seance.annulee) return "annule";
  if (!seance.appelable) return "sans-appel";
  if (appel) return "saisi";
  if (estEnCours(seance, instant)) return "en-cours";
  return estAVenir(seance, instant) ? "a-venir" : "non-saisi";
}

/** Le prof anime la séance, ou il a déjà fait cet appel, ou il la remplace pendant qu'elle a lieu. */
export function peutFaireAppel(enseignant: Enseignant, seance: Seance, appel: Appel | undefined, instant: Date): boolean {
  if (!seance.appelable) return false;
  if (seance.enseignantIds.includes(enseignant.id)) return true;
  if (appel?.enseignantId === enseignant.id) return true;
  return estEnCours(seance, instant);
}

/** Séances passées du prof (14 derniers jours) dont l'appel n'a pas été fait, la plus récente d'abord. */
export async function seancesNonSaisies(enseignant: Enseignant, instant: Date): Promise<Seance[]> {
  const appels = await getAppels();
  const depuis = instant.getTime() - JOURS_RAPPEL_NON_SAISIS * JOUR_MS;
  return (await seancesDuProf(enseignant))
    .filter((s) => Date.parse(s.debut) >= depuis && etatSeance(s, appels[s.id], instant) === "non-saisi")
    .reverse();
}

export type ResultatAppel = { ok: true } | { ok: false; erreur: string; statut: 400 | 403 | 404 | 409 };

/**
 * Enregistre l'appel complet d'une séance (idempotent, règle 02) : les marques reçues
 * remplacent l'état précédent, et chaque changement de statut est ajouté à l'historique.
 */
export async function validerAppel(
  enseignant: Enseignant,
  seance: Seance,
  marquesRecues: Marques,
  motif: string | null,
  instant: Date,
): Promise<ResultatAppel> {
  const precedent = await getAppel(seance.id);
  if (!peutFaireAppel(enseignant, seance, precedent, instant)) {
    return { ok: false, erreur: "Vous ne pouvez pas faire l'appel de cette séance.", statut: 403 };
  }
  if (precedent && estVerrouille(seance, instant) && !motif?.trim()) {
    return { ok: false, erreur: "Cet appel est verrouillé : indiquez un motif pour le modifier.", statut: 409 };
  }

  // On ne garde que les étudiants de la liste d'appel, et uniquement les absents et retards.
  const inscrits = new Set((await listeAppel(seance)).map((e) => e.id));
  const marques: Marques = {};
  for (const [id, statut] of Object.entries(marquesRecues)) {
    if (inscrits.has(id) && (statut === "absent" || statut === "retard")) marques[id] = statut;
  }

  const le = instant.toISOString();
  const avant = precedent?.marques ?? {};
  const changements: ChangementHistorique[] = [];
  for (const id of new Set([...Object.keys(avant), ...Object.keys(marques)])) {
    const a: Statut = avant[id] ?? "present";
    const b: Statut = marques[id] ?? "present";
    if (a !== b) {
      changements.push({ seanceId: seance.id, etudiantId: id, avant: a, apres: b, enseignantId: enseignant.id, motif: motif?.trim() || null, le });
    }
  }

  const appel: Appel = {
    seanceId: seance.id,
    enseignantId: precedent?.enseignantId ?? enseignant.id,
    valideLe: precedent?.valideLe ?? le,
    modifieLe: precedent ? le : null,
    marques,
  };
  await ecrire((s) => {
    s.appels[seance.id] = appel;
    s.historique.push(...changements);
  });
  return { ok: true };
}
