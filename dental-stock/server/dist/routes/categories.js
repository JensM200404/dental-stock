import { Router } from "express";
import { eq, asc } from "drizzle-orm";
import { db } from "../db/index.js";
import { categories } from "../db/schema.js";
import { logger } from "../logger.js";
const router = Router();
router.get("/", async (_req, res) => {
    try {
        logger.info("Fetching all categories");
        const all = await db.select().from(categories).orderBy(asc(categories.name));
        logger.info(`Found ${all.length} categories`);
        res.json(all);
    }
    catch (err) {
        logger.error("Failed to fetch categories", { error: String(err) });
        res.status(500).json({ error: "Failed to fetch categories" });
    }
});
router.post("/", async (req, res) => {
    try {
        const { name } = req.body;
        if (!name?.trim()) {
            logger.warn("Create category rejected — name missing");
            res.status(400).json({ error: "Name is required" });
            return;
        }
        logger.info(`Creating category`, { name: name.trim() });
        const [created] = await db.insert(categories).values({ name: name.trim() }).returning();
        logger.info(`Category created`, { id: created.id, name: created.name });
        res.status(201).json(created);
    }
    catch (err) {
        if (err?.code === "23505") {
            logger.warn("Create category rejected — already exists", { name: req.body?.name });
            res.status(409).json({ error: "Category already exists" });
            return;
        }
        logger.error("Failed to create category", { error: String(err) });
        res.status(500).json({ error: "Failed to create category" });
    }
});
router.delete("/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        logger.info(`Deleting category`, { id });
        await db.delete(categories).where(eq(categories.id, id));
        logger.info(`Category deleted`, { id });
        res.status(204).send();
    }
    catch (err) {
        logger.error("Failed to delete category", { error: String(err) });
        res.status(500).json({ error: "Failed to delete category" });
    }
});
export default router;
