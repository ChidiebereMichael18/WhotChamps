import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";

const RAW_SECRET = process.env.AUTH_SECRET;
if (!RAW_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("AUTH_SECRET must be set in production");
}
const SECRET = RAW_SECRET || "whot-dev-secret-change-in-production";
const TOKEN_TTL_SEC = 60 * 60 * 24 * 30; // 30 days

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function signSegment(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

/** Issues a standard 3-part HS256 JWT (header.payload.signature). */
export function signToken(playerId: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({ sub: playerId, iat: nowSec, exp: nowSec + TOKEN_TTL_SEC }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = signSegment(signingInput);
  return `${signingInput}.${signature}`;
}

/** Verifies a standard HS256 JWT and returns its subject (`sub`). */
export function verifyToken(token: unknown): { sub: string } | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) return null;

  // Verify HMAC-SHA256 signature in constant time before trusting any JSON
  const expected = signSegment(`${headerSeg}.${payloadSeg}`);
  const sigBuf = Buffer.from(sigSeg);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const header = JSON.parse(Buffer.from(headerSeg, "base64url").toString("utf8")) as {
      alg?: unknown;
      typ?: unknown;
    };
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;

    const data = JSON.parse(Buffer.from(payloadSeg, "base64url").toString("utf8")) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof data.sub !== "string" || typeof data.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) >= data.exp) return null;
    return { sub: data.sub };
  } catch {
    return null;
  }
}
