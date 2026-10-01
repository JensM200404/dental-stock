import "dotenv/config";
import { isNotNull } from "drizzle-orm";
import { db } from "./db/index.js";
import { products, categories, locations, type NewProduct } from "./db/schema.js";

const seedCategories = [
  "Gloves & PPE",
  "Anaesthetics",
  "Filling Materials",
  "Impression Materials",
  "Sterilisation",
  "Instruments",
  "Cleaning Supplies",
  "Orthodontics",
  "Endodontics",
  "Prosthetics",
  "Other",
];

// Storage areas and the spots inside them, in English and Dutch.
// Products below refer to these by their English path: "Area, Spot" or just "Area".
const seedLocations: { en: string; nl: string; spots: { en: string; nl: string }[] }[] = [
  {
    en: "Cabinet A",
    nl: "Kast A",
    spots: [
      { en: "Shelf 1", nl: "Plank 1" },
      { en: "Shelf 2", nl: "Plank 2" },
      { en: "Shelf 3", nl: "Plank 3" },
    ],
  },
  {
    en: "Cabinet B",
    nl: "Kast B",
    spots: [
      { en: "Shelf 1", nl: "Plank 1" },
      { en: "Shelf 2", nl: "Plank 2" },
      { en: "Shelf 3", nl: "Plank 3" },
    ],
  },
  { en: "Cabinet C", nl: "Kast C", spots: [{ en: "Shelf 1", nl: "Plank 1" }] },
  {
    en: "Cabinet D",
    nl: "Kast D",
    spots: [
      { en: "Shelf 1", nl: "Plank 1" },
      { en: "Shelf 2", nl: "Plank 2" },
    ],
  },
  { en: "Fridge", nl: "Koelkast", spots: [{ en: "Drawer 1", nl: "Lade 1" }] },
  {
    en: "Sterilisation Room",
    nl: "Sterilisatieruimte",
    spots: [
      { en: "Shelf 1", nl: "Plank 1" },
      { en: "Shelf 2", nl: "Plank 2" },
    ],
  },
  { en: "Cleaning Cupboard", nl: "Poetskast", spots: [] },
];

// `unit` is typed from the product_unit enum, so a typo here fails type-checking.
interface SeedProduct {
  name: string;
  category: string;
  quantity: number;
  minQuantity: number;
  unit: NewProduct["unit"];
  location: string;
  notes: string | null;
}

