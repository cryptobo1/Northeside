import "server-only";
import { passProviderFromEnv } from "@northeside/core";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getCtx } from "../ctx";

export const passProvider = () => {
  const ctx = getCtx();
  return passProviderFromEnv(ctx.deployment.chainId, process.env, ctx);
};

/** Same requirement as the session cookie: never fall back to an empty key, which anyone could forge. */
function stateSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars)");
  return s;
}

/** CSRF state for the QIE Pass round trip, bound to the user and expiring after 15 minutes. */
export function signState(userId: string) {
  const t = Date.now().toString(36);
  const mac = createHmac("sha256", stateSecret()).update(`pass:${userId}:${t}`).digest("base64url");
  return `${t}.${mac}`;
}

export function checkState(userId: string, state: string) {
  const [t, mac] = state.split(".");
  if (!t || !mac) return false;
  const expected = createHmac("sha256", stateSecret()).update(`pass:${userId}:${t}`).digest("base64url");
  if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return false;
  return Date.now() - parseInt(t, 36) < 15 * 60_000;
}
