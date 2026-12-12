import { transaction } from "./db.js";
import { fail, positive } from "./validation.js";
export function configureBookings(app, db, getEvent) {
  app.post("/api/events/:id/book", (req, res) => {
    const n = req.body.tickets;
    if (!positive(n)) fail(400, "Tickets must be a positive whole number");
    const result = transaction(db, () => {
      const e = getEvent(req.params.id);
      if (e.date <= new Date().toISOString())
        fail(400, "Event has already started");
      if (n > e.seats) fail(409, "Not enough seats available");
      if (!Number.isSafeInteger(n * e.price))
        fail(400, "Total price too large");
      db.prepare("UPDATE events SET seats=seats-? WHERE id=?").run(n, e.id);
      const r = db
        .prepare(
          "INSERT INTO bookings(userId,eventId,tickets,total,bookedAt) VALUES(?,?,?,?,?)",
        )
        .run(req.user.id, e.id, n, n * e.price, new Date().toISOString());
      return {
        id: Number(r.lastInsertRowid),
        tickets: n,
        totalPrice: (n * e.price) / 100,
        status: "confirmed",
      };
    });
    res.status(201).json(result);
  });
  app.get("/api/bookings/me", (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT b.*,e.name,e.venue,e.date,e.code FROM bookings b JOIN events e ON e.id=b.eventId WHERE b.userId=? ORDER BY b.id DESC",
        )
        .all(req.user.id)
        .map(({ total, ...b }) => ({ ...b, totalPrice: total / 100 })),
    ),
  );
  app.post("/api/bookings/:id/cancel", (req, res) => {
    transaction(db, () => {
      const b = db
        .prepare("SELECT * FROM bookings WHERE id=?")
        .get(req.params.id);
      if (!b) fail(404, "Booking not found");
      if (b.userId !== req.user.id) fail(403, "Not your booking");
      if (b.status === "cancelled") fail(409, "Booking already cancelled");
      const e = getEvent(b.eventId);
      if (e.date <= new Date().toISOString())
        fail(400, "Event has already started");
      db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(b.id);
      db.prepare("UPDATE events SET seats=seats+? WHERE id=?").run(
        b.tickets,
        e.id,
      );
    });
    res.json({ status: "cancelled" });
  });
}
