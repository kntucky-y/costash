import { createHmac, timingSafeEqual } from "node:crypto";

export const KEY_COOKIE = "key";

/**
 * What an unlocked device keeps in its cookie. The secret is the database address, which holds a
 * long random password. Changing that or the passphrase locks every device.
 */
export const deviceKey = (passphrase: string, secret: string) =>
  createHmac("sha256", secret).update(passphrase).digest("base64url");

/**
 * Tells visitors apart when limiting passphrase tries, without storing their address. One home or
 * phone can use endless IPv6 addresses, but they share the first four groups.
 */
export function clientKey(address: string, secret: string) {
  const [start = "", end] = address.split("::");
  const groups = end === undefined ? start.split(":") : [...start.split(":"), "0", "0", "0"];
  const isIPv6 = address.includes(":") && !address.includes(".");
  const network = isIPv6 ? groups.slice(0, 4).join(":") : address;
  return createHmac("sha256", secret).update(`client:${network}`).digest("base64url");
}

/** Compares two secrets without giving away how much of them matched. */
export function isSame(a: string, b: string) {
  const digest = (value: string) => createHmac("sha256", "compare").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
