import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { getCertificate } from "@/modules/art/queries";
import { formatDate } from "@/lib/site";

export const metadata = { title: "Verificação de certificado", robots: { index: false } };

const LABEL = { valid: "Válido", revoked: "Revogado", replaced: "Substituído por nova versão" } as const;

async function Cert({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const c = await getCertificate(codigo.slice(0, 64));
  if (!c) return <EmptyState title="Certificado não encontrado">Confira o código impresso no certificado.</EmptyState>;
  const m = c.publicMetadata as Record<string, string | null>;
  return (
    <div className="rounded border border-line bg-surface p-6">
      <p className="text-sm text-muted">Código {c.code} · versão {c.version}</p>
      <p className="mt-1 font-display text-3xl text-navy">{LABEL[c.status]}</p>
      <dl className="mt-6 grid gap-2 text-sm sm:grid-cols-2">
        {Object.entries(m).filter(([, v]) => v).map(([k, v]) => (<div key={k}><dt className="text-muted">{k}</dt><dd>{v}</dd></div>))}
        <div><dt className="text-muted">Emitido em</dt><dd>{formatDate(c.issuedAt)}</dd></div>
      </dl>
      <p className="mt-6 text-xs text-muted">Registro de autoria emitido pelo artista. Não constitui autenticação pericial externa. Dados do comprador não são exibidos.</p>
    </div>
  );
}

export default function Page(props: { params: Promise<{ codigo: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow="Galeria" title="Verificação de certificado" />
      <Suspense fallback={<Loading />}><Cert {...props} /></Suspense>
    </Container>
  );
}
