"use client";

import { useRef, useState } from "react";
import { activeFilterCount, PRESETS, type Filter } from "@/lib/filters";
import { useMediaQuery } from "./useMediaQuery";

type Props = { filter: Filter; onChange: (next: Filter) => void };

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
}) {
  // Keep what is being typed (e.g. "0.") until it is replaced from outside.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        className="input num mt-1"
        value={draft ?? value ?? ""}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = e.target.value === "" ? undefined : Number(e.target.value);
          if (n === undefined || Number.isFinite(n)) onChange(n);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

function presetActive(filter: Filter, preset: Filter) {
  return Object.entries(preset).every(([k, v]) => filter[k as keyof Filter] === v);
}

function Controls({ filter, onChange }: Props) {
  const percent = Math.round((filter.min_prob ?? 0) * 100);

  const togglePreset = (preset: Filter) => {
    const next: Record<string, unknown> = { ...filter };
    if (presetActive(filter, preset)) {
      for (const key of Object.keys(preset)) delete next[key];
    } else {
      Object.assign(next, preset);
    }
    onChange(next as Filter);
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Presets" className="flex flex-wrap gap-2">
        {PRESETS.map((p) => {
          const active = presetActive(filter, p.filter);
          return (
            <button
              key={p.id}
              type="button"
              title={p.hint}
              aria-pressed={active}
              className={`btn ${active ? "btn-active" : ""}`}
              onClick={() => togglePreset(p.filter)}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="text-muted">Search by KOI</span>
          <input
            type="search"
            className="input num mt-1"
            placeholder="e.g. K00752"
            maxLength={20}
            value={filter.q ?? ""}
            onChange={(e) => onChange({ ...filter, q: e.target.value || undefined })}
          />
        </label>
        <label className="block text-sm">
          <span className="text-muted">
            Minimum probability: <span className="num">{percent}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={99}
            step={1}
            className="mt-1 h-11 w-full accent-accent"
            value={percent}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ ...filter, min_prob: v === 0 ? undefined : v / 100 });
            }}
          />
        </label>
        <NumberField label="Min radius (Earth radii)" value={filter.min_prad} onChange={(v) => onChange({ ...filter, min_prad: v })} />
        <NumberField label="Max radius (Earth radii)" value={filter.max_prad} onChange={(v) => onChange({ ...filter, max_prad: v })} />
      </div>
    </div>
  );
}

/** Inline on desktop, a bottom sheet on phones. */
export default function FilterBar(props: Props) {
  const mobile = useMediaQuery("(max-width: 767px)");
  const sheet = useRef<HTMLDialogElement>(null);
  const active = activeFilterCount(props.filter);
  const reset = () => props.onChange({ sort_by: props.filter.sort_by, sort_dir: props.filter.sort_dir });

  if (!mobile) {
    return (
      <section aria-label="Filters" className="card space-y-3">
        <Controls {...props} />
        {active > 0 && (
          <button type="button" className="btn" onClick={reset}>
            Reset filters
          </button>
        )}
      </section>
    );
  }

  // A wrapper, so the parent's spacing classes cannot override the dialog's margins.
  return (
    <div>
      <button type="button" className="btn w-full" onClick={() => sheet.current?.showModal()}>
        Filters{active > 0 ? ` (${active} active)` : ""}
      </button>
      <dialog
        ref={sheet}
        aria-label="Filters"
        className="mb-0 mt-auto max-h-[85vh] w-full max-w-full overflow-auto rounded-t-xl border border-border bg-surface p-4 text-text backdrop:bg-black/60"
      >
        <Controls {...props} />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn flex-1" onClick={reset}>
            Reset
          </button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => sheet.current?.close()}>
            Show results
          </button>
        </div>
      </dialog>
    </div>
  );
}
