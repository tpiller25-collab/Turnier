import { dartText, wert, type BoardSpiel, type Dart } from "./scoreboard";

/** Übliche Wege bei Double Out. Bis 40 geht jede gerade Zahl direkt über ihr Double. */
const DOUBLE_OUT = `
170 T20 T20 Bull|167 T20 T19 Bull|164 T20 T18 Bull|161 T20 T17 Bull|160 T20 T20 D20
158 T20 T20 D19|157 T20 T19 D20|156 T20 T20 D18|155 T20 T19 D19|154 T20 T18 D20|153 T20 T19 D18
152 T20 T20 D16|151 T20 T17 D20|150 T20 T18 D18|149 T20 T19 D16|148 T20 T20 D14|147 T20 T17 D18
146 T20 T18 D16|145 T20 T19 D14|144 T20 T20 D12|143 T20 T17 D16|142 T20 T14 D20|141 T20 T19 D12
140 T20 T20 D10|139 T20 T13 D20|138 T20 T18 D12|137 T20 T19 D10|136 T20 T20 D8|135 T20 T17 D12
134 T20 T14 D16|133 T20 T19 D8|132 T20 T16 D12|131 T20 T13 D16|130 T20 T18 D8|129 T19 T16 D12
128 T18 T14 D16|127 T20 T17 D8|126 T19 T19 D6|125 T20 T15 D10|124 T20 T16 D8|123 T19 T16 D9
122 T18 T18 D7|121 T20 T11 D14|120 T20 20 D20|119 T19 T12 D13|118 T20 18 D20|117 T20 17 D20
116 T20 16 D20|115 T20 15 D20|114 T20 14 D20|113 T20 13 D20|112 T20 20 D16|111 T20 19 D16
110 T20 18 D16|109 T20 17 D16|108 T20 16 D16|107 T19 18 D16|106 T20 14 D16|105 T20 13 D16
104 T18 18 D16|103 T19 14 D16|102 T20 10 D16|101 T17 18 D16|100 T20 D20|99 T19 10 D16
98 T20 D19|97 T19 D20|96 T20 D18|95 T19 D19|94 T18 D20|93 T19 D18|92 T20 D16|91 T17 D20
90 T18 D18|89 T19 D16|88 T20 D14|87 T17 D18|86 T18 D16|85 T15 D20|84 T20 D12|83 T17 D16
82 T14 D20|81 T19 D12|80 T20 D10|79 T13 D20|78 T18 D12|77 T19 D10|76 T20 D8|75 T17 D12
74 T14 D16|73 T19 D8|72 T16 D12|71 T13 D16|70 T18 D8|69 T19 D6|68 T16 D10|67 T17 D8
66 T10 D18|65 T11 D16|64 T16 D8|63 T13 D12|62 T10 D16|61 T15 D8|60 20 D20|59 19 D20
58 18 D20|57 17 D20|56 16 D20|55 15 D20|54 14 D20|53 13 D20|52 20 D16|51 19 D16|50 18 D16
49 17 D16|48 16 D16|47 15 D16|46 14 D16|45 13 D16|44 12 D16|43 11 D16|42 10 D16|41 9 D16
39 7 D16|37 5 D16|35 3 D16|33 1 D16|31 15 D8|29 13 D8|27 11 D8|25 9 D8|23 7 D8|21 5 D8
19 3 D8|17 1 D8|15 7 D4|13 5 D4|11 3 D4|9 1 D4|7 3 D2|5 1 D2|3 1 D1`;

/** Wenn für den üblichen Weg zu wenige Darts übrig sind. */
const DOUBLE_OUT_KURZ = "110 T20 Bull|107 T19 Bull|104 T18 Bull|101 T17 Bull|50 Bull";

function lies(text: string): Dart {
  if (text === "Bull") return { feld: 25, mal: 2 };
  const mal = text[0] === "T" ? 3 : text[0] === "D" ? 2 : 1;
  return { feld: Number(text.slice(mal > 1 ? 1 : 0)), mal };
}

const liesTabelle = (text: string) =>
  new Map(
    text
      .trim()
      .split(/[|\n]/)
      .map((z) => z.split(" "))
      .map(([rest, ...weg]) => [Number(rest), weg.map(lies)] as const),
  );

const lang = liesTabelle(DOUBLE_OUT);
const kurz = liesTabelle(DOUBLE_OUT_KURZ);
for (let n = 1; n <= 20; n++) lang.set(2 * n, [{ feld: n, mal: 2 }]);

const ALLE_DARTS: Dart[] = [
  ...Array.from({ length: 20 }, (_, i) => 20 - i).flatMap((feld) =>
    ([1, 2, 3] as const).map((mal): Dart => ({ feld, mal })),
  ),
  { feld: 25, mal: 1 },
  { feld: 25, mal: 2 },
];

/** Wie schwer ein Feld zu treffen ist. Singles sind mit Abstand am leichtesten. */
const muehe = (d: Dart) => (d.feld === 25 ? [3, 6][d.mal - 1] : [1, 4.5, 4][d.mal - 1]);

type Weg = { darts: Dart[]; muehe: number };
const gemerkt = new Map<string, Weg | null>();

/** Leichtester Weg bei Single Out, bei gleicher Mühe mit dem höheren Dart zuerst. */
function singleOut(rest: number, darts: number, nurSingle: boolean): Weg | null {
  if (darts === 0 || rest < 1 || rest > 180) return null;
  const key = `${rest}/${darts}/${nurSingle}`;
  const alt = gemerkt.get(key);
  if (alt !== undefined) return alt;
  let best: Weg | null = null;
  for (const d of ALLE_DARTS) {
    const danach = rest - wert(d);
    const weiter =
      danach === 0
        ? nurSingle && d.mal !== 1
          ? null
          : { darts: [], muehe: 0 }
        : singleOut(danach, darts - 1, nurSingle);
    if (!weiter) continue;
    const m = muehe(d) + weiter.muehe;
    if (!best || m < best.muehe || (m === best.muehe && wert(d) > wert(best.darts[0])))
      best = { darts: [d, ...weiter.darts], muehe: m };
  }
  gemerkt.set(key, best);
  return best;
}

type Regeln = Pick<BoardSpiel, "modus" | "nurSingle">;

/** Empfohlener Weg, um mit den übrigen Darts von diesem Rest auf 0 zu kommen. */
export function checkoutWeg(rest: number, darts: number, { modus, nurSingle }: Regeln): Dart[] | null {
  if (modus.out === "single") return singleOut(rest, darts, !!nurSingle)?.darts ?? null;
  return [lang.get(rest), kurz.get(rest)].find((w) => w && w.length <= darts) ?? null;
}

export const wegText = (weg: Dart[]) => weg.map(dartText).join(" ");

/** Alle Reste, die mit drei Darts zu schaffen sind, der höchste zuerst. */
export function checkoutTabelle(regeln: Regeln): { rest: number; weg: Dart[] }[] {
  return Array.from({ length: 180 }, (_, i) => 180 - i).flatMap((rest) => {
    const weg = checkoutWeg(rest, 3, regeln);
    return weg ? [{ rest, weg }] : [];
  });
}
