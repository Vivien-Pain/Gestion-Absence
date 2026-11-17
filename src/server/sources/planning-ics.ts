import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { FUSEAU, slug } from "@/lib/format";
import type { Annee, Enseignant, Seance, TypeSeance } from "@/types";

/*
 * Lecture des plannings ICS (un fichier par promo : mmi1.ics, mmi2.ics, mmi3.ics).
 * Format des titres observé :
 *   « R1.17 TD CRESPIN Benoit\, BUT1-G3.BUT1-G4 »
 *   « [ANNULÉ] R1.01 TD ADAMCZYK Natacha\, BUT1-G1.BUT1-G2 »
 *   « SAÉ 5.Crea.01 Autonomie NON AFFECTE\, BUT3-G1 »
 *   « R3.12 TD MORA Frédéric\, BUT2-G1.BUT2-G2.JS »
 */

const TYPES: Record<string, TypeSeance> = { CM: "cm", TD: "td", TP: "tp", Autonomie: "autonomie" };
const NON_ENSEIGNANTS = new Set(["NON AFFECTE", "A TROUVER", "SI Besoin"]);

interface EvenementBrut {
  uid: string;
  debut: string | null;
  fin: string | null;
  titre: string;
  salle: string;
}

/** Décalage (ms) entre l'heure de Paris et UTC à un instant donné. */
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

/** « 20260901T083000Z » (UTC) ou « 20260901T083000 » (heure de Paris) → ISO UTC. Null pour une journée entière. */
function dateIcs(valeur: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(valeur);
  if (!m) return null;
  const [, a, mo, j, h, mi, s, z] = m;
  const commeUtc = Date.UTC(+a, +mo - 1, +j, +h, +mi, +s);
  if (z) return new Date(commeUtc).toISOString();
  const premier = commeUtc - decalageParis(commeUtc);
  return new Date(commeUtc - decalageParis(premier)).toISOString();
}

function texteIcs(valeur: string): string {
  return valeur.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

function lireEvenements(contenu: string): EvenementBrut[] {
  const deplie = contenu.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  return deplie
    .split("BEGIN:VEVENT")
    .slice(1)
    .map((bloc) => {
      const props = new Map<string, string>();
      for (const ligne of bloc.split("\n")) {
        const i = ligne.indexOf(":");
        if (i <= 0) continue;
        const cle = ligne.slice(0, i).split(";")[0];
        if (!props.has(cle)) props.set(cle, ligne.slice(i + 1));
      }
      return {
        uid: props.get("UID") ?? "",
        debut: dateIcs(props.get("DTSTART") ?? ""),
        fin: dateIcs(props.get("DTEND") ?? ""),
        titre: texteIcs(props.get("SUMMARY") ?? ""),
        salle: texteIcs(props.get("LOCATION") ?? ""),
      };
    });
}

function estNomEnseignant(texte: string): boolean {
  return !NON_ENSEIGNANTS.has(texte) && /^[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ' -]+ [A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ][\p{L}' -]*$/u.test(texte);
}

export function versEnseignant(libelle: string): Enseignant {
  const mots = libelle.split(" ");
  const nomMots: string[] = [];
  while (mots.length > 1 && /^[A-ZÀ-ÖØ-Þ'-]+$/.test(mots[0])) nomMots.push(mots.shift() as string);
  return { id: slug(libelle), nom: nomMots.join(" "), prenom: mots.join(" "), libellePlanning: libelle, email: null };
}

interface TitreAnalyse {
  matiere: string;
  type: TypeSeance;
  enseignants: string[];
  groupeIds: string[];
  options: string[];
  annulee: boolean;
  evaluation: boolean;
}

export function analyserTitre(titreBrut: string): TitreAnalyse {
  const annulee = /\[ANNUL[ÉE]\]/i.test(titreBrut);
  const evaluation = /\[EVAL\]/i.test(titreBrut);
  const titre = titreBrut.replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();

  const groupeIds = Array.from(new Set(Array.from(titre.matchAll(/BUT([123])-G(\d)(?!\d)/g), (m) => `BUT${m[1]}-G${m[2]}`)));

  // Partie « matière type enseignant(s) » avant la dernière virgule, groupes après.
  const virgule = titre.lastIndexOf(", ");
  let tete = titre;
  let options: string[] = [];
  if (virgule >= 0 && /BUT\d/.test(titre.slice(virgule + 2))) {
    tete = titre.slice(0, virgule);
    options = titre
      .slice(virgule + 2)
      .split(/[.\s]+/)
      .filter((t) => /^[A-Z]{2,4}$/.test(t) && !t.startsWith("BUT"));
  }
  tete = tete.replace(/\S*BUT\d-G\d\S*/g, "").replace(/\s+/g, " ").trim();

  const mots = tete.split(" ");
  const iType = mots.findIndex((m, i) => i > 0 && m in TYPES);
  if (iType < 0) {
    return { matiere: tete, type: "autre", enseignants: [], groupeIds, options, annulee, evaluation };
  }
  const enseignants = mots
    .slice(iType + 1)
    .join(" ")
    .split(", ")
    .map((e) => e.trim())
    .filter(estNomEnseignant);

  return {
    matiere: mots.slice(0, iType).join(" "),
    type: TYPES[mots[iType]],
    enseignants,
    groupeIds,
    options,
    annulee,
    evaluation,
  };
}

/** Fichiers sources (plannings ICS, fiches d'appel) : src/data. */
export function cheminDonnees(fichier = ""): string {
  return path.join(process.cwd(), "src", "data", fichier);
}

/** Lit tous les fichiers mmiN.ics du dossier de données. */
export async function lirePlanning(): Promise<Seance[]> {
  const fichiers = (await readdir(cheminDonnees())).filter((f) => /^mmi[123]\.ics$/i.test(f));
  const seances = new Map<string, Seance>();

  for (const fichier of fichiers) {
    const anneeFichier = Number(/mmi(\d)/i.exec(fichier)?.[1]) as Annee;
    const contenu = await readFile(cheminDonnees(fichier), "utf-8");

    for (const ev of lireEvenements(contenu)) {
      if (!ev.uid || !ev.debut || !ev.fin || seances.has(ev.uid)) continue;
      const t = analyserTitre(ev.titre);
      const annee = (Number(t.groupeIds[0]?.charAt(3)) || anneeFichier) as Annee;
      seances.set(ev.uid, {
        id: ev.uid,
        debut: ev.debut,
        fin: ev.fin,
        matiere: t.matiere || ev.titre,
        type: t.type,
        annee,
        enseignants: t.enseignants,
        enseignantIds: t.enseignants.map(slug),
        groupeIds: t.groupeIds,
        options: t.options,
        salle: ev.salle,
        annulee: t.annulee,
        evaluation: t.evaluation,
        appelable: ["cm", "td", "tp"].includes(t.type) && t.groupeIds.length > 0 && !t.annulee,
      });
    }
  }

  return Array.from(seances.values()).sort((a, b) => a.debut.localeCompare(b.debut));
}
