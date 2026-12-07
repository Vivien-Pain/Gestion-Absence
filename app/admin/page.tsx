import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Administration" };

/** L'administration s'ouvre sur les statistiques (seul écran pour l'instant). */
export default function AdminPage() {
  redirect("/admin/statistiques");
}
