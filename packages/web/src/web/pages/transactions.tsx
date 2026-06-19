import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Spinner, Empty } from "../components/ui";
import { api } from "../lib/api";
import { money, dateTimeFr, TX_STATUS } from "../lib/format";

export default function Transactions() {
  const query = useQuery({ queryKey: ["transactions"], queryFn: async () => (await api.transactions.$get()).json(), refetchInterval: 10000 });
  const txs = query.data?.transactions ?? [];

  return (
    <AppLayout title="Transactions">
      {query.isLoading ? <div className="flex justify-center py-16"><Spinner className="size-7" /></div> :
        txs.length === 0 ? <Empty icon={ArrowLeftRight} title="Aucune transaction" hint="Acceptez une annonce pour démarrer une transaction Escrow." /> : (
          <Card className="divide-y divide-border">
            {txs.map((t: any) => (
              <Link key={t.id} to={`/app/transactions/${t.id}`} className="flex items-center gap-4 p-4 hover:bg-muted/40">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-deep"><ArrowLeftRight className="size-5" /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t.ref}</p>
                  <p className="text-sm text-muted-foreground">{dateTimeFr(t.createdAt)} • Commission {money(t.commission, t.sellCurrency)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{money(t.amount, t.sellCurrency)}</p>
                  <StatusBadge map={TX_STATUS} status={t.status} />
                </div>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </Card>
        )}
    </AppLayout>
  );
}
