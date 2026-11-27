"use client";

import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button, TextField } from "@/components/ui";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [envoye, setEnvoye] = useState(false);

  function envoyer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // TODO : POST /connexion — envoi du lien magique.
    setEnvoye(true);
  }

  if (envoye) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-success-soft p-5" role="status">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-success text-white">
          <Check className="size-5" />
        </span>
        <p className="font-semibold">Lien envoyé</p>
        <p className="text-sm text-ink-soft">
          Si <strong>{email}</strong> est connu, vous allez recevoir un lien de connexion. Il est valable 15 minutes.
        </p>
        <button type="button" onClick={() => setEnvoye(false)} className="w-fit text-sm font-medium text-primary hover:text-primary-hover">
          Changer d&apos;adresse
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-3">
      <TextField
        id="email"
        label="E-mail"
        type="email"
        required
        autoComplete="email"
        placeholder="prenom.nom@exemple.fr"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Button type="submit" size="lg">
        Recevoir mon lien
      </Button>
    </form>
  );
}
