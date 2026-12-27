import { SiteHeader } from "@/components/layout/SiteHeader";
import { Ambient } from "@/components/ambient/Ambient";
import { Footer } from "@/components/layout/Footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site stage dark-surface">
      <Ambient />
      <SiteHeader />
      <main id="conteudo" tabIndex={-1} className="outline-none">{children}</main>
      <Footer />
    </div>
  );
}
