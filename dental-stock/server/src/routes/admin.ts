import { Router, Response } from "express";
import { eq, ne } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
import { AuthRequest, adminMiddleware } from "../middleware/auth.js";

const router = Router();

function sanitize(user: typeof users.$inferSelect) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

// GET /api/admin/users
router.get("/users", async (req: AuthRequest, res: Response) => {
  try {
    logger.info("Admin fetching all users", { requestedBy: req.userId });
    const all = await db.select().from(users).orderBy(users.createdAt);
    res.json(all.map(sanitize));
  } catch (err) {
    logger.error("Failed to fetch users", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch users." });
  }
});

// PATCH /api/admin/users/:id/role
router.patch("/users/:id/role", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { role } = req.body as { role?: "admin" | "user" };
    if (!role || !["admin", "user"].includes(role)) {
      res.status(400).json({ error: "Invalid role." }); return;
    }
    if (id === req.userId) {
      res.status(400).json({ error: "You cannot change your own role." }); return;
    }
    logger.info("Admin changing user role", { targetId: id, role, requestedBy: req.userId });
    const [updated] = await db.update(users).set({ role, updatedAt: new Date() })
      .where(eq(users.id, id)).returning();
    if (!updated) { res.status(404).json({ error: "User not found." }); return; }
    logger.info("Role updated", { id, role });
    res.json(sanitize(updated));
  } catch (err) {
    logger.error("Failed to change role", { error: String(err) });
    res.status(500).json({ error: "Failed to change role." });
  }
});

// DELETE /api/admin/users/:id
router.delete("/users/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    if (id === req.userId) {
      res.status(400).json({ error: "You cannot delete your own account." }); return;
    }
    logger.info("Admin deleting user", { targetId: id, requestedBy: req.userId });
    await db.delete(users).where(eq(users.id, id));
    logger.info("User deleted", { id });
    res.status(204).send();
  } catch (err) {
    logger.error("Failed to delete user", { error: String(err) });
    res.status(500).json({ error: "Failed to delete user." });
  }
});

export default router;
