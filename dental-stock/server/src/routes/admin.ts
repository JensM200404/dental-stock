import { Router, Response } from "express";
import { eq, count } from "drizzle-orm";
import bcrypt from "bcrypt";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
import { sendWelcomeEmail } from "../email.js";
import { AuthRequest } from "../middleware/auth.js";

const router = Router();

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/;

function sanitize(user: typeof users.$inferSelect) {
  const { passwordHash: _, tokenVersion: __, ...rest } = user;
  return rest;
}

// GET /api/admin/users
router.get("/users", async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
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
  } catch (err) {
    logger.error("Failed to fetch users", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch users." });
  }
});

// POST /api/admin/users — admin creates a new user account
router.post("/users", async (req: AuthRequest, res: Response) => {
  try {
    const { firstName, lastName, email, phone, password, lang } = req.body as {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      password?: string;
      lang?: "en" | "nl";
    };

    logger.info("Admin creating user", { requestedBy: req.userId, email });

    if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !password) {
      res.status(400).json({ error: "First name, last name, email and password are required." });
      return;
    }

    if (!PASSWORD_REGEX.test(password)) {
      res.status(400).json({
        error:
          "Password must be at least 8 characters and include an uppercase letter, a number, and a special character.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [created] = await db
      .insert(users)
      .values({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || null,
        passwordHash,
        role: "user",
      })
      .returning();

    logger.info("User created by admin", {
      id: created.id,
      email: created.email,
      createdBy: req.userId,
    });

    // Send welcome email (non-blocking — don't fail the request if email fails)
    sendWelcomeEmail({
      to: created.email,
      firstName: created.firstName,
      email: created.email,
      temporaryPassword: password,
      lang: lang ?? "en",
    });

    res.status(201).json(sanitize(created));
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    logger.error("Failed to create user", { error: String(err) });
    res.status(500).json({ error: "Failed to create user." });
  }
});

// PATCH /api/admin/users/:id/role
router.patch("/users/:id/role", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { role } = req.body as { role?: "admin" | "user" };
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
      res.status(400).json({ error: "You cannot delete your own account." });
      return;
    }
    logger.info("Deleting user", { targetId: id, requestedBy: req.userId });
    await db.delete(users).where(eq(users.id, id));
    res.status(204).send();
  } catch (err) {
    logger.error("Failed to delete user", { error: String(err) });
    res.status(500).json({ error: "Failed to delete user." });
  }
});

export default router;
