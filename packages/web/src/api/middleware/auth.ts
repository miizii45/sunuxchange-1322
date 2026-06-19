import { createMiddleware } from "hono/factory";
import { auth } from "../auth";

type AuthUser = {
  id: string;
  email: string;
  name: string;
  role?: string | null;
  kycStatus?: string | null;
  banned?: boolean | null;
};

export const authMiddleware = createMiddleware<{
  Variables: { user: AuthUser | null; session: unknown };
}>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", (session?.user as AuthUser) ?? null);
  c.set("session", session?.session ?? null);
  return next();
});

export const requireAuth = createMiddleware(async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ message: "Non authentifié" }, 401);
  if (user.banned) return c.json({ message: "Compte suspendu" }, 403);
  return next();
});

export const requireAdmin = createMiddleware(async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ message: "Non authentifié" }, 401);
  if (user.role !== "admin") return c.json({ message: "Accès réservé à l'administration" }, 403);
  return next();
});

export const requireKyc = createMiddleware(async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ message: "Non authentifié" }, 401);
  if (user.kycStatus !== "verified")
    return c.json({ message: "Vérification KYC requise" }, 403);
  return next();
});
