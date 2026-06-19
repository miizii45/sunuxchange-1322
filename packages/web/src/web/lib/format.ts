export const CURRENCIES = ["XOF", "MAD", "EUR", "USD", "XAF", "NGN", "GHS", "GBP", "CAD"] as const;

export const COUNTRIES = [
  { code: "SN", name: "Sénégal" },
  { code: "CI", name: "Côte d'Ivoire" },
  { code: "ML", name: "Mali" },
  { code: "BF", name: "Burkina Faso" },
  { code: "BJ", name: "Bénin" },
  { code: "TG", name: "Togo" },
  { code: "NE", name: "Niger" },
  { code: "GW", name: "Guinée-Bissau" },
  { code: "CM", name: "Cameroun" },
  { code: "GA", name: "Gabon" },
  { code: "CG", name: "Congo" },
  { code: "TD", name: "Tchad" },
  { code: "FR", name: "France" },
  { code: "MA", name: "Maroc" },
];

export const PAYMENT_METHODS = ["Wave", "Orange Money", "MTN MoMo", "Free Money", "Virement bancaire", "Espèces", "Moov Money"];

export function money(n: number, currency = "XOF") {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n ?? 0) + " " + currency;
}

export function num(n: number) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n ?? 0);
}

export function dateFr(d: string | number | Date) {
  return new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export function dateTimeFr(d: string | number | Date) {
  return new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function timeFr(d: string | number | Date) {
  return new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function countryName(code?: string | null) {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code ?? "—";
}

/* Status labels & colors (FR) */
type Tone = "success" | "warning" | "danger" | "info" | "muted";

export const TX_STATUS: Record<string, { label: string; tone: Tone }> = {
  created: { label: "Créée", tone: "muted" },
  awaiting_payment: { label: "En attente de paiement", tone: "warning" },
  funds_locked: { label: "Fonds bloqués", tone: "info" },
  payment_confirmed: { label: "Paiement confirmé", tone: "info" },
  dispute: { label: "Litige", tone: "danger" },
  cancelled: { label: "Annulée", tone: "danger" },
  completed: { label: "Terminée", tone: "success" },
  released: { label: "Fonds libérés", tone: "success" },
};

export const KYC_STATUS: Record<string, { label: string; tone: Tone }> = {
  none: { label: "Non vérifié", tone: "muted" },
  pending: { label: "À compléter", tone: "warning" },
  review: { label: "En révision", tone: "info" },
  verified: { label: "Vérifié", tone: "success" },
  rejected: { label: "Rejeté", tone: "danger" },
};

export const AD_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "success" },
  suspended: { label: "Suspendue", tone: "warning" },
  completed: { label: "Terminée", tone: "muted" },
  expired: { label: "Expirée", tone: "muted" },
};

export const DISPUTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: "Ouvert", tone: "warning" },
  analyzing: { label: "En analyse", tone: "info" },
  resolved_seller: { label: "Résolu (vendeur)", tone: "success" },
  resolved_buyer: { label: "Résolu (acheteur)", tone: "success" },
  closed: { label: "Fermé", tone: "muted" },
};

export const TONE_CLASS: Record<Tone, string> = {
  success: "bg-primary-soft text-primary-deep",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-600",
  info: "bg-sky-50 text-sky-700",
  muted: "bg-muted text-muted-foreground",
};
