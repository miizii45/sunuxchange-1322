import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  ShieldCheck, Lock, BadgeCheck, ArrowRight, Megaphone, MessagesSquare,
  Scale, Wallet, Star, ArrowUpRight, Globe, Zap,
} from "lucide-react";
import { authClient } from "../lib/auth";

const fade = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] } }),
};

function Reveal({ children, i = 0, className, now }: { children: React.ReactNode; i?: number; className?: string; now?: boolean }) {
  if (now)
    return (
      <motion.div variants={fade} initial="hidden" animate="show" custom={i} className={className}>
        {children}
      </motion.div>
    );
  return (
    <motion.div variants={fade} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.1 }} custom={i} className={className}>
      {children}
    </motion.div>
  );
}

export default function Landing() {
  const { data: session } = authClient.useSession();
  const dest = session ? "/app" : "/inscription";

  return (
    <div className="min-h-screen bg-white text-foreground">
      {/* NAV */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 md:px-10">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-white"><ShieldCheck className="size-5" /></div>
            <span className="text-lg font-extrabold tracking-tight">Sunu<span className="text-primary">Xchange</span></span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#fonctionnement" className="hover:text-foreground">Comment ça marche</a>
            <a href="#securite" className="hover:text-foreground">Sécurité</a>
            <a href="#avis" className="hover:text-foreground">Avis</a>

          </nav>
          <div className="flex items-center gap-2">
            <Link to="/connexion" className="hidden rounded-xl px-4 py-2 text-sm font-semibold hover:bg-muted sm:block">Connexion</Link>
            <Link to={dest} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-deep">Commencer</Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:px-10 md:py-24 lg:grid-cols-2">
        <div>
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-deep">
              <span className="size-1.5 rounded-full bg-primary" /> Échange P2P sécurisé par Escrow
            </span>
          </Reveal>
          <Reveal i={1}>
            <h1 className="display mt-5 text-[clamp(2.6rem,6.5vw,5rem)] uppercase">
              Échangez vos<br /><span className="text-primary">Francs CFA</span><br />en toute sécurité
            </h1>
          </Reveal>
          <Reveal i={2}>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              Achetez et vendez du XOF/XAF entre particuliers vérifiés. Vos fonds sont bloqués dans un tiers de confiance jusqu'à la confirmation de l'échange.
            </p>
          </Reveal>
          <Reveal i={3}>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={dest} className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-primary-deep">
                Créer un compte gratuit <ArrowRight className="size-5" />
              </Link>
              <Link to="/app/annonces" className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-base font-semibold hover:bg-muted">
                Voir les annonces
              </Link>
            </div>
          </Reveal>
          <Reveal i={4}>
            <div className="mt-10 flex items-center gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><BadgeCheck className="size-4 text-primary" /> KYC vérifié</span>
              <span className="flex items-center gap-1.5"><Lock className="size-4 text-primary" /> Escrow 100%</span>
              <span className="flex items-center gap-1.5"><Zap className="size-4 text-primary" /> Commission 2%</span>
            </div>
          </Reveal>
        </div>
        <Reveal i={2} className="relative">
          <div className="relative mx-auto max-w-md">
            <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-primary-soft" />
            <img src="/img/hero.png" alt="Utilisatrice SunuXchange" className="w-full rounded-[2rem] object-cover shadow-xl" />
            <div className="absolute -left-6 bottom-10 rounded-2xl border border-border bg-white p-4 shadow-lg">
              <p className="text-xs text-muted-foreground">Fonds bloqués en Escrow</p>
              <p className="text-xl font-extrabold text-primary">250 000 XOF</p>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary"><Lock className="size-3" /> Sécurisé</span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* KEY FIGURES */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-12 md:grid-cols-4 md:px-10">
          {[
            { k: "12 000+", v: "Utilisateurs vérifiés" },
            { k: "2,8 Md", v: "XOF échangés" },
            { k: "98,6 %", v: "Transactions réussies" },
            { k: "14", v: "Pays couverts" },
          ].map((s, i) => (
            <Reveal key={s.v} i={i}>
              <p className="text-3xl font-extrabold tracking-tight md:text-4xl">{s.k}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.v}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="fonctionnement" className="mx-auto max-w-7xl px-6 py-20 md:px-10 md:py-28">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Comment ça marche</p>
          <h2 className="display mt-3 max-w-2xl text-[clamp(2rem,4.5vw,3.25rem)] uppercase">Un échange en 4 étapes, sans risque</h2>
        </Reveal>
        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { n: "01", t: "Publiez ou choisissez", d: "Créez une annonce ou acceptez celle d'un vendeur vérifié au meilleur taux." },
            { n: "02", t: "Fonds bloqués", d: "Le vendeur dépose les fonds, automatiquement séquestrés dans l'Escrow." },
            { n: "03", t: "Paiement direct", d: "L'acheteur paie via le moyen convenu (Wave, Orange Money...)." },
            { n: "04", t: "Libération", d: "Le vendeur confirme, les fonds sont libérés. Transaction clôturée." },
          ].map((s, i) => (
            <Reveal key={s.n} i={i}>
              <div className="h-full rounded-2xl border border-border p-6 transition-shadow hover:shadow-md">
                <span className="text-3xl font-extrabold text-primary/30">{s.n}</span>
                <h3 className="mt-4 text-lg font-bold">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FEATURES — alternating */}
      <section className="space-y-24 py-10 md:space-y-32">
        <FeatureRow
          tag="Escrow & Transactions" title="Vos fonds, protégés jusqu'au bout"
          text="Chaque transaction passe par un compte séquestre. Les fonds ne sont libérés qu'après confirmation. Délais configurables, annulation automatique à expiration et journal d'audit complet."
          img="/img/lifestyle.png" icon={Wallet} points={["Blocage automatique des fonds", "Commission fixe de 2%", "Historique & journal d'audit"]}
        />
        <FeatureRow reverse
          tag="Messagerie temps réel" title="Négociez en direct, en confiance"
          text="Discutez avec votre contrepartie via une messagerie privée sécurisée. Partagez justificatifs et captures, voyez qui est en ligne, signalez ou bloquez en un clic."
          img="/img/man-phone.jpg" icon={MessagesSquare} points={["Messages instantanés & accusés de lecture", "Pièces jointes (image, PDF, vidéo)", "Signalement & blocage"]}
        />
        <FeatureRow
          tag="Vérification KYC" title="Une communauté 100% vérifiée"
          text="Personne ne publie d'annonce sans validation d'identité. Informations, OTP, email et pièce d'identité : un parcours en 4 étapes pour des échanges fiables."
          img="/img/woman1.jpg" icon={BadgeCheck} points={["Pièce d'identité vérifiée", "Statuts clairs (en attente, vérifié…)", "Protection anti-fraude"]}
        />
      </section>

      {/* TESTIMONIALS */}
      <section id="avis" className="border-y border-border bg-muted/40 py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-6 md:px-10">
          <Reveal>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Avis clients</p>
            <h2 className="display mt-3 text-[clamp(2rem,4.5vw,3.25rem)] uppercase">Ils échangent en toute sérénité</h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { n: "Aïssatou D.", c: "Dakar, Sénégal", t: "J'ai vendu mes euros contre des FCFA en 10 minutes. L'Escrow m'a vraiment rassurée." },
              { n: "Kouadio B.", c: "Abidjan, Côte d'Ivoire", t: "La messagerie et le suivi des transactions sont nickel. Aucun stress, tout est tracé." },
              { n: "Mariam T.", c: "Bamako, Mali", t: "Enfin une plateforme sérieuse avec KYC. Les taux sont meilleurs qu'en agence." },
            ].map((r, i) => (
              <Reveal key={r.n} i={i}>
                <div className="h-full rounded-2xl border border-border bg-white p-6">
                  <div className="flex gap-0.5 text-primary">{Array.from({ length: 5 }).map((_, k) => <Star key={k} className="size-4 fill-current" />)}</div>
                  <p className="mt-4 leading-relaxed">“{r.t}”</p>
                  <div className="mt-5 flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-deep">{r.n[0]}</div>
                    <div><p className="text-sm font-semibold">{r.n}</p><p className="text-xs text-muted-foreground">{r.c}</p></div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="securite" className="mx-auto max-w-7xl px-6 pb-24 md:px-10">
        <div className="overflow-hidden rounded-3xl bg-foreground px-8 py-16 text-center text-white md:px-16">
          <Reveal>
            <Scale className="mx-auto size-10 text-primary" />
            <h2 className="display mt-6 text-[clamp(2rem,5vw,3.5rem)] uppercase">Prêt à échanger<br />sans risque ?</h2>
            <p className="mx-auto mt-5 max-w-lg text-white/70">Rejoignez des milliers d'utilisateurs vérifiés. Inscription gratuite, vérification rapide.</p>
            <Link to={dest} className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-base font-semibold text-white hover:bg-primary-deep">
              Commencer maintenant <ArrowUpRight className="size-5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-10 md:flex-row md:px-10">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-white"><ShieldCheck className="size-4" /></div>
            <span className="font-extrabold tracking-tight">Sunu<span className="text-primary">Xchange</span></span>
          </div>
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} SunuXchange. Développé par Housetech, tous droits réservés.</p>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Globe className="size-4" /> Afrique de l'Ouest & Centrale</span>
        </div>
      </footer>
    </div>
  );
}

function FeatureRow({ tag, title, text, img, icon: Icon, points, reverse }: {
  tag: string; title: string; text: string; img: string;
  icon: React.ComponentType<{ className?: string }>; points: string[]; reverse?: boolean;
}) {
  return (
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 md:px-10 lg:grid-cols-2">
      <Reveal className={reverse ? "lg:order-2" : ""}>
        <div className="relative">
          <div className={`absolute -inset-3 -z-10 rounded-[2rem] bg-primary-soft ${reverse ? "rotate-2" : "-rotate-2"}`} />
          <img src={img} alt={title} className="aspect-[4/3] w-full rounded-[1.75rem] object-cover shadow-lg" />
        </div>
      </Reveal>
      <Reveal i={1} className={reverse ? "lg:order-1" : ""}>
        <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-deep">
          <Icon className="size-3.5" /> {tag}
        </span>
        <h2 className="display mt-4 text-[clamp(1.75rem,4vw,2.75rem)] uppercase">{title}</h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">{text}</p>
        <ul className="mt-6 space-y-3">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-3 font-medium">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-deep"><BadgeCheck className="size-4" /></span>
              {p}
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}
