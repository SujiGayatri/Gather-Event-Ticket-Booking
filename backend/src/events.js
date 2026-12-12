import { clean, fail, eventView, money, positive } from "./validation.js";
export function configureEvents(app, db, auth, admin) {
  const getEvent = (id) => {
    const e = db
      .prepare("SELECT * FROM events WHERE id=? AND deleted=0")
      .get(id);
    if (!e) fail(404, "Event not found");
    return e;
  };
  const validateEvent = (b) => {
    const { code, name, venue, category } = Object.fromEntries(
      ["code", "name", "venue", "category"].map((k) => [k, clean(b[k])]),
    );
    const date = new Date(b.date);
    if (
      !code ||
      !name ||
      !venue ||
      !category ||
      !b.date ||
      !Number.isFinite(date.getTime()) ||
      !money(b.price) ||
      !Number.isSafeInteger(b.seats) ||
      b.seats < 0
    )
      fail(
        400,
        "Valid code, name, venue, category, date, price and seats required",
      );
    return [
      code.toUpperCase(),
      name,
      venue,
      category,
      date.toISOString(),
      Math.round(b.price * 100),
      b.seats,
    ];
  };
  const list = (req, res) => {
    const inventory = req.path === "/api/admin/events";
    const now = new Date().toISOString();
    let sql = "SELECT * FROM events WHERE deleted=0";
    const args = [];
    if (!inventory) {
      sql += " AND date>?";
      args.push(now);
    }
    for (const k of ["name", "venue", "category"])
      if (clean(req.query[k])) {
        sql += ` AND instr(lower(${k}),lower(?))>0`;
        args.push(clean(req.query[k]));
      }
    for (const [k, op] of [
      ["from", ">="],
      ["to", "<="],
    ])
      if (req.query[k]) {
        const d = new Date(req.query[k]);
        if (!Number.isFinite(d.getTime())) fail(400, "Invalid date filter");
        if (k === "to" && /^\d{4}-\d{2}-\d{2}$/.test(req.query[k]))
          d.setUTCHours(23, 59, 59, 999);
        sql += ` AND date${op}?`;
        args.push(d.toISOString());
      }
    for (const [k, op] of [
      ["minPrice", ">="],
      ["maxPrice", "<="],
    ])
      if (req.query[k] !== undefined && req.query[k] !== "") {
        const n = Number(req.query[k]);
        if (!money(n)) fail(400, "Invalid price filter");
        sql += ` AND price${op}?`;
        args.push(Math.round(n * 100));
      }
    const events = db
      .prepare(sql + " ORDER BY date")
      .all(...args)
      .map(eventView);
    if (!inventory) return res.json(events);
    const overview = db
      .prepare(
        "SELECT COUNT(*) AS total, COUNT(CASE WHEN date>? THEN 1 END) AS upcoming, COALESCE(SUM(CASE WHEN date>? THEN seats END),0) AS seats FROM events WHERE deleted=0",
      )
      .get(now, now);
    res.json({ events, overview });
  };
  app.get("/api/admin/events", auth, admin, list);
  app.get("/api/events", list);
  app.get("/api/events/search", list);
  app.post("/api/events", admin, (req, res) => {
    const values = validateEvent(req.body);
    if (db.prepare("SELECT id FROM events WHERE code=?").get(values[0]))
      fail(409, "Event code already exists");
    const r = db
      .prepare(
        "INSERT INTO events(code,name,venue,category,date,price,seats) VALUES(?,?,?,?,?,?,?)",
      )
      .run(...values);
    res.status(201).json(eventView(getEvent(Number(r.lastInsertRowid))));
  });
  app.put("/api/events/:id", admin, (req, res) => {
    const e = getEvent(req.params.id);
    const values = validateEvent({ ...eventView(e), ...req.body });
    if (
      db
        .prepare("SELECT id FROM events WHERE code=? AND id<>?")
        .get(values[0], e.id)
    )
      fail(409, "Event code already exists");
    db.prepare(
      "UPDATE events SET code=?,name=?,venue=?,category=?,date=?,price=?,seats=? WHERE id=?",
    ).run(...values, e.id);
    res.json(eventView(getEvent(e.id)));
  });
  app.delete("/api/events/:id", admin, (req, res) => {
    const e = getEvent(req.params.id);
    if (
      db
        .prepare(
          "SELECT id FROM bookings WHERE eventId=? AND status='confirmed'",
        )
        .get(e.id)
    )
      fail(409, "Cannot delete an event with confirmed bookings");
    db.prepare("UPDATE events SET deleted=1 WHERE id=?").run(e.id);
    res.status(204).end();
  });
  app.post("/api/events/:id/add-seats", admin, (req, res) => {
    const e = getEvent(req.params.id),
      n = req.body.seats;
    if (!positive(n) || !Number.isSafeInteger(e.seats + n))
      fail(400, "Seats must be a positive whole number");
    db.prepare("UPDATE events SET seats=seats+? WHERE id=?").run(n, e.id);
    res.json(eventView(getEvent(e.id)));
  });
  return getEvent;
}
