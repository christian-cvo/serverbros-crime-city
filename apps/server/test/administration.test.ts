import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import express from "express";
import Database from "better-sqlite3";

const app = express();
const server = createServer(app);
let dir: string, origin: string;
let db: typeof import("../src/database/index");
let token: typeof import("../src/authentication/session").generateSessionToken;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "scc-admin-"));
  vi.stubEnv("DATABASE_PATH", join(dir, "game.db"));
  vi.stubEnv("SERVER_PASSWORD", randomUUID());
  vi.stubEnv("LOG_LEVEL", "error");
  db = await import("../src/database/index");
  const conn = db.initializeDatabase();
  conn
    .insert(db.schema.users)
    .values([
      { id: "member", username: "member", passwordHash: "not-a-login" },
      {
        id: "owner",
        username: "owner",
        role: "admin",
        passwordHash: "not-a-login",
      },
      {
        id: "blocked",
        username: "blocked",
        role: "admin",
        isBanned: true,
        passwordHash: "not-a-login",
      },
    ])
    .run();
  token = (await import("../src/authentication/session")).generateSessionToken;
  (await import("../src/administration/routes")).setupRoutes(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test port");
  origin = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  if (server.listening)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  db?.closeDatabase();
  vi.unstubAllEnvs();
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe.each(["/admin", "/api/v1/admin"])("%s", (prefix) => {
  it("only accepts an active administrator", async () => {
    async function status(id?: string) {
      const response = await fetch(origin + prefix + "/status", {
        headers: id ? { Authorization: `Bearer ${token(id)}` } : {},
      });
      await response.text();
      return response.status;
    }
    expect(await status()).toBe(401);
    expect(await status("member")).toBe(403);
    expect(await status("blocked")).toBe(403);
    expect(await status("owner")).toBe(200);
  });
});

it("does not report success until the snapshot is readable", async () => {
  const path = join(dir, "snapshots", "copy.db");
  await db.backupDatabase(path);
  const copy = new Database(path, { readonly: true });
  try {
    expect(copy.pragma("integrity_check", { simple: true })).toBe("ok");
    expect(copy.prepare("SELECT count(*) FROM users").pluck().get()).toBe(3);
  } finally {
    copy.close();
  }
});
