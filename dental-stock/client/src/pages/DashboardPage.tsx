import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi, type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import {
  AlertTriangle,
  Package,
  CheckCircle,
  ChevronRight,
  Pin,
  Search,
  PackageX,
  MapPin,
  CornerDownLeft,
  X,
} from "lucide-react";
import Pagination from "../components/Pagination";
import LocationTag from "../components/LocationTag";
import StockBadge from "../components/StockBadge";
import { areaName, groupByLocation, matchesSearch, nodeName, spotName, stockState } from "../location";
import { useCountUp, useLocationTree } from "../hooks";
import { unitLabel } from "../units";
import { StockRing, AreaStatusBars } from "../components/StockCharts";

const PAGE_SIZE = 8;
const MAX_RESULTS = 12;

/* ---------- Compact stat chip ---------- */
function StatChip({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Package;
  tone: "neutral" | "warn" | "danger";
}) {
  const animated = useCountUp(value);
  const toneMap = {
    neutral: { val: "text-ink", icon: "text-sand-400", bg: "bg-sand-100" },
    warn: { val: "text-gold-600", icon: "text-gold-500", bg: "bg-gold-50" },
    danger: { val: "text-coral-600", icon: "text-coral-500", bg: "bg-coral-50" },
  }[tone];

  return (
    <div className="stat-card px-4 py-3 flex items-center gap-3">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${toneMap.bg}`}>
        <Icon size={16} className={toneMap.icon} />
      </div>
      <div>
        <p className={`font-display text-xl font-semibold leading-none tnum ${toneMap.val}`}>{animated}</p>
        <p className="text-[11px] text-sand-500 font-semibold uppercase tracking-wide mt-1">{label}</p>
      </div>
    </div>
  );
}

/* ---------- Search result: location is the headline ---------- */
function ResultCard({ product, active, onOpen }: { product: Product; active: boolean; onOpen: () => void }) {
  const { t, lang } = useLang();
  const area = areaName(product, lang);
  const spot = spotName(product, lang);
  const state = stockState(product);
  return (
    <button
      onClick={onOpen}
      className={`w-full card flex items-stretch overflow-hidden text-left transition-all duration-200 hover:border-jade-300 hover:shadow-lift group ${
        active ? "border-jade-300 shadow-lift" : ""
      }`}
    >
      <div
        className={`w-56 flex-shrink-0 border-r px-5 py-4 flex items-center gap-3 transition-colors duration-200 ${
          active ? "bg-jade-100/70 border-jade-200" : "bg-jade-50 border-jade-100 group-hover:bg-jade-100/60"
        }`}
      >
        <MapPin size={20} className="text-jade-600 flex-shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" />
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold text-ink leading-tight truncate">{area}</p>
          {spot && <p className="text-sm font-semibold text-jade-700 truncate">{spot}</p>}
        </div>
      </div>
      <div className="flex-1 min-w-0 px-5 py-4 flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink truncate group-hover:text-jade-700 transition-colors">{product.name}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="badge-cat">{product.category}</span>
            <StockBadge product={product} />
          </div>
        </div>
        <p className={`text-sm font-semibold tnum flex-shrink-0 ${state === "ok" ? "text-ink" : "text-coral-500"}`}>
          {product.quantity} <span className="font-normal text-sand-400 text-xs">{unitLabel(t, product.unit, product.quantity)}</span>
        </p>
        <ChevronRight size={16} className="text-sand-300 group-hover:text-jade-500 group-hover:translate-x-0.5 transition-all" />
      </div>
    </button>
  );
}

export default function DashboardPage() {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { tree } = useLocationTree();
  const [search, setSearch] = useState("");
  const [lowStockPage, setLowStockPage] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.listAll(),
    select: (res) => res.data,
  });

  // "/" focuses the search from anywhere on the page
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const searching = search.trim().length > 0;
  const results = searching ? products.filter((p) => matchesSearch(p, search)) : [];
  const shownResults = results.slice(0, MAX_RESULTS);

  const lowStock = products.filter((p) => stockState(p) === "low");
  const outOfStock = products.filter((p) => stockState(p) === "out");
  const allLow = products.filter((p) => stockState(p) !== "ok");
  const pinned = products.filter((p) => p.pinned);
  const areas = groupByLocation(products, lang);
  // Storage map comes from the locations table, so empty shelves show up too
  const lowByArea = new Map(areas.map((a) => [a.areaId, a.lowCount]));
  const lowStockTotalPages = Math.ceil(allLow.length / PAGE_SIZE);
  const lowStockPaged = allLow.slice((lowStockPage - 1) * PAGE_SIZE, lowStockPage * PAGE_SIZE);

  const openProduct = (id: number) => navigate(`/inventory/${id}`);

  const handleUnpin = async (id: number) => {
    await productsApi.pin(id);
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  if (isLoading)
    return (
      <div className="max-w-5xl space-y-6">
        <div className="h-9 skeleton w-56" />
        <div className="skeleton h-16 w-full" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton h-36" />
          ))}
        </div>
      </div>
    );

  return (
    <div className="max-w-5xl space-y-7">
      {/* Hero search */}
      <div className="reveal">
        <p className="panel-title mb-1.5">{t.find}</p>
        <h1 className="text-4xl font-semibold text-ink">{t.findTitle}</h1>
        <p className="text-sand-500 text-sm mt-1.5">{t.findSubtitle}</p>
      </div>

      <div className="relative reveal" style={{ ["--d" as any]: "60ms" }}>
        <Search size={22} className="absolute left-5 top-1/2 -translate-y-1/2 text-jade-600 z-10" />
        <input
          ref={inputRef}
          autoFocus
          className="input !text-lg !py-4 !pl-14 !pr-12 !rounded-2xl shadow-soft"
          placeholder={t.findPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && shownResults[0]) openProduct(shownResults[0].id);
            if (e.key === "Escape") setSearch("");
          }}
        />
        {searching && (
          <button
            onClick={() => {
              setSearch("");
              inputRef.current?.focus();
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-sand-400 hover:text-ink hover:bg-sand-100 transition-colors animate-fade-in"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {searching ? (
        /* ---------- Search results ---------- */
        <div className="space-y-3 animate-fade-in">
          <div className="flex items-center justify-between text-xs text-sand-500">
            <span className="font-semibold tnum">{t.resultsCount(results.length)}</span>
            {shownResults.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <CornerDownLeft size={12} /> {t.pressEnter}
              </span>
            )}
          </div>
          {shownResults.length === 0 ? (
            <div className="card p-12 flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-sand-100 rounded-3xl flex items-center justify-center mb-3">
                <Package size={24} className="text-sand-300" />
              </div>
              <p className="font-display text-lg font-semibold text-ink">{t.noProductsFound}</p>
              <p className="text-sm text-sand-400 mt-1">{t.noProductsHint}</p>
            </div>
          ) : (
            shownResults.map((p, i) => (
              <div key={p.id} className="reveal-fast" style={{ ["--d" as any]: `${i * 35}ms` }}>
                <ResultCard product={p} active={i === 0} onOpen={() => openProduct(p.id)} />
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-7 animate-fade-in">
          {/* Stat strip */}
          <div className="grid grid-cols-3 gap-3 reveal" style={{ ["--d" as any]: "100ms" }}>
            <StatChip label={t.totalProducts} value={products.length} icon={Package} tone="neutral" />
            <StatChip label={t.lowStock} value={lowStock.length} icon={AlertTriangle} tone="warn" />
            <StatChip label={t.outOfStock} value={outOfStock.length} icon={PackageX} tone="danger" />
          </div>

          {/* Charts: overall status + status per storage area */}
          <div className="grid grid-cols-5 gap-4 reveal" style={{ ["--d" as any]: "130ms" }}>
            <div className="card p-6 col-span-2 flex flex-col justify-center">
              <p className="panel-title mb-5">{t.stockStatus}</p>
              <StockRing ok={products.length - allLow.length} low={lowStock.length} out={outOfStock.length} />
            </div>
            <div className="card p-6 col-span-3">
              <p className="panel-title mb-3">{t.stockByArea}</p>
              <AreaStatusBars
                areas={areas}
                onSelect={(areaId) => navigate(`/inventory?area=${areaId}`)}
              />
            </div>
          </div>

          {/* Pinned — as location cards */}
          {pinned.length > 0 && (
            <section className="reveal" style={{ ["--d" as any]: "140ms" }}>
              <div className="flex items-center gap-2 mb-3">
                <Pin size={14} className="text-jade-600" />
                <h2 className="font-display font-semibold text-ink">{t.pinnedProducts}</h2>
                <span className="text-xs font-mono text-sand-500 bg-sand-100 px-2 py-0.5 rounded-full tnum">
                  {pinned.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {pinned.map((p) => (
                  <div
                    key={p.id}
                    className="card px-4 py-3.5 flex items-center gap-3 hover:border-jade-300 hover:shadow-lift transition-all group"
                  >
                    <Link to={`/inventory/${p.id}`} className="flex-1 min-w-0 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink truncate group-hover:text-jade-700 transition-colors">
                          {p.name}
                        </span>
                        <StockBadge product={p} />
                      </div>
                      <div className="mt-1.5">
                        <LocationTag loc={p} />
                      </div>
                    </div>
                    <span className="text-sm font-semibold tnum text-sand-500 flex-shrink-0">
                      {p.quantity} {unitLabel(t, p.unit, p.quantity)}
                    </span>
                    </Link>
                    <button
                      onClick={() => handleUnpin(p.id)}
                      className="p-1.5 rounded-lg text-jade-500 hover:bg-jade-50 transition-colors flex-shrink-0"
                      title={t.unpin}
                    >
                      <Pin size={14} className="fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Storage map */}
          <section className="reveal" style={{ ["--d" as any]: "180ms" }}>
            <div className="flex items-baseline justify-between mb-3">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-jade-600" />
                <h2 className="font-display font-semibold text-ink">{t.storageMap}</h2>
              </div>
              <p className="text-xs text-sand-400">{t.storageMapHint}</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {tree.map((a, i) => {
                const lowCount = lowByArea.get(a.id) ?? 0;
                const total = a.productCount + a.children.reduce((sum, c) => sum + c.productCount, 0);
                return (
                  <Link
                    key={a.id}
                    to={`/inventory?area=${a.id}`}
                    className="area-tile group reveal"
                    style={{ ["--d" as any]: `${220 + i * 45}ms` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-lg font-semibold text-ink leading-tight group-hover:text-jade-700 transition-colors">
                        {nodeName(a, lang)}
                      </p>
                      {lowCount > 0 && <span className="badge-low flex-shrink-0">{t.lowCount(lowCount)}</span>}
                    </div>
                    <p className="text-xs text-sand-400 mt-0.5 tnum">{t.productsCount(total)}</p>
                    <ul className="mt-3 space-y-1">
                      {a.productCount > 0 && a.children.length > 0 && (
                        <li className="flex items-center justify-between text-xs">
                          <span className="text-sand-600 font-semibold truncate">{t.noSpot}</span>
                          <span className="text-sand-400 tnum">{a.productCount}</span>
                        </li>
                      )}
                      {a.children.map((s) => (
                        <li key={s.id} className="flex items-center justify-between text-xs">
                          <span
                            className={`font-semibold truncate ${s.productCount ? "text-sand-600" : "text-sand-400 italic"}`}
                          >
                            {nodeName(s, lang)}
                          </span>
                          <span className="text-sand-400 tnum">{s.productCount}</span>
                        </li>
                      ))}
                    </ul>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Needs attention */}
          {allLow.length > 0 ? (
            <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "220ms" }}>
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
                    <Link
                      to={`/inventory/${p.id}`}
                      className="flex items-center gap-4 px-6 py-3 hover:bg-coral-50/40 transition-colors group"
                    >
                      <div className="w-52 flex-shrink-0">
                        <LocationTag loc={p} size="sm" />
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink truncate">{p.name}</span>
                        <StockBadge product={p} />
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-coral-500 tnum">
                          {p.quantity} {unitLabel(t, p.unit, p.quantity)}
                        </p>
                        <p className="text-xs text-sand-400 tnum">{t.minShort}: {p.minQuantity}</p>
                      </div>
                      <ChevronRight
                        size={15}
                        className="text-sand-300 group-hover:text-coral-400 group-hover:translate-x-0.5 transition-all"
                      />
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
            <div className="card p-8 flex items-center gap-4 reveal" style={{ ["--d" as any]: "220ms" }}>
              <div className="w-12 h-12 bg-jade-50 border border-jade-100 rounded-2xl flex items-center justify-center">
                <CheckCircle size={22} className="text-jade-500" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold text-ink">{t.allStockGood}</p>
                <p className="text-sm text-sand-500">{t.allStockGoodHint}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
