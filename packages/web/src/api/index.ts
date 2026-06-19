import { Hono } from "hono";
import { cors } from "hono/cors";
import { auth } from "./auth";
import { authMiddleware } from "./middleware/auth";
import { upload } from "./routes/upload";
import { kycRoutes } from "./routes/kyc";
import { adsRoutes } from "./routes/ads";
import { txRoutes } from "./routes/transactions";
import { walletRoutes } from "./routes/wallet";
import { messageRoutes } from "./routes/messages";
import { disputeRoutes } from "./routes/disputes";
import { notificationRoutes, dashboardRoutes } from "./routes/misc";
import { adminRoutes } from "./routes/admin";

const app = new Hono()
  .use(cors({ origin: (origin) => origin ?? "*", credentials: true, exposeHeaders: ["set-auth-token"] }))
  .on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw))
  .basePath("api")
  .use("*", authMiddleware)
  .get("/health", (c) => c.json({ status: "ok" }, 200))
  .route("/upload", upload)
  .route("/kyc", kycRoutes)
  .route("/ads", adsRoutes)
  .route("/transactions", txRoutes)
  .route("/wallet", walletRoutes)
  .route("/messages", messageRoutes)
  .route("/disputes", disputeRoutes)
  .route("/notifications", notificationRoutes)
  .route("/dashboard", dashboardRoutes)
  .route("/admin", adminRoutes);

export type AppType = typeof app;
export default app;
