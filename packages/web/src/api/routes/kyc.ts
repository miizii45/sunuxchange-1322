import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db } from "../database";
import { kyc, user } from "../database/schema";
import { requireAuth } from "../middleware/auth";
import { audit, id, notify } from "../lib/utils";

type Vars = { Variables: { user: { id: string; email: string; name: string } | null } };

async function getOrCreate(userId: string) {
  const rows = await db.select().from(kyc).where(eq(kyc.userId, userId));
  if (rows.length) return rows[0];
  const [row] = await db.insert(kyc).values({ id: id(), userId, status: "pending", step: 1 }).returning();
  return row;
}

export const kycRoutes = new Hono<Vars>()
  .get("/me", requireAuth, async (c) => {
    const u = c.get("user")!;
    const row = await getOrCreate(u.id);
    return c.json({ kyc: row }, 200);
  })
  // Step 1: personal info
  .post("/info", requireAuth, async (c) => {
    const u = c.get("user")!;
    const b = await c.req.json();
    await getOrCreate(u.id);
    await db.update(kyc).set({
      fullName: b.fullName, birthDate: b.birthDate, address: b.address,
      country: b.country, city: b.city, phone: b.phone, email: b.email ?? u.email,
      step: 2, updatedAt: new Date(),
    }).where(eq(kyc.userId, u.id));
    const [row] = await db.select().from(kyc).where(eq(kyc.userId, u.id));
    return c.json({ kyc: row }, 200);
  })
  // Step 2: verify phone (mock OTP). Any 6-digit code accepted in sandbox; we accept 123456
  .post("/verify-phone", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { code } = await c.req.json();
    if (code !== "123456") return c.json({ message: "Code OTP invalide (essayez 123456 en mode test)" }, 400);
    await db.update(kyc).set({ phoneVerified: true, step: 3, updatedAt: new Date() }).where(eq(kyc.userId, u.id));
    return c.json({ ok: true }, 200);
  })
  // Step 3: verify email (mock)
  .post("/verify-email", requireAuth, async (c) => {
    const u = c.get("user")!;
    const { code } = await c.req.json();
    if (code !== "123456") return c.json({ message: "Code email invalide (essayez 123456 en mode test)" }, 400);
    await db.update(kyc).set({ emailVerified: true, step: 4, updatedAt: new Date() }).where(eq(kyc.userId, u.id));
    return c.json({ ok: true }, 200);
  })
  // Step 4: submit documents -> goes to review
  .post("/documents", requireAuth, async (c) => {
    const u = c.get("user")!;
    const b = await c.req.json();
    await db.update(kyc).set({
      docType: b.docType, docFrontKey: b.docFrontKey, docBackKey: b.docBackKey,
      selfieKey: b.selfieKey, status: "review", submittedAt: new Date(), updatedAt: new Date(),
    }).where(eq(kyc.userId, u.id));
    await db.update(user).set({ kycStatus: "review" }).where(eq(user.id, u.id));
    await audit(u.id, "kyc.submit", "kyc", u.id);
    await notify(u.id, "kyc", "Dossier KYC soumis", "Votre dossier est en cours de révision.");
    const [row] = await db.select().from(kyc).where(eq(kyc.userId, u.id));
    return c.json({ kyc: row }, 200);
  });
