import { Suspense } from "react";
import { AushangAnsicht } from "@/components/AushangAnsicht";

export default function AushangSeite({ params }: PageProps<"/turnier/[id]/aushang">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Lädt …</p>}>
      <Inhalt params={params} />
    </Suspense>
  );
}

async function Inhalt({ params }: Pick<PageProps<"/turnier/[id]/aushang">, "params">) {
  const { id } = await params;
  return <AushangAnsicht id={id} />;
}
