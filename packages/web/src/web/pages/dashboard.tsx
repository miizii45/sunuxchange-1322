import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Wallet, ArrowLeftRight, Megaphone, ShieldAlert, BadgeCheck, ArrowUpRight,
  TrendingUp, Clock, CheckCircle2, Plus,
} from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Spinner, Empty, Button, Badge } from "../components/ui";
import { api } from "../lib/api";
import { authClient } from "../lib/auth";
import { money, dateTimeFr, TX_STATUS, KYC_STATUS } from "../lib/format";

function Stat({ icon: Icon, label, value, hint, to }: { icon: any; label: string; value: string; hint?: string; to?: string }) {
  const inner = (
    <Card className="p-5 transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-deep"><Icon className="size-5" /></div>
        {to && <ArrowUpRight className="size-4 text-muted-foreground" />}
      </div>
      <p className="mt-4 text-2xl font-extrabold tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

export default function Dashboard() {
  const { data: session } = authClient.useSession();
  const user = session?.user as { name?: string; kycStatus?: string } | undefined;
  const summary = useQuery({
    queryKey: ["summary"],
    queryFn: async () => (await api.dashboard.summary.$get()).json(),
    refetchInterval: 15000,
  });
  const wallet = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => (await api.wallet.$get()).json(),
  });

  const d = summary.data;
  const w = wallet.data?.wallet;
  const kyc = (d?.kycStatus ?? user?.kycStatus ?? "none") as string;

  return (
    <AppLayout title="Tableau de bord">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Bonjour, {user?.name?.split(" ")[0] ?? "👋"}</h2>
            <p className="text-sm text-muted-foreground">Voici un aperçu de votre activité.</p>
          </div>
          <Link to="/app/annonces/nouvelle"><Button><Plus className="size-4" /> Publier une annonce</Button></Link>
        </div>

        {kyc !== "verified" && (
          <Card className="flex flex-wrap items-center gap-4 border-primary/30 bg-primary-soft/50 p-5">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-white"><BadgeCheck className="size-6" /></div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Complétez votre vérification KYC</p>
              <p className="text-sm text-muted-foreground">Indispensable pour publier des annonces et effectuer des transactions.</p>
            </div>
            <StatusBadge map={KYC_STATUS} status={kyc} />
            <Link to="/app/kyc"><Button size="sm">Vérifier mon identité</Button></Link>
          </Card>
        )}

        {summary.isLoading ? (
          <div className="flex justify-center py-16"><Spinner className="size-7" /></div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat icon={Wallet} label="Solde disponible" value={money(w?.available ?? 0, w?.currency)} hint={`Bloqué : ${money(w?.locked ?? 0, w?.currency)}`} to="/app/portefeuille" />
              <Stat icon={ArrowLeftRight} label="Transactions" value={String(d?.transactions.total ?? 0)} hint={`${d?.transactions.completed ?? 0} terminées`} to="/app/transactions" />
              <Stat icon={Megaphone} label="Annonces actives" value={String(d?.ads.active ?? 0)} hint={`${d?.ads.total ?? 0} au total`} to="/app/annonces" />
              <Stat icon={ShieldAlert} label="Litiges ouverts" value={String(d?.disputes ?? 0)} to="/app/litiges" />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-5 lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-bold">Activité récente</h3>
                  <Link to="/app/transactions" className="text-sm font-semibold text-primary hover:underline">Tout voir</Link>
                </div>
                {(d?.recent?.length ?? 0) === 0 ? (
                  <Empty icon={ArrowLeftRight} title="Aucune transaction" hint="Vos transactions apparaîtront ici." />
                ) : (
                  <div className="divide-y divide-border">
                    {d!.recent.map((t: any) => (
                      <Link key={t.id} to={`/app/transactions/${t.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-muted"><ArrowLeftRight className="size-4 text-muted-foreground" /></div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{t.ref}</p>
                          <p className="text-xs text-muted-foreground">{dateTimeFr(t.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold">{money(t.amount, t.sellCurrency)}</p>
                          <StatusBadge map={TX_STATUS} status={t.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="mb-4 font-bold">Vue d'ensemble</h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-deep"><TrendingUp className="size-4" /></div>
                    <div className="flex-1"><p className="text-sm text-muted-foreground">Volume échangé</p><p className="font-bold">{money(d?.transactions.volume ?? 0)}</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><Clock className="size-4" /></div>
                    <div className="flex-1"><p className="text-sm text-muted-foreground">En cours</p><p className="font-bold">{d?.transactions.pending ?? 0}</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-deep"><CheckCircle2 className="size-4" /></div>
                    <div className="flex-1"><p className="text-sm text-muted-foreground">Terminées</p><p className="font-bold">{d?.transactions.completed ?? 0}</p></div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="text-sm text-muted-foreground">Statut KYC</span>
                    <StatusBadge map={KYC_STATUS} status={kyc} />
                  </div>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
