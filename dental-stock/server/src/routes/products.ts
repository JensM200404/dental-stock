import { Router, Request, Response } from "express";
import { eq, desc, sql, and, count } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  products,
  stockMovements,
  users,
  userPins,
  categories,
  locations,
  productUnitEnum,
} from "../db/schema.js";
import { locationSelect, joinLocation, toLocationNames } from "../locationNames.js";
import { logger } from "../logger.js";
import { AuthRequest, adminMiddleware } from "../middleware/auth.js";
import {
  ValidationError,
  MAX_QUANTITY,
  int,
  requiredText,
  text,
  validate,
  INVALID,
  validateIdParam,
} from "../validation.js";

const router = Router();
router.param("id", validateIdParam);

// Shared select shape — joins category name so frontend API stays unchanged
const productSelect = (userId: number) => ({
  id: products.id,
  name: products.name,
  categoryId: products.categoryId,
  category: categories.name,
  quantity: products.quantity,
  minQuantity: products.minQuantity,
  unit: products.unit,
  locationId: products.locationId,
  ...locationSelect,
  notes: products.notes,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
  pinned: sql<boolean>`CASE WHEN ${userPins.userId} IS NOT NULL THEN true ELSE false END`,
});

// Product rows with category, location (area/spot names) and the caller's pin state joined in.
function baseProductQuery(userId: number) {
  const q = db
    .select(productSelect(userId))
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id));
  return joinLocation(q, products.locationId).leftJoin(
    userPins,
    and(eq(userPins.productId, products.id), eq(userPins.userId, userId))
  );
}

// Flatten the joined location columns into areaId/areaNameEn/... (see locationNames.ts)
const toProduct = toLocationNames;

type Unit = (typeof productUnitEnum.enumValues)[number];
const isUnit = (u: unknown): u is Unit =>
  typeof u === "string" && (productUnitEnum.enumValues as readonly string[]).includes(u);
const INVALID_UNIT = `Unit must be one of: ${productUnitEnum.enumValues.join(", ")}.`;

async function locationExists(id: unknown) {
  if (typeof id !== "number" || !Number.isInteger(id)) return false;
  const [hit] = await db.select({ id: locations.id }).from(locations).where(eq(locations.id, id));
  return Boolean(hit);
}

async function categoryExists(id: number) {
  const [hit] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, id));
  return Boolean(hit);
}

/**
 * Validate a product body. `create` requires name, category, unit and location;
 * `update` only checks the fields that are present. Throws ValidationError (→ 400).
 * Unknown fields are ignored.
 */
async function readProductInput(body: Record<string, unknown>, mode: "create" | "update") {
  const required = mode === "create";
  const input = {
    name: required
      ? requiredText(body.name, "Name", 255)
      : body.name === undefined
        ? undefined
        : requiredText(body.name, "Name", 255),
    categoryId: int(body.categoryId, "Category", { min: 1, max: 2_147_483_647, required }),
    quantity: int(body.quantity, "Quantity"),
    minQuantity: int(body.minQuantity, "Minimum quantity"),
    unit: body.unit as Unit | undefined,
    locationId: int(body.locationId, "Location", { min: 1, max: 2_147_483_647, required }),
    notes: text(body.notes, "Notes", { max: 2000 }),
  };
  if ((required || input.unit !== undefined) && !isUnit(input.unit))
    throw new ValidationError(INVALID_UNIT);
  if (input.categoryId !== undefined && !(await categoryExists(input.categoryId))) {
    throw new ValidationError("Please choose a valid category.");
  }
  if (input.locationId !== undefined && !(await locationExists(input.locationId))) {
    throw new ValidationError("Please choose a valid storage location.");
  }
  return input;
}

