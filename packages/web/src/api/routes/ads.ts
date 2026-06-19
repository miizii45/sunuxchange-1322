import { Hono } from "hono";
import { and, desc, eq, gte, lte, like, or, sql } from "drizzle-orm";
import { db } from "../database";
import { ads, favorites, user } from "../database/schema";
import { authMiddleware, requireAuth, requireKyc } from "../middleware/auth";
import { audit, id } from "../lib/utils";

type Vars = { Variables: { user: { id: string; kycStatus?: string | null } | null } };

export const adsRoutes = new Hono<Vars>()
  // Public listing with filters
  .get("/", authMiddleware, async (c) => {
    const q = c.req.query();
    const conds = [eq(ads.status, "active")];
    if (q.type) conds.push(eq(ads.type, q.type));
    if (q.sell) conds.push(eq(ads.sellCurrency, q.sell));
    if (q.buy) conds.push(eq(ads.buyCurrency, q.buy));
    if (q.country) conds.push(eq(ads.country, q.country));
    if (q.minAmount) conds.push(gte(ads.amount, Number(q.minAmount)));
    if (q.maxAmount) conds.push(lte(ads.amount, Number(q.maxAmount)));
    if (q.search) conds.push(or(like(ads.description, `%${q.search}%`), like(ads.city, `%${q.search}%`))!);

    const sortMap: Record<string, any> = {
      recent: desc(ads.createdAt),
      rate_asc: ads.rate,
      rate_desc: desc(ads.rate),
      amount_desc: desc(ads.amount),
    };
    const order = sortMap[q.sort ?? "recent"] ?? desc(ads.createdAt);

    const rows = await db
      .select({
        ad: ads,
        sellerName: user.name,
        sellerKyc: user.kycStatus,
      })
      .from(ads)
      .leftJoin(user, eq(ads.userId, user.id))
      .where(and(...conds))
      .orderBy(order)
      .limit(100);

    const me = c.get("user");
    let favIds: string[] = [];
    if (me) {
      const favs = await db.select().from(favorites).where(eq(favorites.userId, me.id));
      favIds = favs.map((f) => f.adId);
    }
    return c.json({ ads: rows.map((r) => ({ ...r.ad, sellerName: r.sellerName, sellerKyc: r.sellerKyc, favorited: favIds.includes(r.ad.id) })) }, 200);
  })
  .get("/mine", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db.select().from(ads).where(eq(ads.userId, u.id)).orderBy(desc(ads.createdAt));
    return c.json({ ads: rows }, 200);
  })
  .get("/favorites", requireAuth, async (c) => {
    const u = c.get("user")!;
    const rows = await db
      .select({ ad: ads })
      .from(favorites)
      .innerJoin(ads, eq(favorites.adId, ads.id))
      .where(eq(favorites.userId, u.id));
    return c.json({ ads: rows.map((r) => ({ ...r.ad, favorited: true })) }, 200);
  })
  .get("/:id", authMiddleware, async (c) => {
    const adId = c.req.param("id");
    const [row] = await db
      .select({ ad: ads, sellerName: user.name, sellerKyc: user.kycStatus, sellerId: user.id })
      .from(ads)
      .leftJoin(user, eq(ads.userId, user.id))
      .where(eq(ads.id, adId));
    if (!row) return c.json({ message: "Annonce introuvable" }, 404);
    return c.json({ ad: { ...row.ad, sellerName: row.sellerName, sellerKyc: row.sellerKyc } }, 200);
  })
  // Create (KYC required)
  .post("/", requireAuth, requireKyc, async (c) => {
    const u = c.get("user")!;
    const b = await c.req.json();
    const [row] = await db.insert(ads).values({
      id: id(), userId: u.id, type: b.type ?? "sell",
      sellCurrency: b.sellCurrency, buyCurrency: b.buyCurrency,
      rate: Number(b.rate), amount: Number(b.amount),
      minLimit: b.minLimit ? Number(b.minLimit) : null,
      maxLimit: b.maxLimit ? Number(b.maxLimit) : null,
      description: b.description, paymentMethods: JSON.stringify(b.paymentMethods ?? []),
      country: b.country, city: b.city, status: "active",
      expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
    }).returning();
    await audit(u.id, "ad.create", "ad", row.id);
    return c.json({ ad: row }, 201);
  })
  .patch("/:id", requireAuth, async (c) => {
    const u = c.get("user")!;
    const adId = c.req.param("id");
    const [existing] = await db.select().from(ads).where(eq(ads.id, adId));
    if (!existing || existing.userId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    const b = await c.req.json();
    await db.update(ads).set({ ...b, updatedAt: new Date() }).where(eq(ads.id, adId));
    const [row] = await db.select().from(ads).where(eq(ads.id, adId));
    return c.json({ ad: row }, 200);
  })
  .delete("/:id", requireAuth, async (c) => {
    const u = c.get("user")!;
    const adId = c.req.param("id");
    const [existing] = await db.select().from(ads).where(eq(ads.id, adId));
    if (!existing || existing.userId !== u.id) return c.json({ message: "Non autorisé" }, 403);
    await db.delete(ads).where(eq(ads.id, adId));
    return c.json({ ok: true }, 200);
  })
  // Toggle favorite
  .post("/:id/favorite", requireAuth, async (c) => {
    const u = c.get("user")!;
    const adId = c.req.param("id");
    const existing = await db.select().from(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.adId, adId)));
    if (existing.length) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      return c.json({ favorited: false }, 200);
    }
    await db.insert(favorites).values({ id: id(), userId: u.id, adId });
    return c.json({ favorited: true }, 200);
  });
