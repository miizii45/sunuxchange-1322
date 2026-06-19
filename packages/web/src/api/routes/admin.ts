import { Hono } from "hono";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../database";
import { user, ads, transactions, disputes, kyc, walletTx, auditLogs } from "../database/schema";
import { requireAdmin } from "../middleware/auth";
import { audit, notify } from "../lib/utils";

type Vars = { Variables: { user: { id: string } | null } };

export const adminRoutes = new Hono<Vars>()
  .get("/stats", requireAdmin, async (c) => {
    const users = await db.select({ n: sql<number>`count(*)` }).from(user);
    const verified = await db.select({ n: sql<number>`count(*)` }).from(user).where(eq(user.kycStatus, "verified"));
    const adsCount = await db.select({ n: sql<number>`count(*)` }).from(ads);
    const allTx = await db.select().from(transactions);
    const completed = allTx.filter((t) => t.status === "completed");
    const volume = completed.reduce((s, t) => s + t.amount, 0);
    const revenue = completed.reduce((s, t) => s + t.commission, 0);
    const openDisputes = await db.select({ n: sql<number>`count(*)` }).from(disputes).where(eq(disputes.status, "open"));
    const pendingKyc = await db.select({ n: sql<number>`count(*)` }).from(kyc).where(eq(kyc.status, "review"));
    return c.json({
      users: Number(users[0]?.n ?? 0),
      verifiedUsers: Number(verified[0]?.n ?? 0),
      ads: Number(adsCount[0]?.n ?? 0),
      transactions: allTx.length,
      completedTransactions: completed.length,
      volume, revenue,
      openDisputes: Number(openDisputes[0]?.n ?? 0),
      pendingKyc: Number(pendingKyc[0]?.n ?? 0),
    }, 200);
  })
  /* ---- Users ---- */
  .get("/users", requireAdmin, async (c) => {
    const rows = await db.select({ id: user.id, name: user.name, email: user.email, role: user.role, kycStatus: user.kycStatus, banned: user.banned, country: user.country, createdAt: user.createdAt }).from(user).orderBy(desc(user.createdAt));
    return c.json({ users: rows }, 200);
  })
  .post("/users/:id/ban", requireAdmin, async (c) => {
    const admin = c.get("user")!;
    const uid = c.req.param("id");
    const { banned } = await c.req.json();
    await db.update(user).set({ banned: !!banned }).where(eq(user.id, uid));
    await audit(admin.id, banned ? "admin.ban" : "admin.unban", "user", uid);
    return c.json({ ok: true }, 200);
  })
  /* ---- KYC review ---- */
  .get("/kyc", requireAdmin, async (c) => {
    const rows = await db.select({ kyc: kyc, name: user.name, email: user.email }).from(kyc).leftJoin(user, eq(kyc.userId, user.id)).orderBy(desc(kyc.submittedAt));
    return c.json({ kyc: rows.map((r) => ({ ...r.kyc, name: r.name, email: r.email })) }, 200);
  })
  .post("/kyc/:id/decide", requireAdmin, async (c) => {
    const admin = c.get("user")!;
    const kycId = c.req.param("id");
    const { decision, reason } = await c.req.json(); // verified | rejected
    const [row] = await db.select().from(kyc).where(eq(kyc.id, kycId));
    if (!row) return c.json({ message: "Dossier introuvable" }, 404);
    await db.update(kyc).set({ status: decision, rejectionReason: reason ?? null, reviewedAt: new Date(), updatedAt: new Date() }).where(eq(kyc.id, kycId));
    await db.update(user).set({ kycStatus: decision }).where(eq(user.id, row.userId));
    await audit(admin.id, `admin.kyc.${decision}`, "kyc", kycId);
    await notify(row.userId, "kyc", decision === "verified" ? "KYC validé" : "KYC rejeté", decision === "verified" ? "Votre identité a été vérifiée. Vous pouvez publier des annonces." : `Dossier rejeté : ${reason ?? "non conforme"}`, "/kyc");
    return c.json({ ok: true }, 200);
  })
  /* ---- Ads moderation ---- */
  .get("/ads", requireAdmin, async (c) => {
    const rows = await db.select({ ad: ads, seller: user.name }).from(ads).leftJoin(user, eq(ads.userId, user.id)).orderBy(desc(ads.createdAt));
    return c.json({ ads: rows.map((r) => ({ ...r.ad, seller: r.seller })) }, 200);
  })
  .post("/ads/:id/status", requireAdmin, async (c) => {
    const admin = c.get("user")!;
    const { status } = await c.req.json();
    await db.update(ads).set({ status, updatedAt: new Date() }).where(eq(ads.id, c.req.param("id")));
    await audit(admin.id, "admin.ad.status", "ad", c.req.param("id"), { status });
    return c.json({ ok: true }, 200);
  })
  /* ---- Transactions ---- */
  .get("/transactions", requireAdmin, async (c) => {
    const rows = await db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(200);
    return c.json({ transactions: rows }, 200);
  })
  /* ---- Disputes ---- */
  .get("/disputes", requireAdmin, async (c) => {
    const rows = await db.select({ dispute: disputes, tx: transactions }).from(disputes).innerJoin(transactions, eq(disputes.transactionId, transactions.id)).orderBy(desc(disputes.createdAt));
    return c.json({ disputes: rows.map((r) => ({ ...r.dispute, transaction: r.tx })) }, 200);
  })
  .post("/disputes/:id/decide", requireAdmin, async (c) => {
    const admin = c.get("user")!;
    const dId = c.req.param("id");
    const { decision, resolution } = await c.req.json(); // resolved_seller | resolved_buyer | analyzing | closed
    const [d] = await db.select().from(disputes).where(eq(disputes.id, dId));
    if (!d) return c.json({ message: "Litige introuvable" }, 404);
    await db.update(disputes).set({ status: decision, resolution: resolution ?? null, resolvedAt: decision.startsWith("resolved") || decision === "closed" ? new Date() : null, updatedAt: new Date() }).where(eq(disputes.id, dId));
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, d.transactionId));
    if (decision === "resolved_seller" || decision === "resolved_buyer") {
      await db.update(transactions).set({ status: "completed", updatedAt: new Date() }).where(eq(transactions.id, d.transactionId));
    }
    await audit(admin.id, "admin.dispute.decide", "dispute", dId, { decision });
    if (tx) {
      await notify(tx.buyerId, "dispute", "Litige mis à jour", `Décision : ${decision}`, `/disputes/${dId}`);
      await notify(tx.sellerId, "dispute", "Litige mis à jour", `Décision : ${decision}`, `/disputes/${dId}`);
    }
    return c.json({ ok: true }, 200);
  })
  .get("/audit", requireAdmin, async (c) => {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
    return c.json({ logs: rows }, 200);
  });
