import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import "@/components/persona/persona.css";
import "@/components/ambient/ambient.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"], variable: "--font-source-serif", display: "swap" });

import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Marcio Vitale — Arte, música, palavras e pensamento", template: "%s — Marcio Vitale" },
  description: "Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.",
  openGraph: { type: "website", locale: "pt_BR", siteName: "Marcio Vitale" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#070a1a" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${serif.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
