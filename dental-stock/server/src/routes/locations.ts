/**
 * Storage locations: areas (cabinets, fridge, rooms) and the spots inside them
 * (shelves, drawers). Each has an English and a Dutch name. See docs/LOCATIONS.md.
 *
 *   GET    /api/locations        any user  — full tree with product counts
 *   POST   /api/locations        admin     — create an area (no parentId) or a spot
 *   PUT    /api/locations/:id    admin     — rename (both languages)
 *   DELETE /api/locations/:id    admin     — only when it holds no products and no spots
 *
 * Rules enforced here (not in the database):
 *   - at most two levels: a spot's parent must be an area
 *   - names are unique within the same parent (case-insensitive, per language)
 */
import { Router, Request, Response } from "express";
import { eq, count, isNull, and, ne, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { locations, products } from "../db/schema.js";
import { logger } from "../logger.js";
import { validateIdParam } from "../validation.js";
import { adminMiddleware } from "../middleware/auth.js";

const router = Router();
router.param("id", validateIdParam);

const MAX_NAME = 100;

export interface LocationNode {
  id: number;
  parentId: number | null;
  nameEn: string;
  nameNl: string;
  /** products stored directly on this location (not counting its spots) */
  productCount: number;
  children: LocationNode[];
}

// GET /api/locations — areas with their spots nested as `children`
router.get("/", async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(locations);
    const counts = await db
      .select({ locationId: products.locationId, n: count() })
      .from(products)
      .groupBy(products.locationId);
    const countMap = new Map(counts.map((c) => [c.locationId, Number(c.n)]));

    const nodes = new Map<number, LocationNode>(
      rows.map((r) => [
        r.id,
        {
          id: r.id,
          parentId: r.parentId,
          nameEn: r.nameEn,
          nameNl: r.nameNl,
          productCount: countMap.get(r.id) ?? 0,
          children: [],
        },
      ])
    );
    const areas: LocationNode[] = [];
    for (const node of nodes.values()) {
      if (node.parentId === null) areas.push(node);
      else nodes.get(node.parentId)?.children.push(node);
    }
    // Sorting is left to the client: it depends on the viewer's language.
    res.json(areas);
  } catch (err) {
    logger.error("Failed to fetch locations", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch locations" });
  }
});

/** Trim and validate a name pair; Dutch falls back to English when left empty. */
function readNames(body: unknown): { nameEn: string; nameNl: string } | string {
  const { nameEn, nameNl } = (body ?? {}) as { nameEn?: unknown; nameNl?: unknown };
  const en = typeof nameEn === "string" ? nameEn.trim() : "";
  const nl = typeof nameNl === "string" ? nameNl.trim() : "";
  if (!en) return "English name is required.";
  if (en.length > MAX_NAME || nl.length > MAX_NAME)
    return `Names can be at most ${MAX_NAME} characters.`;
  return { nameEn: en, nameNl: nl || en };
}

/** True if a sibling (same parent) already uses either name. */
async function nameTaken(
  parentId: number | null,
  names: { nameEn: string; nameNl: string },
  exceptId?: number
) {
  const [hit] = await db
    .select({ id: locations.id })
    .from(locations)
    .where(
      and(
        parentId === null ? isNull(locations.parentId) : eq(locations.parentId, parentId),
        exceptId !== undefined ? ne(locations.id, exceptId) : undefined,
        sql`(lower(${locations.nameEn}) = lower(${names.nameEn}) OR lower(${locations.nameNl}) = lower(${names.nameNl}))`
      )
    )
    .limit(1);
  return Boolean(hit);
}

// POST /api/locations — { nameEn, nameNl?, parentId? }
router.post("/", adminMiddleware, async (req: Request, res: Response) => {
  try {
    const names = readNames(req.body);
    if (typeof names === "string") {
      res.status(400).json({ error: names });
      return;
    }
    const rawParent = (req.body as { parentId?: unknown }).parentId;
    const parentId = rawParent === undefined || rawParent === null ? null : Number(rawParent);

    if (parentId !== null) {
      const [parent] = await db.select().from(locations).where(eq(locations.id, parentId));
      if (!parent) {
        res.status(400).json({ error: "Parent location not found." });
        return;
      }
      if (parent.parentId !== null) {
        res.status(400).json({ error: "Spots can only be added to an area, not to another spot." });
        return;
      }
    }

    if (await nameTaken(parentId, names)) {
      res.status(409).json({ error: "A location with that name already exists here." });
      return;
    }

    const [created] = await db
      .insert(locations)
      .values({ ...names, parentId })
      .returning();
    logger.info("Location created", { id: created.id, nameEn: created.nameEn, parentId });
    res.status(201).json(created);
  } catch (err) {
    logger.error("Failed to create location", { error: String(err) });
    res.status(500).json({ error: "Failed to create location" });
  }
});

// PUT /api/locations/:id — { nameEn, nameNl } (moving to another parent is not supported)
router.put("/:id", adminMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const names = readNames(req.body);
    if (typeof names === "string") {
      res.status(400).json({ error: names });
      return;
    }
    const [existing] = await db.select().from(locations).where(eq(locations.id, id));
    if (!existing) {
      res.status(404).json({ error: "Location not found." });
      return;
    }
    if (await nameTaken(existing.parentId, names, id)) {
      res.status(409).json({ error: "A location with that name already exists here." });
      return;
    }
    const [updated] = await db.update(locations).set(names).where(eq(locations.id, id)).returning();
    logger.info("Location renamed", { id, nameEn: updated.nameEn, nameNl: updated.nameNl });
    res.json(updated);
  } catch (err) {
    logger.error("Failed to update location", { error: String(err) });
    res.status(500).json({ error: "Failed to update location" });
  }
});

// DELETE /api/locations/:id — refused (409) while products or spots still reference it
router.delete("/:id", adminMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const [{ n: productCount }] = await db
      .select({ n: count() })
      .from(products)
      .where(eq(products.locationId, id));
    if (Number(productCount) > 0) {
      res.status(409).json({ error: "This location still has products. Move them first." });
      return;
    }
    const [{ n: spotCount }] = await db
      .select({ n: count() })
      .from(locations)
      .where(eq(locations.parentId, id));
    if (Number(spotCount) > 0) {
      res.status(409).json({ error: "Delete the spots in this area first." });
      return;
    }
    await db.delete(locations).where(eq(locations.id, id));
    logger.info("Location deleted", { id });
    res.status(204).send();
  } catch (err) {
    // The FK constraints are the real guard; the checks above just give a clear message.
    logger.error("Failed to delete location", { error: String(err) });
    res.status(500).json({ error: "Failed to delete location" });
  }
});

export default router;
