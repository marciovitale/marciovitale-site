"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { VERTICALS } from "@/modules/content/verticals";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="menu-mobile"
        onClick={() => setOpen((o) => !o)}
        className="rounded border border-line px-3 py-2 text-sm"
      >
        {open ? "Fechar" : "Menu"}
      </button>
      {open && (
        <nav id="menu-mobile" aria-label="Principal (móvel)" className="absolute inset-x-0 top-full border-b border-line bg-canvas px-5 pb-6 shadow-lg">
          <ul className="flex flex-col divide-y divide-line">
            {[...VERTICALS.map((v) => ({ href: v.path, label: v.title })), { href: "/mural", label: "Mural de letras e poesias" }, { href: "/revista", label: "Revista [IA]GORA?" }, { href: "/galeria", label: "Galeria" }, { href: "/visita", label: "Galeria virtual" }, { href: "/eventos", label: "Agenda" }, { href: "/sobre", label: "Sobre" }, { href: "/busca", label: "Buscar" }].map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block py-3 text-lg">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
