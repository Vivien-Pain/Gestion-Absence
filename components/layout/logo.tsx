import { SquareCheck } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

interface LogoProps {
  /** "light" sur fond clair, "dark" sur fond bordeaux foncé */
  variant?: "light" | "dark";
  href?: string;
}

export function Logo({ variant = "light", href = "/dashboard" }: LogoProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label="Présences, accueil">
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-white">
        <SquareCheck className="size-5" />
      </span>
      <span className={cn("text-lg font-bold", variant === "dark" ? "text-on-primary-deep" : "text-ink")}>
        Présences
      </span>
    </Link>
  );
}
