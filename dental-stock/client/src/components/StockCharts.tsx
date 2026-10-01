import { useState } from "react";
import { useLang } from "../i18n/LangContext";
import { stockState, type AreaGroup } from "../location";

// Status colours, validated for colour-blind separation against the card surface.
// Amber is below 3:1 contrast, so every chart pairs colour with visible text labels.
const STATUS_COLORS = { ok: "#149A74", low: "#DDA63A", out: "#C5452F" } as const;
const TRACK = "#F1ECE0";

function useStatusSegments(ok: number, low: number, out: number) {
  const { t } = useLang();
  return [
    { key: "ok" as const, label: t.statusOk, value: ok, color: STATUS_COLORS.ok },
    { key: "low" as const, label: t.statusLow, value: low, color: STATUS_COLORS.low },
    { key: "out" as const, label: t.statusOut, value: out, color: STATUS_COLORS.out },
  ];
}

/* ---------- Overall status ring ---------- */
export function StockRing({ ok, low, out }: { ok: number; low: number; out: number }) {
  const segs = useStatusSegments(ok, low, out);
  const total = ok + low + out;
  const [hover, setHover] = useState<number | null>(null);

  const R = 52;
  const C = 2 * Math.PI * R;
  const gap = total > 1 ? 3 : 0;

  const fracs = segs.map((s) => (total ? s.value / total : 0));
  const arcs = segs.map((s, i) => {
    const len = Math.max(0, fracs[i] * C - (fracs[i] > 0 ? gap : 0));
    const start = fracs.slice(0, i).reduce((sum, f) => sum + f, 0) * C;
    return { ...s, len, dash: `${len} ${C - len}`, offset: -start };
  });

  const focus = hover !== null ? segs[hover] : segs[0];
  const focusPct = total ? Math.round((focus.value / total) * 100) : 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: 132, height: 132 }}>
        <svg viewBox="0 0 132 132" className="-rotate-90" role="img" aria-label={segs.map((s) => `${s.label}: ${s.value}`).join(", ")}>
          <circle cx="66" cy="66" r={R} fill="none" stroke={TRACK} strokeWidth="13" />
          {arcs.map((a, i) =>
            a.len > 0 ? (
              <circle
                key={a.key}
                cx="66"
                cy="66"
                r={R}
                fill="none"
                stroke={a.color}
                strokeWidth={hover === i ? 16 : 13}
                strokeLinecap="round"
                strokeDasharray={a.dash}
                strokeDashoffset={a.offset}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                style={{
                  transition: "stroke-width 200ms ease, stroke-dasharray 700ms cubic-bezier(0.16,1,0.3,1)",
                  cursor: "pointer",
                }}
              />
            ) : null
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="font-display text-2xl font-semibold text-ink tnum">{focusPct}%</span>
          <span className="text-[11px] text-sand-500">{focus.label}</span>
        </div>
      </div>
      <div className="flex-1 space-y-3">
        {segs.map((s, i) => {
          const pct = total ? Math.round((s.value / total) * 100) : 0;
          return (
            <div key={s.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="flex justify-between items-baseline mb-1">
                <span className="flex items-center gap-2 text-xs text-sand-600">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="text-xs font-semibold text-ink tnum">
                  {s.value} <span className="text-sand-400 font-normal">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: TRACK }}>
                <div
                  className="h-full rounded-full grow-bar"
                  style={{ width: `${pct}%`, background: s.color, ["--d" as any]: `${i * 120 + 200}ms` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Status per storage area (stacked horizontal bars) ---------- */
export function AreaStatusBars({ areas, onSelect }: { areas: AreaGroup[]; onSelect?: (areaId: number) => void }) {
  const { t } = useLang();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...areas.map((a) => a.count));

  const rows = areas.map((a) => {
    const products = a.spots.flatMap((s) => s.products);
    const counts = { ok: 0, low: 0, out: 0 };
    for (const p of products) counts[stockState(p)]++;
    return { areaId: a.areaId, area: a.area, total: a.count, counts };
  });

  return (
    <div>
      {/* Legend */}
      <div className="flex items-center gap-4 mb-4">
        {(["ok", "low", "out"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5 text-xs text-sand-600">
            <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[k] }} />
            {k === "ok" ? t.statusOk : k === "low" ? t.statusLow : t.statusOut}
          </span>
        ))}
      </div>

      <ul className="space-y-1">
        {rows.map((r, i) => {
          const active = hover === r.areaId;
          return (
            <li key={r.areaId} className="relative">
              <button
                type="button"
                onClick={() => onSelect?.(r.areaId)}
                onMouseEnter={() => setHover(r.areaId)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(r.areaId)}
                onBlur={() => setHover(null)}
                className={`w-full grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3 py-1.5 px-2 -mx-2 rounded-lg text-left transition-colors ${
                  active ? "bg-sand-100/70" : ""
                }`}
              >
                <span className="text-xs font-semibold text-ink truncate">{r.area}</span>
                <span className="flex h-3 gap-[2px]" style={{ width: `${(r.total / max) * 100}%` }}>
                  {(["ok", "low", "out"] as const).map((k) =>
                    r.counts[k] > 0 ? (
                      <span
                        key={k}
                        className="h-full first:rounded-l last:rounded-r grow-bar"
                        style={{
                          flexGrow: r.counts[k],
                          flexBasis: 0,
                          background: STATUS_COLORS[k],
                          ["--d" as any]: `${i * 50 + 200}ms`,
                        }}
                      />
                    ) : null
                  )}
                </span>
                <span className="text-xs text-sand-500 tnum text-right">{r.total}</span>
              </button>

              {active && (
                <div className="absolute z-20 left-36 bottom-full mb-1 card shadow-lift px-3 py-2 text-xs pointer-events-none animate-fade-in whitespace-nowrap">
                  <p className="font-semibold text-ink mb-1">{r.area}</p>
                  {(["ok", "low", "out"] as const).map((k) => (
                    <p key={k} className="flex items-center gap-2 text-sand-600">
                      <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[k] }} />
                      <span className="flex-1">{k === "ok" ? t.statusOk : k === "low" ? t.statusLow : t.statusOut}</span>
                      <span className="font-semibold text-ink tnum ml-3">{r.counts[k]}</span>
                    </p>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
