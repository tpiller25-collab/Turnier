import { Suspense } from "react";
import { BoardAnsicht } from "@/components/board/BoardAnsicht";

export default function BoardSeite({ params }: PageProps<"/turnier/[id]/board">) {
  return (
    <Suspense fallback={<p className="p-8 text-slate-400">Lädt …</p>}>
      <Inhalt params={params} />
    </Suspense>
  );
}

async function Inhalt({ params }: Pick<PageProps<"/turnier/[id]/board">, "params">) {
  const { id } = await params;
  return <BoardAnsicht id={id} />;
}
