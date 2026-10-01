import { useState } from "react";
import { MapPin, Check, Plus, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { locationsApi, type LocationNode } from "../api";
import { useLang } from "../i18n/LangContext";
import { useAuth } from "../AuthContext";
import { useLocationTree } from "../hooks";
import { namesFromTree, nodeName } from "../location";
import LocationTag from "./LocationTag";

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all duration-150 ${
        active
          ? "bg-jade-600 border-jade-600 text-white shadow-jade"
          : "bg-paper-card border-sand-200 text-sand-600 hover:border-jade-300 hover:text-jade-700"
      }`}
    >
      {active && <Check size={11} />}
      {label}
    </button>
  );
}

/** Inline "add a location" form (admins only): English + optional Dutch name. */
function NewLocationForm({
  parentId,
  onCreated,
  onCancel,
}: {
  parentId: number | null;
  onCreated: (node: LocationNode) => void;
  onCancel: () => void;
}) {
  const { t } = useLang();
  const [nameEn, setNameEn] = useState("");
  const [nameNl, setNameNl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!nameEn.trim()) {
      setError(t.nameEnRequired);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await locationsApi.create({ nameEn, nameNl, parentId });
      onCreated(res.data);
    } catch (err: any) {
      setError(err?.response?.status === 409 ? t.locationNameTaken : t.toastError);
    } finally {
      setSaving(false);
    }
  };

  // This sits inside the product <form>, so Enter must not submit the product.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
    }
  };

  return (
    <div className="mt-2 p-3 rounded-xl bg-paper-card border border-jade-200 animate-fade-in">
      <div className="grid grid-cols-2 gap-2">
        <input
          autoFocus
          className="input !py-2"
          placeholder={`${t.nameEnLabel} *`}
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <input
          className="input !py-2"
          placeholder={t.nameNlLabel}
          value={nameNl}
          onChange={(e) => setNameNl(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      {error && <p className="text-xs text-coral-600 mt-2">{error}</p>}
      <div className="flex justify-end gap-2 mt-2">
        <button type="button" onClick={onCancel} className="btn-ghost !py-1.5 !px-3 !text-xs">
          {t.cancel}
        </button>
        <button type="button" onClick={submit} disabled={saving} className="btn-primary !py-1.5 !px-3 !text-xs">
          <Plus size={13} /> {t.add}
        </button>
      </div>
    </div>
  );
}

/**
 * Choose where a product is stored: first an area, then (optionally) a spot in it.
 * `value` is the chosen location id — the spot if one is picked, otherwise the area.
 * Admins can add a missing area/spot inline; everyone else picks from what exists.
 */
export default function LocationPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (locationId: number) => void;
}) {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { tree } = useLocationTree();
  const isAdmin = user?.role === "admin";
  const [adding, setAdding] = useState<"area" | "spot" | null>(null);

  const selectedArea = tree.find((a) => a.id === value || a.children.some((c) => c.id === value)) ?? null;
  const selectedSpotId = selectedArea && selectedArea.id !== value ? value : null;
  const preview = namesFromTree(tree, value);

  const created = async (node: LocationNode) => {
    await queryClient.invalidateQueries({ queryKey: ["locations"] });
    setAdding(null);
    onChange(node.id);
  };

  const addChip = (kind: "area" | "spot") =>
    isAdmin && (
      <button
        type="button"
        onClick={() => setAdding(adding === kind ? null : kind)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-dashed transition-colors ${
          adding === kind
            ? "border-jade-400 text-jade-700 bg-jade-50"
            : "border-sand-300 text-sand-500 hover:border-jade-400 hover:text-jade-700"
        }`}
      >
        {adding === kind ? <X size={11} /> : <Plus size={11} />}
        {kind === "area" ? t.newArea : t.newSpot}
      </button>
    );

  return (
    <div className="rounded-2xl border border-jade-100 bg-jade-50/50 overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-jade-100 bg-jade-50/70">
        <span className="label !mb-0 !text-jade-700 flex items-center gap-1.5">
          <MapPin size={12} /> {t.storageLocation} *
        </span>
        <div className="min-w-0 h-7 flex items-center">
          {preview ? (
            <div key={value ?? ""} className="animate-fade-in min-w-0">
              <LocationTag loc={preview} size="sm" />
            </div>
          ) : (
            <span className="text-xs text-sand-400">{t.locNotSet}</span>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Step 1: area */}
        <div>
          <p className="text-xs font-semibold text-ink mb-2 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-jade-600 text-white text-[11px] flex items-center justify-center">1</span>
            {t.locArea}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {tree.map((a) => (
              <Chip
                key={a.id}
                label={nodeName(a, lang)}
                active={selectedArea?.id === a.id}
                // choosing an area clears the spot, since spots belong to an area
                onClick={() => selectedArea?.id !== a.id && onChange(a.id)}
              />
            ))}
            {addChip("area")}
          </div>
          {adding === "area" && <NewLocationForm parentId={null} onCreated={created} onCancel={() => setAdding(null)} />}
          {tree.length === 0 && !isAdmin && <p className="text-xs text-sand-500">{t.askAdminForLocation}</p>}
        </div>

        {/* Step 2: spot — only once an area is chosen */}
        <div className={`transition-opacity duration-200 ${selectedArea ? "" : "opacity-40 pointer-events-none"}`}>
          <p className="text-xs font-semibold text-ink mb-2 flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center transition-colors ${
                selectedArea ? "bg-jade-600 text-white" : "bg-sand-200 text-sand-500"
              }`}
            >
              2
            </span>
            {t.locSpot}
            <span className="font-normal text-sand-400">{t.optional}</span>
          </p>
          {selectedArea && (
            <div key={selectedArea.id} className="flex flex-wrap gap-1.5 animate-fade-in">
              {selectedArea.children.map((s) => (
                <Chip
                  key={s.id}
                  label={nodeName(s, lang)}
                  active={selectedSpotId === s.id}
                  // clicking the chosen spot again stores the product in the area itself
                  onClick={() => onChange(selectedSpotId === s.id ? selectedArea.id : s.id)}
                />
              ))}
              {addChip("spot")}
              {selectedArea.children.length === 0 && !isAdmin && (
                <span className="text-xs text-sand-400 self-center">{t.noSpotsInArea}</span>
              )}
            </div>
          )}
          {adding === "spot" && selectedArea && (
            <NewLocationForm parentId={selectedArea.id} onCreated={created} onCancel={() => setAdding(null)} />
          )}
        </div>

        {!isAdmin && tree.length > 0 && <p className="text-xs text-sand-400">{t.askAdminForLocation}</p>}
      </div>
    </div>
  );
}
