import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { user } from "./auth-schema";

// Re-export auth schema so drizzle migrations include it
export * from "./auth-schema";

const now = () => sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).default(now()).notNull();

/* ----------------------------- KYC ----------------------------- */
// status: pending | verified | rejected | review | none
export const kyc = sqliteTable("kyc", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  fullName: text("full_name"),
  birthDate: text("birth_date"),
  address: text("address"),
  country: text("country"),
  city: text("city"),
  phone: text("phone"),
  email: text("email"),
  phoneVerified: integer("phone_verified", { mode: "boolean" }).default(false),
  emailVerified: integer("email_verified", { mode: "boolean" }).default(false),
  docType: text("doc_type"), // cni | passport | residence
  docFrontKey: text("doc_front_key"),
  docBackKey: text("doc_back_key"),
  selfieKey: text("selfie_key"),
  status: text("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  step: integer("step").notNull().default(1),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
}, (t) => [index("kyc_user_idx").on(t.userId)]);

/* --------------------------- Annonces -------------------------- */
// type: sell | buy  | status: active | suspended | completed | expired
export const ads = sqliteTable("ads", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("sell"),
  sellCurrency: text("sell_currency").notNull(), // XOF, XAF, EUR, USD...
  buyCurrency: text("buy_currency").notNull(),
  rate: real("rate").notNull(),
  amount: real("amount").notNull(),
  minLimit: real("min_limit"),
  maxLimit: real("max_limit"),
  description: text("description"),
  paymentMethods: text("payment_methods"), // JSON array string
  country: text("country"),
  city: text("city"),
  status: text("status").notNull().default("active"),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
}, (t) => [index("ads_user_idx").on(t.userId), index("ads_status_idx").on(t.status)]);

export const favorites = sqliteTable("favorites", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  adId: text("ad_id").notNull().references(() => ads.id, { onDelete: "cascade" }),
  createdAt: ts("created_at"),
}, (t) => [index("fav_user_idx").on(t.userId)]);

/* ------------------------- Transactions ------------------------ */
// status: created | awaiting_payment | funds_locked | payment_confirmed | dispute | cancelled | completed | released
export const transactions = sqliteTable("transactions", {
  id: text("id").primaryKey(),
  ref: text("ref").notNull().unique(),
  adId: text("ad_id").references(() => ads.id, { onDelete: "set null" }),
  sellerId: text("seller_id").notNull().references(() => user.id),
  buyerId: text("buyer_id").notNull().references(() => user.id),
  sellCurrency: text("sell_currency").notNull(),
  buyCurrency: text("buy_currency").notNull(),
  rate: real("rate").notNull(),
  amount: real("amount").notNull(), // amount of sellCurrency
  commission: real("commission").notNull().default(0), // 2%
  paymentMethod: text("payment_method"),
  status: text("status").notNull().default("created"),
  paymentProvider: text("payment_provider"), // wave | orange | mtn | free
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  fundsLockedAt: integer("funds_locked_at", { mode: "timestamp_ms" }),
  paymentConfirmedAt: integer("payment_confirmed_at", { mode: "timestamp_ms" }),
  releasedAt: integer("released_at", { mode: "timestamp_ms" }),
  cancelledAt: integer("cancelled_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
}, (t) => [
  index("tx_seller_idx").on(t.sellerId),
  index("tx_buyer_idx").on(t.buyerId),
  index("tx_status_idx").on(t.status),
]);

/* ---------------------------- Wallet --------------------------- */
export const wallets = sqliteTable("wallets", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  currency: text("currency").notNull().default("XOF"),
  available: real("available").notNull().default(0),
  locked: real("locked").notNull().default(0),
  totalEarned: real("total_earned").notNull().default(0),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

// type: deposit | withdrawal | escrow_lock | escrow_release | commission | refund
export const walletTx = sqliteTable("wallet_tx", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  amount: real("amount").notNull(),
  currency: text("currency").notNull().default("XOF"),
  balanceAfter: real("balance_after"),
  status: text("status").notNull().default("completed"), // pending | completed | failed
  provider: text("provider"),
  reference: text("reference"),
  transactionId: text("transaction_id"),
  note: text("note"),
  createdAt: ts("created_at"),
}, (t) => [index("wtx_user_idx").on(t.userId)]);

/* -------------------------- Messaging -------------------------- */
export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  adId: text("ad_id").references(() => ads.id, { onDelete: "set null" }),
  transactionId: text("transaction_id").references(() => transactions.id, { onDelete: "set null" }),
  userA: text("user_a").notNull().references(() => user.id, { onDelete: "cascade" }),
  userB: text("user_b").notNull().references(() => user.id, { onDelete: "cascade" }),
  lastMessageAt: integer("last_message_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
}, (t) => [index("conv_a_idx").on(t.userA), index("conv_b_idx").on(t.userB)]);

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  body: text("body"),
  attachmentKey: text("attachment_key"),
  attachmentType: text("attachment_type"), // image | pdf | video
  readAt: integer("read_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
}, (t) => [index("msg_conv_idx").on(t.conversationId)]);

export const blocks = sqliteTable("blocks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: ts("created_at"),
});

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reportedId: text("reported_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason"),
  status: text("status").notNull().default("open"),
  createdAt: ts("created_at"),
});

/* --------------------------- Disputes -------------------------- */
// status: open | analyzing | resolved_seller | resolved_buyer | closed
export const disputes = sqliteTable("disputes", {
  id: text("id").primaryKey(),
  ref: text("ref").notNull().unique(),
  transactionId: text("transaction_id").notNull().references(() => transactions.id, { onDelete: "cascade" }),
  openedById: text("opened_by_id").notNull().references(() => user.id),
  reason: text("reason"),
  description: text("description"),
  status: text("status").notNull().default("open"),
  resolution: text("resolution"),
  resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
}, (t) => [index("disp_tx_idx").on(t.transactionId)]);

export const disputeEvidence = sqliteTable("dispute_evidence", {
  id: text("id").primaryKey(),
  disputeId: text("dispute_id").notNull().references(() => disputes.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id),
  fileKey: text("file_key"),
  fileType: text("file_type"),
  note: text("note"),
  createdAt: ts("created_at"),
}, (t) => [index("ev_disp_idx").on(t.disputeId)]);

/* ------------------------ Notifications ------------------------ */
export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // transaction | message | kyc | dispute | system
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  read: integer("read", { mode: "boolean" }).default(false),
  createdAt: ts("created_at"),
}, (t) => [index("notif_user_idx").on(t.userId)]);

/* -------------------------- Audit log -------------------------- */
export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  meta: text("meta"), // JSON
  createdAt: ts("created_at"),
}, (t) => [index("audit_entity_idx").on(t.entity, t.entityId)]);

/* ----------------------- Payment intents ----------------------- */
// Mock of provider deposit/withdraw — status: pending | success | failed
export const paymentIntents = sqliteTable("payment_intents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(), // wave | orange | mtn | free
  kind: text("kind").notNull(), // deposit | withdrawal
  amount: real("amount").notNull(),
  currency: text("currency").notNull().default("XOF"),
  phone: text("phone"),
  status: text("status").notNull().default("pending"),
  providerRef: text("provider_ref"),
  transactionId: text("transaction_id"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});
