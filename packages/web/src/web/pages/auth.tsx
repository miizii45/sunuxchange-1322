import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ShieldCheck, Lock, BadgeCheck, ArrowLeft } from "lucide-react";
import { authClient, captureToken } from "../lib/auth";
import { Button, Input, Field } from "../components/ui";

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-foreground p-12 text-white lg:flex">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-white"><ShieldCheck className="size-5" /></div>
          <span className="text-lg font-extrabold">Sunu<span className="text-primary">Xchange</span></span>
        </Link>
        <div>
          <h2 className="display text-4xl uppercase leading-tight">Échangez vos<br /><span className="text-primary">Francs CFA</span><br />en toute sécurité</h2>
          <div className="mt-8 space-y-3 text-white/70">
            <p className="flex items-center gap-2"><Lock className="size-4 text-primary" /> Fonds bloqués en Escrow</p>
            <p className="flex items-center gap-2"><BadgeCheck className="size-4 text-primary" /> Communauté 100% vérifiée</p>
          </div>
        </div>
        <p className="text-sm text-white/50">© {new Date().getFullYear()} SunuXchange</p>
      </div>
      <div className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground lg:hidden"><ArrowLeft className="size-4" /> Accueil</Link>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function SignIn() {
  const [, nav] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    const { error } = await authClient.signIn.email({ email, password }, { onSuccess: captureToken });
    if (error) { setLoading(false); return setError("Email ou mot de passe incorrect."); }
    await authClient.getSession({ query: { disableCookieCache: true } });
    setLoading(false);
    nav("/app");
  }

  return (
    <AuthShell title="Connexion" subtitle="Accédez à votre espace SunuXchange.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@email.com" /></Field>
        <Field label="Mot de passe"><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" loading={loading} className="w-full">Se connecter</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Pas encore de compte ? <Link to="/inscription" className="font-semibold text-primary hover:underline">Inscrivez-vous</Link>
      </p>
    </AuthShell>
  );
}

export function SignUp() {
  const [, nav] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    const { error } = await authClient.signUp.email({ name, email, password }, { onSuccess: captureToken });
    if (error) { setLoading(false); return setError(error.message ?? "Impossible de créer le compte."); }
    await authClient.getSession({ query: { disableCookieCache: true } });
    setLoading(false);
    nav("/app/kyc");
  }

  return (
    <AuthShell title="Créer un compte" subtitle="Gratuit. Vérification rapide pour échanger.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom complet"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Awa Ndiaye" /></Field>
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@email.com" /></Field>
        <Field label="Mot de passe"><Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" /></Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" loading={loading} className="w-full">Créer mon compte</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Déjà inscrit ? <Link to="/connexion" className="font-semibold text-primary hover:underline">Connectez-vous</Link>
      </p>
    </AuthShell>
  );
}
