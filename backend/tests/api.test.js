import { beforeEach, afterEach, describe, it, expect } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../src/db.js";
import { createApp } from "../src/app.js";
let db, dir, api, admin, user, other, event;
const future = () => new Date(Date.now() + 86400000).toISOString();
const payload = () => ({
  code: "EV1",
  name: "Music night",
  venue: "City hall",
  category: "concert",
  date: future(),
  price: 125.5,
  seats: 5,
});
const call = (method, path, token, body) => {
  let r = api[method]("/api" + path);
  if (token) r = r.set("Authorization", "Bearer " + token);
  return body === undefined ? r : r.send(body);
};
async function login(email) {
  return (
    await call("post", "/auth/login", null, { email, password: "password123" })
  ).body.token;
}
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "gather-"));
  db = openDb(join(dir, "test.sqlite"));
  api = request(createApp(db, "test-secret"));
  db.prepare(
    "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')",
  ).run("Admin", "admin@test.com", bcrypt.hashSync("password123", 4));
  for (const email of ["user@test.com", "other@test.com"])
    await call("post", "/auth/register", null, {
      name: "User",
      email,
      password: "password123",
      role: "admin",
    });
  admin = await login("admin@test.com");
  user = await login("user@test.com");
  other = await login("other@test.com");
  event = (await call("post", "/events", admin, payload())).body;
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});
const seats = () =>
  db.prepare("SELECT seats FROM events WHERE id=?").get(event.id).seats;
const book = (n = 2) =>
  call("post", `/events/${event.id}/book`, user, { tickets: n });
const cancel = (id, token = user) =>
  call("post", `/bookings/${id}/cancel`, token, {});
describe("Authentication and events", () => {
  it("requires authentication and prevents role escalation", async () => {
    expect((await call("get", "/events")).status).toBe(401);
    expect((await call("post", "/events", user, payload())).status).toBe(403);
  });
  it("rejects duplicate email and invalid credentials", async () => {
    expect(
      (
        await call("post", "/auth/register", null, {
          name: "U",
          email: "user@test.com",
          password: "password123",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await call("post", "/auth/login", null, {
          email: "user@test.com",
          password: "wrong",
        })
      ).status,
    ).toBe(401);
  });
  it("rejects duplicate codes on create and update", async () => {
    expect((await call("post", "/events", admin, payload())).status).toBe(409);
    const second = await call("post", "/events", admin, {
      ...payload(),
      code: "EV2",
    });
    expect(
      (await call("put", `/events/${second.body.id}`, admin, { code: "ev1" }))
        .status,
    ).toBe(409);
  });
  it("filters by all supported fields", async () => {
    expect(
      (
        await call(
          "get",
          "/events/search?name=music&venue=city&category=concert&minPrice=100&maxPrice=130&from=2000-01-01&to=2099-01-01",
          user,
        )
      ).body,
    ).toHaveLength(1);
    expect(
      (await call("get", "/events/search?maxPrice=100", user)).body,
    ).toHaveLength(0);
  });
  it("updates, adds seats and deletes", async () => {
    expect(
      (await call("put", `/events/${event.id}`, admin, { name: "New" })).body
        .name,
    ).toBe("New");
    expect(
      (await call("post", `/events/${event.id}/add-seats`, admin, { seats: 3 }))
        .body.seats,
    ).toBe(8);
    expect((await call("delete", `/events/${event.id}`, admin)).status).toBe(
      204,
    );
    expect((await call("get", "/events", user)).body).toHaveLength(0);
  });
});
describe("Booking rules", () => {
  it("stores booking and original price, decreases seats", async () => {
    const r = await book();
    expect(r.status).toBe(201);
    expect(r.body.totalPrice).toBe(251);
    expect(seats()).toBe(3);
    await call("put", `/events/${event.id}`, admin, { price: 200 });
    expect((await call("get", "/bookings/me", user)).body[0].totalPrice).toBe(
      251,
    );
    expect((await call("get", "/bookings/me", other)).body).toHaveLength(0);
  });
  it.each([0, -1, 1.5, "2", null, 6])(
    "rejects invalid quantity %s without changing seats",
    async (n) => {
      expect((await book(n)).status).toBeGreaterThanOrEqual(400);
      expect(seats()).toBe(5);
    },
  );
  it("rejects past events", async () => {
    await call("put", `/events/${event.id}`, admin, {
      date: "2000-01-01T00:00:00Z",
    });
    expect((await book()).status).toBe(400);
    expect(seats()).toBe(5);
  });
  it("prevents overselling concurrent requests", async () => {
    const results = await Promise.all([book(4), book(4)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(seats()).toBe(1);
  });
  it("only owner can cancel, restores seats once", async () => {
    const b = (await book()).body;
    expect((await cancel(b.id, other)).status).toBe(403);
    expect(seats()).toBe(3);
    expect((await cancel(b.id)).status).toBe(200);
    expect(seats()).toBe(5);
    expect((await cancel(b.id)).status).toBe(409);
    expect(seats()).toBe(5);
    expect((await call("get", "/bookings/me", user)).body[0].status).toBe(
      "cancelled",
    );
  });
  it("cannot cancel after event starts", async () => {
    const b = (await book()).body;
    await call("put", `/events/${event.id}`, admin, {
      date: "2000-01-01T00:00:00Z",
    });
    expect((await cancel(b.id)).status).toBe(400);
    expect(seats()).toBe(3);
  });
});

it("rejects a valid password at the wrong role entrance", async () => {
  for (const [email, role] of [
    ["user@test.com", "admin"],
    ["admin@test.com", "user"],
  ]) {
    const result = await call("post", "/auth/login", null, {
      email,
      password: "password123",
      role,
    });
    expect(result.status).toBe(403);
    expect(result.body.token).toBeUndefined();
  }
});

it("provides an admin inventory including past events and unfiltered totals", async () => {
  await call("post", "/events", admin, {
    ...payload(),
    code: "PAST",
    date: "2000-01-01",
  });
  expect((await call("get", "/admin/events", user)).status).toBe(403);
  const result = await call("get", "/admin/events?name=missing", admin);
  expect(result.body).toEqual({
    events: [],
    overview: { total: 2, upcoming: 1, seats: 5 },
  });
  expect((await call("get", "/admin/events", admin)).body.events).toHaveLength(
    2,
  );
});
