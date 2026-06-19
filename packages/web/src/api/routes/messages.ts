import { Hono } from "hono";
import { and, desc, eq, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "../database";
import { conversations, messages, blocks, reports, user, ads } from "../database/schema";
import { requireAuth } from "../middleware/auth";
import { id, notify } from "../lib/utils";

type Vars = { Variables: { user: { id: string; name: string } | null } };

async function findOrCreateConversation(a: string, b: string, adId?: string) {
  const existing = await db.select().from(conversations).where(
    or(
      and(eq(conversations.userA, a), eq(conversations.userB, b)),
      and(eq(conversations.userA, b), eq(conversations.userB, a)),
    ),
  );
  if (existing.length) return existing[0];
  const [conv] = await db.insert(conversations).values({ id: id(), userA: a, userB: b, adId: adId ?? null, lastMessageAt: new Date() }).returning();
  return conv;
}

export const messageRoutes = new Hono<Vars>()
  .get("/conversations", requireAuth, async (c) => {
    const u = c.get("user")!;
    const convs = await db.select().from(conversations)
      .where(or(eq(conversations.userA, u.id), eq(conversations.userB, u.id)))
      .orderBy(desc(conversations.lastMessageAt));
    const enriched = await Promise.all(convs.map(async (cv) => {
      const otherId = cv.userA === u.id ? cv.userB : cv.userA;
      const [other] = await db.select({ id: user.id, name: user.name, kycStatus: user.kycStatus }).from(user).where(eq(user.id, otherId));
      const [last] = await db.select().from(messages).where(eq(messages.conversationId, cv.id)).orderBy(desc(messages.createdAt)).limit(1);
      const unreadRows = await db.select({ n: sql<number>`count(*)` }).from(messages)
        .where(and(eq(messages.conversationId, cv.id), ne(messages.senderId, u.id), isNull(messages.readAt)));
      return { ...cv, other, lastMessage: last ?? null, unread: Number(unreadRows[0]?.n ?? 0) };
    }));
    return c.json({ conversations: enriched }, 200);
  })
  .post("/conversations", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { userId, adId } = await c.req.json();
    if (userId === u.id) return c.json({ message: "Conversation invalide" }, 400);
    const conv = await findOrCreateConversation(u.id, userId, adId);
    return c.json({ conversation: conv }, 200);
  })
  .get("/conversations/:id", requireAuth, async (c) => {
    const u = c.get("user")!;
    const convId = c.req.param("id");
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
    if (!conv || (conv.userA !== u.id && conv.userB !== u.id)) return c.json({ message: "Non autorisé" }, 403);
    const msgs = await db.select().from(messages).where(eq(messages.conversationId, convId)).orderBy(messages.createdAt);
    // mark received messages as read
    await db.update(messages).set({ readAt: new Date() })
      .where(and(eq(messages.conversationId, convId), ne(messages.senderId, u.id), isNull(messages.readAt)));
    const otherId = conv.userA === u.id ? conv.userB : conv.userA;
    const [other] = await db.select({ id: user.id, name: user.name, kycStatus: user.kycStatus }).from(user).where(eq(user.id, otherId));
    return c.json({ conversation: conv, messages: msgs, other }, 200);
  })
  .post("/conversations/:id/messages", requireAuth, async (c) => {
    const u = c.get("user")!;
    const convId = c.req.param("id");
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, convId));
    if (!conv || (conv.userA !== u.id && conv.userB !== u.id)) return c.json({ message: "Non autorisé" }, 403);
    const otherId = conv.userA === u.id ? conv.userB : conv.userA;
    const blocked = await db.select().from(blocks).where(and(eq(blocks.userId, otherId), eq(blocks.blockedId, u.id)));
    if (blocked.length) return c.json({ message: "Vous ne pouvez pas écrire à cet utilisateur" }, 403);
    const b = await c.req.json();
    const [msg] = await db.insert(messages).values({
      id: id(), conversationId: convId, senderId: u.id, body: b.body ?? null,
      attachmentKey: b.attachmentKey ?? null, attachmentType: b.attachmentType ?? null,
    }).returning();
    await db.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, convId));
    await notify(otherId, "message", "Nouveau message", `${u.name} vous a écrit.`, `/messages/${convId}`);
    return c.json({ message: msg }, 201);
  })
  .post("/block", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { userId } = await c.req.json();
    const existing = await db.select().from(blocks).where(and(eq(blocks.userId, u.id), eq(blocks.blockedId, userId)));
    if (existing.length) { await db.delete(blocks).where(eq(blocks.id, existing[0].id)); return c.json({ blocked: false }, 200); }
    await db.insert(blocks).values({ id: id(), userId: u.id, blockedId: userId });
    return c.json({ blocked: true }, 200);
  })
  .post("/report", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { userId, reason } = await c.req.json();
    await db.insert(reports).values({ id: id(), reporterId: u.id, reportedId: userId, reason, status: "open" });
    return c.json({ ok: true }, 201);
  });
