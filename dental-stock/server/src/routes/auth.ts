import { Router, Request, Response } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
import {
  authMiddleware,
  AuthRequest,
  startSession,
  clearSession,
  readToken,
  revokeSessions,
} from "../middleware/auth.js";

const router = Router();

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/;
// Never send the hash or the session version to the client
function sanitize(user: typeof users.$inferSelect) {
  const { passwordHash: _, tokenVersion: __, ...rest } = user;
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
    startSession(res, user); // HttpOnly cookie, see middleware/auth.ts
    res.json({ user: sanitize(user) });
  } catch (err) {
    logger.error("Login error", { error: String(err) });
    res.status(500).json({ error: "Login failed." });
  }
});

// POST /api/auth/logout — revokes the user's tokens on every device, then clears the cookie.
// Works without a valid session too (it then only clears the cookie).
router.post("/logout", async (req: Request, res: Response) => {
  const payload = readToken(req);
  if (payload) {
    try {
      await revokeSessions(payload.userId);
      logger.info("Logged out (sessions revoked)", { id: payload.userId });
    } catch (err) {
      logger.error("Failed to revoke sessions on logout", { error: String(err) });
    }
  }
  clearSession(res);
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
    // Sign out every other device (e.g. a stolen session), but keep this one logged in
    const tokenVersion = await revokeSessions(req.userId!);
    startSession(res, { id: req.userId!, tokenVersion: tokenVersion! });
    logger.info("Password changed (other sessions revoked)", { id: req.userId });
    res.json({ success: true });
  } catch (err) {
    logger.error("Change password error", { error: String(err) });
    res.status(500).json({ error: "Failed to change password." });
  }
});

export default router;
