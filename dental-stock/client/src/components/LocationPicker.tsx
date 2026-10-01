import { useState } from "react";
import { MapPin, Check } from "lucide-react";
import { useLang } from "../i18n/LangContext";
import { composeLocation, parseLocation, type AreaGroup } from "../location";
import LocationTag from "./LocationTag";

// Commas separate area from spot, so they can't appear inside either part.
const clean = (s: string) => s.replace(/,/g, "");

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

/**
 * Two-step location input: pick (or type) a storage area, then a spot inside it.
 * Mount with a `key` to reset it; it reports the combined "Area, Spot" string via onChange.
 */
export default function LocationPicker({
  initialValue,
  areas,
  onChange,
}: {
  initialValue: string;
  areas: AreaGroup[];
  onChange: (location: string) => void;
}) {
  const { t } = useLang();
  const parsed = parseLocation(initialValue);
  const [area, setArea] = useState(initialValue ? parsed.area : "");
  const [spot, setSpot] = useState(parsed.spot ?? "");

  const update = (nextArea: string, nextSpot: string) => {
    setArea(nextArea);
    setSpot(nextSpot);
    onChange(composeLocation(nextArea, nextSpot));
  };

  const currentArea = areas.find((a) => a.area.toLowerCase() === area.trim().toLowerCase());
  const spotOptions = (currentArea?.spots ?? []).flatMap((s) => (s.spot ? [s.spot] : []));
  const preview = composeLocation(area, spot);

  return (
    <div className="rounded-2xl border border-jade-100 bg-jade-50/50 overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-jade-100 bg-jade-50/70">
        <span className="label !mb-0 !text-jade-700 flex items-center gap-1.5">
          <MapPin size={12} /> {t.storageLocation} *
        </span>
        <div className="min-w-0 h-7 flex items-center">
          {preview ? (
            <div key={preview} className="animate-fade-in min-w-0">
              <LocationTag location={preview} size="sm" />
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
          {areas.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {areas.map((a) => (
                <Chip
                  key={a.area}
                  label={a.area}
                  active={a.area.toLowerCase() === area.trim().toLowerCase()}
                  // switching area clears the spot, since spots belong to an area
                  onClick={() => update(a.area, a.area === currentArea?.area ? spot : "")}
                />
              ))}
            </div>
          )}
          <input
            className="input !bg-paper-card"
            value={area}
            onChange={(e) => update(clean(e.target.value), spot)}
            placeholder={areas.length > 0 ? t.locAreaPlaceholderOr : t.locAreaPlaceholder}
          />
        </div>

        {/* Step 2: spot — only once an area is chosen */}
        <div className={`transition-opacity duration-200 ${area.trim() ? "" : "opacity-40 pointer-events-none"}`}>
          <p className="text-xs font-semibold text-ink mb-2 flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center transition-colors ${
                area.trim() ? "bg-jade-600 text-white" : "bg-sand-200 text-sand-500"
              }`}
            >
              2
            </span>
            {t.locSpot}
            <span className="font-normal text-sand-400">{t.optional}</span>
          </p>
          {spotOptions.length > 0 && (
            <div key={currentArea?.area} className="flex flex-wrap gap-1.5 mb-2 animate-fade-in">
              {spotOptions.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  active={s.toLowerCase() === spot.trim().toLowerCase()}
                  onClick={() => update(area, s.toLowerCase() === spot.trim().toLowerCase() ? "" : s)}
                />
              ))}
            </div>
          )}
          <input
            className="input !bg-paper-card"
            value={spot}
            onChange={(e) => update(area, clean(e.target.value))}
            placeholder={t.locSpotPlaceholder}
            tabIndex={area.trim() ? 0 : -1}
          />
        </div>
      </div>
    </div>
  );
}
