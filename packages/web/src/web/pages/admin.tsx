import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Users, ShieldCheck, Megaphone, ArrowLeftRight, Gavel, ScrollText,
  TrendingUp, Ban, Check, X, Home,
} from "lucide-react";
import { Card, Button, Spinner, Empty, Textarea, Field } from "../components/ui";
import { StatusBadge } from "../components/app-layout";
import { api } from "../lib/api";
import { money, num, dateTimeFr, dateFr, KYC_STATUS, AD_STATUS, TX_STATUS, DISPUTE_STATUS, countryName } from "../lib/format";
import { useUpload } from "../hooks/use-upload";
import { cn } from "../lib/utils";

const TABS = [
  { id: "stats", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "kyc", label: "KYC", icon: ShieldCheck },
  { id: "users", label: "Utilisateurs", icon: Users },
  { id: "ads", label: "Annonces", icon: Megaphone },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "disputes", label: "Litiges", icon: Gavel },
  { id: "audit", label: "Journal", icon: ScrollText },
] as const;

type Tab = (typeof TABS)[number]["id"];

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("stats");
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 font-extrabold">
            <span className="rounded-lg bg-foreground px-2 py-1 text-sm text-white">ADMIN</span>
            SunuXchange
          </div>
          <Link to="/app"><Button variant="outline" size="sm"><Home className="size-4" /> Retour à l'app</Button></Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-border bg-white p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition", tab === t.id ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted")}
            >
              <t.icon className="size-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "stats" && <StatsTab />}
        {tab === "kyc" && <KycTab />}
        {tab === "users" && <UsersTab />}
        {tab === "ads" && <AdsTab />}
        {tab === "transactions" && <TxTab />}
        {tab === "disputes" && <DisputesTab />}
        {tab === "audit" && <AuditTab />}
      </div>
    </div>
  );
}

function Loading() { return <div className="flex justify-center py-16"><Spinner /></div>; }

/* ---------- Stats ---------- */
function StatsTab() {
  const q = useQuery({ queryKey: ["admin-stats"], queryFn: async () => (await api.admin.stats.$get()).json() });
  const s = q.data as any;
  if (q.isLoading) return <Loading />;
  const cards = [
    { label: "Utilisateurs", value: num(s.users), sub: `${num(s.verifiedUsers)} vérifiés` },
    { label: "Annonces", value: num(s.ads) },
    { label: "Transactions", value: num(s.transactions), sub: `${num(s.completedTransactions)} complétées` },
    { label: "Volume échangé", value: money(s.volume), accent: true },
    { label: "Revenus (commissions)", value: money(s.revenue), accent: true },
    { label: "Litiges ouverts", value: num(s.openDisputes), warn: s.openDisputes > 0 },
    { label: "KYC en attente", value: num(s.pendingKyc), warn: s.pendingKyc > 0 },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.label} className={cn("p-5", c.accent && "bg-foreground text-white")}>
          <p className={cn("text-sm", c.accent ? "text-white/70" : "text-muted-foreground")}>{c.label}</p>
          <p className={cn("mt-1 text-2xl font-extrabold", c.warn && "text-amber-600")}>{c.value}</p>
          {c.sub && <p className={cn("text-xs", c.accent ? "text-white/60" : "text-muted-foreground")}>{c.sub}</p>}
        </Card>
      ))}
    </div>
  );
}

