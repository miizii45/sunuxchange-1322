import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, ShieldCheck, Lock, CheckCircle2, Send, XCircle, AlertTriangle,
  Wallet, MessageSquare,
} from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Button, Select, Field, Spinner, Badge } from "../components/ui";
import { api } from "../lib/api";
import { authClient } from "../lib/auth";
import { money, dateTimeFr, TX_STATUS } from "../lib/format";
import { cn } from "../lib/utils";

const FLOW = ["created", "funds_locked", "payment_confirmed", "completed"];
const STEP_LABEL: Record<string, string> = {
  created: "Transaction créée",
  funds_locked: "Fonds bloqués (Escrow)",
  payment_confirmed: "Paiement confirmé",
  completed: "Fonds libérés",
};

export default function TransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const [, nav] = useLocation();
  const qc = useQueryClient();
  const { data: session } = authClient.useSession();
  const meId = (session?.user as any)?.id;
  const [provider, setProvider] = useState("wave");
  const [err, setErr] = useState("");

  const query = useQuery({ queryKey: ["tx", id], queryFn: async () => (await api.transactions[":id"].$get({ param: { id } })).json(), refetchInterval: 8000 });
  const tx = (query.data as any)?.transaction;

  function act(fn: () => Promise<Response>) {
    return useMutation({
      mutationFn: async () => { const r = await fn(); if (!r.ok) throw new Error((await r.json() as any).message); return r.json(); },
      onSuccess: () => qc.invalidateQueries({ queryKey: ["tx", id] }),
      onError: (e: Error) => setErr(e.message),
    });
  }
  const fund = useMutation({
    mutationFn: async () => { const r = await api.transactions[":id"].fund.$post({ param: { id }, json: { provider } }); if (!r.ok) throw new Error((await r.json() as any).message); return r.json(); },
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["tx", id] }); qc.invalidateQueries({ queryKey: ["wallet"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const markPaid = act(() => api.transactions[":id"]["mark-paid"].$post({ param: { id } }));
  const release = act(() => api.transactions[":id"].release.$post({ param: { id } }));
  const cancel = act(() => api.transactions[":id"].cancel.$post({ param: { id } }));

  if (query.isLoading) return <AppLayout title="Transaction"><div className="flex justify-center py-20"><Spinner className="size-7" /></div></AppLayout>;
  if (!tx) return <AppLayout title="Transaction"><p className="text-muted-foreground">Introuvable.</p></AppLayout>;

  const isSeller = meId === tx.sellerId;
  const isBuyer = meId === tx.buyerId;
  const stepIdx = FLOW.indexOf(tx.status === "released" ? "completed" : tx.status);
  const total = tx.amount + tx.commission;

  return (
    <AppLayout title={`Transaction ${tx.ref}`}>
      <div className="mx-auto max-w-3xl space-y-5">
        <Link to="/app/transactions" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Retour</Link>

        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">{tx.ref}</p>
              <h2 className="text-3xl font-extrabold tracking-tight">{money(tx.amount, tx.sellCurrency)}</h2>
              <p className="text-sm text-muted-foreground">Taux {tx.rate} • Commission {money(tx.commission, tx.sellCurrency)} (2%)</p>
            </div>
            <StatusBadge map={TX_STATUS} status={tx.status} />
          </div>
          <div className="mt-4 flex items-center gap-4 border-t border-border pt-4 text-sm">
            <div><p className="text-muted-foreground">Vendeur</p><p className="font-semibold">{tx.sellerName} {isSeller && "(vous)"}</p></div>
            <div><p className="text-muted-foreground">Acheteur</p><p className="font-semibold">{tx.buyerName} {isBuyer && "(vous)"}</p></div>
            <Link to={`/app/messages`} className="ml-auto"><Button variant="outline" size="sm"><MessageSquare className="size-4" /> Messagerie</Button></Link>
          </div>
        </Card>

        {/* Stepper */}
        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary-deep"><ShieldCheck className="size-4" /> Processus Escrow sécurisé</div>
          <div className="space-y-0">
            {FLOW.map((s, i) => {
              const active = i <= stepIdx && tx.status !== "cancelled" && tx.status !== "dispute";
              return (
                <div key={s} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className={cn("flex size-8 items-center justify-center rounded-full border-2", active ? "border-primary bg-primary text-white" : "border-border text-muted-foreground")}>
                      {active ? <CheckCircle2 className="size-4" /> : <span className="text-xs">{i + 1}</span>}
                    </div>
                    {i < FLOW.length - 1 && <div className={cn("h-8 w-0.5", i < stepIdx ? "bg-primary" : "bg-border")} />}
                  </div>
                  <div className="pb-6"><p className={cn("text-sm font-semibold", active ? "text-foreground" : "text-muted-foreground")}>{STEP_LABEL[s]}</p></div>
                </div>
              );
            })}
          </div>
          {tx.status === "dispute" && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600"><AlertTriangle className="mr-1 inline size-4" /> Cette transaction est en litige.</div>}
          {tx.status === "cancelled" && <div className="rounded-xl bg-muted p-3 text-sm text-muted-foreground"><XCircle className="mr-1 inline size-4" /> Transaction annulée.</div>}
        </Card>

        {/* Actions */}
        <Card className="p-6">
          <h3 className="mb-3 font-bold">Actions</h3>
          {err && <p className="mb-3 rounded-lg bg-red-50 p-2.5 text-sm text-destructive">{err}</p>}

          {tx.status === "created" && isSeller && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Déposez {money(total, tx.sellCurrency)} (montant + commission) pour bloquer les fonds en Escrow.</p>
              <div className="flex flex-wrap gap-3">
                <Field label="Fournisseur"><Select value={provider} onChange={(e) => setProvider(e.target.value)}><option value="wave">Wave</option><option value="orange">Orange Money</option><option value="mtn">MTN MoMo</option><option value="free">Free Money</option></Select></Field>
              </div>
              <Button onClick={() => fund.mutate()} loading={fund.isPending}><Lock className="size-4" /> Bloquer les fonds</Button>
            </div>
          )}
          {tx.status === "created" && isBuyer && <p className="text-sm text-muted-foreground">En attente du dépôt des fonds par le vendeur.</p>}

          {tx.status === "funds_locked" && isBuyer && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Les fonds sont sécurisés. Effectuez votre paiement au vendeur via le moyen convenu, puis confirmez.</p>
              <Button onClick={() => markPaid.mutate()} loading={markPaid.isPending}><Send className="size-4" /> J'ai payé le vendeur</Button>
            </div>
          )}
          {tx.status === "funds_locked" && isSeller && <p className="text-sm text-muted-foreground">Fonds bloqués. En attente du paiement de l'acheteur.</p>}

          {tx.status === "payment_confirmed" && isSeller && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">L'acheteur déclare avoir payé. Confirmez la réception pour libérer les fonds.</p>
              <Button onClick={() => release.mutate()} loading={release.isPending}><CheckCircle2 className="size-4" /> Confirmer et libérer les fonds</Button>
            </div>
          )}
          {tx.status === "payment_confirmed" && isBuyer && <p className="text-sm text-muted-foreground">En attente de confirmation du vendeur.</p>}

          {(tx.status === "completed" || tx.status === "released") && (
            <div className="flex items-center gap-2 text-primary-deep"><CheckCircle2 className="size-5" /> Transaction terminée. <Link to="/app/portefeuille" className="font-semibold underline">Voir le portefeuille</Link></div>
          )}

          {/* secondary actions */}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {["created", "awaiting_payment", "funds_locked"].includes(tx.status) && (
              <Button variant="outline" size="sm" onClick={() => cancel.mutate()} loading={cancel.isPending}><XCircle className="size-4" /> Annuler</Button>
            )}
            {["funds_locked", "payment_confirmed"].includes(tx.status) && (
              <Link to={`/app/litiges/nouveau/${tx.id}`}><Button variant="outline" size="sm"><AlertTriangle className="size-4" /> Ouvrir un litige</Button></Link>
            )}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
