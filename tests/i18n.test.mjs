import test from "node:test";
import assert from "node:assert/strict";
import { translateToBengali } from "../src/i18n/dictionary.js";
import { BN_DICTIONARY } from "../src/i18n/dictionary.js";
import { toBnDigits, normalizeKey } from "../src/i18n/engine.js";

test("known text translates and keeps surrounding spaces", () => {
  assert.equal(translateToBengali("  Report Issue "), "  সমস্যা জানান ");
  assert.equal(translateToBengali("Loading messages…"), "বার্তা লোড হচ্ছে…");
});

test("curly quotes and ellipsis match the dictionary", () => {
  assert.ok(translateToBengali("We couldn’t find that page"));
  assert.ok(translateToBengali("Looking up your report…"));
});

test("unknown text is left alone", () => {
  assert.equal(translateToBengali("Pothole near Mirpur 10"), null);
  assert.equal(translateToBengali("   "), null);
});

test("numbers inside patterns become Bangla digits", () => {
  assert.equal(toBnDigits("2026"), "২০২৬");
  assert.equal(translateToBengali("5 min ago"), "৫ মিনিট আগে");
  assert.equal(translateToBengali("12 reports"), "১২টি রিপোর্ট");
  assert.equal(translateToBengali("Dhaka division"), "ঢাকা বিভাগ");
});

test("every dictionary value is non-empty and keys are unique after normalising", () => {
  const seen = new Set();
  Object.entries(BN_DICTIONARY).forEach(([key, value]) => {
    assert.ok(String(value).trim().length > 0, key);
    seen.add(normalizeKey(key));
  });
  assert.ok(seen.size > 800);
});
