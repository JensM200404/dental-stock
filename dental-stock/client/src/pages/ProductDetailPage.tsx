import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi, type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import { ArrowLeft, MapPin, Pencil, Trash2, Plus, Minus, RefreshCw, Pin, User } from "lucide-react";
import ProductModal from "../components/ProductModal";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import AdjustModal from "../components/AdjustModal";
import Pagination from "../components/Pagination";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [movPage, setMovPage] = useState(1);
  const [pinLoading, setPinLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["product", id, movPage],
    queryFn: () => productsApi.get(parseInt(id!), movPage),
    select: (res) => res.data,
  });

  const product = data?.product ?? null;
  const movements = data?.movements ?? [];
  const movPagination = data?.movementsPagination;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["product", id] });
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["product", id] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] }); // ← fixes dashboard pin sync
  };

  const handleUpdate = async (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => {
    await productsApi.update(parseInt(id!), data);
    invalidate();
    toast.success(t.toastProductUpdated);
  };

  const handleAdjust = async (type: "restock" | "use", quantity: number, note: string) => {
    await productsApi.adjust(parseInt(id!), { type, quantity, note });
    invalidateAll();
    toast.success(t.toastStockAdjusted);
  };

  const handlePin = async () => {
    if (!product) return;
    setPinLoading(true);
    try {
      await productsApi.pin(parseInt(id!));
      invalidateAll();
      toast.success(product.pinned ? t.toastUnpinned : t.toastPinned);
    } catch {
      toast.error(t.toastError);
    } finally {
      setPinLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await productsApi.delete(parseInt(id!));
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["products-all"] });
      toast.success(t.toastProductDeleted);
      navigate("/inventory");
    } catch {
      toast.error(t.toastError);
    }
  };

  const typeConfig = {
    use: { label: t.used, color: "text-red-500", bg: "bg-red-50", icon: Minus },
    restock: { label: t.restocked, color: "text-emerald-600", bg: "bg-emerald-50", icon: Plus },
    adjustment: { label: t.adjusted, color: "text-sky-600", bg: "bg-sky-50", icon: RefreshCw },
  };

  if (isLoading)
    return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;
  if (!product) return <div className="text-slate-500">Product not found.</div>;

  const isLow = product.quantity <= product.minQuantity;

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors"
      >
        <ArrowLeft size={14} /> {t.backToInventory}
      </Link>

      <div className="card p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900">{product.name}</h1>
              {product.pinned && <Pin size={14} className="text-sky-400 fill-current" />}
            </div>
            <div className="flex items-center gap-3 mt-2">
              <span className="badge-cat">{product.category}</span>
              <div className="flex items-center gap-1 text-slate-400 text-xs">
                <MapPin size={11} />
                <span>{product.location}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <button
              onClick={handlePin}
              disabled={pinLoading}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${product.pinned ? "bg-sky-50 border-sky-200 text-sky-600 hover:bg-sky-100" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              <Pin size={14} className={product.pinned ? "fill-current" : ""} />
              {product.pinned ? t.unpin : t.pin}
            </button>
            <button onClick={() => setEditOpen(true)} className="btn-ghost">
              <Pencil size={14} /> {t.edit}
            </button>
            <button onClick={handleDelete} className="btn-danger">
              <Trash2 size={14} /> {t.delete}
            </button>
          </div>
        </div>
        {product.notes && (
          <p className="text-sm text-slate-500 mt-4 bg-slate-50 px-3 py-2 rounded-lg">
            {product.notes}
          </p>
        )}
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 font-medium mb-1">{t.stock}</p>
            <div className="flex items-end gap-2">
              <span className={`text-4xl font-bold ${isLow ? "text-red-500" : "text-slate-900"}`}>
                {product.quantity}
              </span>
              <span className="text-slate-400 mb-1">{product.unit}</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t.minThresholdLabel(product.minQuantity, product.unit)}
            </p>
            {isLow && (
              <p className="text-xs text-red-500 mt-1 font-medium">
                ⚠ {product.quantity === 0 ? t.outOfStockLabel : t.belowThreshold}
              </p>
            )}
          </div>
          <button onClick={() => setAdjustOpen(true)} className="btn-primary">
            <Plus size={15} /> {t.adjustStock}
          </button>
        </div>
        <div className="mt-4">
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${isLow ? "bg-red-400" : "bg-emerald-400"}`}
              style={{
                width: `${Math.min(100, (product.quantity / Math.max(product.minQuantity * 2, 1)) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-medium text-slate-900">{t.stockHistory}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t.stockHistoryHint}</p>
        </div>
        {movements.length === 0 ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">{t.noMovements}</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {movements.map((m) => {
                const config = typeConfig[m.type];
                const Icon = config.icon;
                const userName = m.userName ? `${m.userName} ${m.userLastName ?? ""}`.trim() : null;
                return (
                  <li key={m.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div
                      className={`w-7 h-7 rounded-lg ${config.bg} flex items-center justify-center flex-shrink-0`}
                    >
                      <Icon size={13} className={config.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800">
                        {config.label} {m.quantity} {product.unit}
                        {userName && (
                          <span className="text-slate-400 font-normal ml-1.5 inline-flex items-center gap-1">
                            <User size={11} /> {t.byUser} {userName}
                          </span>
                        )}
                      </p>
                      {m.note && <p className="text-xs text-slate-400 truncate">{m.note}</p>}
                    </div>
                    <p className="text-xs text-slate-400 flex-shrink-0">
                      {formatDate(m.createdAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
            {movPagination && (
              <Pagination
                page={movPagination.page}
                totalPages={movPagination.totalPages}
                total={movPagination.total}
                limit={movPagination.limit}
                onPage={(p) => setMovPage(p)}
              />
            )}
          </>
        )}
      </div>

      <ProductModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={handleUpdate}
        initial={product}
      />
      <AdjustModal
        open={adjustOpen}
        product={product}
        onClose={() => setAdjustOpen(false)}
        onAdjust={handleAdjust}
      />
      <ConfirmDialog
        open={confirmOpen}
        message={product ? t.confirmDeleteProduct(product.name) : ""}
        onConfirm={() => {
          setConfirmOpen(false);
          handleDelete();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
