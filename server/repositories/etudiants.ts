import "server-only";
import type { Annee, Etudiant, Groupe, Seance } from "@/types";
import { lireFichesAppel } from "@/server/sources/fiches-appel";
import { clePhoto, lireMiniature, lireTrombinoscopes } from "@/server/sources/trombinoscopes";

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

  for (const etudiant of etudiants) {
    const annee = anneeDuGroupe.get(etudiant.groupeId);
    const chemin = annee ? trombinoscopes.get(annee)?.get(clePhoto(etudiant.nom, etudiant.prenom)) : undefined;
    if (chemin) photos.set(etudiant.id, chemin);
  }

  return { groupes, etudiants, photos };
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

// Miniatures déjà calculées, en data URI (évite de relire le disque à chaque affichage).
const photosEncodees = new Map<string, Promise<string>>();

/**
 * Miniatures des photos des étudiants demandés, en data URI à insérer directement dans la page
 * (pas de route publique vers les fichiers). Les étudiants sans photo sont absents du résultat.
 * L'appelant vérifie que l'enseignant a le droit de voir cette liste (règle 05).
 */
export async function getPhotos(etudiantIds: string[]): Promise<Record<string, string>> {
  const { photos } = await donnees();
  const entrees = await Promise.all(
    etudiantIds.map(async (id) => {
      const chemin = photos.get(id);
      if (!chemin) return null;
      let encodee = photosEncodees.get(chemin);
      if (!encodee) {
        encodee = lireMiniature(chemin);
        photosEncodees.set(chemin, encodee);
      }
      return [id, await encodee] as const;
    }),
  );
  return Object.fromEntries(entrees.filter((e) => e !== null));
}
