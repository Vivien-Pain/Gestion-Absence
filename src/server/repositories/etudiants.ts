import "server-only";
import type { Annee, Etudiant, Groupe, Seance } from "@/types";
import { lireFichesAppel } from "@/server/sources/fiches-appel";
import { clePhoto, lireTrombinoscopes } from "@/server/sources/trombinoscopes";

interface Donnees {
  groupes: Groupe[];
  etudiants: Etudiant[];
  /** Identifiant étudiant → chemin de sa photo. Ne quitte jamais le serveur. */
  photos: Map<string, string>;
}

// Chargé une fois par processus serveur. À remplacer par la base de données (règle 03).
let cache: Promise<Donnees> | null = null;

async function charger(): Promise<Donnees> {
  const [{ groupes, etudiants }, trombinoscopes] = await Promise.all([lireFichesAppel(), lireTrombinoscopes()]);
  const anneeDuGroupe = new Map<string, Annee>(groupes.map((g) => [g.id, g.annee]));
  const photos = new Map<string, string>();

  const avecPhoto = etudiants.map((etudiant) => {
    const annee = anneeDuGroupe.get(etudiant.groupeId);
    const chemin = annee ? trombinoscopes.get(annee)?.get(clePhoto(etudiant.nom, etudiant.prenom)) : undefined;
    if (chemin) photos.set(etudiant.id, chemin);
    return { ...etudiant, photo: Boolean(chemin) };
  });

  return { groupes, etudiants: avecPhoto, photos };
}

function donnees(): Promise<Donnees> {
  cache ??= charger();
  return cache;
}

export async function getGroupes(): Promise<Groupe[]> {
  return (await donnees()).groupes;
}

export async function getNombreGroupes(annee: Annee): Promise<number> {
  return (await getGroupes()).filter((g) => g.annee === annee).length;
}

/** Liste d'appel : étudiants de tous les groupes de la séance, triés par nom puis prénom. */
export async function getEtudiantsDeSeance(seance: Pick<Seance, "groupeIds">): Promise<Etudiant[]> {
  const groupes = new Set(seance.groupeIds);
  return (await donnees()).etudiants
    .filter((e) => groupes.has(e.groupeId))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"));
}

/** Chemin du fichier photo d'un étudiant, s'il en a une. Réservé au service des photos (règle 05). */
export async function getCheminPhoto(etudiantId: string): Promise<string | undefined> {
  return (await donnees()).photos.get(etudiantId);
}
