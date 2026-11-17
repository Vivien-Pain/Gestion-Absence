import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type TextFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  /** Masque visuellement le libellé (reste lu par les lecteurs d'écran). */
  hideLabel?: boolean;
  hint?: string;
  icon?: ReactNode;
};

export function TextField({ id, label, hideLabel, hint, icon, className, ...props }: TextFieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className={cn("text-sm font-semibold", hideLabel && "sr-only")}>
        {label}
      </label>
      <div className="flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 focus-within:border-primary">
        {icon && <span className="text-ink-muted">{icon}</span>}
        <input
          id={id}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted"
          {...props}
        />
      </div>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}
