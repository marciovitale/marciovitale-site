/**
 * Schema Postgres (Neon) do Marcio Vitale Creative & Knowledge Hub.
 * Regras de negócio críticas (exclusividade de original 1/1, reserva ativa única,
 * total do pedido, preço ativo único) são garantidas por constraints e índices,
 * não só pela aplicação. Ver docs/spec/03-ARQUITETURA-E-DADOS.md.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { FlipbookPageSpec } from "../../modules/art/flipbook-pages";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const tsz = (name: string) => timestamp(name, { withTimezone: true });

/* ------------------------------------------------------------------ enums */
export const roleEnum = pgEnum("role", [
  "OWNER",
  "EDITOR",
  "PUBLISHER",
  "COMMERCE",
  "EVENT_MANAGER",
  "SUPPORT",
  "ANALYST",
  "VIEWER",
]);
export const contentTypeEnum = pgEnum("content_type", [
  "page",
  "article",
  "poem",
  "lyric",
  "song",
  "thought",
  "book",
  "music",
  "project",
  "case",
]);
export const verticalEnum = pgEnum("vertical", [
  "design-ilustracao",
  "musica-composicao",
  "autor-escritor",
  "pensamentos-poesias",
  "gestao-lideranca",
  "nas-redes",
  "geral",
]);
export const contentStatusEnum = pgEnum("content_status", [
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
  "archived",
]);
export const artworkStatusEnum = pgEnum("artwork_status", [
  "draft",
  "cataloged",
  "reviewed",
  "published",
  "archived",
]);
export const evidenceStatusEnum = pgEnum("evidence_status", [
  "informed_by_artist",
  "documented",
  "unknown",
  "not_applicable",
  "pending",
  "contradictory",
]);
export const rightsStatusEnum = pgEnum("rights_status", ["pending", "cleared", "restricted"]);
export const assetVisibilityEnum = pgEnum("asset_visibility", ["private", "public"]);
export const skuKindEnum = pgEnum("sku_kind", [
  "original",
  "limited_edition",
  "open_reproduction",
  "digital_original",
  "book",
  "service",
]);
export const unitStateEnum = pgEnum("unit_state", ["available", "reserved", "sold", "withdrawn"]);
export const reservationStateEnum = pgEnum("reservation_state", [
  "held",
  "converted",
  "released",
  "investigate",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "processing",
  "paid",
  "failed",
  "expired",
  "partially_refunded",
  "refunded",
  "disputed",
  "manual_review",
]);
export const fulfillmentStatusEnum = pgEnum("fulfillment_status", [
  "unfulfilled",
  "packing",
  "shipped",
  "delivered",
  "returned",
  "cancelled",
  "digital_delivered",
]);
export const eventStatusEnum = pgEnum("event_status", ["draft", "published", "cancelled", "completed"]);
export const rsvpStatusEnum = pgEnum("rsvp_status", ["confirmed", "waitlisted", "cancelled"]);
export const subscriberStatusEnum = pgEnum("subscriber_status", ["pending", "confirmed", "unsubscribed"]);
export const jobStateEnum = pgEnum("job_state", ["pending", "running", "done", "failed", "dead"]);
export const certificateStatusEnum = pgEnum("certificate_status", ["valid", "revoked", "replaced"]);

