import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import readXlsxFile from "read-excel-file/node";
import sharp from "sharp";
import { slug } from "@/lib/format";
import type { Annee, Etudiant } from "@/types";

/*
 * MODULE ÉTUDIANTS — « qui est dans quel groupe ? »
 *
 * Sources (données réelles, dépôt privé, règle 05) :
 * - data/Fiche Appel - … MMI1|2|3 … .xlsx : blocs « TD1 - G1 » suivis des colonnes NOM et Prénom ;
 * - data/trombinoscopes/MMI1|2|3/NOM Prénom.jpg : une photo par étudiant.
 *
 * - etudiantsDesGroupes() : liste d'appel des groupes demandés, triée par nom puis prénom ;
 * - nombreGroupes()       : nombre de groupes d'une promo (jamais codé en dur) ;
 * - photos()              : miniatures des étudiants demandés, en data URI.
 *
 * Lu une fois par processus serveur : relancer le serveur après avoir remplacé les fichiers.
 */

const DOSSIER_DONNEES = path.join(process.cwd(), "data");
const ENTETE_GROUPE = /^TD\s*(\d)\s*-\s*G(\d+)$/i;
const EXTENSIONS_IMAGE = new Set([".jpg", ".jpeg", ".png", ".webp"]);
/** Côté de la miniature (px) : 2× la taille d'affichage (44 px) pour les écrans haute densité. */
const COTE_MINIATURE = 96;

type Cellule = string | number | boolean | Date | null;

function texte(valeur: Cellule): string {
  return valeur === null || valeur === undefined ? "" : String(valeur).replace(/ /g, " ").replace(/\s+/g, " ").trim();
}

/** Lit les fiches d'appel Excel : un bloc par groupe. */
async function lireFichesAppel(): Promise<Etudiant[]> {
  const fichiers = (await readdir(DOSSIER_DONNEES)).filter((f) => /MMI[123].*\.xlsx$/i.test(f));
  const etudiants: Etudiant[] = [];

  for (const fichier of fichiers) {
    const annee = Number(/MMI(\d)/i.exec(fichier)?.[1]);
    const lignes = (await readXlsxFile(path.join(DOSSIER_DONNEES, fichier)))[0]?.data as Cellule[][] | undefined;
    if (!lignes) continue;

    lignes.forEach((ligne, r) => {
      ligne.forEach((cellule, c) => {
        const entete = ENTETE_GROUPE.exec(texte(cellule));
        if (!entete) return;
        const groupeId = `BUT${annee}-G${entete[2]}`;

        for (let i = r + 1; i < lignes.length; i++) {
          if (ENTETE_GROUPE.test(texte(lignes[i][c]))) break;
          const nom = texte(lignes[i][c + 1]);
          const prenom = texte(lignes[i][c + 2]);
          if (!nom && !prenom) break;
          etudiants.push({ id: slug(`${groupeId}-${nom}-${prenom}`), nom: nom.toUpperCase(), prenom, groupeId });
        }
      });
    });
  }

  return etudiants;
}

/**
 * Clé de rapprochement fiche d'appel ↔ photo : mots du nom et du prénom, sans accents,
 * en minuscules et triés (l'ordre des prénoms ou un tiret en plus ne gênent pas).
 * Le suffixe « - CA » ajouté au nom des alternants dans les fiches est ignoré.
 */
