import { Suspense } from "react";
import { TurnierAnsicht } from "@/components/TurnierAnsicht";

export default function TurnierSeite({ params }: PageProps<"/turnier/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Lädt …</p>}>
      <Inhalt params={params} />
    </Suspense>
  );
}

async function Inhalt({ params }: Pick<PageProps<"/turnier/[id]">, "params">) {
  const { id } = await params;
  return <TurnierAnsicht id={id} />;
}
