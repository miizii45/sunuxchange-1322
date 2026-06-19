import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Gavel, FileWarning, Upload, ChevronLeft, Paperclip } from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Button, Textarea, Select, Field, Spinner, Empty } from "../components/ui";
import { api } from "../lib/api";
import { money, dateTimeFr, DISPUTE_STATUS, TX_STATUS } from "../lib/format";
import { useUpload } from "../hooks/use-upload";

const REASONS = [
  "Paiement non reçu",
  "Fonds non libérés",
  "Montant incorrect",
  "Vendeur injoignable",
  "Acheteur injoignable",
  "Tentative de fraude",
  "Autre",
];

/* ---------------- List ---------------- */
export function DisputesList() {
  const q = useQuery({ queryKey: ["disputes"], queryFn: async () => (await api.disputes.$get()).json() });
  const rows = (q.data as any)?.disputes ?? [];

  return (
    <AppLayout title="Litiges">
      {q.isLoading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : rows.length === 0 ? (
        <Empty icon={Gavel} title="Aucun litige" hint="Vos litiges ouverts ou reçus apparaîtront ici." />
      ) : (
        <div className="space-y-3">
          {rows.map((d: any) => (
            <Link key={d.id} to={`/app/litiges/${d.id}`}>
              <Card className="flex items-center gap-4 p-4 hover:border-primary/40">
                <div className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-600"><FileWarning className="size-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{d.ref}</span>
                    <StatusBadge map={DISPUTE_STATUS} status={d.status} />
                  </div>
                  <p className="truncate text-sm text-muted-foreground">{d.reason} · Transaction {d.transaction?.ref}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{money(d.transaction?.amount ?? 0, d.transaction?.sellCurrency)}</p>
                  <p className="text-xs text-muted-foreground">{dateTimeFr(d.createdAt)}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppLayout>
  );
}

/* ---------------- New ---------------- */
export function DisputeNew() {
  const { txId } = useParams<{ txId: string }>();
  const [, nav] = useLocation();
  const [reason, setReason] = useState(REASONS[0]);
  const [description, setDescription] = useState("");

  const tx = useQuery({ queryKey: ["tx", txId], queryFn: async () => (await api.transactions[":id"].$get({ param: { id: txId } })).json() });

  const open = useMutation({
    mutationFn: async () => {
      const res = await api.disputes.$post({ json: { transactionId: txId, reason, description } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: (d: any) => nav(`/app/litiges/${d.dispute.id}`),
  });

  const t = (tx.data as any)?.transaction;

  return (
    <AppLayout title="Ouvrir un litige">
      <div className="mx-auto max-w-xl">
        <button onClick={() => nav("/app/transactions")} className="mb-3 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> Retour</button>
        <Card className="p-6">
          {t && (
            <div className="mb-5 rounded-xl bg-muted/40 p-4 text-sm">
              <p className="font-semibold">Transaction {t.ref}</p>
              <p className="text-muted-foreground">{money(t.amount, t.sellCurrency)} · {TX_STATUS[t.status]?.label ?? t.status}</p>
            </div>
          )}
          <div className="space-y-4">
            <Field label="Motif du litige">
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </Select>
            </Field>
            <Field label="Description détaillée">
              <Textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Expliquez clairement le problème, les dates, et ce que vous attendez…" />
            </Field>
            {open.isError && <p className="text-sm text-red-600">{(open.error as Error).message}</p>}
            <Button onClick={() => open.mutate()} disabled={open.isPending || !description.trim()} className="w-full">
              {open.isPending ? "Ouverture…" : "Ouvrir le litige"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">Les fonds restent bloqués en Escrow jusqu'à la résolution.</p>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}

/* ---------------- Detail ---------------- */
export function DisputeDetail() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { upload, uploading, viewUrl } = useUpload();
  const [note, setNote] = useState("");
  const [fileKey, setFileKey] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});

  const q = useQuery({ queryKey: ["dispute", id], queryFn: async () => (await api.disputes[":id"].$get({ param: { id } })).json() });
  const data = q.data as any;
  const d = data?.dispute;
  const tx = data?.transaction;
  const evidence = data?.evidence ?? [];

  useEffect(() => {
    (async () => {
      for (const e of evidence) {
        if (e.fileKey && !urls[e.fileKey]) {
          const u = await viewUrl(e.fileKey);
          setUrls((p) => ({ ...p, [e.fileKey]: u }));
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evidence.length]);

  const add = useMutation({
    mutationFn: async () => {
      const res = await api.disputes[":id"].evidence.$post({ param: { id }, json: { fileKey, fileType: "image", note: note || undefined } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: () => { setNote(""); setFileKey(null); qc.invalidateQueries({ queryKey: ["dispute", id] }); },
  });

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setFileKey(await upload(f));
  }

  if (q.isLoading) return <AppLayout title="Litige"><div className="flex justify-center py-16"><Spinner /></div></AppLayout>;
  if (!d) return <AppLayout title="Litige"><Empty icon={Gavel} title="Litige introuvable" /></AppLayout>;

  const resolved = d.status.startsWith("resolved") || d.status === "closed";

  return (
    <AppLayout title={`Litige ${d.ref}`}>
      <div className="mx-auto max-w-2xl space-y-5">
        <Link to="/app/litiges" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> Tous les litiges</Link>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">{d.reason}</h2>
              <p className="text-sm text-muted-foreground">Ouvert le {dateTimeFr(d.createdAt)}</p>
            </div>
            <StatusBadge map={DISPUTE_STATUS} status={d.status} />
          </div>
          {d.description && <p className="mt-4 whitespace-pre-wrap rounded-xl bg-muted/40 p-4 text-sm">{d.description}</p>}
          {tx && (
            <Link to={`/app/transactions/${tx.id}`} className="mt-4 flex items-center justify-between rounded-xl border border-border p-3 text-sm hover:border-primary/40">
              <span>Transaction <b>{tx.ref}</b></span>
              <span className="font-bold">{money(tx.amount, tx.sellCurrency)}</span>
            </Link>
          )}
          {d.resolution && (
            <div className="mt-4 rounded-xl border border-primary/30 bg-primary-soft p-4 text-sm text-primary-deep">
              <b>Résolution :</b> {d.resolution}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-bold">Preuves ({evidence.length})</h3>
          <div className="mt-4 space-y-3">
            {evidence.length === 0 && <p className="text-sm text-muted-foreground">Aucune preuve pour le moment.</p>}
            {evidence.map((e: any) => (
              <div key={e.id} className="rounded-xl border border-border p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{e.userName ?? "Utilisateur"}</span>
                  <span className="text-xs text-muted-foreground">{dateTimeFr(e.createdAt)}</span>
                </div>
                {e.note && <p className="mt-1 text-sm">{e.note}</p>}
                {e.fileKey && urls[e.fileKey] && <img src={urls[e.fileKey]} alt="" className="mt-2 max-h-60 rounded-lg" />}
              </div>
            ))}
          </div>

          {!resolved && (
            <div className="mt-5 space-y-3 border-t border-border pt-5">
              <Field label="Ajouter une preuve">
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note ou explication…" />
              </Field>
              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted">
                  <Paperclip className="size-4" /> {fileKey ? "Image jointe" : "Joindre une image"}
                  <input type="file" accept="image/*" className="hidden" onChange={onFile} />
                </label>
                <Button onClick={() => add.mutate()} disabled={add.isPending || uploading || (!note.trim() && !fileKey)}>
                  <Upload className="size-4" /> Envoyer
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
