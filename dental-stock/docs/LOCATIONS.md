# Storage locations

How DentalStock models *where* a product is stored, and how those places are
shown in English and Dutch.

> **TL;DR** — Locations live in their own `locations` table as a two-level tree
> (**area → spot**, e.g. *Cabinet A → Shelf 2*). Every location has an English
> and a Dutch name. Products point at one location via `products.location_id`.
> The API sends both languages; the client picks one based on the UI language.
> Admins manage locations on **Locations** in the sidebar (`/admin/locations`).

---

## Contents

1. [Why a table instead of text](#1-why-a-table-instead-of-text)
2. [Data model](#2-data-model)
3. [Rules](#3-rules)
4. [API](#4-api)
5. [Migration from the old text column](#5-migration-from-the-old-text-column)
6. [Client](#6-client)
7. [Everyday tasks](#7-everyday-tasks)
8. [Extending it](#8-extending-it)
9. [Gotchas](#9-gotchas)

---

## 1. Why a table instead of text

Products used to have a free-text `location` column (`"Cabinet A, Shelf 2"`).
That had three problems:

| Problem | Example |
|---|---|
| Can't be translated | The app has no way to know that "Shelf" should read "Plank" in Dutch, or that "Sterilisation Room" is one word ("Sterilisatieruimte"). |
| Typos split locations | "Cabinet A" and "cabinet  A" became two different cabinets on the storage map. |
| Renaming is painful | Relabelling a shelf meant editing every product on it. |

With a table, each shelf exists once, has a name per language, and products
reference it by id. Renaming is one edit; translation is just a second name.

---

## 2. Data model

```mermaid
erDiagram
    LOCATIONS ||--o{ LOCATIONS : "parent_id (area has spots)"
    LOCATIONS ||--o{ PRODUCTS : "location_id"
    LOCATIONS {
        serial id PK
        integer parent_id FK "NULL = area, otherwise the spot's area"
        varchar name_en "required"
        varchar name_nl "required (falls back to name_en on input)"
        timestamp created_at
    }
    PRODUCTS {
        serial id PK
        integer location_id FK "NOT NULL - an area or a spot"
    }
```

Defined in `server/src/db/schema.ts` (`locations`, `products.locationId`).

### Two levels

| Level | `parent_id` | Examples (EN / NL) |
|---|---|---|
| **Area** | `NULL` | Cabinet A / Kast A · Fridge / Koelkast · Sterilisation Room / Sterilisatieruimte |
| **Spot** | id of an area | Shelf 2 / Plank 2 · Drawer 1 / Lade 1 |

A product can point at **a spot** (the normal case) *or* **directly at an area**
when it has no specific spot (e.g. everything in the "Cleaning Cupboard"). In the
UI those show as *"General"* / *"Algemeen"* within the area.

### Example rows

| id | parent_id | name_en | name_nl |
|---|---|---|---|
| 1 | NULL | Cabinet A | Kast A |
| 8 | 1 | Shelf 1 | Plank 1 |
| 9 | 1 | Shelf 2 | Plank 2 |
| 5 | NULL | Cleaning Cupboard | Poetskast |

A product with `location_id = 9` is in **Cabinet A › Shelf 2** /
**Kast A › Plank 2**. One with `location_id = 5` is in **Cleaning Cupboard** /
**Poetskast** (no spot).

---

## 3. Rules

| Rule | Enforced by |
|---|---|
| Max two levels — a spot's parent must be an area | API (`POST /api/locations`) |
| Names unique among siblings, case-insensitive, in *either* language | API (`nameTaken()` in `routes/locations.ts`) |
| English name required; empty Dutch name → copy of English | API (`readNames()`) |
| Every product has a location | DB: `products.location_id NOT NULL` |
| Product's location must exist | DB foreign key + API check (`locationExists()` in `routes/products.ts`) |
| Can't delete a location that holds products | DB `ON DELETE RESTRICT` + API returns a clear 409 first |
| Can't delete an area that still has spots | DB `ON DELETE RESTRICT` on `parent_id` + API 409 |
| Only admins create / rename / delete | `adminMiddleware` on those routes |
| Everyone can read the tree and assign existing locations to products | `authMiddleware` only |

The structural rules live in the API rather than the database to keep the
schema simple (Postgres can't express "max depth 2" without a trigger). If you
ever write to `locations` directly (psql, a script), follow them yourself.

---

## 4. API

All endpoints require login. Mutations require an admin.

### `GET /api/locations`

Returns areas with their spots nested. Unsorted — the client sorts by the
current language.

```json
[
  {
    "id": 1, "parentId": null, "nameEn": "Cabinet A", "nameNl": "Kast A",
    "productCount": 0,
    "children": [
      { "id": 8, "parentId": 1, "nameEn": "Shelf 1", "nameNl": "Plank 1", "productCount": 3, "children": [] }
    ]
  }
]
```

`productCount` counts products stored **directly** on that node. An area's
total is `area.productCount + sum(children.productCount)`.

### `POST /api/locations` (admin)

```json
{ "nameEn": "Shelf 4", "nameNl": "Plank 4", "parentId": 1 }
```

Omit `parentId` (or send `null`) to create an area. Responses:
`201` created row · `400` validation (missing name, parent is a spot, unknown
parent) · `409` name already used under this parent.

### `PUT /api/locations/:id` (admin)

```json
{ "nameEn": "Shelf 4", "nameNl": "Plank 4" }
```

Renames only; moving a spot to another area isn't supported (create a new spot,
move the products, delete the old one). `409` on a name clash.

### `DELETE /api/locations/:id` (admin)

`204` on success. `409` if products or spots still reference it.

### Products and movements

Product endpoints **take** a `locationId` and **return** the location flattened
into both languages, so the client never needs a second request:

```json
{
  "id": 217, "name": "Alginate Impression Material",
  "locationId": 14,
  "areaId": 3, "areaNameEn": "Cabinet C", "areaNameNl": "Kast C",
  "spotId": 14, "spotNameEn": "Shelf 1", "spotNameNl": "Plank 1"
}
```

For a product stored directly in an area, `locationId === areaId` and the
`spot*` fields are `null`.

`GET /api/movements/mine` returns the same six `area*`/`spot*` fields per row.

**How the flattening works** (`server/src/locationNames.ts`): the query joins
`locations` twice — the product's own location (`loc`) and its parent
(`loc_parent`). `toLocationNames()` then decides: no parent → `loc` is the area;
has a parent → the parent is the area and `loc` is the spot. Use
`locationSelect` + `joinLocation()` + `toLocationNames()` in any new query that
needs location names.

---

## 5. Migration from the old text column

Two migrations in `server/drizzle/`:

| File | What it does |
|---|---|
| `0002_locations_table.sql` | Creates `locations`, adds nullable `products.location_id`, then **backfills** (hand-written section at the bottom of the file). |
| `0003_drop_location_text.sql` | Makes `location_id` `NOT NULL` and drops the old `location` text column. |

They're split so the backfill runs between "column exists" and "column
required" — and so `drizzle-kit generate` never had to guess whether
`location_id` was a rename of `location` (it would have prompted interactively).

### What the backfill does

For each existing `products.location` string:

1. Text before the first comma → an **area** (deduplicated case-insensitively).
2. Text after the first comma → a **spot** in that area (also deduplicated).
3. Products are pointed at their spot, or at the area if there was no comma.
4. Products with an empty location go to an **"Unassigned" / "Niet toegewezen"**
   area so step 0003 can't fail.

The old text has no Dutch version, so **`name_nl` starts as a copy of
`name_en`**. The Locations page flags these as *Not translated* until an admin
gives them a Dutch name.

### Running it

```bash
cd server
pg_dump "$DATABASE_URL" -Fc -f before-locations.dump   # recommended backup
npm run migrate
```

Docker: `docker compose exec server npm run migrate`.

Then open **Locations** in the app and translate anything marked *Not translated*.

### Rolling back

The migrations are one-way (the text column is dropped). To undo, restore the
backup: `pg_restore --clean -d "$DATABASE_URL" before-locations.dump`, and check
out the code from before this change.

### Seeding

`npm run seed` wipes and recreates demo data, including locations with proper
Dutch names (`seedLocations` in `server/src/seed.ts`). Seed products refer to a
location by its English path, e.g. `location: "Cabinet A, Shelf 1"`; the seed
script maps that to the id and throws if a path doesn't exist.

---

## 6. Client

| File | Responsibility |
|---|---|
| `src/api.ts` | Types: `LocationNames` (fields on products/movements), `LocationNode` (tree), `ProductInput`; `locationsApi`. |
| `src/location.ts` | Pure helpers: pick a name for the language (`areaName`, `spotName`, `nodeName`, `locationLabel`), sort the tree, group products by area → spot, bilingual search. |
| `src/hooks.ts` → `useLocationTree()` | Fetches `GET /api/locations` (cache key `["locations"]`), sorted for the current language. |
| `components/LocationTag.tsx` | The green "Area › Spot" chip (`sm`/`md`) and the big hero version (`lg`). Takes `loc: LocationNames`. |
| `components/LocationPicker.tsx` | Two-step picker in the product form. Value is a location id. Admins get inline "+ New area / + New spot". |
| `pages/LocationsPage.tsx` | Admin page: add, rename (both languages), delete; flags untranslated names. |

### Language

Names are chosen at render time with `pickName(en, nl, lang)`: Dutch UI shows
`nameNl`, falling back to `nameEn` if empty; English UI shows `nameEn`. Because
the API always sends both, **switching language needs no refetch**.

### Search

`matchesSearch()` checks product name, category, **and location names in both
languages** — searching "plank 2" or "shelf 2" finds the same products whatever
the UI language. Useful when staff mix languages.

### Cache invalidation

`["locations"]` includes product counts, so invalidate it after:
creating/editing/deleting a product (product form, detail page) and any change
on the Locations page. Renaming a location also invalidates `["products-all"]`
and `["product"]`, because products embed the names.

### Linking

The inventory page filters by area with `?area=<areaId>` (used by the storage
map and the per-area chart on the Find page).

---

## 7. Everyday tasks

**Add a new cabinet with shelves** — Locations → *Add area* (EN + NL) →
*Add spot* under it for each shelf. Or, while adding a product, click
*+ New area* / *+ New spot* in the picker (admins only).

**Translate after migrating** — Locations → anything with a yellow
*Not translated* badge → pencil → fill in the Dutch name.

**Relabel a shelf** — Locations → pencil on that shelf. All products on it
update automatically.

**Remove a shelf** — move its products elsewhere first (edit each product), then
the delete button becomes active.

**Non-admin can't find the right shelf** — they pick the closest area (or ask an
admin); only admins can create locations, to keep the list clean.

---

## 8. Extending it

### Add a third language (e.g. French)

1. Schema: add `nameFr: varchar("name_fr", { length: 100 }).notNull().default("")`
   to `locations` → `npm run generate` → `npm run migrate`.
2. Server: include `nameFr` in `readNames()` / `nameTaken()` (`routes/locations.ts`),
   in `locationSelect` + `toLocationNames()` (`locationNames.ts`).
3. Client: add `areaNameFr`/`spotNameFr` to `LocationNames`, `nameFr` to
   `LocationNode`; extend `pickName()`; add an FR input to `NameForm`
   (Locations page) and `NewLocationForm` (picker).
4. Add `fr` to `i18n/translations.ts` (the UI side of a new language anyway).

### Allow deeper nesting (e.g. Room → Cabinet → Shelf)

The table already supports any depth via `parent_id`; the limit is in code:
remove the "parent must be an area" check in `POST /api/locations`, make
`toLocationNames()` walk up more than one parent (or switch to a recursive CTE),
and teach `LocationNames`/`LocationTag`/`LocationPicker` about a third level.

### Move a spot to another area

Not implemented. Add `parentId` to `PUT /api/locations/:id` with the same
validation as `POST` (target must be an area, name must be free there).

---

## 9. Gotchas

- **Don't write `products.location` anywhere** — the column is gone. Use `locationId`.
- **New product queries need the location join.** If a product response is
  missing `areaNameEn` etc., you forgot `joinLocation()` + `toLocationNames()`.
- **"Not translated" is a heuristic**: it flags names whose EN and NL text are
  identical. A name that's genuinely the same in both languages (a brand, a room
  number like "B12") will stay flagged — harmless.
- **Sorting is natural** (`Intl.Collator` with `numeric: true`), so "Shelf 10"
  comes after "Shelf 9". The server doesn't sort locations.
- **Uniqueness is checked against both languages** — you can't have a "Kast A"
  as the Dutch name of one area and the English name of another under the same
  parent.
