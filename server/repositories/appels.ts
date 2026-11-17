import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Appel, ChangementHistorique } from "@/types";

/*
 * Stockage provisoire des appels dans un fichier JSON (.data/appels.json),
 * en attendant la base MySQL (règle 03). L'interface de ce module ne doit pas
 * changer au moment de passer à la base.
 */

interface Stockage {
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

async function ecrire(modifier: (s: Stockage) => void): Promise<void> {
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

/** Enregistre l'appel et ses changements dans une seule écriture. */
export function enregistrerAppel(appel: Appel, changements: ChangementHistorique[]): Promise<void> {
  return ecrire((s) => {
    s.appels[appel.seanceId] = appel;
    s.historique.push(...changements);
  });
}
