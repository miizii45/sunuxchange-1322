import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { User, Smartphone, Mail, IdCard, CheckCircle2, Upload, ShieldCheck } from "lucide-react";
import { AppLayout, StatusBadge } from "../components/app-layout";
import { Card, Button, Input, Select, Field, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { useUpload } from "../hooks/use-upload";
import { COUNTRIES, KYC_STATUS } from "../lib/format";
import { cn } from "../lib/utils";

const STEPS = [
  { n: 1, label: "Informations", icon: User },
  { n: 2, label: "Téléphone", icon: Smartphone },
  { n: 3, label: "Email", icon: Mail },
  { n: 4, label: "Documents", icon: IdCard },
];

export default function Kyc() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["kyc"], queryFn: async () => (await api.kyc.me.$get()).json() });
  const kyc = me.data?.kyc as any;
  const [step, setStep] = useState(1);
  useEffect(() => { if (kyc?.step) setStep(kyc.step); }, [kyc?.step]);

  if (me.isLoading) return <AppLayout title="Vérification KYC"><div className="flex justify-center py-20"><Spinner className="size-7" /></div></AppLayout>;

  const status = kyc?.status ?? "pending";
  const done = status === "verified" || status === "review";

  return (
    <AppLayout title="Vérification KYC">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold">Statut de votre dossier</h2>
              <p className="text-sm text-muted-foreground">La vérification protège la communauté.</p>
            </div>
            <StatusBadge map={KYC_STATUS} status={status} />
          </div>
          {status === "rejected" && kyc?.rejectionReason && (
            <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-600">Motif du rejet : {kyc.rejectionReason}</p>
          )}
        </Card>

        {done ? (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-primary-deep"><ShieldCheck className="size-8" /></div>
            <h3 className="text-lg font-bold">{status === "verified" ? "Identité vérifiée 🎉" : "Dossier en révision"}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              {status === "verified" ? "Vous pouvez publier des annonces et effectuer des transactions." : "Notre équipe examine votre dossier. Vous serez notifié dès la décision."}
            </p>
            <Link to="/app"><Button variant="outline">Retour au tableau de bord</Button></Link>
          </Card>
        ) : (
          <>
            <div className="flex items-center justify-between">
              {STEPS.map((s, i) => (
                <div key={s.n} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <div className={cn("flex size-10 items-center justify-center rounded-full border-2 transition-colors",
                      step > s.n ? "border-primary bg-primary text-white" : step === s.n ? "border-primary text-primary" : "border-border text-muted-foreground")}>
                      {step > s.n ? <CheckCircle2 className="size-5" /> : <s.icon className="size-5" />}
                    </div>
                    <span className={cn("text-xs font-medium", step >= s.n ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
                  </div>
                  {i < STEPS.length - 1 && <div className={cn("mx-1 h-0.5 flex-1", step > s.n ? "bg-primary" : "bg-border")} />}
                </div>
              ))}
            </div>

            {step === 1 && <StepInfo kyc={kyc} onDone={() => { qc.invalidateQueries({ queryKey: ["kyc"] }); setStep(2); }} />}
            {step === 2 && <StepOtp kind="phone" onDone={() => { qc.invalidateQueries({ queryKey: ["kyc"] }); setStep(3); }} />}
            {step === 3 && <StepOtp kind="email" onDone={() => { qc.invalidateQueries({ queryKey: ["kyc"] }); setStep(4); }} />}
            {step === 4 && <StepDocs onDone={() => qc.invalidateQueries({ queryKey: ["kyc"] })} />}
          </>
        )}
      </div>
    </AppLayout>
  );
}

function StepInfo({ kyc, onDone }: { kyc: any; onDone: () => void }) {
  const [f, setF] = useState({
    fullName: kyc?.fullName ?? "", birthDate: kyc?.birthDate ?? "", address: kyc?.address ?? "",
    country: kyc?.country ?? "SN", city: kyc?.city ?? "", phone: kyc?.phone ?? "",
  });
  const m = useMutation({
    mutationFn: async () => (await api.kyc.info.$post({ json: f })).json(),
    onSuccess: onDone,
  });
  return (
    <Card className="p-6">
      <h3 className="mb-4 font-bold">Informations personnelles</h3>
      <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-4">
        <Field label="Nom complet"><Input required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date de naissance"><Input type="date" required value={f.birthDate} onChange={(e) => setF({ ...f, birthDate: e.target.value })} /></Field>
          <Field label="Téléphone"><Input required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+221 77 000 00 00" /></Field>
        </div>
        <Field label="Adresse"><Input required value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pays"><Select value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></Field>
          <Field label="Ville"><Input required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        </div>
        <Button type="submit" loading={m.isPending} className="w-full">Continuer</Button>
      </form>
    </Card>
  );
}

function StepOtp({ kind, onDone }: { kind: "phone" | "email"; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      const res = kind === "phone"
        ? await api.kyc["verify-phone"].$post({ json: { code } })
        : await api.kyc["verify-email"].$post({ json: { code } });
      if (!res.ok) throw new Error((await res.json() as any).message);
      return res.json();
    },
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Card className="p-6">
      <h3 className="font-bold">Vérification {kind === "phone" ? "du téléphone (SMS)" : "de l'email"}</h3>
      <p className="mt-1 text-sm text-muted-foreground">Un code à 6 chiffres a été envoyé. <span className="font-semibold text-primary">Code de test : 123456</span></p>
      <form onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }} className="mt-4 space-y-4">
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" maxLength={6} className="text-center text-lg tracking-[0.5em]" />
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button type="submit" loading={m.isPending} className="w-full">Vérifier</Button>
      </form>
    </Card>
  );
}

