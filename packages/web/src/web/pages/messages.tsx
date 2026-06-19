import { useState, useRef, useEffect } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Send, ShieldAlert, Ban, ChevronLeft, Paperclip, X } from "lucide-react";
import { AppLayout } from "../components/app-layout";
import { Button, Spinner, Empty, Textarea, Badge } from "../components/ui";
import { api } from "../lib/api";
import { authClient } from "../lib/auth";
import { timeFr, dateFr, KYC_STATUS } from "../lib/format";
import { cn } from "../lib/utils";
import { useUpload } from "../hooks/use-upload";

function ConvList({ activeId }: { activeId?: string }) {
  const { data: session } = authClient.useSession();
  const me = session?.user.id;
  const q = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.messages.conversations.$get()).json(),
    refetchInterval: 5000,
  });
  const convs = (q.data as any)?.conversations ?? [];

  return (
    <div className={cn("w-full shrink-0 border-r border-border md:w-80", activeId && "hidden md:block")}>
      <div className="border-b border-border px-4 py-3 font-bold">Conversations</div>
      {q.isLoading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : convs.length === 0 ? (
        <div className="p-6"><Empty icon={MessageSquare} title="Aucune conversation" hint="Contactez un vendeur depuis une annonce." /></div>
      ) : (
        <div className="divide-y divide-border">
          {convs.map((cv: any) => (
            <Link
              key={cv.id}
              to={`/app/messages/${cv.id}`}
              className={cn("flex items-center gap-3 px-4 py-3 hover:bg-muted/40", activeId === cv.id && "bg-muted/60")}
            >
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary-deep">
                {cv.other?.name?.[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{cv.other?.name ?? "Utilisateur"}</span>
                  {cv.lastMessage && <span className="shrink-0 text-xs text-muted-foreground">{timeFr(cv.lastMessage.createdAt)}</span>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-muted-foreground">
                    {cv.lastMessage ? (cv.lastMessage.senderId === me ? "Vous : " : "") + (cv.lastMessage.body ?? "Pièce jointe") : "Démarrer la discussion"}
                  </span>
                  {cv.unread > 0 && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{cv.unread}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Thread({ convId }: { convId: string }) {
  const qc = useQueryClient();
  const { data: session } = authClient.useSession();
  const me = session?.user.id;
  const [, nav] = useLocation();
  const [body, setBody] = useState("");
  const [attachKey, setAttachKey] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { upload, uploading, viewUrl } = useUpload();
  const [urls, setUrls] = useState<Record<string, string>>({});

  const q = useQuery({
    queryKey: ["conversation", convId],
    queryFn: async () => (await api.messages.conversations[":id"].$get({ param: { id: convId } })).json(),
    refetchInterval: 4000,
  });
  const data = q.data as any;
  const msgs = data?.messages ?? [];
  const other = data?.other;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  useEffect(() => {
    (async () => {
      for (const m of msgs) {
        if (m.attachmentKey && !urls[m.attachmentKey]) {
          const u = await viewUrl(m.attachmentKey);
          setUrls((p) => ({ ...p, [m.attachmentKey]: u }));
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs.length]);

  const send = useMutation({
    mutationFn: async () => {
      const res = await api.messages.conversations[":id"].messages.$post({
        param: { id: convId },
        json: { body: body.trim() || undefined, attachmentKey: attachKey ?? undefined, attachmentType: attachKey ? "image" : undefined },
      });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: () => {
      setBody("");
      setAttachKey(null);
      qc.invalidateQueries({ queryKey: ["conversation", convId] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const block = useMutation({
    mutationFn: async () => (await api.messages.block.$post({ json: { userId: other.id } })).json(),
    onSuccess: () => setMenu(false),
  });
  const report = useMutation({
    mutationFn: async () => (await api.messages.report.$post({ json: { userId: other.id, reason: "Signalement depuis la messagerie" } })).json(),
    onSuccess: () => setMenu(false),
  });

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setAttachKey(await upload(f));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button className="md:hidden" onClick={() => nav("/app/messages")}><ChevronLeft className="size-5" /></button>
        <div className="grid size-9 place-items-center rounded-full bg-primary-soft font-bold text-primary-deep">{other?.name?.[0]?.toUpperCase() ?? "?"}</div>
        <div className="flex-1">
          <div className="flex items-center gap-2 font-semibold">{other?.name ?? "…"}
            {other?.kycStatus === "verified" && <Badge tone="success">Vérifié</Badge>}
          </div>
        </div>
        <div className="relative">
          <button className="rounded-lg p-2 hover:bg-muted" onClick={() => setMenu((m) => !m)}>⋯</button>
          {menu && (
            <div className="absolute right-0 top-10 z-10 w-44 rounded-xl border border-border bg-white p-1 shadow-lg">
              <button onClick={() => report.mutate()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"><ShieldAlert className="size-4" /> Signaler</button>
              <button onClick={() => block.mutate()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"><Ban className="size-4" /> Bloquer / Débloquer</button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto bg-muted/20 px-4 py-4">
        {q.isLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : msgs.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Aucun message. Dites bonjour 👋</p>
        ) : (
          msgs.map((m: any) => {
            const mine = m.senderId === me;
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[78%] rounded-2xl px-3 py-2 text-sm", mine ? "bg-primary text-white" : "bg-white border border-border")}>
                  {m.attachmentKey && urls[m.attachmentKey] && (
                    <img src={urls[m.attachmentKey]} alt="" className="mb-1 max-h-52 rounded-lg" />
                  )}
                  {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                  <span className={cn("mt-0.5 block text-right text-[10px]", mine ? "text-white/70" : "text-muted-foreground")}>{timeFr(m.createdAt)}</span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border p-3">
        {attachKey && (
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Paperclip className="size-3.5" /> Image jointe
            <button onClick={() => setAttachKey(null)}><X className="size-3.5" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="grid size-10 cursor-pointer place-items-center rounded-xl border border-border hover:bg-muted">
            <Paperclip className="size-5" />
            <input type="file" accept="image/*" className="hidden" onChange={onFile} />
          </label>
          <Textarea
            rows={1}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (body.trim() || attachKey) send.mutate(); } }}
            placeholder="Votre message…"
            className="max-h-32 min-h-10 flex-1 resize-none"
          />
          <Button onClick={() => send.mutate()} disabled={send.isPending || uploading || (!body.trim() && !attachKey)} className="size-10 !p-0">
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  const { id } = useParams<{ id?: string }>();
  return (
    <AppLayout title="Messagerie">
      <div className="flex h-[calc(100vh-9rem)] overflow-hidden rounded-2xl border border-border bg-white">
        <ConvList activeId={id} />
        {id ? (
          <Thread key={id} convId={id} />
        ) : (
          <div className="hidden flex-1 items-center justify-center text-muted-foreground md:flex">
            <Empty icon={MessageSquare} title="Sélectionnez une conversation" hint="Choisissez un fil à gauche pour discuter." />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
