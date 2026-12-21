import assert from "node:assert/strict";
import test from "node:test";
import { formatDetailDate, formatDetailRange, safeWebsiteUrl } from "./detailFormatting.ts";

test("company websites allow web links and reject executable schemes", () => {
  assert.equal(safeWebsiteUrl(" example.com/about "), "https://example.com/about");
  assert.equal(safeWebsiteUrl("http://example.com"), "http://example.com/");
  for (const value of ["javascript:alert(1)", "data:text/html,test", "file:///tmp/test", "", "https://", null]) {
    assert.equal(safeWebsiteUrl(value), null);
  }
});

test("salary and experience ranges preserve zero and handle missing bounds", () => {
  assert.equal(formatDetailRange(0, 2, "năm", "Không yêu cầu"), "0 - 2 năm");
  assert.equal(formatDetailRange(0, null, "năm", "Không yêu cầu"), "Từ 0 năm");
  assert.equal(formatDetailRange(null, 20000000, "VND", "Thỏa thuận"), "Đến 20.000.000 VND");
  assert.equal(formatDetailRange(null, null, "VND", "Thỏa thuận"), "Thỏa thuận");
});

test("missing or invalid dates have a readable fallback", () => {
  for (const value of [null, undefined, "", "invalid-date"]) {
    assert.equal(formatDetailDate(value), "Chưa cập nhật");
  }
  assert.match(formatDetailDate("2026-01-02T03:04:05Z"), /2026/);
});
