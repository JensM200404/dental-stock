import { Router, Request, Response } from "express";
import bcrypt from "bcrypt";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { users, passwordTokens } from "../db/schema.js";
import { findValidToken } from "../passwordTokens.js";
import { logger } from "../logger.js";
import { validate, INVALID, requiredText, text } from "../validation.js";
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
    const { email, password } = req.body as { email?: unknown; password?: unknown };
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }

    logger.info("Login attempt", { email });
    const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
    // An invited user who hasn't chosen a password yet can't log in (same message as unknown)
    if (!user || user.passwordHash === null) {
      logger.warn(
        user ? "Login failed — invite not accepted yet" : "Login failed — user not found",
        { email }
      );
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
    // Names can be left out (unchanged) but not blanked; phone can be cleared
    const input = await validate(res, () => ({
      firstName:
        req.body.firstName === undefined
          ? undefined
          : requiredText(req.body.firstName, "First name", 100),
      lastName:
        req.body.lastName === undefined
          ? undefined
          : requiredText(req.body.lastName, "Last name", 100),
      phone: text(req.body.phone, "Phone", { max: 50 }),
    }));
    if (input === INVALID) return;
    const [updated] = await db
      .update(users)
      .set({ ...input, updatedAt: new Date() })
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
      currentPassword?: unknown;
      newPassword?: unknown;
    };
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      res.status(400).json({ error: "Current and new password are required." });
      return;
    }
    const [user] = await db.select().from(users).where(eq(users.id, req.userId!));
    // A logged-in user always has a password (sessions only start after one is set)
    if (!user?.passwordHash) {
      res.status(400).json({ error: "No password set for this account." });
      return;
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    const isSame = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSame) {
      res.status(400).json({ error: "New password must be different from your current password." });
      return;
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      res.status(400).json({
        error:
          "New password must be at least 8 characters and include an uppercase letter, a number, and a special character.",
      });
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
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

// ---------------------------------------------------------------------------
// Invites (public — the user isn't logged in yet). See passwordTokens.ts.
// Both routes are rate-limited in index.ts.
// ---------------------------------------------------------------------------

// GET /api/auth/invite/:token — is this link still valid? Used by the set-password page
// to greet the user (or explain that the link expired) before they type anything.
router.get("/invite/:token", async (req: Request, res: Response) => {
  try {
    const invite = await findValidToken(req.params.token, "invite");
    if (!invite) {
      res.status(410).json({ error: "This link has expired or was already used." });
      return;
    }
    res.json({ firstName: invite.firstName, email: invite.email });
  } catch (err) {
    logger.error("Invite lookup failed", { error: String(err) });
    res.status(500).json({ error: "Failed to check invite." });
  }
});

// POST /api/auth/set-password — { token, password }: accept the invite, then log in.
router.post("/set-password", async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body as { token?: unknown; password?: unknown };
    if (
      typeof token !== "string" ||
      typeof password !== "string" ||
      !PASSWORD_REGEX.test(password)
    ) {
      res.status(400).json({
        error:
          "Password must be at least 8 characters and include an uppercase letter, a number, and a special character.",
      });
      return;
    }
    const invite = await findValidToken(token, "invite");
    if (!invite) {
      res.status(410).json({ error: "This link has expired or was already used." });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await db.transaction(async (tx) => {
      // Mark the link used first (guarded on used_at IS NULL) so two simultaneous
      // submissions can't both succeed
      const [claimed] = await tx
        .update(passwordTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordTokens.id, invite.tokenId), isNull(passwordTokens.usedAt)))
        .returning({ id: passwordTokens.id });
      if (!claimed) return null;
      const [updated] = await tx
        .update(users)
        .set({ passwordHash, tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
        .where(eq(users.id, invite.userId))
        .returning();
      return updated;
    });
    if (!user) {
      res.status(410).json({ error: "This link has expired or was already used." });
      return;
    }

    logger.info("Invite accepted, password set", { id: user.id });
    startSession(res, user);
    res.json({ user: sanitize(user) });
  } catch (err) {
    logger.error("Set password failed", { error: String(err) });
    res.status(500).json({ error: "Failed to set password." });
  }
});

export default router;
