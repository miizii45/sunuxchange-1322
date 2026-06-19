import { Hono } from "hono";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "../database";
import { ads, transactions, wallets, walletTx, user } from "../database/schema";
import { requireAuth, requireKyc } from "../middleware/auth";
import { audit, COMMISSION_RATE, ensureWallet, id, notify, ref } from "../lib/utils";
import { initiate, type Provider } from "../lib/payments";

type Vars = { Variables: { user: { id: string; name: string } | null } };

// State machine:
// created -> awaiting_payment -> funds_locked -> payment_confirmed -> released/completed
// any -> dispute ; created/awaiting -> cancelled
const TX_FLOW: Record<string, string[]> = {
  created: ["awaiting_payment", "cancelled"],
  awaiting_payment: ["funds_locked", "cancelled"],
  funds_locked: ["payment_confirmed", "dispute", "cancelled"],
  payment_confirmed: ["released", "dispute"],
  released: ["completed"],
  dispute: ["released", "cancelled", "completed"],
};

function canTransition(from: string, to: string) {
  return (TX_FLOW[from] ?? []).includes(to);
}

export const txRoutes = new Hono<Vars>()
  .get("/", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db.select().from(transactions)
      .where(or(eq(transactions.buyerId, u.id), eq(transactions.sellerId, u.id)))
      .orderBy(desc(transactions.createdAt));
    return c.json({ transactions: rows }, 200);
  })
  .get("/:id", requireAuth, async (c) => {
    const u = c.get("user")!;
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, c.req.param("id")));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.buyerId !== u.id && tx.sellerId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    const [seller] = await db.select({ name: user.name }).from(user).where(eq(user.id, tx.sellerId));
    const [buyer] = await db.select({ name: user.name }).from(user).where(eq(user.id, tx.buyerId));
    return c.json({ transaction: { ...tx, sellerName: seller?.name, buyerName: buyer?.name } }, 200);
  })
  // Buyer accepts an ad -> create transaction
  .post("/", requireAuth, requireKyc, async (c) => {
    const u = c.get("user")!;
    const { adId, amount } = await c.req.json();
    const [ad] = await db.select().from(ads).where(eq(ads.id, adId));
    if (!ad || ad.status !== "active") return c.json({ message: "Annonce indisponible" }, 400);
    if (ad.userId === u.id) return c.json({ message: "Vous ne pouvez pas accepter votre propre annonce" }, 400);
    const amt = Number(amount) || ad.amount;
    const commission = Math.round(amt * COMMISSION_RATE);
    const [tx] = await db.insert(transactions).values({
      id: id(), ref: ref("TX"), adId, sellerId: ad.userId, buyerId: u.id,
      sellCurrency: ad.sellCurrency, buyCurrency: ad.buyCurrency, rate: ad.rate,
      amount: amt, commission, status: "created",
      expiresAt: new Date(Date.now() + 1000 * 60 * 60), // 1h to fund
    }).returning();
    await audit(u.id, "tx.create", "transaction", tx.id);
    await notify(ad.userId, "transaction", "Nouvelle transaction", `Un acheteur a accepté votre annonce (${tx.ref}).`, `/transactions/${tx.id}`);
    return c.json({ transaction: tx }, 201);
  })
  // Seller locks funds via a provider (mock) -> escrow lock
  .post("/:id/fund", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { provider, paymentMethod } = await c.req.json();
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, c.req.param("id")));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.sellerId !== u.id) return c.json({ message: "Seul le vendeur peut déposer les fonds" }, 403);
    if (!canTransition(tx.status, "funds_locked"))
      return c.json({ message: `Transition invalide depuis ${tx.status}` }, 400);

    const total = tx.amount + tx.commission;
    const pay = await initiate((provider ?? "wave") as Provider, { amount: total, currency: tx.sellCurrency });
    if (!pay.ok) return c.json({ message: pay.message }, 400);

    // Move into seller locked balance then escrow
    const w = await ensureWallet(u.id);
    await db.update(wallets).set({ locked: w.locked + tx.amount, updatedAt: new Date() }).where(eq(wallets.userId, u.id));
    await db.insert(walletTx).values({
      id: id(), userId: u.id, type: "escrow_lock", amount: -total, currency: tx.sellCurrency,
      provider, reference: pay.providerRef, transactionId: tx.id, note: "Fonds bloqués en Escrow",
    });
    await db.update(transactions).set({
      status: "funds_locked", paymentProvider: provider, paymentMethod,
      fundsLockedAt: new Date(), updatedAt: new Date(),
    }).where(eq(transactions.id, tx.id));
    await audit(u.id, "tx.fund", "transaction", tx.id, { provider, sandbox: pay.sandbox });
    await notify(tx.buyerId, "transaction", "Fonds bloqués", `Les fonds sont sécurisés en Escrow (${tx.ref}). Effectuez votre paiement.`, `/transactions/${tx.id}`);
    return c.json({ ok: true, payment: pay }, 200);
  })
  // Buyer marks they paid the seller off-platform
  .post("/:id/mark-paid", requireAuth, async (c) => {
    const u = c.get("user")!;
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, c.req.param("id")));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.buyerId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    if (tx.status !== "funds_locked") return c.json({ message: "Les fonds ne sont pas encore bloqués" }, 400);
    await db.update(transactions).set({ status: "payment_confirmed", paymentConfirmedAt: new Date(), updatedAt: new Date() }).where(eq(transactions.id, tx.id));
    await audit(u.id, "tx.mark_paid", "transaction", tx.id);
    await notify(tx.sellerId, "transaction", "Paiement déclaré", `L'acheteur déclare avoir payé (${tx.ref}). Confirmez la réception.`, `/transactions/${tx.id}`);
    return c.json({ ok: true }, 200);
  })
  // Seller confirms receipt -> release escrow to buyer, take commission
  .post("/:id/release", requireAuth, async (c) => {
    const u = c.get("user")!;
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, c.req.param("id")));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.sellerId !== u.id) return c.json({ message: "Seul le vendeur peut libérer les fonds" }, 403);
    if (!canTransition(tx.status, "released"))
      return c.json({ message: `Transition invalide depuis ${tx.status}` }, 400);

    // Release locked from seller, credit buyer available (minus commission)
    const sellerW = await ensureWallet(tx.sellerId);
    const buyerW = await ensureWallet(tx.buyerId);
    const payout = tx.amount; // buyer receives the agreed amount; commission already taken on top
    await db.update(wallets).set({ locked: Math.max(0, sellerW.locked - tx.amount), updatedAt: new Date() }).where(eq(wallets.userId, tx.sellerId));
    await db.update(wallets).set({ available: buyerW.available + payout, updatedAt: new Date() }).where(eq(wallets.userId, tx.buyerId));
    await db.insert(walletTx).values([
      { id: id(), userId: tx.sellerId, type: "escrow_release", amount: -tx.amount, currency: tx.sellCurrency, transactionId: tx.id, note: "Libération Escrow vers acheteur" },
      { id: id(), userId: tx.buyerId, type: "escrow_release", amount: payout, currency: tx.sellCurrency, balanceAfter: buyerW.available + payout, transactionId: tx.id, note: "Fonds reçus" },
      { id: id(), userId: tx.sellerId, type: "commission", amount: -tx.commission, currency: tx.sellCurrency, transactionId: tx.id, note: "Commission SunuXchange (2%)" },
    ]);
    await db.update(transactions).set({ status: "completed", releasedAt: new Date(), updatedAt: new Date() }).where(eq(transactions.id, tx.id));
    await audit(u.id, "tx.release", "transaction", tx.id, { commission: tx.commission });
    await notify(tx.buyerId, "transaction", "Transaction terminée", `Les fonds ont été libérés sur votre portefeuille (${tx.ref}).`, `/wallet`);
    return c.json({ ok: true }, 200);
  })
  .post("/:id/cancel", requireAuth, async (c) => {
    const u = c.get("user")!;
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, c.req.param("id")));
    if (!tx) return c.json({ message: "Transaction introuvable" }, 404);
    if (tx.buyerId !== u.id && tx.sellerId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    if (!canTransition(tx.status, "cancelled")) return c.json({ message: "Annulation impossible à ce stade" }, 400);
    // refund locked funds if any
    if (tx.status === "funds_locked") {
      const sellerW = await ensureWallet(tx.sellerId);
      await db.update(wallets).set({ locked: Math.max(0, sellerW.locked - tx.amount), available: sellerW.available + tx.amount, updatedAt: new Date() }).where(eq(wallets.userId, tx.sellerId));
      await db.insert(walletTx).values({ id: id(), userId: tx.sellerId, type: "refund", amount: tx.amount, currency: tx.sellCurrency, transactionId: tx.id, note: "Remboursement annulation" });
    }
    await db.update(transactions).set({ status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() }).where(eq(transactions.id, tx.id));
    await audit(u.id, "tx.cancel", "transaction", tx.id);
    const other = tx.buyerId === u.id ? tx.sellerId : tx.buyerId;
    await notify(other, "transaction", "Transaction annulée", `La transaction ${tx.ref} a été annulée.`, `/transactions/${tx.id}`);
    return c.json({ ok: true }, 200);
  });
