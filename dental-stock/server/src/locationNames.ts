/**
 * Helpers to attach human-readable location names to product rows.
 *
 * A product's location_id points at either an area or a spot (see db/schema.ts).
 * The client wants both levels in both languages, flattened:
 *
 *   { areaId, areaNameEn, areaNameNl, spotId, spotNameEn, spotNameNl }
 *
 * We get there by joining `locations` twice (the row itself + its parent) and
 * then deciding in JS which one is the area: if the row has no parent it *is*
 * the area and there's no spot; otherwise the parent is the area.
 */
import { eq } from "drizzle-orm";
import { alias, type PgColumn } from "drizzle-orm/pg-core";
import { locations } from "./db/schema.js";

const loc = alias(locations, "loc");
const locParent = alias(locations, "loc_parent");

/** Spread into a db.select({...}) next to the query's own columns. */
export const locationSelect = {
  locId: loc.id,
  locParentId: loc.parentId,
  locNameEn: loc.nameEn,
  locNameNl: loc.nameNl,
  parentNameEn: locParent.nameEn,
  parentNameNl: locParent.nameNl,
};

/** Add the two location joins to a query; `locationIdColumn` is e.g. products.locationId. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle's builder generics are impractical to spell out here
export function joinLocation<Q>(query: Q, locationIdColumn: PgColumn): Q {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (query as any)
    .innerJoin(loc, eq(locationIdColumn, loc.id))
    .leftJoin(locParent, eq(loc.parentId, locParent.id));
}

interface LocationCols {
  locId: number;
  locParentId: number | null;
  locNameEn: string;
  locNameNl: string;
  parentNameEn: string | null;
  parentNameNl: string | null;
}

export interface LocationNames {
  areaId: number;
  areaNameEn: string;
  areaNameNl: string;
  spotId: number | null;
  spotNameEn: string | null;
  spotNameNl: string | null;
}

/** Replace the raw join columns with the flattened area/spot names. */
export function toLocationNames<T extends LocationCols>(row: T): Omit<T, keyof LocationCols> & LocationNames {
  const { locId, locParentId, locNameEn, locNameNl, parentNameEn, parentNameNl, ...rest } = row;
  const isSpot = locParentId !== null;
  return {
    ...rest,
    areaId: isSpot ? locParentId : locId,
    areaNameEn: isSpot ? (parentNameEn ?? "") : locNameEn,
    areaNameNl: isSpot ? (parentNameNl ?? "") : locNameNl,
    spotId: isSpot ? locId : null,
    spotNameEn: isSpot ? locNameEn : null,
    spotNameNl: isSpot ? locNameNl : null,
  };
}
