import bcrypt from "bcryptjs";

export function resetAdminPassword(db, email, password) {
  if (!email?.trim()) throw new Error("ADMIN_EMAIL is required.");
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error("ADMIN_PASSWORD must have at least 8 characters and at most 72 bytes.");
  }

  const result = db.prepare("UPDATE users SET password=? WHERE email=? AND role='admin'")
    .run(bcrypt.hashSync(password, 10), email.trim().toLowerCase());
  if (result.changes !== 1) throw new Error("No administrator matches ADMIN_EMAIL in this database.");
}
