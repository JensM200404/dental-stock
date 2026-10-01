import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Download, Package, MapPin, LayoutGrid, List, X } from "lucide-react";
import * as XLSX from "xlsx";
import { productsApi, categoriesApi, type ProductInput } from "../api";
import { useLang } from "../i18n/LangContext";
import ProductModal from "../components/ProductModal";
import { useToast } from "../components/Toast";
import Pagination from "../components/Pagination";
import LocationTag from "../components/LocationTag";
import StockBadge from "../components/StockBadge";
import { groupByLocation, locationLabel, matchesSearch, nodeName, stockState } from "../location";
import { useLocationTree } from "../hooks";
import { unitLabel } from "../units";

const PAGE_SIZE = 15;
type View = "location" | "list";

function readView(): View {
  try {
    return localStorage.getItem("inventory-view") === "list" ? "list" : "location";
  } catch {
    return "location";
  }
}

export default function InventoryPage() {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const { tree } = useLocationTree();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [view, setViewState] = useState<View>(readView);
  const [modalOpen, setModalOpen] = useState(false);

  // ?area=<id> — set by the chips below and by links from the Find page
  const areaFilter = Number(params.get("area")) || null;
  const filteredArea = tree.find((a) => a.id === areaFilter) ?? null;

  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem("inventory-view", v);
    } catch {
      /* storage unavailable — view just won't be remembered */
    }
  };

  const setAreaFilter = (areaId: number | null) => {
    setPage(1);
    setParams(areaId ? { area: String(areaId) } : {}, { replace: true });
  };

  // Filter over the full product list so filters and grouping see every product, not just one page.
  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.listAll(),
    select: (res) => res.data,
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => categoriesApi.list(),
    select: (res) => res.data,
  });

  const filtered = products.filter((p) => {
    const matchArea = !areaFilter || p.areaId === areaFilter;
    const matchCat = categoryFilter === "All" || p.category === categoryFilter;
    const matchStatus = statusFilter === "All" || stockState(p) === statusFilter;
    return matchArea && matchesSearch(p, search) && matchCat && matchStatus;
  });

  const grouped = groupByLocation(filtered, lang);
  // List view: sorted by location so neighbouring rows are physically near each other
  const listRows = grouped.flatMap((a) => a.spots.flatMap((s) => s.products));
  const totalPages = Math.max(1, Math.ceil(listRows.length / PAGE_SIZE));
  const pagedRows = listRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleCreate = async (data: ProductInput) => {
    await productsApi.create(data);
    queryClient.invalidateQueries({ queryKey: ["locations"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
    toast.success(t.toastProductCreated);
  };

  const handleExport = async () => {
    const res = await productsApi.listAll();
    const rows = groupByLocation(res.data, lang)
      .flatMap((a) => a.spots.flatMap((s) => s.products))
      .map((p) => ({
        [t.location]: locationLabel(p, lang),
        [t.product]: p.name,
        [t.category]: p.category,
        [t.quantity]: p.quantity,
        [t.unit]: unitLabel(t, p.unit, p.quantity),
        [t.minThreshold]: p.minQuantity,
        [t.status]: p.quantity === 0 ? t.badgeOut : p.quantity <= p.minQuantity ? t.badgeLow : t.badgeOk,
        [t.notes]: p.notes ?? "",
      }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 25 },
      { wch: 30 },
      { wch: 20 },
      { wch: 10 },
      { wch: 10 },
      { wch: 15 },
      { wch: 15 },
      { wch: 30 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, t.inventory);
    XLSX.writeFile(wb, `dental-stock-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (isLoading)
    return (
      <div className="max-w-5xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="skeleton h-9 w-40" />
          <div className="skeleton h-10 w-44" />
        </div>
        <div className="skeleton h-14 w-full" />
        <div className="skeleton h-72 w-full" />
      </div>
    );

  const empty = (
    <div className="card p-16 flex flex-col items-center text-center">
      <div className="w-14 h-14 bg-sand-100 rounded-3xl flex items-center justify-center mb-3">
        <Package size={24} className="text-sand-300" />
      </div>
      <p className="font-display text-lg font-semibold text-ink">{t.noProductsFound}</p>
      <p className="text-sm text-sand-400 mt-1">{t.noProductsHint}</p>
    </div>
  );

  return (
    <div className="max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between reveal">
        <div>
          <p className="panel-title mb-1.5">{t.appSubtitle}</p>
          <h1 className="text-3xl font-semibold text-ink">{filteredArea ? nodeName(filteredArea, lang) : t.inventory}</h1>
          <p className="text-sand-500 text-sm mt-1">{t.inventorySubtitle(filtered.length, products.length)}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="btn-ghost">
            <Download size={15} /> {t.exportExcel}
          </button>
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus size={16} /> {t.addProduct}
          </button>
        </div>
      </div>

      {/* Area chips — jump straight to a cabinet */}
      <div className="flex gap-2 flex-wrap reveal" style={{ ["--d" as any]: "60ms" }}>
        <button
          onClick={() => setAreaFilter(null)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border transition-all ${
            !areaFilter ? "bg-ink text-white border-ink" : "bg-paper-card border-sand-200 text-sand-600 hover:border-jade-300"
          }`}
        >
          {t.allAreas}
        </button>
        {tree.map((area) => {
          const active = area.id === areaFilter;
          return (
            <button
              key={area.id}
              onClick={() => setAreaFilter(active ? null : area.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border transition-all ${
                active
                  ? "bg-jade-600 text-white border-jade-600 shadow-jade"
                  : "bg-paper-card border-sand-200 text-sand-600 hover:border-jade-300 hover:text-jade-700"
              }`}
            >
              <MapPin size={13} />
              {nodeName(area, lang)}
              {active && <X size={13} />}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card p-3 flex gap-3 items-center flex-wrap reveal" style={{ ["--d" as any]: "100ms" }}>
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sand-400" />
          <input
            className="input pl-10"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="input w-auto"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="All">{t.allCategories}</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="input w-auto"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="All">{t.allStatuses}</option>
          <option value="ok">{t.statusOk}</option>
          <option value="low">{t.statusLow}</option>
          <option value="out">{t.statusOut}</option>
        </select>
        <div className="seg">
          <span
            className="seg-pill"
            style={{ transform: view === "list" ? "translateX(100%)" : "translateX(0)" }}
          />
          <button
            onClick={() => setView("location")}
            className={`seg-btn ${view === "location" ? "seg-btn-active" : ""}`}
          >
            <LayoutGrid size={14} /> {t.viewByLocation}
          </button>
          <button onClick={() => setView("list")} className={`seg-btn ${view === "list" ? "seg-btn-active" : ""}`}>
            <List size={14} /> {t.viewList}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        empty
      ) : view === "location" ? (
        /* ---------- Grouped by area → spot ---------- */
        <div key={`loc|${areaFilter}`} className="space-y-5">
          {grouped.map((a, ai) => (
            <section
              key={a.areaId}
              className="card overflow-hidden reveal-fast"
              style={{ ["--d" as any]: `${ai * 50}ms` }}
            >
              <div className="px-6 py-4 bg-jade-50/60 border-b border-jade-100 flex items-center gap-3">
                <div
                  className="w-9 h-9 bg-jade-600 rounded-xl flex items-center justify-center shadow-jade pin-drop"
                  style={{ ["--d" as any]: `${ai * 50 + 120}ms` }}
                >
                  <MapPin size={17} className="text-white" />
                </div>
                <h2 className="font-display text-xl font-semibold text-ink">{a.area}</h2>
                <span className="text-xs text-sand-500 tnum">{t.productsCount(a.count)}</span>
                {a.lowCount > 0 && <span className="badge-low">{t.lowCount(a.lowCount)}</span>}
              </div>
              {a.spots.map((s) => (
                <div key={s.spotId ?? "area"} className="border-b border-sand-200/60 last:border-b-0">
                  <div className="px-6 pt-3 pb-1.5 flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-jade-700">
                      {s.spot ?? t.noSpot}
                    </span>
                    <span className="h-px flex-1 bg-sand-200/70" />
                  </div>
                  <ul>
                    {s.products.map((p) => {
                      const state = stockState(p);
                      return (
                        <li key={p.id}>
                          <button
                            onClick={() => navigate(`/inventory/${p.id}`)}
                            className="w-full flex items-center gap-4 px-6 py-2.5 hover:bg-jade-50/40 transition-colors text-left group"
                          >
                            <span className="flex-1 min-w-0 font-semibold text-sm text-ink truncate group-hover:text-jade-700 transition-colors">
                              {p.name}
                            </span>
                            <span className="badge-cat">{p.category}</span>
                            <StockBadge product={p} />
                            <span
                              className={`w-24 text-right text-sm font-semibold tnum ${state === "ok" ? "text-ink" : "text-coral-500"}`}
                            >
                              {p.quantity} <span className="font-normal text-sand-400 text-xs">{unitLabel(t, p.unit, p.quantity)}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : (
        /* ---------- Flat list, location first ---------- */
        <div key={`list|${areaFilter}`} className="card overflow-hidden reveal-fast">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sand-200/70 text-left bg-paper-soft/60">
                {[t.location, t.product, t.category].map((h) => (
                  <th key={h} className="px-6 py-3.5 panel-title font-semibold">
                    {h}
                  </th>
                ))}
                <th className="px-6 py-3.5 panel-title font-semibold text-right">{t.stock}</th>
                <th className="px-6 py-3.5 panel-title font-semibold">{t.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200/60">
              {pagedRows.map((p) => {
                const state = stockState(p);
                return (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/inventory/${p.id}`)}
                    className="hover:bg-jade-50/40 transition-colors cursor-pointer group"
                  >
                    <td className="px-6 py-3">
                      <LocationTag loc={p} />
                    </td>
                    <td className="px-6 py-3">
                      <span className="font-semibold text-ink group-hover:text-jade-700 transition-colors">{p.name}</span>
                    </td>
                    <td className="px-6 py-3">
                      <span className="badge-cat">{p.category}</span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <span className={`font-semibold tnum ${state === "ok" ? "text-ink" : "text-coral-500"}`}>
                        {p.quantity} <span className="font-normal text-sand-400 text-xs">{unitLabel(t, p.unit, p.quantity)}</span>
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <StockBadge product={p} showOk />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination
            page={page}
            totalPages={totalPages}
            total={listRows.length}
            limit={PAGE_SIZE}
            onPage={setPage}
          />
        </div>
      )}

      <ProductModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleCreate} />
    </div>
  );
}
