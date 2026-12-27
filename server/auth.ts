import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Query } from "./db.js";

// One person, one passcode, for now. Everything that asks "who is this?" goes through viewer(),
// so real sign-in later means changing this file and nothing else.
export type Viewer = { owner: string; canEdit: boolean };

const COOKIE = "juhilog_key";
const YEAR = 60 * 60 * 24 * 365;
const OWNER = "juhi";

const passcode = () => (process.env.JUHILOG_PASSCODE ?? "").trim();
export const hasPasscode = () => passcode().length > 0;

const sha = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

// The signing key comes from the passcode, so changing the passcode locks every device again.
const sign = (expires: number) =>
  createHmac("sha256", sha(`juhilog:${passcode()}`)).update(`v1.${expires}`).digest("base64url");

/** The AniList sign-in is stored scrambled. Changing the passcode makes it unreadable, so you'd connect again. */
const vault = () => sha(`juhilog-vault:${passcode()}`);
export function hide(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", vault(), iv), body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function show(hidden: string) {
  try {
    const b = Buffer.from(hidden, "base64url"), d = createDecipheriv("aes-256-gcm", vault(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return d.update(b.subarray(28), undefined, "utf8") + d.final("utf8");
  } catch { return null; }
}

export function viewer(req: Request): Viewer {
  const locked = { owner: OWNER, canEdit: false };
  if (!hasPasscode()) return locked;
  const raw = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  const [version, expires, mac] = (raw?.slice(COOKIE.length + 1) ?? "").split(".");
  if (version !== "v1" || !mac || !(Number(expires) > Date.now() / 1000)) return locked;
  return { owner: OWNER, canEdit: same(mac, sign(Number(expires))) };
}

export function keyCookie(req: Request, on: boolean) {
  const secure = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const expires = Math.floor(Date.now() / 1000) + YEAR;
  const value = on ? `v1.${expires}.${sign(expires)}` : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${on ? YEAR : 0}${secure ? "; Secure" : ""}`;
}

/** Eight tries per visitor and sixty in total every fifteen minutes. */
export async function tryPasscode(q: Query, req: Request, guess: string): Promise<"ok" | "wrong" | "slow down"> {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const who = sha(`juhilog-visitor:${ip}`).toString("hex").slice(0, 32);
  await q(`delete from unlock_attempts where at < now() - interval '15 minutes'`);
  const [n] = await q(
    `select count(*)::int as total, (count(*) filter (where who = $1))::int as mine from unlock_attempts`,
    [who],
  );
  if (n.mine >= 8 || n.total >= 60) return "slow down";
  if (hasPasscode() && same(guess.trim(), passcode())) return "ok";
  await q(`insert into unlock_attempts (who) values ($1)`, [who]);
  return "wrong";
}
