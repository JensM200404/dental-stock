import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { logger } from "../logger.js";

export interface AuthRequest extends Request {
  userId?: number;
  /** Read from the database on every request, never from the token. */
  userRole?: "admin" | "user";
}

/**
 * Sessions
 * --------
 * The login cookie holds a JWT with { userId, tv }. `tv` is the user's token_version
 * at login time. On every request we load the user and require tv === token_version,
 * so a token stops working as soon as:
 *   - the user is deleted                (no row)
 *   - the user logs out                  (logout bumps token_version → all devices)
 *   - the user changes their password    (bumped; the current device gets a new token)
 * The role is also read from the database, so promoting/demoting takes effect at once.
 * Tokens from before this scheme have no `tv` and are rejected (one forced re-login).
 */
interface TokenPayload {
  userId: number;
  tv: number;
}

const isProduction = process.env.NODE_ENV === "production";

export const COOKIE_OPTIONS = {
  httpOnly: true, // not readable by JavaScript
  secure: isProduction, // HTTPS only in production
  // The app and API share one origin (Caddy routes /api; Vite proxies it in dev), so the
  // cookie never needs to travel on cross-site requests: strict blocks CSRF outright.
  sameSite: "strict" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
};

/** Sign a token for this user and set it as the session cookie. */
export function startSession(res: Response, user: { id: number; tokenVersion: number }) {
  const payload: TokenPayload = { userId: user.id, tv: user.tokenVersion };
  const token = jwt.sign(payload, process.env.JWT_SECRET!, { expiresIn: "7d" });
  res.cookie("token", token, COOKIE_OPTIONS);
}

export function clearSession(res: Response) {
  res.clearCookie("token", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/** Verify the cookie's signature only (no database check). Returns null if invalid. */
export function readToken(req: Request): TokenPayload | null {
  const token = req.cookies?.token;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as Partial<TokenPayload>;
    if (typeof payload.userId !== "number" || typeof payload.tv !== "number") return null;
    return { userId: payload.userId, tv: payload.tv };
  } catch {
    return null;
  }
}

/** Revoke every token issued so far for this user. Returns the new version. */
export async function revokeSessions(userId: number) {
  const [row] = await db
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, userId))
    .returning({ tokenVersion: users.tokenVersion });
  return row?.tokenVersion;
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const payload = readToken(req);
  if (!payload) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const [user] = await db
      .select({ role: users.role, tokenVersion: users.tokenVersion })
      .from(users)
      .where(eq(users.id, payload.userId));

    if (!user || user.tokenVersion !== payload.tv) {
      logger.warn("Rejected revoked or orphaned session", { userId: payload.userId });
      clearSession(res);
      res.status(401).json({ error: "Session expired. Please log in again." });
      return;
    }

    req.userId = payload.userId;
    req.userRole = user.role;
    next();
  } catch (err) {
    logger.error("Session check failed", { error: String(err) });
    res.status(500).json({ error: "Failed to verify session." });
  }
}

export function adminMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}
