import assert from "node:assert/strict";
import test from "node:test";
import {
  isInstallationAuthenticationEnabled,
  parseInstallationMode,
} from "./installation-mode";

test("installation mode defaults to auto and rejects unknown values", () => {
  assert.equal(parseInstallationMode(undefined), "auto");
  assert.equal(parseInstallationMode(""), "auto");
  assert.equal(parseInstallationMode("auto"), "auto");
  assert.equal(parseInstallationMode("locked"), "locked");
  assert.equal(parseInstallationMode("true"), null);
});

test("auto mode enables auth only after the bootstrap marker is committed", async () => {
  assert.equal(await isInstallationAuthenticationEnabled(async () => false, "auto"), false);
  assert.equal(await isInstallationAuthenticationEnabled(async () => true, "auto"), true);
  assert.equal(await isInstallationAuthenticationEnabled(async () => true, undefined), true);
});

test("locked and invalid modes fail closed without querying the marker", async () => {
  let queryCount = 0;
  const hasMarker = async () => {
    queryCount += 1;
    return true;
  };

  assert.equal(await isInstallationAuthenticationEnabled(hasMarker, "locked"), false);
  assert.equal(await isInstallationAuthenticationEnabled(hasMarker, "invalid"), false);
  assert.equal(queryCount, 0);
});

test("database lookup failures fail closed", async () => {
  assert.equal(
    await isInstallationAuthenticationEnabled(async () => {
      throw new Error("database unavailable");
    }, "auto"),
    false,
  );
});