// GET /api/products?page=1&limit=15
router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 15));
    const offset = (page - 1) * limit;

    logger.info("Fetching products", { page, limit, userId: req.userId });

    const [{ value: total }] = await db.select({ value: count() }).from(products);

    const rows = (
      await baseProductQuery(req.userId!).orderBy(products.name).limit(limit).offset(offset)
    ).map(toProduct);

    logger.info(`Found ${rows.length} products (page ${page}/${Math.ceil(Number(total) / limit)})`);
    res.json({
      data: rows,
      pagination: {
        page,
        limit,
        total: Number(total),
        totalPages: Math.ceil(Number(total) / limit),
      },
    });
  } catch (err) {
    logger.error("Failed to fetch products", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

// GET /api/products/all — unpaginated, for dashboard/export (hard cap at 1000)
router.get("/all", async (req: AuthRequest, res: Response) => {
  try {
    logger.info("Fetching all products (unpaginated)", { userId: req.userId });

    const rows = (await baseProductQuery(req.userId!).orderBy(products.name).limit(1000)) // safety cap
      .map(toProduct);

    logger.info(`Found ${rows.length} products total`);
    res.json(rows);
  } catch (err) {
    logger.error("Failed to fetch all products", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

// GET /api/products/:id
router.get("/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    logger.info(`Fetching product`, { id });

    const [raw] = await baseProductQuery(req.userId!).where(eq(products.id, id));
    const row = raw ? toProduct(raw) : undefined;

    if (!row) {
      logger.warn(`Product not found`, { id });
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 15;
    const offset = (page - 1) * limit;

    const [{ value: totalMovements }] = await db
      .select({ value: count() })
      .from(stockMovements)
      .where(eq(stockMovements.productId, id));

    const movementRows = await db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        note: stockMovements.note,
        createdAt: stockMovements.createdAt,
        productId: stockMovements.productId,
        userId: stockMovements.userId,
        userName: users.firstName,
        userLastName: users.lastName,
      })
      .from(stockMovements)
      .leftJoin(users, eq(stockMovements.userId, users.id))
      .where(eq(stockMovements.productId, id))
      .orderBy(desc(stockMovements.createdAt))
      .limit(limit)
      .offset(offset);

    logger.info(`Product found`, { id, name: row.name });
    res.json({
      product: row,
      movements: movementRows,
      movementsPagination: {
        page,
        limit,
        total: Number(totalMovements),
        totalPages: Math.ceil(Number(totalMovements) / limit),
      },
    });
  } catch (err) {
    logger.error("Failed to fetch product", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to fetch product" });
  }
});

// POST /api/products — expects categoryId
router.post("/", async (req: Request, res: Response) => {
  try {
    const input = await validate(res, () => readProductInput(req.body, "create"));
    if (input === INVALID) return;
    logger.info(`Creating product`, {
      name: input.name,
      categoryId: input.categoryId,
      locationId: input.locationId,
    });
    const [created] = await db
      .insert(products)
      .values({
        name: input.name!,
        categoryId: input.categoryId!,
        quantity: input.quantity, // DB default 0 when omitted
        minQuantity: input.minQuantity,
        unit: input.unit!,
        locationId: input.locationId!,
        notes: input.notes ?? null,
      })
      .returning();
    logger.info(`Product created`, { id: created.id, name: created.name });
    res.status(201).json(created);
  } catch (err) {
    logger.error("Failed to create product", { error: String(err) });
    res.status(500).json({ error: "Failed to create product" });
  }
});

// PUT /api/products/:id
// A changed `quantity` is recorded as an "adjustment" stock movement (same as
// POST /:id/adjust with type "adjustment"), so stock never changes without a trace.
router.put("/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const input = await validate(res, () => readProductInput(req.body, "update"));
    if (input === INVALID) return;
    const { name, categoryId, quantity, minQuantity, unit, locationId, notes } = input;
    logger.info(`Updating product`, { id });

    const updated = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ quantity: products.quantity })
        .from(products)
        .where(eq(products.id, id));
      if (!current) return null;

      const [row] = await tx
        .update(products)
        .set({
          name,
          categoryId,
          quantity,
          minQuantity,
          unit,
          locationId,
          notes,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      if (quantity !== undefined && quantity !== current.quantity) {
        await tx.insert(stockMovements).values({
          productId: id,
          userId: req.userId ?? null,
          type: "adjustment",
          quantity, // for adjustments this is the new total, as in POST /:id/adjust
          note: null,
        });
        logger.info("Stock change via product edit", {
          id,
          before: current.quantity,
          after: quantity,
        });
      }
      return row;
    });

    if (!updated) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    logger.info(`Product updated`, { id, name: updated.name });
    res.json(updated);
  } catch (err) {
    logger.error("Failed to update product", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to update product" });
  }
});

// DELETE /api/products/:id — admin only: it also deletes the product's whole stock history
router.delete("/:id", adminMiddleware, async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    logger.info(`Deleting product`, { id });
    await db.delete(products).where(eq(products.id, id));
    logger.info(`Product deleted`, { id });
    res.status(204).send();
  } catch (err) {
    logger.error("Failed to delete product", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to delete product" });
  }
});

router.post("/:id/adjust", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { type, quantity, note } = req.body as {
      type: "restock" | "use" | "adjustment";
      quantity: number;
      note?: string;
    };

    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
      res
        .status(400)
        .json({ error: `Quantity must be a whole number between 1 and ${MAX_QUANTITY}.` });
      return;
    }
    const cleanNote = await validate(res, () => text(note, "Note", { max: 500 }));
    if (cleanNote === INVALID) return;
    if (!["restock", "use", "adjustment"].includes(type)) {
      res.status(400).json({ error: "Invalid adjustment type." });
      return;
    }

    logger.info(`Adjusting stock`, { id, type, quantity, userId: req.userId });
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    if (type === "use" && quantity > product.quantity) {
      res.status(400).json({
        error: `Cannot use ${quantity} ${product.unit} — only ${product.quantity} in stock.`,
      });
      return;
    }

    let newQuantity: number;
    if (type === "restock") newQuantity = product.quantity + quantity;
    else if (type === "use") newQuantity = Math.max(0, product.quantity - quantity);
    else newQuantity = quantity;

    logger.info(`Stock change`, {
      product: product.name,
      before: product.quantity,
      after: newQuantity,
    });
    const [updated] = await db
      .update(products)
      .set({ quantity: newQuantity, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    await db.insert(stockMovements).values({
      productId: id,
      userId: req.userId ?? null,
      type,
      quantity,
      note: cleanNote ?? null,
    });
    res.json(updated);
  } catch (err) {
    logger.error("Failed to adjust stock", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to adjust stock" });
  }
});

router.patch("/:id/pin", async (req: AuthRequest, res: Response) => {
  try {
    const productId = parseInt(req.params.id);
    const userId = req.userId!;
    logger.info(`Toggling pin`, { productId, userId });

    const [existing] = await db
      .select()
      .from(userPins)
      .where(and(eq(userPins.productId, productId), eq(userPins.userId, userId)));

    if (existing) {
      await db
        .delete(userPins)
        .where(and(eq(userPins.productId, productId), eq(userPins.userId, userId)));
      logger.info(`Pin removed`, { productId, userId });
    } else {
      await db.insert(userPins).values({ productId, userId });
      logger.info(`Pin added`, { productId, userId });
    }
    res.json({ pinned: !existing });
  } catch (err) {
    logger.error("Failed to toggle pin", { error: String(err) });
    res.status(500).json({ error: "Failed to toggle pin" });
  }
});

export default router;
