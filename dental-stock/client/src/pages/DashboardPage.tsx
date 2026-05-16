import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Chart, ArcElement, DoughnutController, Tooltip } from "chart.js";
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
} from "lucide-react";
import Pagination from "../components/Pagination";

Chart.register(ArcElement, DoughnutController, Tooltip);

const PAGE_SIZE = 15;

function StockDonut({ ok, low, out }: { ok: number; low: number; out: number }) {
  const { t } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const [hovered, setHovered] = useState<{ pct: number; label: string } | null>(null);
  const total = ok + low + out;

  const segments = [
    {
      label: t.statusOk,
      value: ok,
      pct: total ? Math.round((ok / total) * 100) : 0,
      color: "#22c55e",
    },
    {
      label: t.statusLow,
      value: low,
      pct: total ? Math.round((low / total) * 100) : 0,
      color: "#f59e0b",
    },
    {
      label: t.statusOut,
      value: out,
      pct: total ? Math.round((out / total) * 100) : 0,
      color: "#ef4444",
    },
  ];

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "doughnut",
      data: {
        labels: segments.map((s) => s.label),
        datasets: [
          {
            data: segments.map((s) => s.value || 0.001),
            backgroundColor: segments.map((s) => s.color),
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "72%",
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        onHover: (_e, els) => {
          if (els.length) {
            const i = els[0].index;
            setHovered({ pct: segments[i].pct, label: segments[i].label.toLowerCase() });
          } else {
            setHovered(null);
          }
        },
      },
    });
    return () => {
      chartRef.current?.destroy();
    };
  }, [ok, low, out]);

  const center = hovered ?? { pct: segments[0].pct, label: "ok" };

  return (
    <div className="flex items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: 130, height: 130 }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Stock status: ${segments[0].pct}% ok, ${segments[1].pct}% low, ${segments[2].pct}% out of stock`}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-semibold text-slate-900">{center.pct}%</span>
          <span className="text-xs text-slate-400">{center.label}</span>
        </div>
      </div>
      <div className="flex-1 space-y-3">
        {segments.map((s) => (
          <div key={s.label}>
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-xs text-slate-600">{s.label}</span>
              <span className="text-xs font-medium text-slate-900">
                {s.value} <span className="text-slate-400 font-normal">({s.pct}%)</span>
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${s.pct}%`, background: s.color }}
              />
            </div>
          </div>
        ))}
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

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.listAll(),
    select: (res) => res.data,
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node))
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
    return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t.dashboard}</h1>
          <p className="text-slate-500 text-sm mt-1">{t.dashboardSubtitle}</p>
        </div>
        <div className="relative w-72 flex-shrink-0" ref={searchRef}>
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10"
          />
          <input
            className="input pl-8 w-full"
            placeholder={t.searchAllProducts}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
          />
          {searchFocused && search.trim().length > 0 && (
            <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
              {searchResults.length === 0 ? (
                <p className="px-4 py-3 text-sm text-slate-400">{t.noProductsFound}</p>
              ) : (
                <ul>
                  {searchResults.map((p) => {
                    const isLow = p.quantity <= p.minQuantity;
                    return (
                      <li key={p.id}>
                        <button
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left"
                          onClick={() => {
                            navigate(`/inventory/${p.id}`);
                            setSearch("");
                            setSearchFocused(false);
                          }}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                            <div className="flex items-center gap-1 text-xs text-slate-400">
                              <MapPin size={10} />
                              {p.location}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span
                              className={`text-sm font-medium ${isLow ? "text-red-500" : "text-slate-600"}`}
                            >
                              {p.quantity} {p.unit}
                            </span>
                            {isLow && <AlertTriangle size={12} className="text-amber-400" />}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stats + Donut */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-4">
          {[
            {
              label: t.totalProducts,
              value: products.length,
              icon: Package,
              color: "text-slate-400",
              valColor: "text-slate-900",
            },
            {
              label: t.lowStock,
              value: lowStock.length,
              icon: AlertTriangle,
              color: "text-amber-400",
              valColor: "text-amber-500",
            },
            {
              label: t.outOfStock,
              value: outOfStock.length,
              icon: AlertTriangle,
              color: "text-red-400",
              valColor: "text-red-500",
            },
          ].map(({ label, value, icon: Icon, color, valColor }) => (
            <div key={label} className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium mb-1">{label}</p>
                <p className={`text-2xl font-semibold ${valColor}`}>{value}</p>
              </div>
              <Icon size={18} className={color} />
            </div>
          ))}
        </div>
        <div className="card p-5 flex flex-col justify-center">
          <p className="text-sm font-medium text-slate-700 mb-4">{t.stockStatus}</p>
          <StockDonut ok={okStock.length} low={lowStock.length} out={outOfStock.length} />
        </div>
      </div>

      {/* Pinned */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Pin size={15} className="text-sky-500" />
          <h2 className="font-medium text-slate-900">{t.pinnedProducts}</h2>
          {pinned.length > 0 && (
            <span className="ml-auto text-xs text-slate-400">
              {pinned.length} {t.items}
            </span>
          )}
        </div>
        {pinned.length === 0 ? (
          <div className="px-5 py-6 text-center">
            <p className="text-sm text-slate-500 font-medium">{t.noPinnedProducts}</p>
            <p className="text-xs text-slate-400 mt-1">{t.noPinnedProductsHint}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pinned.map((p) => {
              const isLow = p.quantity <= p.minQuantity;
              return (
                <li
                  key={p.id}
                  className="flex items-center px-5 py-3.5 hover:bg-slate-50 transition-colors group"
                >
                  <Link to={`/inventory/${p.id}`} className="flex-1 flex items-center min-w-0">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {p.name}
                        </span>
                        {isLow && (
                          <span className="badge-low">
                            {p.quantity === 0 ? t.badgeOut : t.badgeLow}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <MapPin size={11} className="text-slate-400" />
                        <span className="text-xs text-slate-400">{p.location}</span>
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <p
                        className={`text-sm font-medium ${isLow ? "text-red-500" : "text-slate-700"}`}
                      >
                        {p.quantity} {p.unit}
                      </p>
                      <p className="text-xs text-slate-400">min: {p.minQuantity}</p>
                    </div>
                    <ChevronRight
                      size={14}
                      className="text-slate-300 group-hover:text-slate-500 transition-colors"
                    />
                  </Link>
                  <button
                    onClick={(e) => handleUnpin(e, p.id)}
                    className="ml-3 p-1.5 rounded-lg text-sky-400 hover:bg-sky-50 hover:text-sky-600 transition-colors flex-shrink-0"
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
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-500" />
            <h2 className="font-medium text-slate-900">{t.needsAttention}</h2>
            <span className="ml-auto text-xs text-slate-400">
              {allLow.length} {t.items}
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {lowStockPaged.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/inventory/${p.id}`}
                  className="flex items-center px-5 py-3.5 hover:bg-slate-50 transition-colors group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-slate-900 truncate">{p.name}</span>
                      {p.quantity === 0 && <span className="badge-low">{t.badgeOut}</span>}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <MapPin size={11} className="text-slate-400" />
                      <span className="text-xs text-slate-400">{p.location}</span>
                    </div>
                  </div>
                  <div className="text-right mr-4">
                    <p className="text-sm font-medium text-red-500">
                      {p.quantity} {p.unit}
                    </p>
                    <p className="text-xs text-slate-400">min: {p.minQuantity}</p>
                  </div>
                  <ChevronRight
                    size={14}
                    className="text-slate-300 group-hover:text-slate-500 transition-colors"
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
        <div className="card p-8 flex flex-col items-center text-center">
          <CheckCircle size={32} className="text-emerald-400 mb-3" />
          <p className="font-medium text-slate-900">{t.allStockGood}</p>
          <p className="text-sm text-slate-500 mt-1">{t.allStockGoodHint}</p>
        </div>
      )}
    </div>
  );
}
