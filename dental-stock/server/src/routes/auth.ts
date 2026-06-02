import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";

const router = Router();

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/;
const isProduction = process.env.NODE_ENV === "production";

const COOKIE_OPTIONS = {
  httpOnly: true, // not readable by JavaScript
  secure: isProduction, // HTTPS only in production
  sameSite: "lax" as const, // CSRF protection
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
};

function generateToken(userId: number, role: "admin" | "user") {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET!, { expiresIn: "7d" });
}

function sanitize(user: typeof users.$inferSelect) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    logger.info("Login attempt", { email });

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
    if (!user) {
      logger.warn("Login failed — user not found", { email });
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      logger.warn("Login failed — wrong password", { email });
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    logger.info("Login successful", { id: user.id, email: user.email, role: user.role });
    const token = generateToken(user.id, user.role);

    // Set token as HttpOnly cookie
    res.cookie("token", token, COOKIE_OPTIONS);
    res.json({ user: sanitize(user) });
  } catch (err) {
    logger.error("Login error", { error: String(err) });
    res.status(500).json({ error: "Login failed." });
  }
});

// POST /api/auth/logout
router.post("/logout", (_req: Request, res: Response) => {
  res.clearCookie("token", { ...COOKIE_OPTIONS, maxAge: 0 });
  res.json({ success: true });
});

// GET /api/auth/me
router.get("/me", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.userId!));
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json(sanitize(user));
  } catch (err) {
    logger.error("Fetch me error", { error: String(err) });
    res.status(500).json({ error: "Failed to fetch user." });
  }
});

// PUT /api/auth/me
router.put("/me", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { firstName, lastName, phone } = req.body as {
      firstName?: string;
      lastName?: string;
      phone?: string;
    };
    const [updated] = await db
      .update(users)
      .set({
        firstName: firstName?.trim(),
        lastName: lastName?.trim(),
        phone: phone?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.userId!))
      .returning();
    res.json(sanitize(updated));
  } catch (err) {
    logger.error("Update profile error", { error: String(err) });
    res.status(500).json({ error: "Failed to update profile." });
  }
});

// PUT /api/auth/me/password
router.put("/me/password", authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    const [user] = await db.select().from(users).where(eq(users.id, req.userId!));
    const valid = await bcrypt.compare(currentPassword ?? "", user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    const isSame = await bcrypt.compare(newPassword ?? "", user.passwordHash);
    if (isSame) {
      res.status(400).json({ error: "New password must be different from your current password." });
      return;
    }
    if (!PASSWORD_REGEX.test(newPassword ?? "")) {
      res.status(400).json({
        error:
          "New password must be at least 8 characters and include an uppercase letter, a number, and a special character.",
      });
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword!, 12);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, req.userId!));
    logger.info("Password changed", { id: req.userId });
    res.json({ success: true });
  } catch (err) {
    logger.error("Change password error", { error: String(err) });
    res.status(500).json({ error: "Failed to change password." });
  }
});

export default router;
