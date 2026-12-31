import { createHmac, timingSafeEqual } from "node:crypto";

export const KEY_COOKIE = "key";

/**
 * What an unlocked device keeps in its cookie. It can't be made without the server's secret, and
 * it stops working when the passphrase changes.
 */
export const deviceKey = (passphrase: string, secret: string) =>
  createHmac("sha256", secret).update(passphrase).digest("base64url");

/** Compares two secrets without giving away how much of them matched. */
export function isSame(a: string, b: string) {
  const digest = (value: string) => createHmac("sha256", "compare").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
