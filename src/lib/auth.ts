import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { newId } from "./id";

const COOKIE = "ss_session";
const SESSION_DAYS = 30; // logged out after 30 days without use
const DAY = 86_400_000;
// Cloudflare Workers allow at most 100,000 PBKDF2 iterations
const ITERATIONS = 100_000;

const enc = new TextEncoder();

function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toB64(salt)}$${toB64(bits)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, iter, saltB64, hashB64] = stored.split("$");
  if (algo !== "pbkdf2" || !iter || !saltB64 || !hashB64) return false;
  const bits = new Uint8Array(await pbkdf2(password, fromB64(saltB64), Number(iter)));
  const expected = fromB64(hashB64);
  if (bits.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
  return diff === 0;
}

async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Create a session and set the cookie. Call from a Server Action only. */
export async function startSession(userId: string) {
  const db = getDb();
  const token = toB64(crypto.getRandomValues(new Uint8Array(32)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const id = await sha256Hex(token);
  const now = Date.now();
  // Clean up expired sessions while we're here
  await db.batch([
    db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now)),
    db.insert(schema.sessions).values({ id, userId, expiresAt: now + SESSION_DAYS * DAY }),
  ]);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 400 * 24 * 60 * 60, // the server-side expiry is what really counts
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await getDb()
      .delete(schema.sessions)
      .where(eq(schema.sessions.id, await sha256Hex(token)));
  }
  jar.delete(COOKIE);
}

export type CurrentUser = { id: string; name: string; username: string; role: "owner" | "staff" };

/** The logged-in user, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const id = await sha256Hex(token);
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      username: schema.users.username,
      role: schema.users.role,
      expiresAt: schema.sessions.expiresAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, id))
    .limit(1);
  const row = rows[0];
  const now = Date.now();
  if (!row || row.expiresAt < now) return null;
  // Sliding expiry: extend when less than 29 days remain (at most one write a day)
  if (row.expiresAt - now < (SESSION_DAYS - 1) * DAY) {
    await db
      .update(schema.sessions)
      .set({ expiresAt: now + SESSION_DAYS * DAY })
      .where(eq(schema.sessions.id, id));
  }
  return { id: row.id, name: row.name, username: row.username, role: row.role };
});

/** Use at the top of every admin page and every Server Action. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/admin");
  return user;
}

export async function hasAnyUser(): Promise<boolean> {
  const r = await getDb()
    .select({ n: sql<number>`count(*)` })
    .from(schema.users);
  return (r[0]?.n ?? 0) > 0;
}

export { newId };
