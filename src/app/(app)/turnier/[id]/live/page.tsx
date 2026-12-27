import { Suspense } from "react";
import { LiveAnsicht } from "@/components/live/LiveAnsicht";

export default function LiveSeite({ params }: PageProps<"/turnier/[id]/live">) {
  return (
    <Suspense fallback={<p className="p-8 text-slate-400">Lädt …</p>}>
      <Inhalt params={params} />
    </Suspense>
  );
}

async function Inhalt({ params }: Pick<PageProps<"/turnier/[id]/live">, "params">) {
  const { id } = await params;
  return <LiveAnsicht id={id} />;
}
