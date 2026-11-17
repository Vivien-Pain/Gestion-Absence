"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button, CheckIcon, SearchIcon, TextField } from "@/components/ui";
import { nomComplet, pluriel } from "@/lib/format";
import { enregistrerAppelAction } from "@/server/actions/appel";
import type { Etudiant, Marques, StatutMarque } from "@/types";
import { StudentRow } from "./student-row";

interface AttendanceSheetProps {
  seanceId: string;
  etudiants: Etudiant[];
  marquesInitiales: Marques;
  /** Appel déjà fait et verrouillé : un motif est demandé pour le modifier. */
  verrouille: boolean;
}

export function AttendanceSheet({ seanceId, etudiants, marquesInitiales, verrouille }: AttendanceSheetProps) {
  const router = useRouter();
  const [marques, setMarques] = useState<Marques>(marquesInitiales);
  const [recherche, setRecherche] = useState("");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, demarrerEnvoi] = useTransition();

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q ? etudiants.filter((e) => nomComplet(e).toLowerCase().includes(q)) : etudiants;
  }, [etudiants, recherche]);

  const absents = etudiants.filter((e) => marques[e.id] === "absent").length;
  const retards = etudiants.filter((e) => marques[e.id] === "retard").length;

  // Toucher le bouton actif remet l'étudiant présent.
  function basculer(id: string, statut: StatutMarque) {
    setMarques((prev) => {
      const suivant = { ...prev };
      if (suivant[id] === statut) delete suivant[id];
      else suivant[id] = statut;
      return suivant;
    });
  }

  function valider() {
    setErreur(null);
    demarrerEnvoi(async () => {
      const resultat = await enregistrerAppelAction(seanceId, marques, verrouille ? motif : null);
      if (resultat.ok) router.push(`/appel/${encodeURIComponent(seanceId)}/confirmation`);
      else setErreur(resultat.erreur);
    });
  }

  const resume =
    absents === 0 && retards === 0 ? "Tout le monde est là" : `${pluriel(absents, "absent")} · ${pluriel(retards, "retard")}`;

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">Tous présents par défaut.</p>
        <Link href="/cours" className="text-sm font-medium text-primary hover:text-primary-hover lg:hidden">
          Pas le bon cours ?
        </Link>
        <div className="hidden md:block md:w-80">
          <TextField
            id="recherche"
            label="Rechercher un étudiant"
            hideLabel
            type="search"
            placeholder="Rechercher un étudiant"
            icon={<SearchIcon />}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>
      </div>

      {etudiants.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
          Aucun étudiant trouvé pour les groupes de cette séance.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {visibles.map((etudiant) => (
            <StudentRow
              key={etudiant.id}
              etudiant={etudiant}
              statut={marques[etudiant.id] ?? "present"}
              photo={
                etudiant.photo
                  ? `/api/seances/${encodeURIComponent(seanceId)}/etudiants/${encodeURIComponent(etudiant.id)}/photo`
                  : undefined
              }
              onChange={(statut) => basculer(etudiant.id, statut)}
            />
          ))}
        </ul>
      )}
      {etudiants.length > 0 && visibles.length === 0 && (
        <p className="py-6 text-center text-sm text-ink-muted">Aucun étudiant ne correspond à la recherche.</p>
      )}

      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 border-t border-line bg-surface px-4 pb-6 pt-3 md:bottom-4 md:mx-0 md:rounded-2xl md:border md:pb-3 md:shadow-lg">
        {verrouille && (
          <TextField
            id="motif"
            label="Motif de la modification (appel verrouillé)"
            placeholder="ex. arrivé en retard, finalement présent"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        )}
        {erreur && (
          <p role="alert" className="text-sm font-medium text-primary-hover">
            {erreur}
          </p>
        )}
        <div className="flex items-center gap-3">
          <div className="flex flex-1 flex-col">
            <span className="font-semibold" aria-live="polite">
              {resume}
            </span>
            <span className="text-xs text-ink-muted">Retoucher un bouton = présent</span>
          </div>
          <Button size="lg" onClick={valider} disabled={envoi || etudiants.length === 0} className="min-w-36">
            <CheckIcon />
            {envoi ? "Envoi…" : "Valider"}
          </Button>
        </div>
      </div>
    </div>
  );
}
