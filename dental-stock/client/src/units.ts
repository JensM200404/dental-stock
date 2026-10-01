/**
 * Product units. The database stores a fixed key ("boxes", "pcs", …) — enforced by
 * the `product_unit` enum in server/src/db/schema.ts — and the label is translated
 * here, with singular/plural:
 *   unitLabel(t, "boxes", 1) → "box" / "doos"
 *   unitLabel(t, "boxes", 3) → "boxes" / "dozen"
 * To add a unit:
 *   1. server: add it to productUnitEnum in db/schema.ts, then `npm run generate` + `npm run migrate`
 *   2. client: add it to UNITS below (must match the enum exactly)
 *   3. client: add a [singular, plural] pair to `units` in BOTH languages in i18n/translations.ts
 */
import type { Translations } from "./i18n/translations";

export const UNITS = ["pcs", "boxes", "packs", "bottles", "tubes", "rolls", "pairs", "sets"] as const;
export type Unit = (typeof UNITS)[number];

/** Translated unit for a quantity. An unknown key is shown as-is rather than crashing. */
export function unitLabel(t: Translations, unit: string, quantity = 2) {
  const forms = t.units[unit];
  if (!forms) return unit;
  return Math.abs(quantity) === 1 ? forms[0] : forms[1];
}
