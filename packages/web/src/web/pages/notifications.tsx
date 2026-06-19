import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, MessageSquare, Gavel, ShieldCheck, ArrowLeftRight, Megaphone } from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Card, Button, Spinner, Empty } from "../components/ui";
import { api } from "../lib/api";
import { dateTimeFr } from "../lib/format";
import { cn } from "../lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  message: MessageSquare,
  dispute: Gavel,
  kyc: ShieldCheck,
  transaction: ArrowLeftRight,
  ad: Megaphone,
};

function routeFor(link?: string | null) {
  if (!link) return null;
  if (link.startsWith("/messages/")) return "/app/messages/" + link.split("/messages/")[1];
  if (link.startsWith("/disputes/")) return "/app/litiges/" + link.split("/disputes/")[1];
  if (link === "/kyc") return "/app/kyc";
  if (link.startsWith("/transactions/")) return "/app/transactions/" + link.split("/transactions/")[1];
  return null;
}

export default function NotificationsPage() {
  const qc = useQueryClient();
  const [, nav] = useLocation();
  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.notifications.$get()).json(),
    refetchInterval: 15000,
  });
  const items = (q.data as any)?.notifications ?? [];

  const readAll = useMutation({
    mutationFn: async () => (await api.notifications["read-all"].$post()).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const readOne = useMutation({
    mutationFn: async (id: string) => (await api.notifications[":id"].read.$post({ param: { id } })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <AppLayout title="Notifications">
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
            <CheckCheck className="size-4" /> Tout marquer comme lu
          </Button>
        </div>
        {q.isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : items.length === 0 ? (
          <Empty icon={Bell} title="Aucune notification" hint="Vous serez notifié des messages, transactions et litiges." />
        ) : (
          <div className="space-y-2">
            {items.map((n: any) => {
              const Icon = ICONS[n.type] ?? Bell;
              const dest = routeFor(n.link);
              return (
                <Card
                  key={n.id}
                  className={cn("flex cursor-pointer items-start gap-3 p-4 transition hover:border-primary/40", !n.read && "border-primary/30 bg-primary-soft/40")}
                  onClick={() => { if (!n.read) readOne.mutate(n.id); if (dest) nav(dest); }}
                >
                  <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl", n.read ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary-deep")}>
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{n.title}</p>
                      {!n.read && <span className="size-2 rounded-full bg-primary" />}
                    </div>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{dateTimeFr(n.createdAt)}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
