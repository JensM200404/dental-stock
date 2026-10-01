import type { Product } from "./api";

// Locations are free text like "Cabinet A, Shelf 2". The first comma-separated part is
// the storage area (cabinet, fridge, room), the rest is the spot inside it (shelf, drawer).
export function parseLocation(location: string): { area: string; spot: string | null } {
  const parts = location
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return { area: location.trim(), spot: null };
  return { area: parts[0], spot: parts.length > 1 ? parts.slice(1).join(", ") : null };
}

// Inverse of parseLocation.
export function composeLocation(area: string, spot: string) {
  const a = area.trim();
  const s = spot.trim();
  if (!a) return "";
  return s ? `${a}, ${s}` : a;
}

export interface SpotGroup {
  spot: string | null;
  products: Product[];
}

export interface AreaGroup {
  area: string;
  spots: SpotGroup[];
  count: number;
  lowCount: number;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

// Group products into area → spot, sorted naturally ("Shelf 2" before "Shelf 10").
// Area/spot names are compared case-insensitively so "cabinet a" and "Cabinet A" merge.
export function groupByLocation(products: Product[]): AreaGroup[] {
  const areas = new Map<string, { area: string; spots: Map<string, SpotGroup> }>();

  for (const p of products) {
    const { area, spot } = parseLocation(p.location);
    const areaKey = area.toLowerCase();
    let a = areas.get(areaKey);
    if (!a) {
      a = { area, spots: new Map() };
      areas.set(areaKey, a);
    }
    const spotKey = (spot ?? "").toLowerCase();
    let s = a.spots.get(spotKey);
    if (!s) {
      s = { spot, products: [] };
      a.spots.set(spotKey, s);
    }
    s.products.push(p);
  }

  return [...areas.values()]
    .map(({ area, spots }) => {
      const spotList = [...spots.values()]
        .map((s) => ({ ...s, products: [...s.products].sort((x, y) => collator.compare(x.name, y.name)) }))
        // products without a specific spot come first
        .sort((x, y) => (x.spot === null ? -1 : y.spot === null ? 1 : collator.compare(x.spot, y.spot)));
      const all = spotList.flatMap((s) => s.products);
      return {
        area,
        spots: spotList,
        count: all.length,
        lowCount: all.filter((p) => p.quantity <= p.minQuantity).length,
      };
    })
    .sort((x, y) => collator.compare(x.area, y.area));
}

export function sameArea(a: string, b: string) {
  return parseLocation(a).area.toLowerCase() === parseLocation(b).area.toLowerCase();
}

export function sameLocation(a: string, b: string) {
  return sameArea(a, b) && (parseLocation(a).spot ?? "").toLowerCase() === (parseLocation(b).spot ?? "").toLowerCase();
}

export function matchesSearch(p: Product, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    p.name.toLowerCase().includes(q) ||
    p.location.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q)
  );
}

export function stockState(p: Pick<Product, "quantity" | "minQuantity">): "ok" | "low" | "out" {
  if (p.quantity === 0) return "out";
  if (p.quantity <= p.minQuantity) return "low";
  return "ok";
}
