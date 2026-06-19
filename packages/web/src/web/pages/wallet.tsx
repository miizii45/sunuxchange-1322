import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Wallet as WalletIcon, ArrowDownLeft, ArrowUpRight, Lock, TrendingUp,
  Plus, Minus, X,
} from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Card, Button, Input, Select, Field, Spinner, Empty, Badge } from "../components/ui";
import { api } from "../lib/api";
import { money, dateTimeFr } from "../lib/format";
import { cn } from "../lib/utils";

const TX_LABEL: Record<string, { label: string; in: boolean }> = {
  deposit: { label: "Dépôt", in: true },
  withdrawal: { label: "Retrait", in: false },
  escrow_lock: { label: "Blocage Escrow", in: false },
  escrow_release: { label: "Libération Escrow", in: true },
  commission: { label: "Commission (2%)", in: false },
  refund: { label: "Remboursement", in: true },
};

export default function WalletPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<"deposit" | "withdraw" | null>(null);

  const wallet = useQuery({ queryKey: ["wallet"], queryFn: async () => (await api.wallet.$get()).json() });
  const history = useQuery({ queryKey: ["wallet-tx"], queryFn: async () => (await api.wallet.transactions.$get()).json() });
  const w = wallet.data?.wallet;

  return (
    <AppLayout title="Portefeuille">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="bg-foreground p-6 text-white sm:col-span-1">
            <div className="flex items-center gap-2 text-white/70"><WalletIcon className="size-5" /> Solde disponible</div>
            <p className="mt-2 text-3xl font-extrabold">{wallet.isLoading ? "…" : money(w?.available ?? 0, w?.currency)}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={() => setModal("deposit")}><Plus className="size-4" /> Dépôt</Button>
              <Button size="sm" variant="outline" className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20" onClick={() => setModal("withdraw")}><Minus className="size-4" /> Retrait</Button>
            </div>
          </Card>
          <Card className="p-6"><div className="flex items-center gap-2 text-muted-foreground"><Lock className="size-4" /> Solde bloqué (Escrow)</div><p className="mt-2 text-2xl font-extrabold">{money(w?.locked ?? 0, w?.currency)}</p></Card>
          <Card className="p-6"><div className="flex items-center gap-2 text-muted-foreground"><TrendingUp className="size-4" /> Total gagné</div><p className="mt-2 text-2xl font-extrabold">{money(w?.totalEarned ?? 0, w?.currency)}</p></Card>
        </div>

        <Card className="p-5">
          <h3 className="mb-3 font-bold">Historique</h3>
          {history.isLoading ? <div className="flex justify-center py-12"><Spinner className="size-6" /></div> :
            (history.data?.transactions?.length ?? 0) === 0 ? <Empty icon={WalletIcon} title="Aucun mouvement" hint="Vos dépôts, retraits et transactions apparaîtront ici." /> : (
              <div className="divide-y divide-border">
                {history.data!.transactions.map((t: any) => {
                  const meta = TX_LABEL[t.type] ?? { label: t.type, in: t.amount > 0 };
                  return (
                    <div key={t.id} className="flex items-center gap-3 py-3">
                      <div className={cn("flex size-9 items-center justify-center rounded-lg", meta.in ? "bg-primary-soft text-primary-deep" : "bg-muted text-muted-foreground")}>
                        {meta.in ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{meta.label}</p>
                        <p className="text-xs text-muted-foreground">{dateTimeFr(t.createdAt)}{t.provider ? ` • ${t.provider}` : ""}</p>
                      </div>
                      <p className={cn("text-sm font-bold", t.amount > 0 ? "text-primary-deep" : "text-foreground")}>{t.amount > 0 ? "+" : ""}{money(t.amount, t.currency)}</p>
                    </div>
                  );
                })}
              </div>
            )}
        </Card>
      </div>

      {modal && <MoneyModal kind={modal} onClose={() => setModal(null)} onDone={() => { qc.invalidateQueries({ queryKey: ["wallet"] }); qc.invalidateQueries({ queryKey: ["wallet-tx"] }); setModal(null); }} />}
    </AppLayout>
  );
}

function MoneyModal({ kind, onClose, onDone }: { kind: "deposit" | "withdraw"; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ amount: "", provider: "wave", phone: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      const fn = kind === "deposit" ? api.wallet.deposit : api.wallet.withdraw;
      const r = await fn.$post({ json: { ...f, amount: Number(f.amount) } });
      if (!r.ok) throw new Error((await r.json() as any).message);
      return r.json();
    },
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <Card className="relative w-full max-w-md p-6">
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"><X className="size-5" /></button>
        <h3 className="mb-1 text-lg font-bold">{kind === "deposit" ? "Effectuer un dépôt" : "Effectuer un retrait"}</h3>
        <p className="mb-4 text-sm text-muted-foreground">Mode test (sandbox) — aucun argent réel.</p>
        <form onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }} className="space-y-4">
          <Field label="Montant (XOF)"><Input type="number" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="50000" /></Field>
          <Field label="Fournisseur"><Select value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })}><option value="wave">Wave</option><option value="orange">Orange Money</option><option value="mtn">MTN MoMo</option><option value="free">Free Money</option></Select></Field>
          <Field label="Numéro de téléphone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+221 77 000 00 00" /></Field>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <Button type="submit" loading={m.isPending} className="w-full">{kind === "deposit" ? "Déposer" : "Retirer"}</Button>
        </form>
      </Card>
    </div>
  );
}
