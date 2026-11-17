"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, CheckIcon, SearchIcon, TextField } from "@/components/ui";
import { nomComplet, pluriel } from "@/lib/format";
import type { Etudiant, Marques, Seance, Statut } from "@/lib/types";
import { StudentRow } from "./student-row";

interface AttendanceSheetProps {
  seance: Seance;
  etudiants: Etudiant[];
  marquesInitiales: Marques;
}

export function AttendanceSheet({ seance, etudiants, marquesInitiales }: AttendanceSheetProps) {
  const router = useRouter();
  const [marques, setMarques] = useState<Marques>(marquesInitiales);
  const [recherche, setRecherche] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q ? etudiants.filter((e) => nomComplet(e).toLowerCase().includes(q)) : etudiants;
  }, [etudiants, recherche]);

  const absents = etudiants.filter((e) => marques[e.id] === "absent");
  const retards = etudiants.filter((e) => marques[e.id] === "retard");

  // Toucher le bouton actif remet l'étudiant présent.
  function basculer(id: string, statut: Exclude<Statut, "present">) {
    setMarques((prev) => {
      const suivant = { ...prev };
      if (suivant[id] === statut) delete suivant[id];
      else suivant[id] = statut;
      return suivant;
    });
  }

  function valider() {
    setEnvoi(true);
    // TODO : PUT /api/seances/{id}/appel avec les marques.
    const params = new URLSearchParams({
      absents: absents.map((e) => e.id).join(","),
      retards: retards.map((e) => e.id).join(","),
    });
    router.push(`/appel/${seance.id}/confirmation?${params.toString()}`);
  }

  const resume =
    absents.length === 0 && retards.length === 0
      ? "Tout le monde est là"
      : `${pluriel(absents.length, "absent")} · ${pluriel(retards.length, "retard")}`;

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

      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {visibles.map((etudiant) => (
          <StudentRow
            key={etudiant.id}
            etudiant={etudiant}
            statut={marques[etudiant.id] ?? "present"}
            onChange={(statut) => basculer(etudiant.id, statut)}
          />
        ))}
      </ul>
      {visibles.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">Aucun étudiant trouvé.</p>}

      <div className="sticky bottom-0 -mx-4 mt-auto flex items-center gap-3 border-t border-line bg-surface px-4 pb-6 pt-3 md:bottom-4 md:mx-0 md:rounded-2xl md:border md:pb-3 md:shadow-lg">
        <div className="flex flex-1 flex-col">
          <span className="font-semibold" aria-live="polite">
            {resume}
          </span>
          <span className="text-xs text-ink-muted">Retoucher un bouton = présent</span>
        </div>
        <Button size="lg" onClick={valider} disabled={envoi} className="min-w-36">
          <CheckIcon />
          Valider
        </Button>
      </div>
    </div>
  );
}
