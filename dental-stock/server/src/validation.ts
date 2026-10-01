/**
 * Small input-validation helpers shared by the routes.
 *
 * Every check returns either the clean value or a `ValidationError`, so routes can
 * answer 400 with a clear message instead of letting bad input reach Postgres (where
 * it surfaced as a 500, or worse, was stored: negative stock, empty names).
 * Limits match the column sizes in db/schema.ts.
 */
import { Request, Response, NextFunction } from "express";

export class ValidationError extends Error {}

/** Postgres `integer` tops out at 2^31-1; stay well below it for quantities. */
export const MAX_QUANTITY = 1_000_000;

/** `router.param("id", validateIdParam)`: rejects /products/abc, /products/-1, /products/1.5 */
export function validateIdParam(_req: Request, res: Response, next: NextFunction, value: string) {
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2_147_483_647) {
    res.status(400).json({ error: "Invalid id." });
    return;
  }
  next();
}

/** Required (or optional) trimmed string with a maximum length. Optional + empty → null. */
export function text(
  value: unknown,
  field: string,
  { max, required = false }: { max: number; required?: boolean }
): string | null | undefined {
  if (value === undefined) {
    if (required) throw new ValidationError(`${field} is required.`);
    return undefined;
  }
  if (value === null) {
    if (required) throw new ValidationError(`${field} is required.`);
    return null;
  }
  if (typeof value !== "string") throw new ValidationError(`${field} must be text.`);
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new ValidationError(`${field} is required.`);
    return null;
  }
  if (trimmed.length > max) throw new ValidationError(`${field} can be at most ${max} characters.`);
  return trimmed;
}

/** Required text that can't be cleared (create, or an update that sends the field). */
export function requiredText(value: unknown, field: string, max: number): string {
  return text(value, field, { max, required: true }) as string;
}

/** Whole number within [min, max]; undefined passes through unless required. */
export function int(
  value: unknown,
  field: string,
  {
    min = 0,
    max = MAX_QUANTITY,
    required = false,
  }: { min?: number; max?: number; required?: boolean } = {}
): number | undefined {
  if (value === undefined || value === null) {
    if (required) throw new ValidationError(`${field} is required.`);
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ValidationError(`${field} must be a whole number.`);
  }
  if (value < min || value > max)
    throw new ValidationError(`${field} must be between ${min} and ${max}.`);
  return value;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function email(value: unknown): string {
  const v = requiredText(value, "Email", 255).toLowerCase();
  if (!EMAIL.test(v)) throw new ValidationError("Email address is not valid.");
  return v;
}

/** Returned by validate() after it has answered 400 — distinct from a valid null/undefined. */
export const INVALID = Symbol("invalid");

/**
 * Run a validation block (sync or async). On ValidationError it answers 400 and returns
 * INVALID, so a route does:  const x = await validate(res, () => …); if (x === INVALID) return;
 */
export async function validate<T>(
  res: Response,
  fn: () => T | Promise<T>
): Promise<T | typeof INVALID> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return INVALID;
    }
    throw err;
  }
}
