"use client";

import { useId, useState } from "react";

export type TableData = { headers: string[]; rows: (string | number)[][] };

/** Every chart gets a visible title, a text summary and a table alternative. */
export default function ChartFrame({
  title,
  summary,
  table,
  children,
  heightClass = "aspect-[4/3]",
}: {
  title: string;
  summary: string;
  table: TableData;
  children: React.ReactNode;
  heightClass?: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId}>{title}</h3>
        <button type="button" className="btn" aria-pressed={showTable} onClick={() => setShowTable((v) => !v)}>
          {showTable ? "View as chart" : "View as table"}
        </button>
      </div>
      {showTable ? (
        <div className="max-h-96 overflow-auto" tabIndex={0}>
          <table className="table-base">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                {table.headers.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className="num">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div role="img" aria-label={summary} className={`relative w-full ${heightClass}`}>
          {children}
        </div>
      )}
    </section>
  );
}
