import { redirect } from "next/navigation";

/** L'espace enseignant est sous /dashboard. */
export default function RacinePage() {
  redirect("/dashboard");
}