const seedProducts: SeedProduct[] = [
  {
    name: "Nitrile Gloves S",
    category: "Gloves & PPE",
    quantity: 8,
    minQuantity: 10,
    unit: "boxes",
    location: "Cabinet A, Shelf 1",
    notes: "100 gloves per box",
  },
  {
    name: "Nitrile Gloves M",
    category: "Gloves & PPE",
    quantity: 3,
    minQuantity: 10,
    unit: "boxes",
    location: "Cabinet A, Shelf 1",
    notes: "100 gloves per box",
  },
  {
    name: "Nitrile Gloves L",
    category: "Gloves & PPE",
    quantity: 12,
    minQuantity: 10,
    unit: "boxes",
    location: "Cabinet A, Shelf 1",
    notes: "100 gloves per box",
  },
  {
    name: "Surgical Face Masks",
    category: "Gloves & PPE",
    quantity: 2,
    minQuantity: 5,
    unit: "boxes",
    location: "Cabinet A, Shelf 2",
    notes: "50 masks per box",
  },
  {
    name: "Safety Glasses",
    category: "Gloves & PPE",
    quantity: 6,
    minQuantity: 4,
    unit: "pcs",
    location: "Cabinet A, Shelf 3",
    notes: null,
  },
  {
    name: "Lidocaine 2% Carpules",
    category: "Anaesthetics",
    quantity: 0,
    minQuantity: 20,
    unit: "pcs",
    location: "Fridge, Drawer 1",
    notes: "Keep refrigerated",
  },
  {
    name: "Articaine 4% Carpules",
    category: "Anaesthetics",
    quantity: 34,
    minQuantity: 20,
    unit: "pcs",
    location: "Fridge, Drawer 1",
    notes: "Keep refrigerated",
  },
  {
    name: "Dental Needles Short",
    category: "Anaesthetics",
    quantity: 4,
    minQuantity: 10,
    unit: "boxes",
    location: "Cabinet B, Shelf 1",
    notes: "100 per box",
  },
  {
    name: "Composite Resin A2",
    category: "Filling Materials",
    quantity: 7,
    minQuantity: 5,
    unit: "pcs",
    location: "Cabinet B, Shelf 2",
    notes: "3M Filtek Z250",
  },
  {
    name: "Composite Resin A3",
    category: "Filling Materials",
    quantity: 2,
    minQuantity: 5,
    unit: "pcs",
    location: "Cabinet B, Shelf 2",
    notes: "3M Filtek Z250",
  },
  {
    name: "Glass Ionomer Cement",
    category: "Filling Materials",
    quantity: 9,
    minQuantity: 4,
    unit: "pcs",
    location: "Cabinet B, Shelf 3",
    notes: null,
  },
  {
    name: "Dental Bonding Agent",
    category: "Filling Materials",
    quantity: 3,
    minQuantity: 3,
    unit: "bottles",
    location: "Cabinet B, Shelf 2",
    notes: "Store away from light",
  },
  {
    name: "Alginate Impression Material",
    category: "Impression Materials",
    quantity: 6,
    minQuantity: 3,
    unit: "packs",
    location: "Cabinet C, Shelf 1",
    notes: null,
  },
  {
    name: "Vinyl Polysiloxane (Heavy)",
    category: "Impression Materials",
    quantity: 1,
    minQuantity: 3,
    unit: "pcs",
    location: "Cabinet C, Shelf 1",
    notes: "Expiry check monthly",
  },
  {
    name: "Sterilisation Pouches",
    category: "Sterilisation",
    quantity: 15,
    minQuantity: 10,
    unit: "boxes",
    location: "Sterilisation Room, Shelf 1",
    notes: "200 per box",
  },
  {
    name: "Autoclave Tape",
    category: "Sterilisation",
    quantity: 4,
    minQuantity: 5,
    unit: "rolls",
    location: "Sterilisation Room, Shelf 1",
    notes: null,
  },
  {
    name: "Enzymatic Cleaner",
    category: "Sterilisation",
    quantity: 2,
    minQuantity: 3,
    unit: "bottles",
    location: "Sterilisation Room, Shelf 2",
    notes: "1L bottles",
  },
  {
    name: "Disposable Saliva Ejectors",
    category: "Cleaning Supplies",
    quantity: 18,
    minQuantity: 10,
    unit: "boxes",
    location: "Cabinet D, Shelf 1",
    notes: "100 per box",
  },
  {
    name: "Dental Bibs",
    category: "Cleaning Supplies",
    quantity: 0,
    minQuantity: 5,
    unit: "packs",
    location: "Cabinet D, Shelf 2",
    notes: "125 per pack",
  },
  {
    name: "Surface Disinfectant Spray",
    category: "Cleaning Supplies",
    quantity: 5,
    minQuantity: 4,
    unit: "bottles",
    location: "Cleaning Cupboard",
    notes: "500ml bottles",
  },
];

async function seed() {
  console.log("🌱 Seeding database...");
  await db.delete(products);
  await db.delete(categories);
  // spots before areas: the parent_id foreign key won't let an area go while it has spots
  await db.delete(locations).where(isNotNull(locations.parentId));
  await db.delete(locations);

  // Insert areas, then their spots, and remember "Area, Spot" → id
  const locMap: Record<string, number> = {};
  for (const area of seedLocations) {
    const [a] = await db.insert(locations).values({ nameEn: area.en, nameNl: area.nl }).returning();
    locMap[area.en] = a.id;
    for (const spot of area.spots) {
      const [sp] = await db
        .insert(locations)
        .values({ nameEn: spot.en, nameNl: spot.nl, parentId: a.id })
        .returning();
      locMap[`${area.en}, ${spot.en}`] = sp.id;
    }
  }

  // Insert categories and get their IDs back
  const insertedCategories = await db
    .insert(categories)
    .values(seedCategories.map((name) => ({ name })))
    .returning();

  // Build a name → id map
  const catMap = Object.fromEntries(insertedCategories.map((c) => [c.name, c.id]));

  // Replace category and location strings with their ids
  const productsWithIds = seedProducts.map(({ category, location, ...rest }) => {
    if (!(location in locMap)) throw new Error(`Seed product "${rest.name}" uses unknown location "${location}"`);
    return { ...rest, categoryId: catMap[category], locationId: locMap[location] };
  });

  await db.insert(products).values(productsWithIds);
  console.log("✅ Done! Seeded categories, locations and 20 products.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
