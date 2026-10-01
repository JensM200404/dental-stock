import { MapPin, ChevronRight } from "lucide-react";
import type { LocationNames } from "../api";
import { useLang } from "../i18n/LangContext";
import { areaName, spotName, locationLabel } from "../location";

// Location shown as a path: area › spot, in the current UI language.
// Finding where a product is stored is the app's main use.
export default function LocationTag({ loc, size = "md" }: { loc: LocationNames; size?: "sm" | "md" | "lg" }) {
  const { lang } = useLang();
  const area = areaName(loc, lang);
  const spot = spotName(loc, lang);
  const title = locationLabel(loc, lang);

  if (size === "lg") {
    return (
      <div className="flex items-center gap-3 flex-wrap" title={title}>
        <span className="loc-step-lg">{area}</span>
        {spot && (
          <>
            <ChevronRight size={22} className="text-jade-400 flex-shrink-0" />
            <span className="loc-step-lg loc-step-lg-spot">{spot}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <span className={`loc-tag ${size === "sm" ? "loc-tag-sm" : ""}`} title={title}>
      <MapPin size={size === "sm" ? 11 : 13} className="flex-shrink-0 text-jade-600" />
      <span className="truncate">
        <span className="font-bold">{area}</span>
        {spot && (
          <>
            <span className="text-jade-400 mx-1">›</span>
            <span>{spot}</span>
          </>
        )}
      </span>
    </span>
  );
}
