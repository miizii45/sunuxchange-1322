import { Hono } from "hono";
import { desc, eq, or } from "drizzle-orm";
import { db } from "../database";
import { disputes, disputeEvidence, transactions, user } from "../database/schema";
import { requireAuth } from "../middleware/auth";
import { audit, id, notify, ref } from "../lib/utils";

type Vars = { Variables: { user: { id: string; name: string } | null } };

export const disputeRoutes = new Hono<Vars>()
  .get("/", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db
      .select({ dispute: disputes, tx: transactions })
      .from(disputes)
      .innerJoin(transactions, eq(disputes.transactionId, transactions.id))
      .where(or(eq(transactions.buyerId, u.id), eq(transactions.sellerId, u.id)))
      .orderBy(desc(disputes.createdAt));
    return c.json({ disputes: rows.map((r) => ({ ...r.dispute, transaction: r.tx })) }, 200);
  })
  .get("/:id", requireAuth, async (c) => {
    const u = c.get("user")!;
    const [d] = await db.select().from(disputes).where(eq(disputes.id, c.req.param("id")));
    if (!d) return c.json({ message: "Litige introuvable" }, 404);
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, d.transactionId));
    if (tx.buyerId !== u.id && tx.sellerId !== u.id && u.id !== d.openedById) return c.json({ message: "Non autorisé" }, 403);
    const evidence = await db
      .select({ ev: disputeEvidence, name: user.name })
      .from(disputeEvidence)
      .leftJoin(user, eq(disputeEvidence.userId, user.id))
      .where(eq(disputeEvidence.disputeId, d.id))
      .orderBy(disputeEvidence.createdAt);
    return c.json({ dispute: d, transaction: tx, evidence: evidence.map((e) => ({ ...e.ev, userName: e.name })) }, 200);
  })
  // Open a dispute on a transaction
  .post("/", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { transactionId, reason, description } = await c.req.json();
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, transactionId));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.buyerId !== u.id && tx.sellerId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    const [d] = await db.insert(disputes).values({
      id: id(), ref: ref("LIT"), transactionId, openedById: u.id, reason, description, status: "open",
    }).returning();
    await db.update(transactions).set({ status: "dispute", updatedAt: new Date() }).where(eq(transactions.id, transactionId));
    await audit(u.id, "dispute.open", "dispute", d.id);
    const other = tx.buyerId === u.id ? tx.sellerId : tx.buyerId;
    await notify(other, "dispute", "Litige ouvert", `Un litige a été ouvert sur la transaction ${tx.ref}.`, `/disputes/${d.id}`);
    return c.json({ dispute: d }, 201);
  })
  .post("/:id/evidence", requireAuth, async (c) => {
    const u = c.get("user")!;
    const disputeId = c.req.param("id");
    const b = await c.req.json();
    const [ev] = await db.insert(disputeEvidence).values({
      id: id(), disputeId, userId: u.id, fileKey: b.fileKey, fileType: b.fileType, note: b.note,
    }).returning();
    return c.json({ evidence: ev }, 201);
  });
