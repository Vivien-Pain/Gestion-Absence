"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { Button, TextField } from "@/components/ui";
import { demanderLienConnexionAction } from "@/server/actions";
import type { EspaceConnexion } from "@/types";

interface LoginFormProps {
  /** Espace auquel le lien donnera accès (enseignant par défaut) */
  espace?: EspaceConnexion;
}

export function LoginForm({ espace = "enseignant" }: LoginFormProps) {
  const [etat, action, envoiEnCours] = useActionState(demanderLienConnexionAction.bind(null, espace), {
    type: "initial",
  });

  if (etat.type === "envoye") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-success-soft p-5" role="status">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-success text-white">
          <Check className="size-5" />
        </span>
        <p className="font-semibold">Demande prise en compte</p>
        <p className="text-sm text-ink-soft">{etat.message}</p>
        <a
          href={espace === "admin" ? "/admin/connexion" : "/connexion"}
          className="w-fit text-sm font-medium text-primary hover:text-primary-hover"
        >
          Utiliser une autre adresse
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <TextField
        id="email"
        name="email"
        label="E-mail"
        type="email"
        required
        autoComplete="email"
        placeholder="prenom.nom@exemple.fr"
      />
      <Button type="submit" size="lg" disabled={envoiEnCours}>
        {envoiEnCours ? "Envoi en cours…" : "Recevoir mon lien"}
      </Button>
      {etat.type === "erreur" && <p role="alert" className="text-sm text-absent">{etat.message}</p>}
    </form>
  );
}
