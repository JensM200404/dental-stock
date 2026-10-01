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
