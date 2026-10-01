import {
  pgTable,
  serial,
  varchar,
  integer,
  text,
  timestamp,
  pgEnum,
  index,
  primaryKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// All timestamps are timestamptz (absolute moments). Plain `timestamp` columns used to
// mix the database's local time (now()) with UTC (dates sent by the app), which showed
// times 1–2 h off whenever Postgres didn't run in UTC. See drizzle/0008.
export const movementTypeEnum = pgEnum("movement_type", ["restock", "use", "adjustment"]);
export const userRoleEnum = pgEnum("user_role", ["admin", "user"]);
// Stored as a key; the UI translates it (client/src/units.ts + i18n/translations.ts).
// Adding a unit = add it here, run `npm run generate` + `npm run migrate`, then add it
// to UNITS and its labels in both languages on the client.
export const productUnitEnum = pgEnum("product_unit", [
  "pcs",
  "boxes",
  "packs",
  "bottles",
  "tubes",
  "rolls",
  "pairs",
  "sets",
]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phone: varchar("phone", { length: 50 }),
  // NULL while an invite is pending: the user sets their own password via the emailed
  // link (see password_tokens). Login is impossible until then.
  passwordHash: varchar("password_hash", { length: 255 }),
  role: userRoleEnum("role").notNull().default("user"),
  // Embedded in every login token. Bumping it (logout, password change) revokes all of
  // this user's existing tokens; see middleware/auth.ts.
  tokenVersion: integer("token_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const passwordTokenPurposeEnum = pgEnum("password_token_purpose", ["invite", "reset"]);

/**
 * One-time links for setting a password ("invite" now; "reset" reserved for a future
 * forgot-password flow). Only a SHA-256 hash of the token is stored, so a database
 * leak doesn't expose usable links. A token is valid until expires_at, and only once
 * (used_at). See server/src/passwordTokens.ts.
 */
export const passwordTokens = pgTable(
  "password_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    purpose: passwordTokenPurposeEnum("purpose").notNull(),
    // timestamptz: compared against "now" for expiry, so it must be an absolute moment,
    // independent of the database server's time zone
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index("idx_password_tokens_user_id").on(t.userId),
  })
);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Storage locations, two levels deep:
 *   area  (parentId = null)  — e.g. "Cabinet A" / "Kast A", "Fridge" / "Koelkast"
 *   spot  (parentId = area)  — e.g. "Shelf 2" / "Plank 2", "Drawer 1" / "Lade 1"
 *
 * Every location carries a name per UI language, so the same shelf reads
 * "Cabinet A › Shelf 2" in English and "Kast A › Plank 2" in Dutch.
 * The two-level limit and name uniqueness within a parent are enforced by the
 * API (routes/locations.ts), not the database. See docs/LOCATIONS.md.
 */
export const locations = pgTable(
  "locations",
  {
    id: serial("id").primaryKey(),
    parentId: integer("parent_id").references((): AnyPgColumn => locations.id, {
      onDelete: "restrict", // an area can't be deleted while it still has spots
    }),
    nameEn: varchar("name_en", { length: 100 }).notNull(),
    nameNl: varchar("name_nl", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    parentIdx: index("idx_locations_parent_id").on(t.parentId),
  })
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(0),
    minQuantity: integer("min_quantity").notNull().default(5),
    unit: productUnitEnum("unit").notNull().default("pcs"),
    // Either an area or a spot. A product stored "somewhere in Cabinet A" points at the area.
    // Replaces the old free-text `location` column (see drizzle/0002 + 0003).
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "restrict" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    // Postgres doesn't index foreign keys on its own; these back the category/location
    // filters and the RESTRICT checks when a category or location is deleted.
    categoryIdx: index("idx_products_category_id").on(t.categoryId),
    locationIdx: index("idx_products_location_id").on(t.locationId),
  })
);

export const userPins = pgTable(
  "user_pins",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.productId] }),
  })
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    type: movementTypeEnum("type").notNull(),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    productIdx: index("idx_movements_product_id").on(t.productId),
    userIdx: index("idx_movements_user_id").on(t.userId),
  })
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type PasswordToken = typeof passwordTokens.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type NewLocation = typeof locations.$inferInsert;
export type UserPin = typeof userPins.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
export type NewStockMovement = typeof stockMovements.$inferInsert;
