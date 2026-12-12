import bcrypt from "bcryptjs";
import { afterEach, beforeEach, expect, it } from "vitest";
import { openDb } from "../src/db.js";
import { resetAdminPassword } from "../src/admin-password.js";

let db;
const nextPassword = "a-new-test-password";

beforeEach(() => {
  db = openDb(":memory:");
  const insert = db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)");
  insert.run("Admin", "admin@example.test", bcrypt.hashSync("old-test-password", 4), "admin");
  insert.run("Customer", "customer@example.test", bcrypt.hashSync("customer-test-password", 4), "user");
});

afterEach(() => db.close());

it("replaces only the configured administrator hash and preserves the account ID", () => {
  const rows = () => db.prepare("SELECT * FROM users ORDER BY id").all();
  const [admin, customer] = rows();
  resetAdminPassword(db, " ADMIN@example.test ", nextPassword);
  const [updatedAdmin, originalCustomer] = rows();
  expect(updatedAdmin).toEqual({ ...admin, password: updatedAdmin.password });
  expect(bcrypt.compareSync(nextPassword, updatedAdmin.password)).toBe(true);
  expect(bcrypt.compareSync("old-test-password", updatedAdmin.password)).toBe(false);
  expect(originalCustomer).toEqual(customer);
});

it("refuses a customer email, an unknown account and an invalid password", () => {
  const rows = () => db.prepare("SELECT * FROM users ORDER BY id").all();
  const before = rows();
  expect(() => resetAdminPassword(db, "customer@example.test", nextPassword)).toThrow(/administrator/i);
  expect(() => resetAdminPassword(db, "missing@example.test", nextPassword)).toThrow(/administrator/i);
  expect(() => resetAdminPassword(db, "admin@example.test", "short")).toThrow(/password/i);
  expect(rows()).toEqual(before);
});
