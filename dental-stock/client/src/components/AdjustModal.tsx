import { useState, type FormEvent } from "react";
import { X, Plus, Minus } from "lucide-react";
import { type Product } from "../api";
import { useLang } from "../i18n/LangContext";

interface Props {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onAdjust: (type: "restock" | "use", quantity: number, note: string) => Promise<void>;
}

export default function AdjustModal({ open, product, onClose, onAdjust }: Props) {
  const { t } = useLang();
  const [type, setType] = useState<"restock" | "use">("use");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) {
      setError(t.quantityError);
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onAdjust(type, quantity, note);
      setQuantity(1);
      setNote("");
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error ?? t.failedAdjust);
    } finally {
      setLoading(false);
    }
  };

  if (!open || !product) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">{t.adjustStock}</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <p className="text-sm font-medium text-slate-900">{product.name}</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.currentStock}: {product.quantity} {product.unit}
            </p>
          </div>

          <div>
            <label className="label">{t.action}</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType("use")}
                className={`flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium border transition-colors ${type === "use" ? "bg-red-50 border-red-200 text-red-600" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                <Minus size={14} /> {t.use}
              </button>
              <button
                type="button"
                onClick={() => setType("restock")}
                className={`flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium border transition-colors ${type === "restock" ? "bg-emerald-50 border-emerald-200 text-emerald-600" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                <Plus size={14} /> {t.restock}
              </button>
            </div>
          </div>

          <div>
            <label className="label">{t.quantity}</label>
            <input
              type="number"
              min="1"
              className="input"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              onFocus={(e) => e.target.select()}
            />
          </div>

          <div>
            <label className="label">{t.notes}</label>
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.notePlaceholder}
            />
          </div>

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              {t.cancel}
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? t.saving : t.confirm}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
