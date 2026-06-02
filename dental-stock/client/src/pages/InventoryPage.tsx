import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, MapPin, AlertTriangle, Download, Package } from "lucide-react";
import * as XLSX from "xlsx";
import { productsApi, categoriesApi, type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import ProductModal from "../components/ProductModal";
import { useToast } from "../components/Toast";
import Pagination from "../components/Pagination";

export default function InventoryPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["products", page],
    queryFn: () => productsApi.list(page, 15),
    select: (res) => res.data,
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => categoriesApi.list(),
    select: (res) => res.data,
  });

  const products = data?.data ?? [];
  const pagination = data?.pagination;

  const filtered = products.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.location.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "All" || p.category === categoryFilter;
    const isLow = p.quantity <= p.minQuantity;
    const isOut = p.quantity === 0;
    const matchStatus =
      statusFilter === "All" ||
      (statusFilter === "ok" && !isLow) ||
      (statusFilter === "low" && isLow && !isOut) ||
      (statusFilter === "out" && isOut);
    return matchSearch && matchCat && matchStatus;
  });

  const handleCreate = async (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => {
    await productsApi.create(data);
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
    toast.success(t.toastProductCreated);
  };

  const handleExport = async () => {
    const res = await productsApi.listAll();
    const rows = res.data.map((p) => ({
      [t.product]: p.name,
      [t.category]: p.category,
      [t.location]: p.location,
      [t.quantity]: p.quantity,
      [t.unit]: p.unit,
      [t.minThreshold]: p.minQuantity,
      [t.status]: p.quantity === 0 ? t.badgeOut : p.quantity <= p.minQuantity ? t.badgeLow : t.badgeOk,
      [t.notes]: p.notes ?? "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 30 },
      { wch: 20 },
      { wch: 25 },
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

  return (
    <div className="max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between reveal">
        <div>
          <p className="panel-title mb-1.5">{t.appSubtitle}</p>
          <h1 className="text-3xl font-semibold text-ink">{t.inventory}</h1>
          <p className="text-sand-500 text-sm mt-1">
            {pagination ? t.inventorySubtitle(pagination.total, pagination.total) : ""}
          </p>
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

      {/* Filters */}
      <div className="card p-3 flex gap-3 items-center flex-wrap reveal" style={{ ["--d" as any]: "80ms" }}>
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
      </div>

      {/* Table */}
      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "140ms" }}>
        {filtered.length === 0 ? (
          <div className="p-16 flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-sand-100 rounded-3xl flex items-center justify-center mb-3">
              <Package size={24} className="text-sand-300" />
            </div>
            <p className="font-display text-lg font-semibold text-ink">{t.noProductsFound}</p>
            <p className="text-sm text-sand-400 mt-1">{t.noProductsHint}</p>
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand-200/70 text-left bg-paper-soft/60">
                  {[t.product, t.location, t.category].map((h) => (
                    <th key={h} className="px-6 py-3.5 panel-title font-semibold">
                      {h}
                    </th>
                  ))}
                  <th className="px-6 py-3.5 panel-title font-semibold text-right">{t.stock}</th>
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200/60">
                {filtered.map((p) => {
                  const isLow = p.quantity <= p.minQuantity;
                  const isOut = p.quantity === 0;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/inventory/${p.id}`)}
                      className="hover:bg-jade-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-3.5">
                        <span className="font-semibold text-ink group-hover:text-jade-700 transition-colors">
                          {p.name}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-1.5 text-sand-500">
                          <MapPin size={12} />
                          <span className="text-sm">{p.location}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="badge-cat">{p.category}</span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <span className={`font-semibold tnum ${isLow ? "text-coral-500" : "text-ink"}`}>
                          {p.quantity} <span className="font-normal text-sand-400 text-xs">{p.unit}</span>
                        </span>
                        {isLow && !isOut && (
                          <AlertTriangle size={11} className="inline ml-1.5 text-gold-400" />
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        {isOut ? (
                          <span className="badge-out">{t.badgeOut}</span>
                        ) : isLow ? (
                          <span className="badge-low">{t.badgeLow}</span>
                        ) : (
                          <span className="badge-ok">{t.badgeOk}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {pagination && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPage={setPage}
              />
            )}
          </>
        )}
      </div>

      <ProductModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleCreate} />
    </div>
  );
}
