import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Recap } from "@/components/appel/recap";
import { AppHeader } from "@/components/layout/app-header";
import { AUJOURDHUI, getSeance, intervenantConnecte, seances } from "@/lib/mock-data";

export function generateStaticParams() {
  return seances.map((s) => ({ seanceId: s.id }));
}

export const metadata: Metadata = { title: "Appel enregistré" };

export default async function ConfirmationPage({
  params,
  searchParams,
}: PageProps<"/appel/[seanceId]/confirmation">) {
  const { seanceId } = await params;
  const seance = getSeance(seanceId);
  if (!seance) notFound();

  return (
    <>
      <AppHeader intervenant={intervenantConnecte} jour={AUJOURDHUI} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-12">
        <Suspense fallback={<div className="h-96 rounded-2xl border border-line bg-surface" />}>
          <Recap
            seance={seance}
            searchParams={searchParams as Promise<{ absents?: string; retards?: string }>}
          />
        </Suspense>
      </main>
    </>
  );
}
