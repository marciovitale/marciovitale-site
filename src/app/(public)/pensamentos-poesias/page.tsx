import { Suspense } from "react";
import { VerticalIndex } from "@/components/editorial/VerticalPages";
import { Container, Loading } from "@/components/ui/States";
import { verticalByKey } from "@/modules/content/verticals";

const v = verticalByKey("pensamentos-poesias")!;
export const metadata = { title: v.title, description: v.description, alternates: { canonical: v.path } };

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <VerticalIndex vertical="pensamentos-poesias" />
    </Suspense>
  );
}
