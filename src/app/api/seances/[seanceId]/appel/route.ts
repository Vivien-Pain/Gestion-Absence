import { revalidatePath } from "next/cache";
import type { Marques, StatutMarque } from "@/types";
import { validerAppel } from "@/server/services/appel";
import { enseignantConnecte, maintenant } from "@/server/services/contexte";

interface AbsenceRecue {
  etudiant_id: string;
  type: StatutMarque;
}

interface DonneesAppel {
  absences: AbsenceRecue[];
  motif: string | null;
}

function estObjet(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function analyserDonnees(value: unknown): DonneesAppel | null {
  if (!estObjet(value) || !Array.isArray(value.absences)) return null;
  if (value.motif !== null && typeof value.motif !== "string") return null;

  const ids = new Set<string>();
  const absences: AbsenceRecue[] = [];
  for (const absence of value.absences) {
    if (
      !estObjet(absence) ||
      typeof absence.etudiant_id !== "string" ||
      absence.etudiant_id.length === 0 ||
      (absence.type !== "absent" && absence.type !== "retard") ||
      ids.has(absence.etudiant_id)
    ) {
      return null;
    }

    ids.add(absence.etudiant_id);
    absences.push({ etudiant_id: absence.etudiant_id, type: absence.type });
  }

  return { absences, motif: value.motif };
}

export async function PUT(request: Request, context: { params: Promise<{ seanceId: string }> }) {
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return Response.json({ erreur: "Le corps de la requête doit être un JSON valide." }, { status: 400 });
  }

  const donnees = analyserDonnees(corps);
  if (!donnees) return Response.json({ erreur: "Données d'appel invalides." }, { status: 400 });

  const { seanceId } = await context.params;
  const marques: Marques = Object.fromEntries(donnees.absences.map(({ etudiant_id, type }) => [etudiant_id, type]));
  const resultat = await validerAppel(
    await enseignantConnecte(),
    seanceId,
    marques,
    donnees.motif,
    await maintenant(),
  );

  if (!resultat.ok) {
    return Response.json({ erreur: resultat.erreur }, { status: resultat.statut });
  }

  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
