import { openDb } from "./db.js";
import { createApp } from "./app.js";
import bcrypt from "bcryptjs";
const db = openDb(process.env.DB_PATH || "events.sqlite");
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  db.prepare(
    "INSERT OR IGNORE INTO users(name,email,password,role) VALUES(?,?,?,'admin')",
  ).run(
    "Administrator",
    process.env.ADMIN_EMAIL.toLowerCase(),
    bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10),
  );
}
createApp(db, process.env.JWT_SECRET).listen(process.env.PORT || 5000, () =>
  console.log("API ready"),
);
