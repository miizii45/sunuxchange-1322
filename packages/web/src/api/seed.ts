/* Seed demo data for SunuXchange. Run while dev server is up: bun run src/api/seed.ts */
import { db } from "./database";
import { user, wallets, ads, kyc, transactions, conversations, messages } from "./database/schema";
import { eq } from "drizzle-orm";

const BASE = process.env.SEED_BASE || "http://localhost:4200";
const PWD = "Password123!";

function rid(p = "id") { return p + "_" + Math.random().toString(36).slice(2, 11); }
function ref(p: string) { return p + "-" + Math.random().toString(36).slice(2, 8).toUpperCase(); }

async function signup(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: PWD }),
  });
  const data = await res.json();
  if (!data.user) {
    // already exists -> fetch from DB
    const [u] = await db.select().from(user).where(eq(user.email, email));
    if (u) return u.id;
    throw new Error("signup failed for " + email + ": " + JSON.stringify(data));
  }
  return data.user.id as string;
}

async function main() {
  console.log("Seeding…");

  const adminId = await signup("Admin SunuXchange", "admin@sunuxchange.com");
  const amaId = await signup("Aminata Diallo", "aminata@demo.com");
  const mamId = await signup("Mamadou Bâ", "mamadou@demo.com");
  const fatId = await signup("Fatou Ndiaye", "fatou@demo.com");

  // roles / profile / kyc status
  await db.update(user).set({ role: "admin", kycStatus: "verified", country: "SN", phone: "+221770000000" }).where(eq(user.id, adminId));
  await db.update(user).set({ kycStatus: "verified", country: "SN", phone: "+221771112233" }).where(eq(user.id, amaId));
  await db.update(user).set({ kycStatus: "verified", country: "CI", phone: "+225070001122" }).where(eq(user.id, mamId));
  await db.update(user).set({ kycStatus: "review", country: "CM", phone: "+237690112233" }).where(eq(user.id, fatId));

  // wallets
  const W = (uid: string, available: number, locked = 0, earned = 0, currency = "XOF") =>
    db.insert(wallets).values({ id: rid("w"), userId: uid, currency, available, locked, totalEarned: earned }).onConflictDoNothing();
  await W(amaId, 1250000, 0, 340000);
  await W(mamId, 780000, 200000, 120000);
  await W(fatId, 50000);
  await W(adminId, 0);

  // KYC record for the pending user (so admin has something to review)
  await db.insert(kyc).values({
    id: rid("kyc"), userId: fatId, fullName: "Fatou Ndiaye", docType: "cni",
    country: "CM", city: "Douala", phone: "+237690112233", email: "fatou@demo.com",
    status: "review", step: 4, submittedAt: new Date(),
  } as any);

  // ads
  const mkAd = (uid: string, type: string, sc: string, bc: string, rate: number, amount: number, methods: string[], country: string, city: string, desc: string) =>
    db.insert(ads).values({
      id: rid("ad"), userId: uid, type, sellCurrency: sc, buyCurrency: bc, rate, amount,
      minLimit: Math.round(amount * 0.1), maxLimit: amount, description: desc,
      paymentMethods: JSON.stringify(methods), country, city, status: "active",
    });
  await mkAd(amaId, "sell", "XOF", "EUR", 0.00152, 500000, ["Wave", "Orange Money"], "SN", "Dakar", "Échange rapide et fiable, disponible en journée.");
  await mkAd(mamId, "sell", "XOF", "USD", 0.00165, 1000000, ["Wave", "MTN MoMo"], "CI", "Abidjan", "Gros volumes acceptés, taux négociable.");
  await mkAd(amaId, "buy", "EUR", "XOF", 655, 300000, ["Virement bancaire", "Wave"], "SN", "Dakar", "J'achète vos euros au meilleur taux.");
  await mkAd(mamId, "sell", "XAF", "XOF", 1, 750000, ["Orange Money", "Free Money"], "CI", "Abidjan", "Conversion XAF vers XOF instantanée.");

  // a sample completed transaction between ama (seller) and mam (buyer)
  const txId = rid("tx");
  await db.insert(transactions).values({
    id: txId, ref: ref("TXN"), adId: null, sellerId: amaId, buyerId: mamId,
    sellCurrency: "XOF", buyCurrency: "EUR", rate: 0.00152, amount: 300000, commission: 6000,
    paymentMethod: "Wave", status: "completed", paymentProvider: "wave",
    fundsLockedAt: new Date(Date.now() - 86400000), paymentConfirmedAt: new Date(Date.now() - 80000000), releasedAt: new Date(Date.now() - 79000000),
  } as any);

  // a conversation + messages
  const convId = rid("conv");
  await db.insert(conversations).values({ id: convId, userA: amaId, userB: mamId, adId: null, lastMessageAt: new Date() } as any);
  await db.insert(messages).values([
    { id: rid("m"), conversationId: convId, senderId: mamId, body: "Bonjour, votre annonce est-elle toujours disponible ?", createdAt: new Date(Date.now() - 7200000) },
    { id: rid("m"), conversationId: convId, senderId: amaId, body: "Oui ! Vous voulez échanger combien ?", createdAt: new Date(Date.now() - 7000000) },
    { id: rid("m"), conversationId: convId, senderId: mamId, body: "300 000 XOF vers EUR. Je paie par Wave.", createdAt: new Date(Date.now() - 6800000) },
  ] as any);

  console.log("\n✅ Seed terminé.\nComptes de démo (mot de passe: " + PWD + "):");
  console.log("  • admin@sunuxchange.com  (ADMIN)");
  console.log("  • aminata@demo.com       (vérifié, annonces)");
  console.log("  • mamadou@demo.com       (vérifié, annonces)");
  console.log("  • fatou@demo.com         (KYC en attente)");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
