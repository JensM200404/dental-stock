import { Router, Response } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { stockMovements, products, users } from "../db/schema.js";
import { logger } from "../logger.js";
import { AuthRequest } from "../middleware/auth.js";

const router = Router();

// GET /api/movements/mine — movements by logged-in user
router.get("/mine", async (req: AuthRequest, res: Response) => {
  try {
    logger.info("Fetching movements for user", { userId: req.userId });
    const rows = await db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        note: stockMovements.note,
        createdAt: stockMovements.createdAt,
        productId: stockMovements.productId,
        productName: products.name,
        productUnit: products.unit,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .where(eq(stockMovements.userId, req.userId!))
      .orderBy(desc(stockMovements.createdAt))
      .limit(100);
    logger.info(`Found ${rows.length} movements for user`, { userId: req.userId });
    res.json(rows);
  } catch (err) {
    logger.error("Failed to fetch user movements", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch movements." });
  }
});

export default router;
