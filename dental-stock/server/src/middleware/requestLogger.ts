import { Request, Response, NextFunction } from "express";
import { logger } from "../logger.js";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  // Log 1: Request received
  logger.info(`→ ${req.method} ${req.path}`, {
    ip: req.ip,
    query: Object.keys(req.query).length ? req.query : undefined,
    body:
      req.method !== "GET" && req.body && Object.keys(req.body).length
        ? sanitizeBody(req.body)
        : undefined,
  });

  // Log 3: Response outcome (fires when response finishes)
  res.on("finish", () => {
    const ms = Date.now() - start;
    const status = res.statusCode;

    if (status >= 500) {
      logger.error(`✗ ${req.method} ${req.path} → ${status} (${ms}ms)`);
    } else if (status >= 400) {
      logger.warn(`⚠ ${req.method} ${req.path} → ${status} (${ms}ms)`);
    } else {
      logger.success(`✓ ${req.method} ${req.path} → ${status} (${ms}ms)`);
    }
  });

  next();
}

// Strip sensitive fields from logged bodies
function sanitizeBody(body: Record<string, unknown>) {
  const sanitized = { ...body };
  if ("password" in sanitized) sanitized.password = "[REDACTED]";
  if ("token" in sanitized) sanitized.token = "[REDACTED]";
  return sanitized;
}
