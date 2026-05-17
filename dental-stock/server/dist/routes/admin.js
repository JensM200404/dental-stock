import { Router } from "express";
import { eq, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
const router = Router();
function sanitize(user) {
    const { passwordHash: _, ...rest } = user;
    return rest;
}
router.get("/users", async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = 10;
        const offset = (page - 1) * limit;
        logger.info("Admin fetching users", { requestedBy: req.userId, page });
        const [{ value: total }] = await db.select({ value: count() }).from(users);
        const all = await db.select().from(users).orderBy(users.createdAt).limit(limit).offset(offset);
        res.json({
            data: all.map(sanitize),
            pagination: {
                page,
                limit,
                total: Number(total),
                totalPages: Math.ceil(Number(total) / limit),
            },
        });
    }
    catch (err) {
        logger.error("Failed to fetch users", { error: String(err) });
        res.status(500).json({ error: "Failed to fetch users." });
    }
});
router.patch("/users/:id/role", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { role } = req.body;
        if (!role || !["admin", "user"].includes(role)) {
            res.status(400).json({ error: "Invalid role." });
            return;
        }
        if (id === req.userId) {
            res.status(400).json({ error: "You cannot change your own role." });
            return;
        }
        logger.info("Changing user role", { targetId: id, role, requestedBy: req.userId });
        const [updated] = await db
            .update(users)
            .set({ role, updatedAt: new Date() })
            .where(eq(users.id, id))
            .returning();
        if (!updated) {
            res.status(404).json({ error: "User not found." });
            return;
        }
        res.json(sanitize(updated));
    }
    catch (err) {
        logger.error("Failed to change role", { error: String(err) });
        res.status(500).json({ error: "Failed to change role." });
    }
});
router.delete("/users/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        if (id === req.userId) {
            res.status(400).json({ error: "You cannot delete your own account." });
            return;
        }
        logger.info("Deleting user", { targetId: id, requestedBy: req.userId });
        await db.delete(users).where(eq(users.id, id));
        res.status(204).send();
    }
    catch (err) {
        logger.error("Failed to delete user", { error: String(err) });
        res.status(500).json({ error: "Failed to delete user." });
    }
});
export default router;
