import { Redirect } from "wouter";
import { authClient } from "../lib/auth";
import { Spinner } from "./ui";

export function ProtectedRoute({ children, admin }: { children: React.ReactNode; admin?: boolean }) {
  const { data: session, isPending } = authClient.useSession();

  if (isPending)
    return <div className="flex min-h-screen items-center justify-center"><Spinner className="size-7" /></div>;
  if (!session) return <Redirect to="/connexion" />;
  if (admin && (session.user as { role?: string }).role !== "admin") return <Redirect to="/app" />;

  return <>{children}</>;
}
