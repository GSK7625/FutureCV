import assert from "node:assert/strict";
import test from "node:test";
import { settingsHaveChanges, toSettingsForm, toSettingsRequest, validateSettingsForm } from "./settingsForm.ts";
import type { SystemSettings } from "../types.ts";

const settings: SystemSettings = {
  siteName: "FutureCV", siteDescription: null, supportEmail: "support@example.com",
  supportPhone: null, contactAddress: null, requireApprovalForVerifiedCompanies: false,
  version: 7, updatedAt: null,
};

test("normalizes optional fields and preserves the version used for editing", () => {
  const form = { ...toSettingsForm(settings), siteName: "  FutureCV  ", contactAddress: "  Hà Nội  " };
  const request = toSettingsRequest(form, settings.version);
  assert.equal(request.siteName, "FutureCV");
  assert.equal(request.contactAddress, "Hà Nội");
  assert.equal(request.supportPhone, null);
  assert.equal(request.siteDescription, null);
  assert.equal(request.version, 7);
});

test("rejects empty names, invalid contacts and oversized public content", () => {
  const form = { ...toSettingsForm(settings), siteName: " ", supportEmail: "support@example.com\nBcc:secret@example.com", supportPhone: "abc", siteDescription: "x".repeat(501), contactAddress: "x".repeat(501) };
  assert.deepEqual(Object.keys(validateSettingsForm(form)).sort(), ["contactAddress", "siteDescription", "siteName", "supportEmail", "supportPhone"]);
  assert.deepEqual(validateSettingsForm({ ...toSettingsForm(settings), supportPhone: "+84 901 234 567" }), {});
  assert.ok(validateSettingsForm({ ...toSettingsForm(settings), supportPhone: `+${"1".repeat(30)}` }).supportPhone);
});

test("detects moderation changes while ignoring whitespace-only edits", () => {
  assert.equal(settingsHaveChanges({ ...toSettingsForm(settings), siteName: " FutureCV " }, settings), false);
  assert.equal(settingsHaveChanges({ ...toSettingsForm(settings), requireApprovalForVerifiedCompanies: true }, settings), true);
  assert.equal(settingsHaveChanges({ ...toSettingsForm(settings), supportEmail: "" }, settings), true);
});
