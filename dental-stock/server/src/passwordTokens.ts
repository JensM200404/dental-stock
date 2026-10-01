/**
 * One-time "set your password" links.
 *
 * Flow (invite):
 *   1. Admin creates a user → no password yet → createPasswordToken(userId, "invite")
 *   2. The raw token goes into the emailed link: {APP_URL}/set-password?token=…
 *   3. The user opens it → findValidToken() → chooses a password → markTokenUsed()
 *
 * Security properties:
 *   - 32 random bytes (256 bits): can't be guessed
 *   - only the SHA-256 hash is stored; the raw token exists only in the email
 *   - expires after INVITE_TTL_HOURS and works once (used_at)
 *   - issuing a new token for the same purpose invalidates the older ones
 */
import crypto from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "./db/index.js";
import { passwordTokens, users } from "./db/schema.js";

export const INVITE_TTL_HOURS = 48;

type Purpose = "invite" | "reset";

/** Where the emailed link points. In Docker this is https://{DOMAIN}. */
export const APP_URL = process.env.CLIENT_URL ?? "http://localhost:5173";

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function setPasswordUrl(token: string) {
  return `${APP_URL}/set-password?token=${encodeURIComponent(token)}`;
}

/** Create a new token (revoking any unused older one for the same purpose). Returns the raw token. */
export async function createPasswordToken(userId: number, purpose: Purpose, ttlHours = INVITE_TTL_HOURS) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    // Only the newest link works
    await tx
      .update(passwordTokens)
      .set({ usedAt: new Date() })
      .where(
        and(eq(passwordTokens.userId, userId), eq(passwordTokens.purpose, purpose), isNull(passwordTokens.usedAt))
      );
    await tx.insert(passwordTokens).values({ userId, tokenHash: hashToken(token), purpose, expiresAt });
  });

  return { token, expiresAt };
}

/** The token row + its user, if the token exists, isn't used and hasn't expired. */
export async function findValidToken(token: string, purpose: Purpose) {
  if (!token || token.length > 200) return null;
  const [row] = await db
    .select({
      tokenId: passwordTokens.id,
      userId: users.id,
      firstName: users.firstName,
      email: users.email,
      tokenVersion: users.tokenVersion,
    })
    .from(passwordTokens)
    .innerJoin(users, eq(passwordTokens.userId, users.id))
    .where(
      and(
        eq(passwordTokens.tokenHash, hashToken(token)),
        eq(passwordTokens.purpose, purpose),
        isNull(passwordTokens.usedAt),
        gt(passwordTokens.expiresAt, new Date())
      )
    );
  return row ?? null;
}