function StepDocs({ onDone }: { onDone: () => void }) {
  const { upload, uploading } = useUpload();
  const [docType, setDocType] = useState("cni");
  const [keys, setKeys] = useState<{ front?: string; back?: string; selfie?: string }>({});
  const m = useMutation({
    mutationFn: async () => (await api.kyc.documents.$post({ json: { docType, docFrontKey: keys.front, docBackKey: keys.back, selfieKey: keys.selfie } })).json(),
    onSuccess: onDone,
  });
  async function pick(slot: "front" | "back" | "selfie", file?: File) {
    if (!file) return;
    const key = await upload(file);
    setKeys((k) => ({ ...k, [slot]: key }));
  }
  const ready = keys.front && keys.selfie;
  return (
    <Card className="p-6">
      <h3 className="mb-4 font-bold">Pièce d'identité</h3>
      <Field label="Type de document">
        <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
          <option value="cni">Carte nationale d'identité</option>
          <option value="passport">Passeport</option>
          <option value="residence">Carte de séjour</option>
        </Select>
      </Field>
      <p className="mt-3 mb-2 text-xs text-muted-foreground">Refusés : photocopies, scans, images modifiées, documents expirés.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <UploadBox label="Recto" done={!!keys.front} onPick={(f) => pick("front", f)} />
        <UploadBox label="Verso" done={!!keys.back} onPick={(f) => pick("back", f)} />
        <UploadBox label="Selfie" done={!!keys.selfie} onPick={(f) => pick("selfie", f)} />
      </div>
      <Button onClick={() => m.mutate()} loading={m.isPending || uploading} disabled={!ready} className="mt-5 w-full">
        Soumettre pour vérification
      </Button>
    </Card>
  );
}

function UploadBox({ label, done, onPick }: { label: string; done: boolean; onPick: (f?: File) => void }) {
  return (
    <label className={cn("flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors",
      done ? "border-primary bg-primary-soft" : "border-border hover:border-primary")}>
      {done ? <CheckCircle2 className="size-6 text-primary" /> : <Upload className="size-6 text-muted-foreground" />}
      <span className="text-xs font-medium">{label}</span>
      <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
    </label>
  );
}
