"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Tone = "absent" | "retard";

const actifs: Record<Tone, string> = {
  absent: "border-absent bg-absent text-white",
  retard: "border-retard bg-retard text-white",
};

type ToggleButtonProps = Omit<ComponentProps<"button">, "type"> & {
  tone: Tone;
  pressed: boolean;
};

/** Bouton à deux états (aria-pressed), utilisé pour Absent / Retard. */
export function ToggleButton({ tone, pressed, className, ...props }: ToggleButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "h-11 shrink-0 rounded-lg border px-3 text-sm font-semibold transition-colors",
        pressed ? actifs[tone] : "border-line-strong bg-surface text-ink-soft hover:bg-surface-muted",
        className,
      )}
      {...props}
    />
  );
}
