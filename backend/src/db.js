import { DatabaseSync } from "node:sqlite";
export function openDb(path = "events.sqlite") {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user');
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL, date TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0), seats INTEGER NOT NULL CHECK(seats>=0), deleted INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), eventId INTEGER NOT NULL REFERENCES events(id), tickets INTEGER NOT NULL CHECK(tickets>0), total INTEGER NOT NULL, bookedAt TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed');`);
  return db;
}
export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