/* ------------------------------------------------------------- identidade */
export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  totpSecretEnc: text("totp_secret_enc"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  status: text("status").notNull().default("active"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    grantedBy: uuid("granted_by"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    mfaVerified: boolean("mfa_verified").notNull().default(false),
    expiresAt: tsz("expires_at").notNull(),
    revokedAt: tsz("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: tsz("window_start").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    diff: jsonb("diff"),
    requestId: text("request_id"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_entity_idx").on(t.entityType, t.entityId), index("audit_created_idx").on(t.createdAt)],
);

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  description: text("description").notNull().default(""),
  updatedAt: updatedAt(),
});

/* ---------------------------------------------------------------- mídia */
export const assets = pgTable(
  "assets",
  {
    id: id(),
    storageKey: text("storage_key").notNull().unique(),
    url: text("url"),
    visibility: assetVisibilityEnum("visibility").notNull().default("private"),
    checksumSha256: text("checksum_sha256").notNull(),
    originalFilename: text("original_filename").notNull(),
    mime: text("mime").notNull(),
    width: integer("width"),
    height: integer("height"),
    bytes: bigint("bytes", { mode: "number" }).notNull(),
    alt: text("alt"),
    credit: text("credit"),
    source: text("source"),
    sourceLocator: text("source_locator"),
    rightsStatus: rightsStatusEnum("rights_status").notNull().default("pending"),
    approved: boolean("approved").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("assets_checksum_idx").on(t.checksumSha256),
    uniqueIndex("assets_source_locator_uq")
      .on(t.checksumSha256, t.sourceLocator)
      .where(sql`${t.sourceLocator} is not null`),
  ],
);

/* ------------------------------------------------------------- conteúdo */
export const contents = pgTable(
  "contents",
  {
    id: id(),
    type: contentTypeEnum("type").notNull(),
    vertical: verticalEnum("vertical").notNull(),
    slug: text("slug").notNull(),
    locale: text("locale").notNull().default("pt-BR"),
    status: contentStatusEnum("status").notNull().default("draft"),
    draftVersionId: uuid("draft_version_id"),
    publishedVersionId: uuid("published_version_id"),
    scheduleAt: tsz("schedule_at"),
    publishedAt: tsz("published_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("contents_type_locale_slug_uq").on(t.type, t.locale, t.slug),
    index("contents_vertical_status_idx").on(t.vertical, t.status, t.publishedAt),
    check("contents_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

export const contentVersions = pgTable(
  "content_versions",
  {
    id: id(),
    contentId: uuid("content_id").notNull().references(() => contents.id, { onDelete: "cascade" }),
    versionNo: integer("version_no").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    bodyMd: text("body_md").notNull().default(""),
    coverAssetId: uuid("cover_asset_id").references(() => assets.id),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
    createdBy: uuid("created_by"),
    createdAt: createdAt(),
    publishedAt: tsz("published_at"),
  },
  (t) => [uniqueIndex("content_versions_no_uq").on(t.contentId, t.versionNo)],
);

/* ---------------------------------------------------------------- acervo */
export const collections = pgTable("collections", {
  id: id(),
  /** Identificador estável da coleção (ex.: MV-GC), base para oferta "coleção completa", catálogos e livros. */
  code: text("code").notNull().unique(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary"),
  bodyMd: text("body_md").notNull().default(""),
  curatorialNote: text("curatorial_note"),
  coverAssetId: uuid("cover_asset_id").references(() => assets.id),
  isPublic: boolean("is_public").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const artworks = pgTable(
  "artworks",
  {
    id: id(),
    inventoryCode: text("inventory_code").notNull().unique(),
    slug: text("slug").notNull().unique(),
    originalTitle: text("original_title"),
    curatorialTitle: text("curatorial_title"),
    curatorialTitleApprovedAt: tsz("curatorial_title_approved_at"),
    provisionalTitle: text("provisional_title"),
    artist: text("artist").notNull().default("Marcio Vitale"),
    creationDate: text("creation_date"),
    creationPrecision: text("creation_precision"),
    creationYear: integer("creation_year"),
    medium: text("medium"),
    support: text("support"),
    grammage: text("grammage"),
    widthMm: integer("width_mm"),
    heightMm: integer("height_mm"),
    signature: text("signature"),
    verso: text("verso"),
    condition: text("condition"),
    provenance: text("provenance"),
    privateLocation: text("private_location"),
    rightsStatus: rightsStatusEnum("rights_status").notNull().default("pending"),
    status: artworkStatusEnum("status").notNull().default("draft"),
    isPublic: boolean("is_public").notNull().default(false),
    narrativeShort: text("narrative_short"),
    narrativeLong: text("narrative_long"),
    techniqueTags: text("technique_tags").array().notNull().default(sql`'{}'::text[]`),
    colorTags: text("color_tags").array().notNull().default(sql`'{}'::text[]`),
    seoDescription: text("seo_description"),
    importSource: text("import_source"),
    /** Destaque curatorial: só obras destacadas aparecem no 1º pavimento da galeria virtual (/visita). */
    featured: boolean("featured").notNull().default(false),
    featuredPosition: integer("featured_position").notNull().default(0),
    /** Só apreciação: exibida em totem de acrílico na galeria virtual, nunca à venda. */
    showcase: boolean("showcase").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("artworks_status_year_idx").on(t.status, t.creationYear),
    check("artworks_dims_positive", sql`(${t.widthMm} is null or ${t.widthMm} > 0) and (${t.heightMm} is null or ${t.heightMm} > 0)`),
    // Obra com direitos pendentes nunca é pública.
    check("artworks_public_requires_rights", sql`not ${t.isPublic} or (${t.rightsStatus} = 'cleared' and ${t.status} = 'published')`),
  ],
);

export const artworkFacts = pgTable(
  "artwork_facts",
  {
    id: id(),
    artworkId: uuid("artwork_id").notNull().references(() => artworks.id, { onDelete: "cascade" }),
    field: text("field").notNull(),
    value: text("value"),
    source: text("source"),
    evidenceStatus: evidenceStatusEnum("evidence_status").notNull().default("pending"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("artwork_facts_field_uq").on(t.artworkId, t.field)],
);

export const collectionArtworks = pgTable(
  "collection_artworks",
  {
    collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
    artworkId: uuid("artwork_id").notNull().references(() => artworks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    nucleus: text("nucleus"),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.artworkId] })],
);

/**
 * Flipbooks montados no CMS. `draftPages` é a montagem em curadoria; `published` é a cópia liberada
 * para o site (null = não liberado). Salvar o rascunho nunca muda o que está no ar. Ver ADR-0007.
 */
export const flipbooks = pgTable(
  "flipbooks",
  {
    id: id(),
    collectionId: uuid("collection_id").notNull().references(() => collections.id),
    title: text("title").notNull(),
    sort: integer("sort").notNull().default(0),
    draftPages: jsonb("draft_pages").$type<FlipbookPageSpec[]>().notNull().default(sql`'[]'::jsonb`),
    published: jsonb("published").$type<{ title: string; pages: FlipbookPageSpec[] }>(),
    publishedAt: tsz("published_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("flipbooks_collection_idx").on(t.collectionId, t.sort),
    check("flipbook_pages_array", sql`jsonb_typeof(${t.draftPages}) = 'array'`),
  ],
);

export const artworkMedia = pgTable(
  "artwork_media",
  {
    id: id(),
    artworkId: uuid("artwork_id").notNull().references(() => artworks.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id").notNull().references(() => assets.id),
    role: text("role").notNull().default("front"),
    position: integer("position").notNull().default(0),
    caption: text("caption"),
    alt: text("alt"),
  },
  (t) => [uniqueIndex("artwork_media_uq").on(t.artworkId, t.assetId, t.role)],
);

export const artworkHotspots = pgTable(
  "artwork_hotspots",
  {
    id: id(),
    artworkId: uuid("artwork_id").notNull().references(() => artworks.id, { onDelete: "cascade" }),
    x: numeric("x", { precision: 6, scale: 5 }).notNull(),
    y: numeric("y", { precision: 6, scale: 5 }).notNull(),
    w: numeric("w", { precision: 6, scale: 5 }).notNull(),
    h: numeric("h", { precision: 6, scale: 5 }).notNull(),
    caption: text("caption").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    check(
      "hotspot_bounds",
      sql`${t.x} >= 0 and ${t.y} >= 0 and ${t.w} > 0 and ${t.h} > 0 and ${t.x} + ${t.w} <= 1 and ${t.y} + ${t.h} <= 1`,
    ),
  ],
);

/* -------------------------------------------------------------- comércio */
export const skus = pgTable("skus", {
  id: id(),
  code: text("code").notNull().unique(),
  kind: skuKindEnum("kind").notNull(),
  artworkId: uuid("artwork_id").references(() => artworks.id),
  /** Oferta da coleção inteira (kind original) ou do catálogo/livro da coleção (kind book). */
  collectionId: uuid("collection_id").references(() => collections.id),
  title: text("title").notNull(),
  description: text("description"),
  fulfillment: text("fulfillment").notNull().default("physical"),
  // Venda só com aprovação humana explícita de preço/medidas/condição/direitos.
  saleApproved: boolean("sale_approved").notNull().default(false),
  inquiryOnly: boolean("inquiry_only").notNull().default(true),
  active: boolean("active").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const skuPrices = pgTable(
  "sku_prices",
  {
    id: id(),
    skuId: uuid("sku_id").notNull().references(() => skus.id),
    currency: text("currency").notNull().default("BRL"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    active: boolean("active").notNull().default(true),
    validFrom: tsz("valid_from").notNull().defaultNow(),
    validTo: tsz("valid_to"),
    createdBy: uuid("created_by"),
    createdAt: createdAt(),
  },
  (t) => [
    check("sku_price_nonneg", sql`${t.amountMinor} >= 0 and ${t.amountMinor} < 100000000000`),
    check("sku_price_currency", sql`${t.currency} ~ '^[A-Z]{3}$'`),
    uniqueIndex("sku_price_active_uq").on(t.skuId, t.currency).where(sql`${t.active}`),
  ],
);

export const inventoryUnits = pgTable(
  "inventory_units",
  {
    id: id(),
    skuId: uuid("sku_id").notNull().references(() => skus.id),
    artworkId: uuid("artwork_id").references(() => artworks.id),
    serialNo: integer("serial_no"),
    state: unitStateEnum("state").notNull().default("available"),
    activeReservationId: uuid("active_reservation_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Um original físico tem exatamente uma unidade.
    uniqueIndex("inventory_original_uq").on(t.artworkId).where(sql`${t.artworkId} is not null`),
    uniqueIndex("inventory_serial_uq").on(t.skuId, t.serialNo).where(sql`${t.serialNo} is not null`),
    index("inventory_sku_state_idx").on(t.skuId, t.state),
  ],
);

export const carts = pgTable("carts", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: tsz("expires_at").notNull(),
  createdAt: createdAt(),
});

export const cartItems = pgTable(
  "cart_items",
  {
    cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
    skuId: uuid("sku_id").notNull().references(() => skus.id),
    quantity: integer("quantity").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.cartId, t.skuId] }), check("cart_qty_pos", sql`${t.quantity} > 0 and ${t.quantity} <= 20`)],
);

export const quotes = pgTable(
  "quotes",
  {
    id: id(),
    cartId: uuid("cart_id").notNull().references(() => carts.id),
    currency: text("currency").notNull(),
    lines: jsonb("lines").notNull(),
    subtotalMinor: bigint("subtotal_minor", { mode: "number" }).notNull(),
    shippingMinor: bigint("shipping_minor", { mode: "number" }).notNull(),
    taxMinor: bigint("tax_minor", { mode: "number" }).notNull().default(0),
    discountMinor: bigint("discount_minor", { mode: "number" }).notNull().default(0),
    totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull(),
    expiresAt: tsz("expires_at").notNull(),
    usedAt: tsz("used_at"),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "quote_total",
      sql`${t.totalMinor} = ${t.subtotalMinor} + ${t.shippingMinor} + ${t.taxMinor} - ${t.discountMinor} and ${t.totalMinor} >= 0`,
    ),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: id(),
    publicCode: text("public_code").notNull().unique(),
    tokenHash: text("token_hash").notNull().unique(),
    quoteId: uuid("quote_id").references(() => quotes.id),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("pending"),
    fulfillmentStatus: fulfillmentStatusEnum("fulfillment_status").notNull().default("unfulfilled"),
    currency: text("currency").notNull(),
    subtotalMinor: bigint("subtotal_minor", { mode: "number" }).notNull(),
    shippingMinor: bigint("shipping_minor", { mode: "number" }).notNull(),
    taxMinor: bigint("tax_minor", { mode: "number" }).notNull().default(0),
    discountMinor: bigint("discount_minor", { mode: "number" }).notNull().default(0),
    totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
    termsVersion: text("terms_version").notNull(),
    customerEmail: text("customer_email"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "order_total",
      sql`${t.totalMinor} = ${t.subtotalMinor} + ${t.shippingMinor} + ${t.taxMinor} - ${t.discountMinor} and ${t.totalMinor} >= 0`,
    ),
    index("orders_payment_created_idx").on(t.paymentStatus, t.createdAt),
  ],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id),
  skuId: uuid("sku_id").notNull().references(() => skus.id),
  unitId: uuid("unit_id").references(() => inventoryUnits.id),
  titleSnapshot: text("title_snapshot").notNull(),
  unitPriceMinor: bigint("unit_price_minor", { mode: "number" }).notNull(),
  quantity: integer("quantity").notNull(),
});

export const reservations = pgTable(
  "reservations",
  {
    id: id(),
    orderId: uuid("order_id").notNull().references(() => orders.id),
    state: reservationStateEnum("state").notNull().default("held"),
    expiresAt: tsz("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("reservations_state_exp_idx").on(t.state, t.expiresAt)],
);

export const reservationUnits = pgTable(
  "reservation_units",
  {
    reservationId: uuid("reservation_id").notNull().references(() => reservations.id),
    unitId: uuid("unit_id").notNull().references(() => inventoryUnits.id),
    held: boolean("held").notNull().default(true),
  },
  (t) => [
    primaryKey({ columns: [t.reservationId, t.unitId] }),
    // No máximo um hold ativo por unidade.
    uniqueIndex("reservation_unit_active_uq").on(t.unitId).where(sql`${t.held}`),
  ],
);

export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id),
  provider: text("provider").notNull().default("stripe"),
  providerPaymentId: text("provider_payment_id").notNull().unique(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  status: text("status").notNull(),
  createdAt: createdAt(),
});

export const certificates = pgTable(
  "certificates",
  {
    id: id(),
    code: text("code").notNull().unique(),
    artworkId: uuid("artwork_id").notNull().references(() => artworks.id),
    unitId: uuid("unit_id").references(() => inventoryUnits.id),
    version: integer("version").notNull().default(1),
    status: certificateStatusEnum("status").notNull().default("valid"),
    publicMetadata: jsonb("public_metadata").notNull(),
    replacedBy: uuid("replaced_by"),
    issuedBy: uuid("issued_by"),
    issuedAt: createdAt(),
  },
  (t) => [uniqueIndex("certificate_valid_unit_uq").on(t.unitId).where(sql`${t.status} = 'valid' and ${t.unitId} is not null`)],
);

/* -------------------------------------------------------- jobs/webhooks */
export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: id(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    state: jobStateEnum("state").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    receivedAt: createdAt(),
    processedAt: tsz("processed_at"),
  },
  (t) => [uniqueIndex("webhook_provider_event_uq").on(t.provider, t.eventId)],
);

export const outbox = pgTable(
  "outbox",
  {
    id: id(),
    topic: text("topic").notNull(),
    payload: jsonb("payload").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    state: jobStateEnum("state").notNull().default("pending"),
    runAfter: tsz("run_after").notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(8),
    leaseUntil: tsz("lease_until"),
    leaseToken: uuid("lease_token"),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("outbox_state_run_idx").on(t.state, t.runAfter, t.leaseUntil)],
);

/* --------------------------------------------------------------- eventos */
export const events = pgTable(
  "events",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary"),
    bodyMd: text("body_md").notNull().default(""),
    kind: text("kind").notNull().default("exposicao"),
    startAt: tsz("start_at").notNull(),
    endAt: tsz("end_at"),
    timezone: text("timezone").notNull().default("America/Sao_Paulo"),
    modality: text("modality").notNull().default("presencial"),
    venueName: text("venue_name"),
    addressPublic: text("address_public"),
    onlineUrlPrivate: text("online_url_private"),
    accessibility: text("accessibility"),
    capacity: integer("capacity"),
    guestLimit: integer("guest_limit").notNull().default(0),
    rsvpOpensAt: tsz("rsvp_opens_at"),
    rsvpClosesAt: tsz("rsvp_closes_at"),
    rsvpEnabled: boolean("rsvp_enabled").notNull().default(true),
    inviteOnly: boolean("invite_only").notNull().default(false),
    coverAssetId: uuid("cover_asset_id").references(() => assets.id),
    coverAlt: text("cover_alt"),
    status: eventStatusEnum("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("events_status_start_idx").on(t.status, t.startAt),
    check("events_capacity_pos", sql`${t.capacity} is null or ${t.capacity} > 0`),
    check("events_guest_limit", sql`${t.guestLimit} >= 0 and ${t.guestLimit} <= 10`),
    check("events_end_after_start", sql`${t.endAt} is null or ${t.endAt} >= ${t.startAt}`),
  ],
);

export const eventInvites = pgTable("event_invites", {
  id: id(),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  label: text("label").notNull(),
  guestLimit: integer("guest_limit").notNull().default(0),
  expiresAt: tsz("expires_at"),
  revokedAt: tsz("revoked_at"),
  createdAt: createdAt(),
});

export const eventRsvps = pgTable(
  "event_rsvps",
  {
    id: id(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    inviteId: uuid("invite_id").references(() => eventInvites.id),
    name: text("name").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    partySize: integer("party_size").notNull().default(1),
    accessibilityNotes: text("accessibility_notes"),
    status: rsvpStatusEnum("status").notNull(),
    cancelTokenHash: text("cancel_token_hash").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("rsvp_event_email_uq").on(t.eventId, t.emailNormalized),
    check("rsvp_party_pos", sql`${t.partySize} > 0`),
  ],
);

/* -------------------------------------------------------------- audiência */
export const subscribers = pgTable("subscribers", {
  id: id(),
  email: text("email").notNull().unique(),
  status: subscriberStatusEnum("status").notNull().default("pending"),
  topics: text("topics").array().notNull().default(sql`'{}'::text[]`),
  confirmTokenHash: text("confirm_token_hash").unique(),
  unsubscribeTokenHash: text("unsubscribe_token_hash").notNull().unique(),
  consentVersion: text("consent_version").notNull(),
  source: text("source").notNull().default("site"),
  createdAt: createdAt(),
  confirmedAt: tsz("confirmed_at"),
  unsubscribedAt: tsz("unsubscribed_at"),
});

export const consents = pgTable(
  "consents",
  {
    id: id(),
    email: text("email").notNull(),
    purpose: text("purpose").notNull(),
    version: text("version").notNull(),
    granted: boolean("granted").notNull(),
    source: text("source").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("consents_email_idx").on(t.email)],
);

export const contactRequests = pgTable("contact_requests", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  kind: text("kind").notNull().default("geral"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------- social hub */
export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: id(),
    provider: text("provider").notNull(),
    handle: text("handle").notNull(),
    url: text("url").notNull(),
    // manual = link confirmado sem integração; connected só existirá com OAuth real (P1).
    status: text("status").notNull().default("manual"),
    confirmed: boolean("confirmed").notNull().default(false),
    isPublic: boolean("is_public").notNull().default(false),
    capabilities: jsonb("capabilities").notNull().default(sql`'{}'::jsonb`),
    // Feed do próprio perfil, incorporado e atualizado pela rede (Instagram, Spotify, canal do YouTube).
    showFeed: boolean("show_feed").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("social_provider_handle_uq").on(t.provider, t.handle)],
);

/** Publicações já feitas nas redes e escolhidas para aparecer em /nas-redes. Tirar daqui não apaga na rede. */
export const socialFeedItems = pgTable(
  "social_feed_items",
  {
    id: id(),
    accountId: uuid("account_id").notNull().references(() => socialAccounts.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    caption: text("caption"),
    postedAt: tsz("posted_at"),
    isPublic: boolean("is_public").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("social_feed_item_uq").on(t.accountId, t.url)],
);

export const socialPosts = pgTable("social_posts", {
  id: id(),
  title: text("title").notNull(),
  masterText: text("master_text").notNull(),
  canonicalUrl: text("canonical_url"),
  status: text("status").notNull().default("draft"),
  scheduledAt: tsz("scheduled_at"),
  approvedBy: uuid("approved_by"),
  createdBy: uuid("created_by"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const socialVariants = pgTable(
  "social_variants",
  {
    id: id(),
    postId: uuid("post_id").notNull().references(() => socialPosts.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").notNull().references(() => socialAccounts.id),
    text: text("text").notNull(),
    // P0: entrega manual assistida. published_manual exige URL real informada pelo operador.
    status: text("status").notNull().default("draft"),
    manualPublishedUrl: text("manual_published_url"),
    publishedAt: tsz("published_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("social_variant_uq").on(t.postId, t.accountId)],
);

/* ------------------------------------------------------------------ busca */
export const searchDocuments = pgTable(
  "search_documents",
  {
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    url: text("url").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    vertical: text("vertical"),
    body: text("body").notNull().default(""),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.entityType, t.entityId] })],
);

/* --------------------------------------------------- endereços antigos */
/** Slugs antigos continuam funcionando (redirect 308) quando o slug muda no CMS. */
export const slugRedirects = pgTable(
  "slug_redirects",
  {
    entityType: text("entity_type").notNull(),
    oldSlug: text("old_slug").notNull(),
    entityId: uuid("entity_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.entityType, t.oldSlug] }), index("slug_redirect_entity_idx").on(t.entityType, t.entityId)],
);
