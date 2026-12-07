import type { Etudiant, EtatJustification, Seance, TypeSeance } from "@/types";

export const FUSEAU = "Europe/Paris";

const formatJour = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const formatHeure = new Intl.DateTimeFormat("fr-FR", {
  timeZone: FUSEAU,
  hour: "2-digit",
  minute: "2-digit",
});

const formatJourCourt = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Date ISO → jour à Paris au format AAAA-MM-JJ */
export function jourParis(iso: string | Date): string {
  return formatJour.format(typeof iso === "string" ? new Date(iso) : iso);
}

/** Date ISO → heure à Paris « 08:30 » */
export function heureParis(iso: string): string {
  return formatHeure.format(new Date(iso));
}

/** AAAA-MM-JJ → « Mar. 17 nov. » */
export function jourCourt(jour: string): string {
  return majuscule(formatJourCourt.format(new Date(`${jour}T12:00:00Z`)));
}

/** « 1 absent », « 2 absents » */
export function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

export function nomComplet(etudiant: Pick<Etudiant, "nom" | "prenom">): string {
  return `${etudiant.prenom} ${etudiant.nom}`;
}

export function initiales(personne: Pick<Etudiant, "nom" | "prenom">): string {
  return `${personne.prenom.charAt(0)}${personne.nom.charAt(0)}`.toUpperCase();
}

export function horaire(seance: Pick<Seance, "debut" | "fin">): string {
  return `${heureParis(seance.debut)} – ${heureParis(seance.fin)}`;
}

const types: Record<TypeSeance, string> = {
  cm: "CM",
  td: "TD",
  tp: "TP",
  autonomie: "Autonomie",
  autre: "Autre",
};

export function libelleType(type: TypeSeance): string {
  return types[type];
}

/** « BUT3 · G1, G2 » ou « BUT1 · toute la promo » */
export function libelleGroupes(seance: Pick<Seance, "annee" | "groupeIds">, groupesDeLaPromo: number): string {
  if (seance.groupeIds.length === 0) return `BUT${seance.annee}`;
  if (groupesDeLaPromo > 0 && seance.groupeIds.length >= groupesDeLaPromo) return `BUT${seance.annee} · toute la promo`;
  const numeros = seance.groupeIds.map((id) => id.split("-")[1]);
  return `BUT${seance.annee} · ${numeros.join(", ")}`;
}

/** Texte sans accents, minuscules, mots séparés par des tirets. */
export function slug(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ---------- Administration ---------- */

/** Mois (1–12, heure de Paris) où commence l'année universitaire : août. */
const MOIS_RENTREE = 8;

/** Date ISO → « 2026-2027 » (l'année universitaire commence en août). */
export function anneeUniversitaire(iso: string): string {
  const [annee, mois] = jourParis(iso).split("-").map(Number);
  return mois >= MOIS_RENTREE ? `${annee}-${annee + 1}` : `${annee - 1}-${annee}`;
}

/**
 * Semestre d'une absence : « S5 ».
 * D'abord le code de la ressource (« R5.DWeb-DI.05 », « SAÉ 5.Crea.01 » → S5),
 * sinon la promo du groupe (« BUT3-G3 ») et la date : août–janvier = semestre impair, février–juillet = pair.
 */
export function semestre(matiere: string, groupe: string, iso: string): string {
  const code = /^(?:R|SA[ÉE])\s*(\d)/i.exec(matiere.trim());
  if (code) return `S${code[1]}`;
  const annee = Number(/^BUT(\d)/.exec(groupe)?.[1]);
  if (!annee) return "—";
  const mois = Number(jourParis(iso).split("-")[1]);
  const impair = mois >= MOIS_RENTREE || mois === 1;
  return `S${(annee - 1) * 2 + (impair ? 1 : 2)}`;
}

const etats: Record<EtatJustification, string> = {
  en_attente: "En attente de justification",
  justifiee: "Justifiée",
  non_justifiee: "Non justifiée",
};

export function libelleEtat(etat: EtatJustification): string {
  return etats[etat];
}

/** Date ISO → « 17/11/2026 08:30 » (heure de Paris). */
export function dateHeureParis(iso: string): string {
  const [annee, mois, jour] = jourParis(iso).split("-");
  return `${jour}/${mois}/${annee} ${heureParis(iso)}`;
}
