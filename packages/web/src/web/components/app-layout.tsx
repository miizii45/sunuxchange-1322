import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  LayoutDashboard, Megaphone, ArrowLeftRight, Wallet, MessagesSquare,
  ShieldAlert, BadgeCheck, Bell, Settings, LogOut, Menu, X, ShieldCheck, Plus,
} from "lucide-react";
import { authClient, clearToken } from "../lib/auth";
import { api } from "../lib/api";
import { cn } from "../lib/utils";
import { Badge } from "./ui";

const nav = [
  { to: "/app", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { to: "/app/annonces", label: "Annonces", icon: Megaphone },
  { to: "/app/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/app/portefeuille", label: "Portefeuille", icon: Wallet },
  { to: "/app/messages", label: "Messagerie", icon: MessagesSquare, badge: "messages" },
  { to: "/app/litiges", label: "Litiges", icon: ShieldAlert },
  { to: "/app/kyc", label: "Vérification KYC", icon: BadgeCheck },
];

export function AppLayout({ children, title }: { children: React.ReactNode; title?: string }) {
  const [open, setOpen] = useState(false);
  const [loc] = useLocation();
  const { data: session } = authClient.useSession();
  const user = session?.user as { name?: string; role?: string; kycStatus?: string } | undefined;

  const summary = useQuery({
    queryKey: ["summary"],
    queryFn: async () => (await api.dashboard.summary.$get()).json(),
    refetchInterval: 20000,
  });

  async function logout() {
    await authClient.signOut();
    clearToken();
    window.location.href = "/";
  }

  const isActive = (to: string, exact?: boolean) => (exact ? loc === to : loc.startsWith(to));

  const Sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/app" className="flex items-center gap-2 px-5 py-5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-white"><ShieldCheck className="size-5" /></div>
        <span className="text-lg font-extrabold tracking-tight">Sunu<span className="text-primary">Xchange</span></span>
      </Link>
      <nav className="flex-1 space-y-1 px-3">
        {nav.map((n) => {
          const unread = n.badge === "messages" ? summary.data?.unreadMessages ?? 0 : 0;
          return (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)}
              className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive(n.to, n.exact) ? "bg-primary-soft text-primary-deep" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              <n.icon className="size-[18px]" />
              <span className="flex-1">{n.label}</span>
              {unread > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">{unread}</span>}
            </Link>
          );
        })}
        {user?.role === "admin" && (
          <Link to="/admin" onClick={() => setOpen(false)}
            className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              isActive("/admin") ? "bg-primary-soft text-primary-deep" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <Settings className="size-[18px]" /><span>Administration</span>
          </Link>
        )}
      </nav>
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-xl px-3 py-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-deep">
            {user?.name?.[0]?.toUpperCase() ?? "U"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.kycStatus === "verified" ? "Compte vérifié" : "Non vérifié"}</p>
          </div>
          <button onClick={logout} className="text-muted-foreground hover:text-destructive"><LogOut className="size-[18px]" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-white lg:block">{Sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-white"><button className="absolute right-3 top-4 text-muted-foreground" onClick={() => setOpen(false)}><X className="size-5" /></button>{Sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-white/80 px-4 backdrop-blur md:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)}><Menu className="size-6" /></button>
          <h1 className="text-lg font-bold tracking-tight">{title}</h1>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/app/annonces/nouvelle" className="hidden items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-deep sm:flex">
              <Plus className="size-4" /> Publier
            </Link>
            <Link to="/app/notifications" className="relative flex size-10 items-center justify-center rounded-xl hover:bg-muted">
              <Bell className="size-5" />
              {(summary.data?.unreadNotifications ?? 0) > 0 && (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-destructive" />
              )}
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

export function StatusBadge({ map, status }: { map: Record<string, { label: string; tone: string }>; status: string }) {
  const s = map[status] ?? { label: status, tone: "muted" };
  return <Badge tone={s.tone as never}>{s.label}</Badge>;
}
