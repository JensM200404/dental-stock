import { Router, Response } from "express";
import { eq, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";
import {
  validateIdParam,
  validate,
  INVALID,
  requiredText,
  text,
  email as emailField,
} from "../validation.js";
import { sendInviteEmail } from "../email.js";
import { createPasswordToken, setPasswordUrl, INVITE_TTL_HOURS } from "../passwordTokens.js";
import { AuthRequest } from "../middleware/auth.js";

const router = Router();
router.param("id", validateIdParam);

// Never send the hash or session version; tell the admin whether the invite is still open
function sanitize(user: typeof users.$inferSelect) {
  const { passwordHash, tokenVersion: _, ...rest } = user;
  return { ...rest, invitePending: passwordHash === null };
}

/**
 * Issue an invite link and email it. If the email can't be sent (no RESEND_API_KEY, or
 * Resend refused it), the link is returned so the admin can pass it on another way —
 * otherwise nobody could ever be onboarded on a server without email.
 */
async function sendInvite(
  user: { id: number; firstName: string; email: string },
  lang: "en" | "nl"
) {
  const { token } = await createPasswordToken(user.id, "invite");
  const link = setPasswordUrl(token);
  const emailSent = await sendInviteEmail({
    to: user.email,
    firstName: user.firstName,
    link,
    expiresInHours: INVITE_TTL_HOURS,
    lang,
  });
  return emailSent ? { emailSent } : { emailSent, inviteUrl: link };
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

// POST /api/admin/users — create an account and email an invite link.
// No password is chosen here: the user sets their own via the link (see passwordTokens.ts).
// Response: { user, emailSent, inviteUrl? } — inviteUrl only when the email wasn't sent.
router.post("/users", async (req: AuthRequest, res: Response) => {
  try {
    const input = await validate(res, () => ({
      firstName: requiredText(req.body.firstName, "First name", 100),
      lastName: requiredText(req.body.lastName, "Last name", 100),
      email: emailField(req.body.email),
      phone: text(req.body.phone, "Phone", { max: 50 }) ?? null,
    }));
    if (input === INVALID) return;
    const lang = req.body.lang;

    logger.info("Admin creating user", { requestedBy: req.userId, email: input.email });

    const [created] = await db
      .insert(users)
      .values({
        ...input,
        passwordHash: null, // invite pending
        role: "user",
      })
      .returning();

    const invite = await sendInvite(created, lang === "nl" ? "nl" : "en");
    logger.info("User invited by admin", {
      id: created.id,
      email: created.email,
      createdBy: req.userId,
      emailSent: invite.emailSent,
    });

    res.status(201).json({ user: sanitize(created), ...invite });
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    logger.error("Failed to create user", { error: String(err) });
    res.status(500).json({ error: "Failed to create user." });
  }
});

// POST /api/admin/users/:id/invite — send a fresh invite (the previous link stops working).
// Only for accounts that haven't set a password yet.
router.post("/users/:id/invite", async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { lang } = req.body as { lang?: "en" | "nl" };
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    if (user.passwordHash !== null) {
      res.status(409).json({ error: "This user has already set a password." });
      return;
    }
    const invite = await sendInvite(user, lang === "nl" ? "nl" : "en");
    logger.info("Invite resent", { id, requestedBy: req.userId, emailSent: invite.emailSent });
    res.json(invite);
  } catch (err) {
    logger.error("Failed to resend invite", { error: String(err) });
    res.status(500).json({ error: "Failed to resend invite." });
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
