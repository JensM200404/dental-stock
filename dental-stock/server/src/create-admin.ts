import "dotenv/config";
import bcrypt from "bcrypt";
import { db } from "./db/index.js";
import { users } from "./db/schema.js";

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/;

const [email, password, firstName = "Admin", lastName = "User"] = process.argv.slice(2);

if (!email || !password) {
  console.error("Usage: npx tsx src/create-admin.ts <email> <password> [firstName] [lastName]");
  process.exit(1);
}
if (!PASSWORD_REGEX.test(password)) {
  console.error(
    "Password needs 8+ characters, an uppercase letter, a number and a special character."
  );
  process.exit(1);
}

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const [created] = await db
    .insert(users)
    .values({ firstName, lastName, email: email.trim().toLowerCase(), passwordHash, role: "admin" })
    .returning();
  console.log(`Admin created: ${created.email} (id ${created.id})`);
  process.exit(0);
} catch (err: any) {
  if (err?.code === "23505") console.error("A user with that email already exists.");
  else console.error("Failed:", String(err));
  process.exit(1);
}
