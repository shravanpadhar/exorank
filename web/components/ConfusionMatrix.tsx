import { formatCount } from "@/lib/format";

export default function ConfusionMatrix({ tp, fp, tn, fn }: { tp: number; fp: number; tn: number; fn: number }) {
  const cell = (n: number, text: string) => (
    <td className="text-center">
      <span className="num block text-xl font-semibold">{formatCount(n)}</span>
      <span className="text-muted">{text}</span>
    </td>
  );
  return (
    <section className="card">
      <h3 className="mb-3">Confusion matrix at a 50% threshold</h3>
      <table className="table-base">
        <thead>
          <tr>
            <td />
            <th scope="col" className="text-center">Predicted planet</th>
            <th scope="col" className="text-center">Predicted false positive</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Really a planet</th>
            {cell(tp, "found")}
            {cell(fn, "missed")}
          </tr>
          <tr>
            <th scope="row">Really a false positive</th>
            {cell(fp, "false alarms")}
            {cell(tn, "rejected")}
          </tr>
        </tbody>
      </table>
    </section>
  );
}
