import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Trash2, Plus, Heart } from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Button, Spinner, Empty } from "../components/ui";
import { AdCard } from "./ads";
import { api } from "../lib/api";
import { money, dateFr, AD_STATUS } from "../lib/format";
import { cn } from "../lib/utils";

export default function MyAds() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"mine" | "fav">("mine");

  const mine = useQuery({ queryKey: ["my-ads"], queryFn: async () => (await api.ads.mine.$get()).json(), enabled: tab === "mine" });
  const favs = useQuery({ queryKey: ["fav-ads"], queryFn: async () => (await api.ads.favorites.$get()).json(), enabled: tab === "fav" });

  const del = useMutation({
    mutationFn: async (id: string) => (await api.ads[":id"].$delete({ param: { id } })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-ads"] }),
  });
  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => (await api.ads[":id"].$patch({ param: { id }, json: { status } })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-ads"] }),
  });

  return (
    <AppLayout title="Mes annonces">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex gap-1 rounded-xl bg-muted p-1">
            {[["mine", "Mes annonces"], ["fav", "Favoris"]].map(([v, l]) => (
              <button key={v} onClick={() => setTab(v as any)} className={cn("rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors", tab === v ? "bg-white shadow-sm" : "text-muted-foreground")}>{l}</button>
            ))}
          </div>
          <Link to="/app/annonces/nouvelle"><Button size="sm"><Plus className="size-4" /> Publier</Button></Link>
        </div>

        {tab === "mine" ? (
          mine.isLoading ? <div className="flex justify-center py-16"><Spinner className="size-7" /></div> :
          (mine.data?.ads?.length ?? 0) === 0 ? <Empty icon={Megaphone} title="Aucune annonce" hint="Publiez votre première annonce." /> : (
            <div className="space-y-3">
              {mine.data!.ads.map((a: any) => (
                <Card key={a.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{money(a.amount, a.sellCurrency)}</span>
                      <StatusBadge map={AD_STATUS} status={a.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">{a.type === "sell" ? "Vend" : "Achète"} • Taux {a.rate} {a.buyCurrency} • {dateFr(a.createdAt)}</p>
                  </div>
                  <Link to={`/app/annonces/${a.id}`}><Button variant="outline" size="sm">Voir</Button></Link>
                  {a.status === "active"
                    ? <Button variant="ghost" size="sm" onClick={() => toggleStatus.mutate({ id: a.id, status: "suspended" })}>Suspendre</Button>
                    : a.status === "suspended" && <Button variant="ghost" size="sm" onClick={() => toggleStatus.mutate({ id: a.id, status: "active" })}>Réactiver</Button>}
                  <button onClick={() => del.mutate(a.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
                </Card>
              ))}
            </div>
          )
        ) : (
          favs.isLoading ? <div className="flex justify-center py-16"><Spinner className="size-7" /></div> :
          (favs.data?.ads?.length ?? 0) === 0 ? <Empty icon={Heart} title="Aucun favori" hint="Ajoutez des annonces à vos favoris." /> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{favs.data!.ads.map((a: any) => <AdCard key={a.id} ad={a} />)}</div>
          )
        )}
      </div>
    </AppLayout>
  );
}
