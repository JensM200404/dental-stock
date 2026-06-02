import "dotenv/config";
import { db } from "./db/index.js";
import { products, categories } from "./db/schema.js";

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

const seedProducts = [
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

  // Insert categories and get their IDs back
  const insertedCategories = await db
    .insert(categories)
    .values(seedCategories.map((name) => ({ name })))
    .returning();

  // Build a name → id map
  const catMap = Object.fromEntries(insertedCategories.map((c) => [c.name, c.id]));

  // Replace category string with categoryId
  const productsWithIds = seedProducts.map(({ category, ...rest }) => ({
    ...rest,
    categoryId: catMap[category],
  }));

  await db.insert(products).values(productsWithIds);
  console.log("✅ Done! Seeded categories and 20 products.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