/* ---------- KYC ---------- */
function KycTab() {
  const qc = useQueryClient();
  const { viewUrl } = useUpload();
  const [reason, setReason] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const q = useQuery({ queryKey: ["admin-kyc"], queryFn: async () => (await api.admin.kyc.$get()).json() });
  const rows = (q.data as any)?.kyc ?? [];

  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "verified" | "rejected" }) => {
      const res = await api.admin.kyc[":id"].decide.$post({ param: { id }, json: { decision, reason: reason || undefined } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: () => { setReason(""); setOpenId(null); qc.invalidateQueries({ queryKey: ["admin-kyc"] }); },
  });

  async function showDoc(key?: string | null) {
    if (!key || urls[key]) return;
    setUrls((p) => ({ ...p, [key]: "" }));
    const u = await viewUrl(key);
    setUrls((p) => ({ ...p, [key]: u }));
  }

  if (q.isLoading) return <Loading />;
  if (!rows.length) return <Empty icon={ShieldCheck} title="Aucun dossier KYC" />;

  return (
    <div className="space-y-3">
      {rows.map((k: any) => (
        <Card key={k.id} className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <p className="font-bold">{k.name} <span className="text-sm font-normal text-muted-foreground">· {k.email}</span></p>
              <p className="text-sm text-muted-foreground">{k.docType} · {k.docNumber} · {countryName(k.country)}</p>
            </div>
            <StatusBadge map={KYC_STATUS} status={k.status} />
            {k.status === "review" && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decide.mutate({ id: k.id, decision: "verified" })}><Check className="size-4" /> Valider</Button>
                <Button size="sm" variant="outline" onClick={() => setOpenId(openId === k.id ? null : k.id)}><X className="size-4" /> Rejeter</Button>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[k.docFrontKey, k.docBackKey, k.selfieKey].filter(Boolean).map((key: string) => (
              <button key={key} onClick={() => showDoc(key)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted">
                Voir document
              </button>
            ))}
          </div>
          {[k.docFrontKey, k.docBackKey, k.selfieKey].filter((key: string) => key && urls[key]).map((key: string) => (
            <img key={key} src={urls[key]} alt="" className="mt-2 max-h-64 rounded-lg border border-border" />
          ))}
          {openId === k.id && (
            <div className="mt-3 space-y-2 border-t border-border pt-3">
              <Field label="Motif du rejet">
                <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex : document illisible" />
              </Field>
              <Button size="sm" variant="danger" onClick={() => decide.mutate({ id: k.id, decision: "rejected" })} disabled={decide.isPending}>Confirmer le rejet</Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ---------- Users ---------- */
function UsersTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await api.admin.users.$get()).json() });
  const rows = (q.data as any)?.users ?? [];
  const ban = useMutation({
    mutationFn: async ({ id, banned }: { id: string; banned: boolean }) => (await api.admin.users[":id"].ban.$post({ param: { id }, json: { banned } })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });
  if (q.isLoading) return <Loading />;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead className="border-b border-border text-left text-muted-foreground">
          <tr>{["Nom", "Email", "Pays", "Rôle", "KYC", "Inscrit", ""].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((u: any) => (
            <tr key={u.id} className={cn(u.banned && "opacity-50")}>
              <td className="px-4 py-3 font-semibold">{u.name}</td>
              <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
              <td className="px-4 py-3">{countryName(u.country)}</td>
              <td className="px-4 py-3">{u.role === "admin" ? <span className="rounded bg-foreground px-2 py-0.5 text-xs text-white">Admin</span> : "Membre"}</td>
              <td className="px-4 py-3"><StatusBadge map={KYC_STATUS} status={u.kycStatus} /></td>
              <td className="px-4 py-3 text-muted-foreground">{dateFr(u.createdAt)}</td>
              <td className="px-4 py-3">
                {u.role !== "admin" && (
                  <Button size="sm" variant={u.banned ? "outline" : "danger"} onClick={() => ban.mutate({ id: u.id, banned: !u.banned })}>
                    <Ban className="size-3.5" /> {u.banned ? "Débannir" : "Bannir"}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/* ---------- Ads ---------- */
function AdsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-ads"], queryFn: async () => (await api.admin.ads.$get()).json() });
  const rows = (q.data as any)?.ads ?? [];
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => (await api.admin.ads[":id"].status.$post({ param: { id }, json: { status } })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-ads"] }),
  });
  if (q.isLoading) return <Loading />;
  if (!rows.length) return <Empty icon={Megaphone} title="Aucune annonce" />;
  return (
    <div className="space-y-3">
      {rows.map((a: any) => (
        <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex-1">
            <Link to={`/app/annonces/${a.id}`} className="font-bold hover:underline">{a.type === "sell" ? "Vend" : "Achète"} {money(a.amount, a.sellCurrency)} → {a.buyCurrency}</Link>
            <p className="text-sm text-muted-foreground">{a.seller} · taux {a.rate} · {a.status}</p>
          </div>
          <StatusBadge map={AD_STATUS} status={a.status} />
          <div className="flex gap-2">
            {a.status !== "active" && <Button size="sm" onClick={() => setStatus.mutate({ id: a.id, status: "active" })}>Activer</Button>}
            {a.status !== "suspended" && <Button size="sm" variant="danger" onClick={() => setStatus.mutate({ id: a.id, status: "suspended" })}>Suspendre</Button>}
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ---------- Transactions ---------- */
function TxTab() {
  const q = useQuery({ queryKey: ["admin-tx"], queryFn: async () => (await api.admin.transactions.$get()).json() });
  const rows = (q.data as any)?.transactions ?? [];
  if (q.isLoading) return <Loading />;
  if (!rows.length) return <Empty icon={ArrowLeftRight} title="Aucune transaction" />;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead className="border-b border-border text-left text-muted-foreground">
          <tr>{["Réf", "Montant", "Commission", "Statut", "Date"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((t: any) => (
            <tr key={t.id}>
              <td className="px-4 py-3 font-semibold">{t.ref}</td>
              <td className="px-4 py-3">{money(t.amount, t.sellCurrency)}</td>
              <td className="px-4 py-3 text-muted-foreground">{money(t.commission, t.sellCurrency)}</td>
              <td className="px-4 py-3"><StatusBadge map={TX_STATUS} status={t.status} /></td>
              <td className="px-4 py-3 text-muted-foreground">{dateTimeFr(t.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/* ---------- Disputes ---------- */
function DisputesTab() {
  const qc = useQueryClient();
  const [resolution, setResolution] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["admin-disputes"], queryFn: async () => (await api.admin.disputes.$get()).json() });
  const rows = (q.data as any)?.disputes ?? [];
  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: string }) => {
      const res = await api.admin.disputes[":id"].decide.$post({ param: { id }, json: { decision, resolution: resolution || undefined } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: () => { setResolution(""); setOpenId(null); qc.invalidateQueries({ queryKey: ["admin-disputes"] }); },
  });
  if (q.isLoading) return <Loading />;
  if (!rows.length) return <Empty icon={Gavel} title="Aucun litige" />;
  return (
    <div className="space-y-3">
      {rows.map((d: any) => (
        <Card key={d.id} className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <p className="font-bold">{d.ref} <span className="text-sm font-normal text-muted-foreground">· {d.reason}</span></p>
              <p className="text-sm text-muted-foreground">Transaction {d.transaction?.ref} · {money(d.transaction?.amount ?? 0, d.transaction?.sellCurrency)}</p>
            </div>
            <StatusBadge map={DISPUTE_STATUS} status={d.status} />
            <Button size="sm" variant="outline" onClick={() => setOpenId(openId === d.id ? null : d.id)}>Arbitrer</Button>
          </div>
          {d.description && <p className="mt-2 rounded-lg bg-muted/40 p-3 text-sm">{d.description}</p>}
          {openId === d.id && (
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              <Field label="Résolution / commentaire">
                <Textarea rows={2} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="Décision et justification…" />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => decide.mutate({ id: d.id, decision: "resolved_buyer" })}>En faveur de l'acheteur</Button>
                <Button size="sm" onClick={() => decide.mutate({ id: d.id, decision: "resolved_seller" })}>En faveur du vendeur</Button>
                <Button size="sm" variant="outline" onClick={() => decide.mutate({ id: d.id, decision: "analyzing" })}>En analyse</Button>
                <Button size="sm" variant="outline" onClick={() => decide.mutate({ id: d.id, decision: "closed" })}>Fermer</Button>
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ---------- Audit ---------- */
function AuditTab() {
  const q = useQuery({ queryKey: ["admin-audit"], queryFn: async () => (await api.admin.audit.$get()).json() });
  const rows = (q.data as any)?.logs ?? [];
  if (q.isLoading) return <Loading />;
  if (!rows.length) return <Empty icon={ScrollText} title="Journal vide" />;
  return (
    <Card className="divide-y divide-border p-0">
      {rows.map((l: any) => (
        <div key={l.id} className="flex items-center gap-3 px-4 py-3 text-sm">
          <code className="rounded bg-muted px-2 py-0.5 text-xs font-semibold">{l.action}</code>
          <span className="text-muted-foreground">{l.targetType} {l.targetId?.slice(0, 8)}</span>
          <span className="ml-auto text-xs text-muted-foreground">{dateTimeFr(l.createdAt)}</span>
        </div>
      ))}
    </Card>
  );
}
