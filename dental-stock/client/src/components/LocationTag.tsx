import { MapPin, ChevronRight } from "lucide-react";
import { parseLocation } from "../location";

// Location shown as a path: area › spot. Finding where a product is stored is the app's main use.
export default function LocationTag({
  location,
  size = "md",
}: {
  location: string;
  size?: "sm" | "md" | "lg";
}) {
  const { area, spot } = parseLocation(location);

  if (size === "lg") {
    return (
      <div className="flex items-center gap-3 flex-wrap" title={location}>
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
    <span className={`loc-tag ${size === "sm" ? "loc-tag-sm" : ""}`} title={location}>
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
