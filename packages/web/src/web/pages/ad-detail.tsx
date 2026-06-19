import { useState } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, MapPin, MessageSquare, ShieldCheck, Heart } from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Card, Button, Input, Spinner, Badge } from "../components/ui";
import { api } from "../lib/api";
import { authClient } from "../lib/auth";
import { money, countryName, dateFr } from "../lib/format";

export default function AdDetail() {
  const { id } = useParams<{ id: string }>();
  const [, nav] = useLocation();
  const { data: session } = authClient.useSession();
  const me = session?.user as { id?: string; kycStatus?: string } | undefined;
  const [amount, setAmount] = useState("");
  const [err, setErr] = useState("");

  const query = useQuery({ queryKey: ["ad", id], queryFn: async () => (await api.ads[":id"].$get({ param: { id } })).json() });
  const ad = (query.data as any)?.ad;

  const accept = useMutation({
    mutationFn: async () => {
      const res = await api.transactions.$post({ json: { adId: id, amount: amount ? Number(amount) : undefined } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: (d: any) => nav(`/app/transactions/${d.transaction.id}`),
    onError: (e: Error) => setErr(e.message),
  });

  const contact = useMutation({
    mutationFn: async () => (await api.messages.conversations.$post({ json: { userId: ad.userId, adId: id } })).json(),
    onSuccess: (d: any) => nav(`/app/messages/${d.conversation.id}`),
  });

  if (query.isLoading) return <AppLayout title="Annonce"><div className="flex justify-center py-20"><Spinner className="size-7" /></div></AppLayout>;
  if (!ad) return <AppLayout title="Annonce"><p className="text-muted-foreground">Annonce introuvable.</p></AppLayout>;

  const isOwner = me?.id === ad.userId;
  const methods = JSON.parse(ad.paymentMethods || "[]");

  return (
    <AppLayout title="Détail de l'annonce">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link to="/app/annonces" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Retour aux annonces</Link>

        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Badge tone={ad.type === "sell" ? "info" : "success"}>{ad.type === "sell" ? "Vend" : "Achète"} {ad.sellCurrency}</Badge>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight">{money(ad.amount, ad.sellCurrency)}</h2>
              <p className="text-muted-foreground">Taux : 1 {ad.sellCurrency} = <span className="font-semibold text-foreground">{ad.rate} {ad.buyCurrency}</span></p>
            </div>
            <div className="text-right text-sm">
              <div className="flex items-center justify-end gap-2"><div className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-deep">{ad.sellerName?.[0]?.toUpperCase()}</div><span className="font-semibold">{ad.sellerName}</span>{ad.sellerKyc === "verified" && <BadgeCheck className="size-4 text-primary" />}</div>
              <p className="mt-1 flex items-center justify-end gap-1 text-muted-foreground"><MapPin className="size-3" /> {ad.city}, {countryName(ad.country)}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-3 text-sm">
            <div><p className="text-muted-foreground">Limite min</p><p className="font-semibold">{ad.minLimit ? money(ad.minLimit, ad.sellCurrency) : "—"}</p></div>
            <div><p className="text-muted-foreground">Limite max</p><p className="font-semibold">{ad.maxLimit ? money(ad.maxLimit, ad.sellCurrency) : "—"}</p></div>
            <div><p className="text-muted-foreground">Publiée le</p><p className="font-semibold">{dateFr(ad.createdAt)}</p></div>
          </div>

          {methods.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-sm text-muted-foreground">Moyens de paiement</p>
              <div className="flex flex-wrap gap-1.5">{methods.map((p: string) => <span key={p} className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium">{p}</span>)}</div>
            </div>
          )}
          {ad.description && <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm">{ad.description}</p>}
        </Card>

        {!isOwner && (
          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2 text-sm text-primary-deep"><ShieldCheck className="size-4" /> Transaction sécurisée par Escrow — commission 2%</div>
            {me?.kycStatus !== "verified" ? (
              <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700">Vous devez compléter votre <Link to="/app/kyc" className="font-semibold underline">vérification KYC</Link> pour accepter une annonce.</div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Montant (défaut ${money(ad.amount, ad.sellCurrency)})`} className="min-w-0 flex-1" />
                  <Button onClick={() => { setErr(""); accept.mutate(); }} loading={accept.isPending}>Accepter et démarrer</Button>
                </div>
                {err && <p className="text-sm text-destructive">{err}</p>}
                <Button variant="outline" onClick={() => contact.mutate()} loading={contact.isPending} className="w-full"><MessageSquare className="size-4" /> Contacter le vendeur</Button>
              </div>
            )}
          </Card>
        )}
        {isOwner && <Card className="p-5 text-center text-sm text-muted-foreground">Ceci est votre annonce. Gérez-la depuis <Link to="/app/annonces/mes-annonces" className="font-semibold text-primary">Mes annonces</Link>.</Card>}
      </div>
    </AppLayout>
  );
}
