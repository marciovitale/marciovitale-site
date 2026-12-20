import { Suspense } from "react";
import { ContentDetail, contentMetadata } from "@/components/editorial/VerticalPages";
import { Container, Loading } from "@/components/ui/States";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return contentMetadata("pensamentos-poesias", (await params).slug);
}

async function Detail({ params }: Props) {
  return <ContentDetail vertical="pensamentos-poesias" slug={(await params).slug} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <Detail {...props} />
    </Suspense>
  );
}
