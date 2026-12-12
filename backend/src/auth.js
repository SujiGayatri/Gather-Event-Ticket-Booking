import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { clean, fail } from "./validation.js";
export function configureAuth(app, db, secret) {
  const auth = (req, res, next) => {
    try {
      const token = req.headers.authorization?.split(" ");
      if (token?.[0] !== "Bearer") throw Error();
      const { sub } = jwt.verify(token[1], secret);
      req.user = db
        .prepare("SELECT id,name,email,role FROM users WHERE id=?")
        .get(Number(sub));
      if (!req.user) throw Error();
      next();
    } catch {
      next(Object.assign(Error("Authentication required"), { status: 401 }));
    }
  };
  const admin = (req, res, next) =>
    req.user.role === "admin"
      ? next()
      : next(Object.assign(Error("Admin access required"), { status: 403 }));
  app.post("/api/auth/register", (req, res) => {
    const name = clean(req.body.name),
      email = clean(req.body.email).toLowerCase(),
      password = req.body.password;
    if (
      !name ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      fail(400, "Valid name, email and password (8–72 bytes) required");
    if (db.prepare("SELECT id FROM users WHERE email=?").get(email))
      fail(409, "Email already registered");
    const r = db
      .prepare("INSERT INTO users(name,email,password) VALUES(?,?,?)")
      .run(name, email, bcrypt.hashSync(password, 10));
    res
      .status(201)
      .json({ id: Number(r.lastInsertRowid), name, email, role: "user" });
  });
  app.post("/api/auth/login", (req, res) => {
    const u = db
      .prepare("SELECT * FROM users WHERE email=?")
      .get(clean(req.body.email).toLowerCase());
    if (
      !u ||
      typeof req.body.password !== "string" ||
      !bcrypt.compareSync(req.body.password, u.password)
    )
      fail(401, "Invalid credentials");
    if (req.body.role !== undefined && req.body.role !== u.role)
      fail(403, "Choose the sign-in option for your account role");
    const { password, ...user } = u;
    res.json({
      user,
      token: jwt.sign({ sub: String(u.id) }, secret, { expiresIn: "8h" }),
    });
  });
  return { auth, admin };
}