function clePhoto(nomEtPrenom: string): string {
  return nomEtPrenom
    .replace(/\s+-\s+CA\b/i, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

/** Photos disponibles d'une promo : clé (voir clePhoto) → chemin du fichier. */
async function lireTrombinoscope(annee: Annee): Promise<Map<string, string>> {
  const dossier = path.join(DOSSIER_DONNEES, "trombinoscopes", `MMI${annee}`);
  const parCle = new Map<string, string>();
  let fichiers: string[];
  try {
    fichiers = await readdir(dossier);
  } catch {
    return parCle; // Promo sans trombinoscope : les initiales restent affichées.
  }
  for (const fichier of fichiers) {
    const extension = path.extname(fichier);
    if (EXTENSIONS_IMAGE.has(extension.toLowerCase())) {
      parCle.set(clePhoto(path.basename(fichier, extension)), path.join(dossier, fichier));
    }
  }
  return parCle;
}

interface Donnees {
  etudiants: Etudiant[];
  /** Identifiant étudiant → chemin de sa photo. Ne quitte jamais le serveur (règle 05). */
  cheminsPhotos: Map<string, string>;
}

let cache: Promise<Donnees> | null = null;

async function charger(): Promise<Donnees> {
  const [etudiants, ...trombinoscopes] = await Promise.all([
    lireFichesAppel(),
    lireTrombinoscope(1),
    lireTrombinoscope(2),
    lireTrombinoscope(3),
  ]);
  const cheminsPhotos = new Map<string, string>();
  for (const etudiant of etudiants) {
    const annee = Number(etudiant.groupeId.charAt(3));
    const chemin = trombinoscopes[annee - 1]?.get(clePhoto(`${etudiant.nom} ${etudiant.prenom}`));
    if (chemin) cheminsPhotos.set(etudiant.id, chemin);
  }
  return { etudiants, cheminsPhotos };
}

function donnees(): Promise<Donnees> {
  cache ??= charger();
  return cache;
}

/** Liste d'appel : étudiants des groupes demandés, sans doublon, triés par nom puis prénom. */
export async function etudiantsDesGroupes(groupeIds: string[]): Promise<Etudiant[]> {
  const groupes = new Set(groupeIds);
  return (await donnees()).etudiants
    .filter((e) => groupes.has(e.groupeId))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"));
}

/** Nombre de groupes d'une promo, lu dans les fiches d'appel. */
export async function nombreGroupes(annee: Annee): Promise<number> {
  return new Set((await donnees()).etudiants.filter((e) => e.groupeId.startsWith(`BUT${annee}-`)).map((e) => e.groupeId)).size;
}

// Miniatures déjà calculées (évite de relire le disque à chaque affichage).
const miniatures = new Map<string, Promise<string>>();

/** Miniature carrée d'une photo, en data URI WebP de quelques Ko : aucune URL publique (règle 05). */
async function miniature(chemin: string): Promise<string> {
  const contenu = await sharp(await readFile(chemin))
    .rotate()
    .resize(COTE_MINIATURE, COTE_MINIATURE, { fit: "cover", position: "attention" })
    .webp({ quality: 70 })
    .toBuffer();
  return `data:image/webp;base64,${contenu.toString("base64")}`;
}

/**
 * Photos des étudiants demandés ({ etudiantId: data URI }) ; les étudiants sans photo sont absents du résultat.
 * L'appelant a déjà vérifié que l'enseignant a le droit de voir cette liste (règle 05).
 */
export async function photos(etudiantIds: string[]): Promise<Record<string, string>> {
  const { cheminsPhotos } = await donnees();
  const entrees = await Promise.all(
    etudiantIds.map(async (id) => {
      const chemin = cheminsPhotos.get(id);
      if (!chemin) return null;
      let encodee = miniatures.get(chemin);
      if (!encodee) {
        encodee = miniature(chemin);
        miniatures.set(chemin, encodee);
      }
      return [id, await encodee] as const;
    }),
  );
  return Object.fromEntries(entrees.filter((e) => e !== null));
}

/** Domaine des adresses étudiantes ; ETUDIANT_EMAIL_DOMAINE (.env.local) permet d'en utiliser un autre. */
const DOMAINE_EMAIL_ETUDIANT = process.env.ETUDIANT_EMAIL_DOMAINE ?? "etu.unilim.fr";

function partieAdresse(texte: string): string {
  return texte
    .replace(/\s+-\s+CA\b/i, "") // suffixe des alternants dans les fiches d'appel
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Adresse e-mail d'un étudiant, calculée à partir de son nom : « prenom.nom@etu.unilim.fr »
 * (accents retirés, espaces et apostrophes remplacés par des tirets).
 * Les fiches d'appel ne contiennent pas d'adresse : ce calcul peut être faux pour certains noms.
 * L'adresse n'est jamais stockée en base.
 */
export function emailEtudiant(etudiant: Pick<Etudiant, "nom" | "prenom">): string {
  return `${partieAdresse(etudiant.prenom)}.${partieAdresse(etudiant.nom)}@${DOMAINE_EMAIL_ETUDIANT}`;
}
