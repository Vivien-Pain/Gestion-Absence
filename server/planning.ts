import "server-only";
import { jourParis } from "@/lib/format";
import { idEnseignant } from "@/server/enseignants";
import { etudiantsDesGroupes } from "@/server/etudiants";
import { dateIcsVersIso, estAVenir, estEnCours } from "@/server/heure";
import type { Annee, Enseignant, Etudiant, Seance, TypeSeance } from "@/types";

/*
 * MODULE PLANNING — « prof + heure → séance → groupes → étudiants »
 *
 * 1. Télécharge les plannings ICS (mmi1.ics, mmi2.ics, mmi3.ics) du dépôt GitHub de F. Mora,
 *    relus au plus toutes les 15 minutes.
 * 2. Découpe le titre de chaque événement :
 *      « R5.DWeb-DI.05 TD MORA Frédéric\, BUT3-G3 »
 *         matière       type  prof            groupes
 * 3. Croise le prof (module enseignants) et l'heure (module heure) :
 *      seanceEnCours(prof, maintenant) → la séance à afficher ;
 *      listeAppel(seance)              → les étudiants de ses groupes (module etudiants).
 */

const PLANNING_ICS_URL_DEFAUT = "https://raw.githubusercontent.com/frederic-mora/edt-ics/main/ics";
/** Le planning en ligne est relu au plus toutes les 15 minutes (règle 03). */
const DUREE_CACHE_PLANNING_MS = 15 * 60_000;

const TYPES: Record<string, TypeSeance> = { CM: "cm", TD: "td", TP: "tp", Autonomie: "autonomie" };
const NON_ENSEIGNANTS = new Set(["NON AFFECTE", "A TROUVER", "SI Besoin"]);

/* ---------- Lecture du fichier ICS ---------- */

interface EvenementBrut {
  uid: string;
  debut: string | null;
  fin: string | null;
  titre: string;
  salle: string;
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
        debut: dateIcsVersIso(props.get("DTSTART") ?? ""),
        fin: dateIcsVersIso(props.get("DTEND") ?? ""),
        titre: texteIcs(props.get("SUMMARY") ?? ""),
        salle: texteIcs(props.get("LOCATION") ?? ""),
      };
    });
}

/* ---------- Analyse du titre d'une séance ---------- */

function estNomEnseignant(texte: string): boolean {
  return !NON_ENSEIGNANTS.has(texte) && /^[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ' -]+ [A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ][\p{L}' -]*$/u.test(texte);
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

/** « [EVAL] R5.DWeb-DI.05 TD MORA Frédéric, BUT3-G3 » → matière, type, profs, groupes… Tout nouveau format s'ajoute ici. */
function analyserTitre(titreBrut: string): TitreAnalyse {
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

  return { matiere: mots.slice(0, iType).join(" "), type: TYPES[mots[iType]], enseignants, groupeIds, options, annulee, evaluation };
}

/* ---------- Téléchargement et cache ---------- */

async function telechargerPlanning(annee: Annee): Promise<string> {
  const base = (process.env.PLANNING_ICS_URL ?? PLANNING_ICS_URL_DEFAUT).replace(/\/+$/, "");
  const url = `${base}/mmi${annee}.ics`;
  const reponse = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!reponse.ok) throw new Error(`Planning MMI${annee} indisponible (${reponse.status}) : ${url}`);
  return reponse.text();
}

/** Télécharge les plannings des trois promos. Échoue si l'un d'eux est indisponible (pas de planning partiel). */
async function lirePlanning(): Promise<Seance[]> {
  const contenus = await Promise.all(([1, 2, 3] as const).map(async (annee) => [annee, await telechargerPlanning(annee)] as const));
  const seances = new Map<string, Seance>();

  for (const [anneeFichier, contenu] of contenus) {
    for (const ev of lireEvenements(contenu)) {
      if (!ev.uid || !ev.debut || !ev.fin || seances.has(ev.uid)) continue;
      const t = analyserTitre(ev.titre);
      seances.set(ev.uid, {
        id: ev.uid,
        debut: ev.debut,
        fin: ev.fin,
        matiere: t.matiere || ev.titre,
        type: t.type,
        annee: (Number(t.groupeIds[0]?.charAt(3)) || anneeFichier) as Annee,
        enseignants: t.enseignants,
        enseignantIds: t.enseignants.map(idEnseignant),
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

let cache: { seances: Promise<Seance[]>; chargeLe: number } | null = null;

/** Toutes les séances, triées par début. Si GitHub ne répond pas, le dernier planning chargé reste utilisé. */
export function getSeances(): Promise<Seance[]> {
  const instant = Date.now();
  if (!cache || instant - cache.chargeLe > DUREE_CACHE_PLANNING_MS) {
    const precedent = cache?.seances;
    const seances = lirePlanning().catch((erreur: unknown) => {
      if (precedent) return precedent;
      throw erreur;
    });
    const entree = { seances, chargeLe: instant };
    cache = entree;
    // Premier chargement en échec : on réessaiera au prochain appel.
    seances.catch(() => {
      if (cache === entree) cache = null;
    });
  }
  return cache.seances;
}

/* ---------- Croisement prof + heure ---------- */

export async function getSeance(id: string): Promise<Seance | undefined> {
  return (await getSeances()).find((s) => s.id === id);
}

/** Séances animées par ce prof. */
export async function seancesDuProf(enseignant: Enseignant): Promise<Seance[]> {
  return (await getSeances()).filter((s) => s.enseignantIds.includes(enseignant.id));
}

/** LA question de l'appli : quel cours ce prof a-t-il maintenant ? */
export async function seanceEnCours(enseignant: Enseignant, instant: Date): Promise<Seance | undefined> {
  return (await seancesDuProf(enseignant)).find((s) => s.appelable && estEnCours(s, instant));
}

export async function prochaineSeance(enseignant: Enseignant, instant: Date): Promise<Seance | undefined> {
  return (await seancesDuProf(enseignant)).find((s) => s.appelable && estAVenir(s, instant));
}

/** Séances du prof un jour donné (AAAA-MM-JJ, heure de Paris). */
export async function seancesDuJour(enseignant: Enseignant, jour: string): Promise<Seance[]> {
  return (await seancesDuProf(enseignant)).filter((s) => jourParis(s.debut) === jour);
}

/** Administration : toutes les séances appelables d'un jour (AAAA-MM-JJ, heure de Paris), tous enseignants confondus. */
export async function seancesAppelablesDuJour(jour: string): Promise<Seance[]> {
  return (await getSeances()).filter((s) => s.appelable && jourParis(s.debut) === jour);
}

/** Jours (AAAA-MM-JJ) où le prof a au moins une séance, triés. */
export async function joursDuProf(enseignant: Enseignant): Promise<string[]> {
  return Array.from(new Set((await seancesDuProf(enseignant)).map((s) => jourParis(s.debut)))).sort();
}

/** Remplacement : séances de n'importe quel prof qui ont lieu maintenant, filtrées par matière, salle ou groupe. */
export async function seancesEnCoursRecherche(recherche: string, instant: Date): Promise<Seance[]> {
  const q = recherche.trim().toLowerCase();
  return (await getSeances()).filter(
    (s) => s.appelable && estEnCours(s, instant) && [s.matiere, s.salle, ...s.groupeIds].some((v) => v.toLowerCase().includes(q)),
  );
}

/** Liste d'appel de la séance : étudiants de tous les groupes cités dans son titre. */
export function listeAppel(seance: Pick<Seance, "groupeIds">): Promise<Etudiant[]> {
  return etudiantsDesGroupes(seance.groupeIds);
}
