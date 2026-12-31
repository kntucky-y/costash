import { expect, it } from "vitest";
import { deviceKey, isSame } from "@/lib/lock";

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
