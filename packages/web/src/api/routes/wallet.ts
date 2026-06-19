import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { db } from "../database";
import { wallets, walletTx, paymentIntents } from "../database/schema";
import { requireAuth } from "../middleware/auth";
import { audit, ensureWallet, id, notify } from "../lib/utils";
import { initiate, payout, PROVIDERS, type Provider } from "../lib/payments";

type Vars = { Variables: { user: { id: string } | null } };

export const walletRoutes = new Hono<Vars>()
  .get("/", requireAuth, async (c) => {
    const u = c.get("user")!;
    const w = await ensureWallet(u.id);
    return c.json({ wallet: w }, 200);
  })
  .get("/transactions", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db.select().from(walletTx).where(eq(walletTx.userId, u.id)).orderBy(desc(walletTx.createdAt)).limit(100);
    return c.json({ transactions: rows }, 200);
  })
  .get("/providers", requireAuth, (c) => {
    return c.json({ providers: Object.values(PROVIDERS) }, 200);
  })
  // Deposit (mock provider)
  .post("/deposit", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { amount, provider, phone, currency } = await c.req.json();
    const amt = Number(amount);
    if (!amt || amt <= 0) return c.json({ message: "Montant invalide" }, 400);
    const cur = currency ?? "XOF";
    const pay = await initiate((provider ?? "wave") as Provider, { amount: amt, currency: cur, phone });
    const [intent] = await db.insert(paymentIntents).values({
      id: id(), userId: u.id, provider: provider ?? "wave", kind: "deposit",
      amount: amt, currency: cur, phone, status: pay.status, providerRef: pay.providerRef,
    }).returning();
    if (pay.status === "success") {
      const w = await ensureWallet(u.id);
      const newBal = w.available + amt;
      await db.update(wallets).set({ available: newBal, updatedAt: new Date() }).where(eq(wallets.userId, u.id));
      await db.insert(walletTx).values({ id: id(), userId: u.id, type: "deposit", amount: amt, currency: cur, balanceAfter: newBal, provider, reference: pay.providerRef, status: "completed", note: pay.message });
      await notify(u.id, "system", "Dépôt confirmé", `${amt.toLocaleString("fr-FR")} ${cur} ajoutés à votre portefeuille.`, "/wallet");
    }
    await audit(u.id, "wallet.deposit", "payment_intent", intent.id, { provider, amount: amt, sandbox: pay.sandbox });
    return c.json({ intent, payment: pay }, 200);
  })
  // Withdrawal (mock payout)
  .post("/withdraw", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { amount, provider, phone, currency } = await c.req.json();
    const amt = Number(amount);
    const cur = currency ?? "XOF";
    const w = await ensureWallet(u.id);
    if (!amt || amt <= 0) return c.json({ message: "Montant invalide" }, 400);
    if (amt > w.available) return c.json({ message: "Solde insuffisant" }, 400);
    const pay = await payout((provider ?? "wave") as Provider, { amount: amt, currency: cur, phone });
    const [intent] = await db.insert(paymentIntents).values({
      id: id(), userId: u.id, provider: provider ?? "wave", kind: "withdrawal",
      amount: amt, currency: cur, phone, status: pay.status, providerRef: pay.providerRef,
    }).returning();
    const newBal = w.available - amt;
    await db.update(wallets).set({ available: newBal, updatedAt: new Date() }).where(eq(wallets.userId, u.id));
    await db.insert(walletTx).values({ id: id(), userId: u.id, type: "withdrawal", amount: -amt, currency: cur, balanceAfter: newBal, provider, reference: pay.providerRef, status: "completed", note: pay.message });
    await audit(u.id, "wallet.withdraw", "payment_intent", intent.id, { provider, amount: amt });
    await notify(u.id, "system", "Retrait effectué", `${amt.toLocaleString("fr-FR")} ${cur} envoyés vers ${provider}.`, "/wallet");
    return c.json({ intent, payment: pay }, 200);
  })
  // Webhook stub (providers callback). status: success | failed
  .post("/webhook/:provider", async (c) => {
    const provider = c.req.param("provider");
    const body = await c.req.json().catch(() => ({}));
    await audit(null, "wallet.webhook", "provider", provider, body);
    return c.json({ received: true }, 200);
  });
