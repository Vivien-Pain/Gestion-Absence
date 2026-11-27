import "server-only";
import { FUSEAU, slug } from "@/lib/format";
import type { Annee, Enseignant, Seance, TypeSeance } from "@/types";

/*
 * Lecture des plannings ICS (un fichier par promo : mmi1.ics, mmi2.ics, mmi3.ics),
 * récupérés directement sur le dépôt GitHub de F. Mora (frederic-mora/edt-ics),
  tenu à jour à partir de l'emploi du temps de l'université.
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

/** Dossier des plannings en ligne ; PLANNING_ICS_URL (.env.local) permet d'en utiliser un autre. */
export const PLANNING_ICS_URL_DEFAUT = "https://raw.githubusercontent.com/frederic-mora/edt-ics/main/ics";

async function telechargerPlanning(annee: Annee): Promise<string> {
  const base = (process.env.PLANNING_ICS_URL ?? PLANNING_ICS_URL_DEFAUT).replace(/\/+$/, "");
  const url = `${base}/mmi${annee}.ics`;
  const reponse = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!reponse.ok) throw new Error(`Planning MMI${annee} indisponible (${reponse.status}) : ${url}`);
  return reponse.text();
}

/** Télécharge les plannings des trois promos. Échoue si l'un d'eux est indisponible (pas de planning partiel). */
export async function lirePlanning(): Promise<Seance[]> {
  const contenus = await Promise.all(([1, 2, 3] as const).map(async (annee) => [annee, await telechargerPlanning(annee)] as const));
  const seances = new Map<string, Seance>();

  for (const [anneeFichier, contenu] of contenus) {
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
