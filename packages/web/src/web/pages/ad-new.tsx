import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, Megaphone } from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Card, Button, Input, Select, Textarea, Field } from "../components/ui";
import { api } from "../lib/api";
import { authClient } from "../lib/auth";
import { CURRENCIES, COUNTRIES, PAYMENT_METHODS } from "../lib/format";
import { cn } from "../lib/utils";

export default function AdNew() {
  const [, nav] = useLocation();
  const { data: session } = authClient.useSession();
  const verified = (session?.user as any)?.kycStatus === "verified";
  const [f, setF] = useState({
    type: "sell", sellCurrency: "XOF", buyCurrency: "EUR", rate: "", amount: "",
    minLimit: "", maxLimit: "", country: "SN", city: "", description: "",
  });
  const [methods, setMethods] = useState<string[]>(["Wave", "Orange Money"]);
  const [err, setErr] = useState("");

  const m = useMutation({
    mutationFn: async () => {
      const res = await api.ads.$post({ json: { ...f, paymentMethods: methods } as any });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: (d: any) => nav(`/app/annonces/${d.ad.id}`),
    onError: (e: Error) => setErr(e.message),
  });

  function toggle(p: string) { setMethods((m) => m.includes(p) ? m.filter((x) => x !== p) : [...m, p]); }

  if (!verified) return (
    <AppLayout title="Publier une annonce">
      <Card className="mx-auto max-w-md p-8 text-center">
        <Megaphone className="mx-auto size-10 text-muted-foreground" />
        <h3 className="mt-3 font-bold">Vérification requise</h3>
        <p className="mt-1 text-sm text-muted-foreground">Vous devez être vérifié (KYC) pour publier une annonce.</p>
        <Link to="/app/kyc"><Button className="mt-4">Vérifier mon identité</Button></Link>
      </Card>
    </AppLayout>
  );

  return (
    <AppLayout title="Publier une annonce">
      <div className="mx-auto max-w-2xl space-y-5">
        <Link to="/app/annonces" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Retour</Link>
        <Card className="p-6">
          <form onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }} className="space-y-4">
            <Field label="Type d'annonce">
              <div className="grid grid-cols-2 gap-3">
                {[["sell", "Je vends"], ["buy", "J'achète"]].map(([v, l]) => (
                  <button type="button" key={v} onClick={() => setF({ ...f, type: v })}
                    className={cn("rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-colors", f.type === v ? "border-primary bg-primary-soft text-primary-deep" : "border-border")}>{l}</button>
                ))}
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Devise vendue"><Select value={f.sellCurrency} onChange={(e) => setF({ ...f, sellCurrency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Devise recherchée"><Select value={f.buyCurrency} onChange={(e) => setF({ ...f, buyCurrency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Taux (1 ${f.sellCurrency} = ? ${f.buyCurrency})`}><Input type="number" step="any" required value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} placeholder="0.0015" /></Field>
              <Field label={`Montant (${f.sellCurrency})`}><Input type="number" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="500000" /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Limite min (optionnel)"><Input type="number" value={f.minLimit} onChange={(e) => setF({ ...f, minLimit: e.target.value })} /></Field>
              <Field label="Limite max (optionnel)"><Input type="number" value={f.maxLimit} onChange={(e) => setF({ ...f, maxLimit: e.target.value })} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Pays"><Select value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></Field>
              <Field label="Ville"><Input required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
            </div>
            <Field label="Moyens de paiement acceptés">
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((p) => (
                  <button type="button" key={p} onClick={() => toggle(p)}
                    className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", methods.includes(p) ? "border-primary bg-primary-soft text-primary-deep" : "border-border text-muted-foreground")}>{p}</button>
                ))}
              </div>
            </Field>
            <Field label="Description"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Conditions, disponibilité, instructions..." /></Field>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <Button type="submit" loading={m.isPending} className="w-full">Publier l'annonce</Button>
          </form>
        </Card>
      </div>
    </AppLayout>
  );
}
