import type { Etudiant, Seance, TypeSeance } from "@/types";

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

const formatJourLong = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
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

/** AAAA-MM-JJ → « Mardi 17 novembre » */
export function jourLong(jour: string): string {
  return majuscule(formatJourLong.format(new Date(`${jour}T12:00:00Z`)));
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
