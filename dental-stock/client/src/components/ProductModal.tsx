import { useState, useEffect, type FormEvent } from "react";
import { X, Plus } from "lucide-react";
import { type Product, type Category, categoriesApi } from "../api";
import { useLang } from "../i18n/LangContext";

const UNITS = ["pcs", "boxes", "packs", "bottles", "tubes", "rolls", "pairs", "sets"];

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  initial?: Product | null;
}

export default function ProductModal({ open, onClose, onSave, initial }: Props) {
  const { t } = useLang();
  const [form, setForm] = useState({
    name: "",
    categoryId: 0,
    quantity: 0,
    minQuantity: 5,
    unit: "pcs",
    location: "",
    notes: "",
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [addingCat, setAddingCat] = useState(false);
  const [catLoading, setCatLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchCategories = () => categoriesApi.list().then((r) => setCategories(r.data));

  useEffect(() => {
    if (open) fetchCategories();
  }, [open]);

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name,
        categoryId: initial.categoryId,
        quantity: initial.quantity,
        minQuantity: initial.minQuantity,
        unit: initial.unit,
        location: initial.location,
        notes: initial.notes ?? "",
      });
    } else {
      setForm({
        name: "",
        categoryId: 0,
        quantity: 0,
        minQuantity: 5,
        unit: "pcs",
        location: "",
        notes: "",
      });
    }
    setAddingCat(false);
    setNewCatName("");
    setError("");
  }, [initial, open]);

  useEffect(() => {
    if (categories.length > 0 && !form.categoryId) {
      setForm((f) => ({ ...f, categoryId: categories[0].id }));
    }
  }, [categories]);

  const set = (field: string, value: string | number) => setForm((f) => ({ ...f, [field]: value }));

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    setCatLoading(true);
    try {
      const res = await categoriesApi.create(newCatName.trim());
      await fetchCategories();
      setForm((f) => ({ ...f, categoryId: res.data.id }));
      setNewCatName("");
      setAddingCat(false);
    } catch (err: any) {
      if (err?.response?.status === 409) {
        // find the category id from the list
        const existing = categories.find(
          (c) => c.name.toLowerCase() === newCatName.trim().toLowerCase()
        );
        if (existing) setForm((f) => ({ ...f, categoryId: existing.id }));
        setNewCatName("");
        setAddingCat(false);
      }
    } finally {
      setCatLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location.trim()) {
      setError(t.nameLocationRequired);
      return;
    }
    if (!form.categoryId) {
      setError(t.selectCategory);
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onSave({
        name: form.name,
        categoryId: form.categoryId,
        category: categories.find((c) => c.id === form.categoryId)?.name ?? "",
        quantity: form.quantity,
        minQuantity: form.minQuantity,
        unit: form.unit,
        location: form.location,
        notes: form.notes || null,
        pinned: false,
      } as Omit<Product, "id" | "createdAt" | "updatedAt">);
      onClose();
    } catch {
      setError(t.failedSave);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">
            {initial ? t.editProductTitle : t.addProductTitle}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">{t.productName} *</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder={t.productNamePlaceholder}
              />
            </div>

            <div>
              <label className="label">{t.category}</label>
              {!addingCat ? (
                <div className="flex gap-2">
                  <select
                    className="input"
                    value={form.categoryId}
                    onChange={(e) => set("categoryId", parseInt(e.target.value))}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {" "}
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setAddingCat(true)}
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center border border-slate-200 rounded-xl text-slate-500 hover:bg-slate-50 transition-colors"
                    title={t.addNewCategory}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    className="input"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder={t.newCategoryPlaceholder}
                    autoFocus
                    onKeyDown={(e) =>
                      e.key === "Enter" && (e.preventDefault(), handleAddCategory())
                    }
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    disabled={catLoading || !newCatName.trim()}
                    className="btn-primary flex-shrink-0"
                  >
                    {catLoading ? t.adding : t.add}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCat(false);
                      setNewCatName("");
                    }}
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center border border-slate-200 rounded-xl text-slate-400 hover:bg-slate-50 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="label">{t.unit}</label>
              <select
                className="input"
                value={form.unit}
                onChange={(e) => set("unit", e.target.value)}
              >
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">{t.quantity}</label>
              <input
                type="number"
                min="0"
                className="input"
                value={form.quantity}
                onChange={(e) => set("quantity", parseInt(e.target.value) || 0)}
              />
            </div>

            <div>
              <label className="label">{t.minThreshold}</label>
              <input
                type="number"
                min="0"
                className="input"
                value={form.minQuantity}
                onChange={(e) => set("minQuantity", parseInt(e.target.value) || 0)}
              />
            </div>

            <div className="col-span-2">
              <label className="label">{t.storageLocation} *</label>
              <input
                className="input"
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                placeholder={t.storageLocationPlaceholder}
              />
            </div>

            <div className="col-span-2">
              <label className="label">{t.notes}</label>
              <textarea
                className="input resize-none"
                rows={2}
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder={t.notesPlaceholder}
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              {t.cancel}
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? t.saving : initial ? t.save : t.addProductTitle}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
