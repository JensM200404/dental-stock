import { Router } from "express";
import { eq, desc, sql, and, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { products, stockMovements, users, userPins } from "../db/schema.js";
import { logger } from "../logger.js";
const router = Router();
// GET /api/products?page=1&limit=10
router.get("/", async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, parseInt(req.query.limit) || 10);
        const offset = (page - 1) * limit;
        logger.info("Fetching products", { page, limit, userId: req.userId });
        // Get total count
        const [{ value: total }] = await db.select({ value: count() }).from(products);
        // Get page of products with pinned status for current user
        const rows = await db
            .select({
            id: products.id,
            name: products.name,
            category: products.category,
            quantity: products.quantity,
            minQuantity: products.minQuantity,
            unit: products.unit,
            location: products.location,
            notes: products.notes,
            createdAt: products.createdAt,
            updatedAt: products.updatedAt,
            pinned: sql `CASE WHEN ${userPins.userId} IS NOT NULL THEN true ELSE false END`,
        })
            .from(products)
            .leftJoin(userPins, and(eq(userPins.productId, products.id), eq(userPins.userId, req.userId)))
            .orderBy(products.name)
            .limit(limit)
            .offset(offset);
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
    }
    catch (err) {
        logger.error("Failed to fetch products", { error: String(err) });
        res.status(500).json({ error: "Failed to fetch products" });
    }
});
// GET /api/products/all — unpaginated, for dashboard/export
router.get("/all", async (req, res) => {
    try {
        logger.info("Fetching all products (unpaginated)", { userId: req.userId });
        const rows = await db
            .select({
            id: products.id,
            name: products.name,
            category: products.category,
            quantity: products.quantity,
            minQuantity: products.minQuantity,
            unit: products.unit,
            location: products.location,
            notes: products.notes,
            createdAt: products.createdAt,
            updatedAt: products.updatedAt,
            pinned: sql `CASE WHEN ${userPins.userId} IS NOT NULL THEN true ELSE false END`,
        })
            .from(products)
            .leftJoin(userPins, and(eq(userPins.productId, products.id), eq(userPins.userId, req.userId)))
            .orderBy(products.name);
        logger.info(`Found ${rows.length} products total`);
        res.json(rows);
    }
    catch (err) {
        logger.error("Failed to fetch all products", { error: String(err) });
        res.status(500).json({ error: "Failed to fetch products" });
    }
});
// GET /api/products/:id
router.get("/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        logger.info(`Fetching product`, { id });
        const [row] = await db
            .select({
            id: products.id,
            name: products.name,
            category: products.category,
            quantity: products.quantity,
            minQuantity: products.minQuantity,
            unit: products.unit,
            location: products.location,
            notes: products.notes,
            createdAt: products.createdAt,
            updatedAt: products.updatedAt,
            pinned: sql `CASE WHEN ${userPins.userId} IS NOT NULL THEN true ELSE false END`,
        })
            .from(products)
            .leftJoin(userPins, and(eq(userPins.productId, products.id), eq(userPins.userId, req.userId)))
            .where(eq(products.id, id));
        if (!row) {
            logger.warn(`Product not found`, { id });
            res.status(404).json({ error: "Product not found" });
            return;
        }
        // Paginated movements
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = 10;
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
    }
    catch (err) {
        logger.error("Failed to fetch product", { id: req.params.id, error: String(err) });
        res.status(500).json({ error: "Failed to fetch product" });
    }
});
router.post("/", async (req, res) => {
    try {
        const data = req.body;
        logger.info(`Creating product`, { name: data.name, category: data.category });
        const [created] = await db.insert(products).values(data).returning();
        logger.info(`Product created`, { id: created.id, name: created.name });
        res.status(201).json(created);
    }
    catch (err) {
        logger.error("Failed to create product", { error: String(err) });
        res.status(500).json({ error: "Failed to create product" });
    }
});
router.put("/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const data = req.body;
        logger.info(`Updating product`, { id, fields: Object.keys(data) });
        const [updated] = await db
            .update(products)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(products.id, id))
            .returning();
        if (!updated) {
            res.status(404).json({ error: "Product not found" });
            return;
        }
        logger.info(`Product updated`, { id, name: updated.name });
        res.json(updated);
    }
    catch (err) {
        logger.error("Failed to update product", { id: req.params.id, error: String(err) });
        res.status(500).json({ error: "Failed to update product" });
    }
});
router.delete("/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        logger.info(`Deleting product`, { id });
        await db.delete(products).where(eq(products.id, id));
        logger.info(`Product deleted`, { id });
        res.status(204).send();
    }
    catch (err) {
        logger.error("Failed to delete product", { id: req.params.id, error: String(err) });
        res.status(500).json({ error: "Failed to delete product" });
    }
});
router.post("/:id/adjust", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { type, quantity, note } = req.body;
        logger.info(`Adjusting stock`, { id, type, quantity, userId: req.userId });
        const [product] = await db.select().from(products).where(eq(products.id, id));
        if (!product) {
            res.status(404).json({ error: "Product not found" });
            return;
        }
        let newQuantity;
        if (type === "restock")
            newQuantity = product.quantity + quantity;
        else if (type === "use")
            newQuantity = Math.max(0, product.quantity - quantity);
        else
            newQuantity = quantity;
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
        await db
            .insert(stockMovements)
            .values({ productId: id, userId: req.userId ?? null, type, quantity, note: note ?? null });
        res.json(updated);
    }
    catch (err) {
        logger.error("Failed to adjust stock", { id: req.params.id, error: String(err) });
        res.status(500).json({ error: "Failed to adjust stock" });
    }
});
// PATCH /api/products/:id/pin — toggle per-user pin
router.patch("/:id/pin", async (req, res) => {
    try {
        const productId = parseInt(req.params.id);
        const userId = req.userId;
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
        }
        else {
            await db.insert(userPins).values({ productId, userId });
            logger.info(`Pin added`, { productId, userId });
        }
        res.json({ pinned: !existing });
    }
    catch (err) {
        logger.error("Failed to toggle pin", { error: String(err) });
        res.status(500).json({ error: "Failed to toggle pin" });
    }
});
export default router;
