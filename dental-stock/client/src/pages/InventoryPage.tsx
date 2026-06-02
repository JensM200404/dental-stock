import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, MapPin, AlertTriangle, Download } from "lucide-react";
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
    queryFn: () => productsApi.list(page, 10),
    select: (res) => res.data,
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => categoriesApi.list(),
    select: (res) => res.data,
  });

  const products = data?.data ?? [];
  const pagination = data?.pagination;

  // Client-side filter within current page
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
      [t.status]:
        p.quantity === 0 ? t.badgeOut : p.quantity <= p.minQuantity ? t.badgeLow : t.badgeOk,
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
    return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t.inventory}</h1>
          <p className="text-slate-500 text-sm mt-1">
            {pagination ? t.inventorySubtitle(pagination.total, pagination.total) : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="btn-ghost">
            <Download size={15} /> {t.exportExcel}
          </button>
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus size={15} /> {t.addProduct}
          </button>
        </div>
      </div>

      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-8"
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

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <p className="font-medium">{t.noProductsFound}</p>
            <p className="text-sm mt-1">{t.noProductsHint}</p>
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left">
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                    {t.product}
                  </th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                    {t.location}
                  </th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                    {t.category}
                  </th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide text-right">
                    {t.stock}
                  </th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                    {t.status}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const isLow = p.quantity <= p.minQuantity;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/inventory/${p.id}`)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-slate-900">{p.name}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1 text-slate-500">
                          <MapPin size={12} />
                          <span>{p.location}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="badge-cat">{p.category}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span
                          className={`font-medium ${isLow ? "text-red-500" : "text-slate-900"}`}
                        >
                          {p.quantity} {p.unit}
                        </span>
                        {isLow && (
                          <AlertTriangle size={12} className="inline ml-1 text-amber-400" />
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {p.quantity === 0 ? (
                          <span className="badge-low">{t.badgeOut}</span>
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
