import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resetAdminPassword } from "./admin-password.js";

const { DB_PATH, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const path = DB_PATH || "events.sqlite";
let db;
try {
  if (!existsSync(path)) throw new Error("The configured SQLite database does not exist.");
  db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout=5000");
  resetAdminPassword(db, ADMIN_EMAIL, ADMIN_PASSWORD);
  console.log("Administrator password updated.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  db?.close();
}
