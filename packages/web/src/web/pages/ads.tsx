import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Heart, Search, SlidersHorizontal, ArrowRight, MapPin, BadgeCheck, Plus } from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Card, Button, Input, Select, Spinner, Empty, Badge } from "../components/ui";
import { api } from "../lib/api";
import { CURRENCIES, COUNTRIES, money, countryName } from "../lib/format";
import { cn } from "../lib/utils";

export default function Ads() {
  const qc = useQueryClient();
  const [q, setQ] = useState({ search: "", type: "", sell: "", buy: "", country: "", sort: "recent" });
  const [showFilters, setShowFilters] = useState(false);

  const query = useQuery({
    queryKey: ["ads", q],
    queryFn: async () => {
      const params: Record<string, string> = {};
      Object.entries(q).forEach(([k, v]) => { if (v) params[k] = v; });
      return (await api.ads.$get({ query: params })).json();
    },
  });

  const fav = useMutation({
    mutationFn: async (adId: string) => (await api.ads[":id"].favorite.$post({ param: { id: adId } })).json(),
    onMutate: async (adId) => {
      await qc.cancelQueries({ queryKey: ["ads", q] });
      const prev = qc.getQueryData(["ads", q]);
      qc.setQueryData(["ads", q], (old: any) => ({ ads: old?.ads?.map((a: any) => a.id === adId ? { ...a, favorited: !a.favorited } : a) }));
      return { prev };
    },
    onError: (_e, _id, ctx) => qc.setQueryData(["ads", q], ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ["ads"] }),
  });

  const ads = query.data?.ads ?? [];

  return (
    <AppLayout title="Annonces">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q.search} onChange={(e) => setQ({ ...q, search: e.target.value })} placeholder="Rechercher (ville, description...)" className="pl-9" />
          </div>
          <Button variant="outline" onClick={() => setShowFilters((s) => !s)}><SlidersHorizontal className="size-4" /> Filtres</Button>
          <Link to="/app/annonces/nouvelle"><Button><Plus className="size-4" /> Publier</Button></Link>
        </div>

        {showFilters && (
          <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <Select value={q.type} onChange={(e) => setQ({ ...q, type: e.target.value })}><option value="">Type</option><option value="sell">Vente</option><option value="buy">Achat</option></Select>
            <Select value={q.sell} onChange={(e) => setQ({ ...q, sell: e.target.value })}><option value="">Devise vendue</option>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
            <Select value={q.buy} onChange={(e) => setQ({ ...q, buy: e.target.value })}><option value="">Devise recherchée</option>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
            <Select value={q.country} onChange={(e) => setQ({ ...q, country: e.target.value })}><option value="">Pays</option>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
            <Select value={q.sort} onChange={(e) => setQ({ ...q, sort: e.target.value })}><option value="recent">Plus récentes</option><option value="rate_asc">Taux croissant</option><option value="rate_desc">Taux décroissant</option><option value="amount_desc">Montant élevé</option></Select>
          </Card>
        )}

        {query.isLoading ? (
          <div className="flex justify-center py-16"><Spinner className="size-7" /></div>
        ) : ads.length === 0 ? (
          <Empty icon={Megaphone} title="Aucune annonce" hint="Aucune annonce ne correspond. Soyez le premier à publier." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ads.map((a: any) => <AdCard key={a.id} ad={a} onFav={() => fav.mutate(a.id)} />)}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

export function AdCard({ ad, onFav }: { ad: any; onFav?: () => void }) {
  return (
    <Card className="flex flex-col p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <Badge tone={ad.type === "sell" ? "info" : "success"}>{ad.type === "sell" ? "Vend" : "Achète"} {ad.sellCurrency}</Badge>
        {onFav && (
          <button onClick={onFav} className="text-muted-foreground hover:text-primary">
            <Heart className={cn("size-5", ad.favorited && "fill-primary text-primary")} />
          </button>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-extrabold tracking-tight">{money(ad.amount, ad.sellCurrency)}</span>
      </div>
      <p className="text-sm text-muted-foreground">Taux : 1 {ad.sellCurrency} = {ad.rate} {ad.buyCurrency}</p>
      {ad.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{ad.description}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {JSON.parse(ad.paymentMethods || "[]").slice(0, 3).map((p: string) => <span key={p} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{p}</span>)}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm">
          <div className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-deep">{ad.sellerName?.[0]?.toUpperCase() ?? "U"}</div>
          <span className="font-medium">{ad.sellerName ?? "Utilisateur"}</span>
          {ad.sellerKyc === "verified" && <BadgeCheck className="size-4 text-primary" />}
        </div>
        <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" /> {countryName(ad.country)}</span>
      </div>
      <Link to={`/app/annonces/${ad.id}`} className="mt-3"><Button variant="soft" className="w-full">Voir l'annonce <ArrowRight className="size-4" /></Button></Link>
    </Card>
  );
}
