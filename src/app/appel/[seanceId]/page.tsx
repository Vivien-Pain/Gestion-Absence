import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppelScreen } from "@/components/appel/appel-screen";
import { getSeance, seances } from "@/lib/mock-data";

export function generateStaticParams() {
  return seances.map((s) => ({ seanceId: s.id }));
}

export const metadata: Metadata = { title: "Faire l'appel" };

export default async function AppelPage({ params }: PageProps<"/appel/[seanceId]">) {
  const { seanceId } = await params;
  const seance = getSeance(seanceId);
  if (!seance) notFound();

  return <AppelScreen seance={seance} />;
}
