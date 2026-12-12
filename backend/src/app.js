import express from "express";
import cors from "cors";
import { configureAuth } from "./auth.js";
import { configureEvents } from "./events.js";
import { configureBookings } from "./bookings.js";
export function createApp(db, secret) {
  if (!secret) throw new Error("JWT_SECRET required");
  const app = express();
  app.use(cors());
  app.use(express.json());
  const { auth, admin } = configureAuth(app, db, secret);
  app.use("/api/events", auth);
  app.use("/api/bookings", auth);
  const getEvent = configureEvents(app, db, auth, admin);
  configureBookings(app, db, getEvent);
  app.use((req, res) => res.status(404).json({ message: "Route not found" }));
  app.use((err, req, res, next) => {
    if (!err.status) console.error(err);
    res
      .status(err.status || 500)
      .json({ message: err.status ? err.message : "Internal server error" });
  });
  return app;
}
