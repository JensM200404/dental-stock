import { Router, Response } from "express";
import { eq, desc, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { stockMovements, products } from "../db/schema.js";
import { logger } from "../logger.js";
import { AuthRequest } from "../middleware/auth.js";
import { locationSelect, joinLocation, toLocationNames } from "../locationNames.js";

const router = Router();

router.get("/mine", async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 10;
    const offset = (page - 1) * limit;

    logger.info("Fetching movements for user", { userId: req.userId, page });

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(stockMovements)
      .where(eq(stockMovements.userId, req.userId!));

    const query = db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        note: stockMovements.note,
        createdAt: stockMovements.createdAt,
        productId: stockMovements.productId,
        productName: products.name,
        productUnit: products.unit,
        ...locationSelect,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id));
    const rows = (
      await joinLocation(query, products.locationId)
        .where(eq(stockMovements.userId, req.userId!))
        .orderBy(desc(stockMovements.createdAt))
        .limit(limit)
        .offset(offset)
    ).map(toLocationNames);

    logger.info(`Found ${rows.length} movements`, { userId: req.userId });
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
    logger.error("Failed to fetch movements", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch movements." });
  }
});

export default router;
