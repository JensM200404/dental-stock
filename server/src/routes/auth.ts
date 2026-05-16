import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { logger } from "../logger.js";

const router = Router();

router.post("/login", (req: Request, res: Response) => {
  const { password } = req.body as { password?: string };

  logger.info("Attempting login", { provided: !!password });

  if (!password || password !== process.env.ADMIN_PASSWORD) {
    logger.warn("Login failed — incorrect password");
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  const token = jwt.sign({ userId: "admin" }, process.env.JWT_SECRET!, { expiresIn: "7d" });
  logger.info("Login successful — JWT issued", { expiresIn: "7d" });
  res.json({ token });
});

export default router;
