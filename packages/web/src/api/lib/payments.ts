/**
 * Modules de paiement — Wave, Orange Money, MTN, Free Money.
 *
 * Chaque provider expose la même interface. Le code est prêt pour brancher
 * les vraies API : il suffit de remplacer le corps de `initiate`/`payout` par
 * un appel HTTP réel en utilisant les clés d'environnement correspondantes.
 *
 * En mode SANDBOX (par défaut, aucune clé configurée), les paiements sont
 * simulés : succès immédiat, référence générée. Aucun argent réel ne circule.
 */

export type Provider = "wave" | "orange" | "mtn" | "free";

export interface ProviderConfig {
  key: string;
  label: string;
  countries: string[];
  envKey: string;
  configured: boolean;
}

export const PROVIDERS: Record<Provider, ProviderConfig> = {
  wave: {
    key: "wave",
    label: "Wave",
    countries: ["SN", "CI", "ML", "BF"],
    envKey: "WAVE_API_KEY",
    configured: !!process.env.WAVE_API_KEY,
  },
  orange: {
    key: "orange",
    label: "Orange Money",
    countries: ["SN", "CI", "ML", "BF", "CM", "GN"],
    envKey: "ORANGE_API_KEY",
    configured: !!process.env.ORANGE_API_KEY,
  },
  mtn: {
    key: "mtn",
    label: "MTN Mobile Money",
    countries: ["CI", "CM", "BJ", "GN"],
    envKey: "MTN_API_KEY",
    configured: !!process.env.MTN_API_KEY,
  },
  free: {
    key: "free",
    label: "Free Money",
    countries: ["SN"],
    envKey: "FREE_API_KEY",
    configured: !!process.env.FREE_API_KEY,
  },
};

export interface PaymentResult {
  ok: boolean;
  providerRef: string;
  status: "pending" | "success" | "failed";
  sandbox: boolean;
  message: string;
}

function sandboxRef(provider: Provider) {
  return `${provider.toUpperCase()}-SBX-${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`.toUpperCase();
}

/** Encaissement (dépôt vers la plateforme / blocage Escrow). */
export async function initiate(
  provider: Provider,
  params: { amount: number; currency: string; phone?: string },
): Promise<PaymentResult> {
  const cfg = PROVIDERS[provider];
  if (cfg.configured) {
    // TODO: vrai appel API ici. Exemple Wave :
    //   const r = await fetch("https://api.wave.com/v1/checkout/sessions", {
    //     method: "POST",
    //     headers: { Authorization: `Bearer ${process.env.WAVE_API_KEY}` },
    //     body: JSON.stringify({ amount: params.amount, currency: params.currency }),
    //   });
    // Pour l'instant on retombe sur le sandbox même si la clé existe.
  }
  return {
    ok: true,
    providerRef: sandboxRef(provider),
    status: "success",
    sandbox: true,
    message: `Paiement ${cfg.label} simulé (mode test) — ${params.amount} ${params.currency}`,
  };
}

/** Versement (retrait vers l'utilisateur). */
export async function payout(
  provider: Provider,
  params: { amount: number; currency: string; phone?: string },
): Promise<PaymentResult> {
  const cfg = PROVIDERS[provider];
  return {
    ok: true,
    providerRef: sandboxRef(provider),
    status: "success",
    sandbox: true,
    message: `Retrait ${cfg.label} simulé (mode test) — ${params.amount} ${params.currency}`,
  };
}
