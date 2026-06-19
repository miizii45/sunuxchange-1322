import { Hono } from "hono";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { db } from "../database";
import { notifications, ads, transactions, disputes, messages, conversations } from "../database/schema";
import { requireAuth } from "../middleware/auth";

type Vars = { Variables: { user: { id: string; name: string; kycStatus?: string | null } | null } };

export const notificationRoutes = new Hono<Vars>()
  .get("/", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.createdAt)).limit(50);
    return c.json({ notifications: rows }, 200);
  })
  .post("/read-all", requireAuth, async (c) => {
    const u = c.get("user")!;
    await db.update(notifications).set({ read: true }).where(eq(notifications.userId, u.id));
    return c.json({ ok: true }, 200);
  })
  .post("/:id/read", requireAuth, async (c) => {
    const u = c.get("user")!;
    await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, c.req.param("id")), eq(notifications.userId, u.id)));
    return c.json({ ok: true }, 200);
  });

export const dashboardRoutes = new Hono<Vars>()
  .get("/summary", requireAuth, async (c) => {
    const u = c.get("user")!;
    const myAds = await db.select({ n: sql<number>`count(*)` }).from(ads).where(eq(ads.userId, u.id));
    const activeAds = await db.select({ n: sql<number>`count(*)` }).from(ads).where(and(eq(ads.userId, u.id), eq(ads.status, "active")));
    const txs = await db.select().from(transactions).where(or(eq(transactions.buyerId, u.id), eq(transactions.sellerId, u.id)));
    const openDisputes = await db
      .select({ n: sql<number>`count(*)` })
      .from(disputes)
      .innerJoin(transactions, eq(disputes.transactionId, transactions.id))
      .where(and(or(eq(transactions.buyerId, u.id), eq(transactions.sellerId, u.id)), or(eq(disputes.status, "open"), eq(disputes.status, "analyzing"))));
    const completed = txs.filter((t) => t.status === "completed").length;
    const pending = txs.filter((t) => !["completed", "cancelled"].includes(t.status)).length;
    const volume = txs.filter((t) => t.status === "completed").reduce((s, t) => s + t.amount, 0);
    const unreadNotif = await db.select({ n: sql<number>`count(*)` }).from(notifications).where(and(eq(notifications.userId, u.id), eq(notifications.read, false)));
    // unread messages
    const myConvs = await db.select().from(conversations).where(or(eq(conversations.userA, u.id), eq(conversations.userB, u.id)));
    let unreadMsgs = 0;
    for (const cv of myConvs) {
      const r = await db.select({ n: sql<number>`count(*)` }).from(messages)
        .where(and(eq(messages.conversationId, cv.id), sql`${messages.senderId} != ${u.id}`, sql`${messages.readAt} is null`));
      unreadMsgs += Number(r[0]?.n ?? 0);
    }
    return c.json({
      kycStatus: u.kycStatus ?? "none",
      ads: { total: Number(myAds[0]?.n ?? 0), active: Number(activeAds[0]?.n ?? 0) },
      transactions: { total: txs.length, completed, pending, volume },
      disputes: Number(openDisputes[0]?.n ?? 0),
      unreadNotifications: Number(unreadNotif[0]?.n ?? 0),
      unreadMessages: unreadMsgs,
      recent: txs.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 5),
    }, 200);
  });
