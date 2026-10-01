import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import categoriesRouter from "./routes/categories.js";
import movementsRouter from "./routes/movements.js";
import adminRouter from "./routes/admin.js";
import locationsRouter from "./routes/locations.js";
import { authMiddleware, adminMiddleware } from "./middleware/auth.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { logger } from "./logger.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

// Behind Caddy (Docker) the client IP arrives in X-Forwarded-For. TRUST_PROXY is the
// number of proxies in front of us (1 = Caddy). Leave it unset when the server is
// reached directly (local dev): trusting the header then would let anyone fake their
// IP and dodge the login rate limit.
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY));
}

app.use(helmet());

// CORS must be before rate limiter so 429 responses include CORS headers
app.use(
  cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
// Express 5 leaves req.body undefined when a request has no JSON body; routes expect an object
app.use((req, _res, next) => {
  if (req.body === undefined || req.body === null || typeof req.body !== "object") req.body = {};
  next();
});
app.use(cookieParser());
app.use(requestLogger);

// Rate limit login: max 10 attempts per IP per 15 minutes
// Placed after CORS so the 429 response reaches the browser correctly
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Too many login attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/auth/login", loginLimiter);

// Invite links: tokens are unguessable (256-bit), but cap requests anyway
const inviteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: "Too many attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/auth/invite", inviteLimiter);
app.use("/api/auth/set-password", inviteLimiter);

app.use("/api/auth", authRouter);
app.use("/api/products", authMiddleware, productsRouter);
app.use("/api/categories", authMiddleware, categoriesRouter);
app.use("/api/movements", authMiddleware, movementsRouter);
app.use("/api/locations", authMiddleware, locationsRouter);
app.use("/api/admin", authMiddleware, adminMiddleware, adminRouter);

app.get("/api/health", (_req, res) => {
  logger.info("Health check");
  res.json({ status: "ok" });
});

// Malformed JSON / oversized body → clear 400; anything else unexpected → generic 500.
// Always JSON, never Express's default HTML page (which shows a stack trace outside production).
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Request body is not valid JSON." });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "Request body is too large." });
    return;
  }
  logger.error("Unhandled request error", { error: String(err) });
  res.status(500).json({ error: "Something went wrong." });
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled rejection", { reason: String(reason) });
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { error: String(err) });
  process.exit(1);
});

app.listen(PORT, () => {
  logger.success(`Server running on http://localhost:${PORT}`);
});
