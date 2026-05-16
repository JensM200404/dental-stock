import "dotenv/config";
import express from "express";
import cors from "cors";
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import categoriesRouter from "./routes/categories.js";
import { authMiddleware } from "./middleware/auth.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { logger } from "./logger.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.use(requestLogger); // Log all incoming requests

app.use("/api/auth", authRouter);
app.use("/api/products", authMiddleware, productsRouter);
app.use("/api/categories", authMiddleware, categoriesRouter);

app.get("/api/health", (_req, res) => {
  logger.info("Health check");
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  logger.success(`Server running on http://localhost:${PORT}`);
});
