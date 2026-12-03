import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Présences",
    template: "%s · Présences",
  },
  description: "Saisie des absences en moins de 30 secondes, sur mobile et ordinateur.",
};

export const viewport: Viewport = { 
  
  themeColor: "#7a2e3a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
