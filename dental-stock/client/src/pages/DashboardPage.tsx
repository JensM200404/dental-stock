import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "../api";
import { useLang } from "../i18n/LangContext";
import {
  AlertTriangle,
  Package,
  CheckCircle,
  MapPin,
  ChevronRight,
  Pin,
  Search,
  PackageX,
} from "lucide-react";
import Pagination from "../components/Pagination";
import { useCountUp } from "../hooks";

const PAGE_SIZE = 15;

/* ---------- Custom animated segmented ring ---------- */
function StockRing({ ok, low, out }: { ok: number; low: number; out: number }) {
  const { t } = useLang();
  const total = ok + low + out;
  const [hover, setHover] = useState<number | null>(null);

  const segs = [
    { label: t.statusOk, value: ok, color: "#149A74" },
    { label: t.statusLow, value: low, color: "#C9881C" },
    { label: t.statusOut, value: out, color: "#DF5C44" },
  ];

  const R = 52;
  const C = 2 * Math.PI * R;
  const gap = total > 1 ? 3 : 0; // visual gap between arcs (in deg-equivalent length)

  let offsetAcc = 0;
  const arcs = segs.map((s) => {
    const frac = total ? s.value / total : 0;
    const len = Math.max(0, frac * C - (frac > 0 ? gap : 0));
    const arc = { ...s, len, dash: `${len} ${C - len}`, offset: -offsetAcc, frac };
    offsetAcc += frac * C;
    return arc;
  });

  const focus = hover !== null ? segs[hover] : segs[0];
  const focusPct = total ? Math.round((focus.value / total) * 100) : 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: 132, height: 132 }}>
        <svg viewBox="0 0 132 132" className="-rotate-90">
          <circle cx="66" cy="66" r={R} fill="none" stroke="#F1ECE0" strokeWidth="13" />
          {arcs.map((a, i) =>
            a.len > 0 ? (
              <circle
                key={i}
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
            <div
              key={s.label}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div className="flex justify-between items-baseline mb-1">
                <span className="flex items-center gap-2 text-xs text-sand-600">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="text-xs font-semibold text-ink tnum">
                  {s.value} <span className="text-sand-400 font-normal">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 bg-sand-100 rounded-full overflow-hidden">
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

/* ---------- Stat card with count-up ---------- */
function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  delay,
}: {
  label: string;
  value: number;
  icon: typeof Package;
  tone: "neutral" | "warn" | "danger";
  delay: number;
}) {
  const animated = useCountUp(value);
  const toneMap = {
    neutral: { val: "text-ink", icon: "text-sand-400", bg: "bg-sand-100" },
    warn: { val: "text-gold-600", icon: "text-gold-500", bg: "bg-gold-50" },
    danger: { val: "text-coral-600", icon: "text-coral-500", bg: "bg-coral-50" },
  }[tone];

  return (
    <div className="stat-card px-5 py-4 flex items-center justify-between reveal" style={{ ["--d" as any]: `${delay}ms` }}>
      <div>
        <p className="text-xs text-sand-500 font-semibold uppercase tracking-wide">{label}</p>
        <p className={`font-display text-3xl font-semibold mt-1 tnum ${toneMap.val}`}>{animated}</p>
      </div>
      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${toneMap.bg}`}>
        <Icon size={19} className={toneMap.icon} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [lowStockPage, setLowStockPage] = useState(1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [ddPos, setDdPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.listAll(),
    select: (res) => res.data,
  });

  // Position the portaled dropdown directly under the input (viewport coords).
  useEffect(() => {
    if (!searchFocused) return;
    const update = () => {
      const el = inputRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setDdPos({ top: r.bottom + 8, left: r.left, width: r.width });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [searchFocused]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current?.contains(target)) return;
      if (dropdownRef.current?.contains(target)) return;
      setSearchFocused(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const lowStock = products.filter((p) => p.quantity > 0 && p.quantity <= p.minQuantity);
  const outOfStock = products.filter((p) => p.quantity === 0);
  const okStock = products.filter((p) => p.quantity > p.minQuantity);
  const allLow = products.filter((p) => p.quantity <= p.minQuantity);
  const pinned = products.filter((p) => p.pinned);
  const lowStockTotalPages = Math.ceil(allLow.length / PAGE_SIZE);
  const lowStockPaged = allLow.slice((lowStockPage - 1) * PAGE_SIZE, lowStockPage * PAGE_SIZE);

  const searchResults =
    search.trim().length > 0
      ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(search.toLowerCase()) ||
              p.category.toLowerCase().includes(search.toLowerCase()) ||
              p.location.toLowerCase().includes(search.toLowerCase())
          )
          .slice(0, 6)
      : [];

  const handleUnpin = async (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    await productsApi.pin(id);
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  if (isLoading)
    return (
      <div className="max-w-5xl space-y-6">
        <div className="h-9 skeleton w-56" />
        <div className="grid grid-cols-2 gap-5">
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-[84px]" />
            ))}
          </div>
          <div className="skeleton h-[268px]" />
        </div>
        <div className="skeleton h-48" />
      </div>
    );

  return (
    <div className="max-w-5xl space-y-7">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="reveal">
          <p className="panel-title mb-1.5">{t.overview}</p>
          <h1 className="text-3xl font-semibold text-ink">{t.dashboard}</h1>
          <p className="text-sand-500 text-sm mt-1">{t.dashboardSubtitle}</p>
        </div>
        <div className="relative w-72 flex-shrink-0 reveal" style={{ ["--d" as any]: "80ms" }} ref={searchRef}>
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sand-400 z-10" />
          <input
            ref={inputRef}
            className="input pl-10 w-full"
            placeholder={t.searchAllProducts}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
          />
          {searchFocused &&
            search.trim().length > 0 &&
            ddPos &&
            createPortal(
              <div
                ref={dropdownRef}
                className="card shadow-lift overflow-hidden animate-fade-in"
                style={{
                  position: "fixed",
                  top: ddPos.top,
                  left: ddPos.left,
                  width: ddPos.width,
                  zIndex: 150,
                }}
              >
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-sand-400">{t.noProductsFound}</p>
                ) : (
                  <ul>
                    {searchResults.map((p) => {
                      const isLow = p.quantity <= p.minQuantity;
                      return (
                        <li key={p.id}>
                          <button
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-jade-50/60 transition-colors text-left"
                            onClick={() => {
                              navigate(`/inventory/${p.id}`);
                              setSearch("");
                              setSearchFocused(false);
                            }}
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-ink truncate">{p.name}</p>
                              <div className="flex items-center gap-1 text-xs text-sand-400">
                                <MapPin size={10} />
                                {p.location}
                              </div>
                            </div>
                            <span className={`text-xs font-semibold tnum ${isLow ? "text-coral-500" : "text-sand-500"}`}>
                              {p.quantity} {p.unit}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>,
              document.body
            )}
        </div>
      </div>

      {/* Stats + ring */}
      <div className="grid grid-cols-2 gap-5">
        <div className="space-y-3">
          <StatCard label={t.totalProducts} value={products.length} icon={Package} tone="neutral" delay={100} />
          <StatCard label={t.lowStock} value={lowStock.length} icon={AlertTriangle} tone="warn" delay={170} />
          <StatCard label={t.outOfStock} value={outOfStock.length} icon={PackageX} tone="danger" delay={240} />
        </div>
        <div className="card p-6 flex flex-col justify-center reveal" style={{ ["--d" as any]: "150ms" }}>
          <p className="panel-title mb-5">{t.stockStatus}</p>
          <StockRing ok={okStock.length} low={lowStock.length} out={outOfStock.length} />
        </div>
      </div>

      {/* Pinned */}
      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "200ms" }}>
        <div className="px-6 py-4 border-b border-sand-200/70 flex items-center gap-2.5">
          <div className="w-7 h-7 bg-jade-50 border border-jade-100 rounded-lg flex items-center justify-center">
            <Pin size={13} className="text-jade-600" />
          </div>
          <h2 className="font-display font-semibold text-ink">{t.pinnedProducts}</h2>
          {pinned.length > 0 && (
            <span className="ml-auto text-xs font-mono text-sand-500 bg-sand-100 px-2 py-0.5 rounded-full tnum">
              {pinned.length}
            </span>
          )}
        </div>
        {pinned.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-sand-500">{t.noPinnedProducts}</p>
            <p className="text-xs text-sand-400 mt-1">{t.noPinnedProductsHint}</p>
          </div>
        ) : (
          <ul className="divide-y divide-sand-200/60">
            {pinned.map((p) => {
              const isLow = p.quantity <= p.minQuantity;
              return (
                <li key={p.id} className="flex items-center px-6 py-3.5 hover:bg-jade-50/40 transition-colors group">
                  <Link to={`/inventory/${p.id}`} className="flex-1 flex items-center min-w-0">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink truncate">{p.name}</span>
                        {isLow &&
                          (p.quantity === 0 ? (
                            <span className="badge-out">{t.badgeOut}</span>
                          ) : (
                            <span className="badge-low">{t.badgeLow}</span>
                          ))}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <MapPin size={10} className="text-sand-300" />
                        <span className="text-xs text-sand-400">{p.location}</span>
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <p className={`text-sm font-semibold tnum ${isLow ? "text-coral-500" : "text-ink"}`}>
                        {p.quantity} {p.unit}
                      </p>
                      <p className="text-xs text-sand-400 tnum">min: {p.minQuantity}</p>
                    </div>
                    <ChevronRight size={15} className="text-sand-300 group-hover:text-jade-500 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                  <button
                    onClick={(e) => handleUnpin(e, p.id)}
                    className="ml-3 p-1.5 rounded-lg text-jade-500 hover:bg-jade-50 transition-colors flex-shrink-0"
                    title={t.unpin}
                  >
                    <Pin size={14} className="fill-current" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Needs attention */}
      {allLow.length > 0 ? (
        <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "260ms" }}>
          <div className="px-6 py-4 border-b border-sand-200/70 flex items-center gap-2.5">
            <div className="w-7 h-7 bg-gold-50 border border-gold-100 rounded-lg flex items-center justify-center">
              <AlertTriangle size={13} className="text-gold-500" />
            </div>
            <h2 className="font-display font-semibold text-ink">{t.needsAttention}</h2>
            <span className="ml-auto text-xs font-mono text-sand-500 bg-sand-100 px-2 py-0.5 rounded-full">
              {allLow.length} {t.items}
            </span>
          </div>
          <ul className="divide-y divide-sand-200/60">
            {lowStockPaged.map((p) => (
              <li key={p.id}>
                <Link to={`/inventory/${p.id}`} className="flex items-center px-6 py-3.5 hover:bg-coral-50/40 transition-colors group">
                  <span
                    className={`w-1.5 h-1.5 rounded-full mr-3 flex-shrink-0 ${p.quantity === 0 ? "bg-coral-500 pulse-dot" : "bg-gold-400"}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-ink truncate">{p.name}</span>
                      {p.quantity === 0 && <span className="badge-out">{t.badgeOut}</span>}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <MapPin size={10} className="text-sand-300" />
                      <span className="text-xs text-sand-400">{p.location}</span>
                    </div>
                  </div>
                  <div className="text-right mr-4">
                    <p className="text-sm font-semibold text-coral-500 tnum">
                      {p.quantity} {p.unit}
                    </p>
                    <p className="text-xs text-sand-400 tnum">min: {p.minQuantity}</p>
                  </div>
                  <ChevronRight size={15} className="text-sand-300 group-hover:text-coral-400 group-hover:translate-x-0.5 transition-all" />
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            page={lowStockPage}
            totalPages={lowStockTotalPages}
            total={allLow.length}
            limit={PAGE_SIZE}
            onPage={setLowStockPage}
          />
        </div>
      ) : (
        <div className="card p-10 flex flex-col items-center text-center reveal" style={{ ["--d" as any]: "260ms" }}>
          <div className="w-14 h-14 bg-jade-50 border border-jade-100 rounded-3xl flex items-center justify-center mb-3">
            <CheckCircle size={26} className="text-jade-500" />
          </div>
          <p className="font-display text-lg font-semibold text-ink">{t.allStockGood}</p>
          <p className="text-sm text-sand-500 mt-1">{t.allStockGoodHint}</p>
        </div>
      )}
    </div>
  );
}
