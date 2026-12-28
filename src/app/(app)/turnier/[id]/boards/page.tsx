import { Suspense } from "react";
import { BoardsAnsicht } from "@/components/board/BoardsAnsicht";

export default function BoardsSeite({ params }: PageProps<"/turnier/[id]/boards">) {
  return (
    <Suspense fallback={<p className="p-8 text-slate-400">Lädt …</p>}>
      <Inhalt params={params} />
    </Suspense>
  );
}

async function Inhalt({ params }: Pick<PageProps<"/turnier/[id]/boards">, "params">) {
  const { id } = await params;
  return <BoardsAnsicht id={id} />;
}
