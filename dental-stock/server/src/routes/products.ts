import { Router, Request, Response } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { products, stockMovements, users, NewProduct } from "../db/schema.js";
import { logger } from "../logger.js";
import { AuthRequest } from "../middleware/auth.js";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  try {
    logger.info("Fetching all products");
    const all = await db.select().from(products).orderBy(products.name);
    logger.info(`Found ${all.length} products`);
    res.json(all);
  } catch (err) {
    logger.error("Failed to fetch products", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    logger.info(`Fetching product`, { id });
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product) {
      logger.warn(`Product not found`, { id });
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const movements = await db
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
      .limit(50);
    logger.info(`Product found`, { id, name: product.name, movements: movements.length });
    res.json({ product, movements });
  } catch (err) {
    logger.error("Failed to fetch product", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to fetch product" });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const data = req.body as NewProduct;
    logger.info(`Creating product`, { name: data.name, category: data.category });
    const [created] = await db.insert(products).values(data).returning();
    logger.info(`Product created`, { id: created.id, name: created.name });
    res.status(201).json(created);
  } catch (err) {
    logger.error("Failed to create product", { error: String(err) });
    res.status(500).json({ error: "Failed to create product" });
  }
});

router.put("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const data = req.body as Partial<NewProduct>;
    logger.info(`Updating product`, { id, fields: Object.keys(data) });
    const [updated] = await db
      .update(products).set({ ...data, updatedAt: new Date() })
      .where(eq(products.id, id)).returning();
    if (!updated) {
      logger.warn(`Product not found for update`, { id });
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

router.delete("/:id", async (req: Request, res: Response) => {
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
      type: "restock" | "use" | "adjustment"; quantity: number; note?: string;
    };
    logger.info(`Adjusting stock`, { id, type, quantity, userId: req.userId });
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product) {
      logger.warn(`Product not found for adjustment`, { id });
      res.status(404).json({ error: "Product not found" });
      return;
    }
    let newQuantity: number;
    if (type === "restock") newQuantity = product.quantity + quantity;
    else if (type === "use") newQuantity = Math.max(0, product.quantity - quantity);
    else newQuantity = quantity;

    logger.info(`Stock change calculated`, { product: product.name, before: product.quantity, after: newQuantity });
    const [updated] = await db
      .update(products).set({ quantity: newQuantity, updatedAt: new Date() })
      .where(eq(products.id, id)).returning();
    await db.insert(stockMovements).values({
      productId: id,
      userId: req.userId ?? null,
      type,
      quantity,
      note: note ?? null,
    });
    res.json(updated);
  } catch (err) {
    logger.error("Failed to adjust stock", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to adjust stock" });
  }
});

router.patch("/:id/pin", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    logger.info(`Toggling pin`, { id });
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product) { res.status(404).json({ error: "Product not found" }); return; }
    const [updated] = await db
      .update(products).set({ pinned: !product.pinned, updatedAt: new Date() })
      .where(eq(products.id, id)).returning();
    logger.info(`Pin toggled`, { id, pinned: updated.pinned });
    res.json(updated);
  } catch (err) {
    logger.error("Failed to toggle pin", { id: req.params.id, error: String(err) });
    res.status(500).json({ error: "Failed to toggle pin" });
  }
});

export default router;
