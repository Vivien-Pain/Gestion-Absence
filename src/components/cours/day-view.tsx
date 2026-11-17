"use client";

import { useState } from "react";
import { SessionItem } from "@/components/seance/session-item";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui";
import type { Seance } from "@/lib/types";

export interface Journee {
  jour: string;
  label: string;
  seances: Seance[];
}

interface DayViewProps {
  journees: Journee[];
  indexInitial: number;
}

/** Liste des cours d'une journée, avec navigation jour précédent / suivant. */
export function DayView({ journees, indexInitial }: DayViewProps) {
  const [index, setIndex] = useState(indexInitial);
  const journee = journees[index];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mes cours</h1>
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <button
            type="button"
            aria-label="Jour précédent"
            disabled={index === 0}
            onClick={() => setIndex((i) => i - 1)}
            className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-neutral-soft disabled:opacity-40"
          >
            <ChevronLeftIcon />
          </button>
          <span className="min-w-48 text-center text-sm font-semibold" aria-live="polite">
            {journee.label}
          </span>
          <button
            type="button"
            aria-label="Jour suivant"
            disabled={index === journees.length - 1}
            onClick={() => setIndex((i) => i + 1)}
            className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-neutral-soft disabled:opacity-40"
          >
            <ChevronRightIcon />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {journee.seances.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">Aucun cours ce jour-là.</p>
        ) : (
          journee.seances.map((seance) => <SessionItem key={seance.id} seance={seance} />)
        )}
      </div>
    </section>
  );
}
