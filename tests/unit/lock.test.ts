import { expect, it } from "vitest";
import { clientKey, deviceKey, isSame } from "@/lib/lock";

it("makes a key that depends on both the passphrase and the secret", () => {
  const key = deviceKey("correct horse battery", "secret");
  expect(deviceKey("correct horse battery", "secret")).toBe(key);
  expect(deviceKey("correct horse batteries", "secret")).not.toBe(key);
  expect(deviceKey("correct horse battery", "other")).not.toBe(key);
});

it("compares text of any length", () => {
  expect(isSame("same", "same")).toBe(true);
  expect(isSame("same", "different")).toBe(false);
  expect(isSame("", "something")).toBe(false);
});

it("tells visitors apart without revealing their address", () => {
  const key = (address: string) => clientKey(address, "secret");
  expect(key("203.0.113.7")).not.toBe(key("203.0.113.8"));
  expect(key("::ffff:203.0.113.7")).not.toBe(key("::ffff:203.0.113.8"));
  expect(key("203.0.113.7")).not.toContain("203");
  expect(clientKey("203.0.113.7", "other")).not.toBe(key("203.0.113.7"));
});

it("counts one IPv6 network as one visitor", () => {
  const key = (address: string) => clientKey(address, "secret");
  expect(key("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe(key("2001:db8:1:2::9"));
  expect(key("2001:db8::1")).toBe(key("2001:db8::2"));
  expect(key("2001:db8:1:2::9")).not.toBe(key("2001:db8:1:3::9"));
});
