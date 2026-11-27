"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Button, CheckIcon, SearchIcon, TextField } from "@/components/ui";
import { nomComplet, pluriel } from "@/lib/format";
import type { Etudiant, Marques, StatutMarque } from "@/types";
import { StudentRow } from "./student-row";

interface AttendanceSheetProps {
  seanceId: string;
  etudiants: Etudiant[];
  marquesInitiales: Marques;
  appelExistant: boolean;
  /** Appel déjà fait et verrouillé : un motif est demandé pour le modifier. */
  verrouille: boolean;
  /** Appel validé automatiquement (tous présents) après la journée du cours. */
  autoValide?: boolean;
}

export function AttendanceSheet({
  seanceId,
  etudiants,
  marquesInitiales,
  appelExistant,
  verrouille,
  autoValide = false,
}: AttendanceSheetProps) {
  const [marques, setMarques] = useState<Marques>(marquesInitiales);
  const [recherche, setRecherche] = useState("");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState<"repos" | "envoi" | "ok" | "erreur">("repos");
  const [appelEnregistre, setAppelEnregistre] = useState(appelExistant);
  const marquesActuelles = useRef(marquesInitiales);
  const marquesEnregistrees = useRef(marquesInitiales);
  const version = useRef(0);
  const fileEnregistrements = useRef<Promise<void>>(Promise.resolve());

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q ? etudiants.filter((e) => nomComplet(e).toLowerCase().includes(q)) : etudiants;
  }, [etudiants, recherche]);

  const absents = etudiants.filter((e) => marques[e.id] === "absent").length;
  const retards = etudiants.filter((e) => marques[e.id] === "retard").length;

  function enregistrerMarques(suivantes: Marques, confirmation: string) {
    const versionEnCours = ++version.current;
    marquesActuelles.current = suivantes;
    setMarques(suivantes);
    setErreur(null);
    setMessage("Enregistrement…");
    setEnregistrement("envoi");

    fileEnregistrements.current = fileEnregistrements.current.then(async () => {
      try {
        const response = await fetch(`/api/seances/${encodeURIComponent(seanceId)}/appel`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            absences: Object.entries(suivantes).map(([etudiant_id, type]) => ({ etudiant_id, type })),
            motif: verrouille ? motif.trim() : null,
          }),
        });

        if (!response.ok) {
          let corps: unknown;
          try {
            corps = await response.json();
          } catch {
            throw new Error("La mise à jour a échoué. Vérifiez la connexion puis réessayez.");
          }
          const detail =
            typeof corps === "object" && corps !== null && "erreur" in corps && typeof corps.erreur === "string"
              ? corps.erreur
              : "La mise à jour a échoué. Vérifiez la connexion puis réessayez.";
          throw new Error(detail);
        }

        marquesEnregistrees.current = suivantes;
        setAppelEnregistre(true);
        if (versionEnCours === version.current) {
          setEnregistrement("ok");
          setMessage(confirmation);
        }
      } catch (cause) {
        if (versionEnCours === version.current) {
          marquesActuelles.current = marquesEnregistrees.current;
          setMarques(marquesEnregistrees.current);
          setEnregistrement("erreur");
          setErreur(cause instanceof Error ? cause.message : "La mise à jour a échoué. Vérifiez la connexion puis réessayez.");
        }
      }
    });
  }

  // Toucher le bouton actif remet l'étudiant présent.
  function basculer(etudiant: Etudiant, statut: StatutMarque) {
    if (verrouille && !motif.trim()) {
      setErreur("Cet appel est verrouillé : indiquez un motif avant de modifier un statut.");
      return;
    }

    const suivantes = { ...marquesActuelles.current };
    if (suivantes[etudiant.id] === statut) delete suivantes[etudiant.id];
    else suivantes[etudiant.id] = statut;

    const statutEnregistre = suivantes[etudiant.id] ?? "present";
    const libelleStatut = statutEnregistre === "retard" ? "en retard" : statutEnregistre;
    enregistrerMarques(suivantes, `Statut de ${nomComplet(etudiant)} mis à jour : ${libelleStatut}.`);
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
              onChange={(statut) => basculer(etudiant, statut)}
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
        {message && (
          <p role="status" aria-live="polite" className="text-sm font-medium text-success">
            {enregistrement === "envoi" ? "Enregistrement…" : message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <div className="flex flex-1 flex-col">
            <span className="font-semibold" aria-live="polite">
              {resume}
            </span>
            <span className="text-xs text-ink-muted">
              {enregistrement === "envoi"
                ? "Enregistrement…"
                : autoValide
                  ? "Appel validé automatiquement (tous présents). Indiquez un motif pour le modifier."
                  : "Chaque changement est enregistré automatiquement."}
            </span>
          </div>
          {absents === 0 && retards === 0 && !appelEnregistre && (
            <Button
              size="lg"
              onClick={() => enregistrerMarques({}, "Appel enregistré : tout le monde est présent.")}
              disabled={enregistrement === "envoi"}
              className="min-w-36"
            >
              <CheckIcon />
              Tous présents
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
