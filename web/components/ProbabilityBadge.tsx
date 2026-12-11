import { formatPercent, probabilityWord } from "@/lib/format";

const TONES: [number, string][] = [
  [0.9, "border-positive"],
  [0.7, "border-confirmed"],
  [0.4, "border-control"],
  [0, "border-falsepos"],
];

/** The percentage and the word carry the meaning; the border colour is only decoration. */
export default function ProbabilityBadge({ prob, large = false }: { prob: number; large?: boolean }) {
  const tone = TONES.find(([min]) => prob >= min)![1];
  return (
    <span className={`inline-flex items-baseline gap-2 whitespace-nowrap rounded-full border-2 ${tone} ${large ? "px-5 py-2" : "px-3 py-0.5 text-sm"}`}>
      <span className={`num font-semibold ${large ? "text-[40px]" : ""}`}>{formatPercent(prob)}</span>
      <span className="text-muted">{probabilityWord(prob)}</span>
    </span>
  );
}
