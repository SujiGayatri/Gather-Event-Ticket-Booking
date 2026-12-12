import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

test("admin inventory and customer booking lifecycle", async (t) => {
  const temp = await mkdtemp(join(tmpdir(), "gather-browser-"));
  const password = randomUUID();
  const api = "http://127.0.0.1:15201/api";
  const ui = "http://127.0.0.1:15202";
  const processes = [];
  t.after(async () => {
    await Promise.all(
      processes.map(
        (p) =>
          new Promise((resolve) => {
            if (p.exitCode !== null || p.signalCode) return resolve();
            p.once("exit", resolve);
            p.kill();
          }),
      ),
    );
    await rm(temp, { recursive: true, force: true });
  });
  function start(args, env) {
    processes.push(
      spawn(process.execPath, args, {
        env: { ...process.env, ...env },
        stdio: "inherit",
        windowsHide: true,
      }),
    );
  }
  start(["../backend/src/server.js"], {
    PORT: "15201",
    DB_PATH: join(temp, "test.sqlite"),
    JWT_SECRET: randomUUID(),
    ADMIN_EMAIL: "admin@example.test",
    ADMIN_PASSWORD: password,
  });
  start(
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "15202",
      "--strictPort",
    ],
    { VITE_API_URL: api },
  );
  for (const url of [api + "/events", ui]) {
    await assert.doesNotReject(async () => {
      for (let i = 0; i < 80; i++) {
        try {
          await fetch(url);
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
      throw Error("Server unavailable " + url);
    });
  }
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(6000);
  async function screenshot(name) {
    if (!process.env.GATHER_SCREENSHOTS) return;
    await mkdir("../docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "../docs/screenshots/" + name + ".png",
      fullPage: true,
    });
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  async function credentials(email) {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
  }
  await page.goto(ui);
  await screenshot("login");
  await button("Admin Login").click();
  await credentials("admin@example.test");
  await button("Sign in").click();
  await button("+ Create event").click();
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 16);
  for (const [key, value] of Object.entries({
    code: "LIVE-01",
    name: "Jazz at the Courtyard",
    venue: "Bengaluru Arts Centre",
    category: "Concert",
    "Date and time": date,
    price: "350",
    seats: "10",
  }))
    await page.getByLabel(key, { exact: true }).last().fill(value);
  await button("Save event").click();
  await page.getByRole("heading", { name: "Jazz at the Courtyard" }).waitFor();
  await screenshot("admin");
  assert.equal(await button("Book tickets").count(), 0);
  await button("Sign out").click();
  await button("New here? Create an account").click();
  await page.getByLabel("Name", { exact: true }).fill("Asha");
  await credentials("asha@example.test");
  await button("Register").click();
  await button("Book tickets").waitFor();
  await page.reload();
  await page.getByLabel("Ticket quantity").fill("2");
  await screenshot("events");
  page.once("dialog", async (dialog) => {
    assert.match(dialog.message(), /700/);
    await dialog.accept();
  });
  await button("Book tickets").click();
  await page.getByText("Tickets booked", { exact: true }).waitFor();
  await button("My bookings").click();
  await page.getByText("confirmed", { exact: true }).waitFor();
  await screenshot("bookings");
  page.once("dialog", (d) => d.accept());
  await button("Cancel booking").click();
  await page.getByText("cancelled", { exact: true }).waitFor();
  await button("Explore").click();
  await page.getByText("10 seats left").waitFor();
});
