/**
 * Location helpers for the client. See docs/LOCATIONS.md for the full picture.
 *
 * Locations come from the server in two shapes:
 *   - LocationNames on every product/movement: areaId/areaNameEn/areaNameNl + spot*
 *   - LocationNode tree from GET /api/locations (areas with spots as children)
 *
 * Everything here takes the current UI language so names show up in English or
 * Dutch. A missing Dutch name falls back to English.
 */
import type { LocationNames, LocationNode, Product } from "./api";
import type { Lang } from "./i18n/translations";

/** Pick the name for the current language (Dutch falls back to English). */
export function pickName(en: string, nl: string | null | undefined, lang: Lang) {
  return lang === "nl" && nl ? nl : en;
}

export function areaName(l: LocationNames, lang: Lang) {
  return pickName(l.areaNameEn, l.areaNameNl, lang);
}

export function spotName(l: LocationNames, lang: Lang): string | null {
  return l.spotNameEn === null ? null : pickName(l.spotNameEn, l.spotNameNl, lang);
}

/** "Area, Spot" or just "Area" — for plain-text contexts like the Excel export. */
export function locationLabel(l: LocationNames, lang: Lang) {
  const spot = spotName(l, lang);
  return spot ? `${areaName(l, lang)}, ${spot}` : areaName(l, lang);
}

export function nodeName(n: Pick<LocationNode, "nameEn" | "nameNl">, lang: Lang) {
  return pickName(n.nameEn, n.nameNl, lang);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Areas and their spots sorted by name in the current language ("Shelf 2" before "Shelf 10"). */
export function sortTree(tree: LocationNode[], lang: Lang): LocationNode[] {
  const byName = (a: LocationNode, b: LocationNode) => collator.compare(nodeName(a, lang), nodeName(b, lang));
  return [...tree].sort(byName).map((a) => ({ ...a, children: [...a.children].sort(byName) }));
}

/** Build the LocationNames for a location id from the tree (used for previews). */
export function namesFromTree(tree: LocationNode[], id: number | null): LocationNames | null {
  if (id === null) return null;
  for (const area of tree) {
    const base = { areaId: area.id, areaNameEn: area.nameEn, areaNameNl: area.nameNl };
    if (area.id === id) return { ...base, spotId: null, spotNameEn: null, spotNameNl: null };
    const spot = area.children.find((c) => c.id === id);
    if (spot) return { ...base, spotId: spot.id, spotNameEn: spot.nameEn, spotNameNl: spot.nameNl };
  }
  return null;
}

export interface SpotGroup {
  /** null = products stored directly in the area, not on a specific spot */
  spotId: number | null;
  spot: string | null;
  products: Product[];
}

export interface AreaGroup {
  areaId: number;
  area: string;
  spots: SpotGroup[];
  count: number;
  lowCount: number;
}

/** Group products into area → spot, with names in the current language, sorted naturally. */
export function groupByLocation(products: Product[], lang: Lang): AreaGroup[] {
  const areas = new Map<number, { areaId: number; area: string; spots: Map<number | null, SpotGroup> }>();

  for (const p of products) {
    let a = areas.get(p.areaId);
    if (!a) {
      a = { areaId: p.areaId, area: areaName(p, lang), spots: new Map() };
      areas.set(p.areaId, a);
    }
    let s = a.spots.get(p.spotId);
    if (!s) {
      s = { spotId: p.spotId, spot: spotName(p, lang), products: [] };
      a.spots.set(p.spotId, s);
    }
    s.products.push(p);
  }

  return [...areas.values()]
    .map(({ areaId, area, spots }) => {
      const spotList = [...spots.values()]
        .map((s) => ({ ...s, products: [...s.products].sort((x, y) => collator.compare(x.name, y.name)) }))
        // products without a specific spot come first
        .sort((x, y) => (x.spot === null ? -1 : y.spot === null ? 1 : collator.compare(x.spot, y.spot)));
      const all = spotList.flatMap((s) => s.products);
      return {
        areaId,
        area,
        spots: spotList,
        count: all.length,
        lowCount: all.filter((p) => stockState(p) !== "ok").length,
      };
    })
    .sort((x, y) => collator.compare(x.area, y.area));
}

/**
 * Search by product name, category or location — location names match in BOTH
 * languages, so "plank 2" and "shelf 2" find the same products whatever the UI language.
 */
export function matchesSearch(p: Product, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    p.name,
    p.category,
    `${p.areaNameEn}, ${p.spotNameEn ?? ""}`,
    `${p.areaNameNl}, ${p.spotNameNl ?? ""}`,
    `${p.areaNameEn} ${p.spotNameEn ?? ""}`,
    `${p.areaNameNl} ${p.spotNameNl ?? ""}`,
  ];
  return haystack.some((h) => h.toLowerCase().includes(q));
}

export function stockState(p: Pick<Product, "quantity" | "minQuantity">): "ok" | "low" | "out" {
  if (p.quantity === 0) return "out";
  if (p.quantity <= p.minQuantity) return "low";
  return "ok";
}
