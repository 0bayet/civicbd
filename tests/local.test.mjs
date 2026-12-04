import test from "node:test";
import assert from "node:assert/strict";
import { homeForRole, safeReturnPath } from "../src/lib/redirects.js";
import { friendlyAuthError } from "../src/lib/authErrors.js";
import { validateLogin, validateRegister, validateNewPassword, validateProfile, validateForgot } from "../src/lib/validators.js";

test("role decides the home page", () => {
  assert.equal(homeForRole("admin"), "/admin");
  assert.equal(homeForRole("user"), "/dashboard");
  assert.equal(homeForRole(undefined), "/dashboard");
});

test("return path: only safe internal protected pages", () => {
  assert.equal(safeReturnPath("/profile", "user"), "/profile");
  assert.equal(safeReturnPath("/admin", "user"), null, "user must not be sent to /admin");
  assert.equal(safeReturnPath("/admin", "admin"), "/admin");
  assert.equal(safeReturnPath("//evil.com", "admin"), null);
  assert.equal(safeReturnPath("https://evil.com", "admin"), null);
  assert.equal(safeReturnPath("/issues", "user"), null);
  assert.equal(safeReturnPath("/adminx", "admin"), null);
  assert.equal(safeReturnPath(undefined, "user"), null);
});

test("auth errors become safe messages", () => {
  assert.match(friendlyAuthError({ code: "invalid_credentials", message: "Invalid login credentials" }), /not correct/);
  assert.match(friendlyAuthError({ code: "email_not_confirmed", message: "Email not confirmed" }), /not confirmed/);
  assert.match(friendlyAuthError({ name: "AuthRetryableFetchError", message: "Failed to fetch" }), /internet/);
  assert.match(friendlyAuthError({ status: 429, message: "x" }), /Too many/);
  assert.match(friendlyAuthError({ code: "user_already_exists" }), /already exists/);
  const raw = friendlyAuthError({ message: "duplicate key value violates constraint pg_internal" });
  assert.doesNotMatch(raw, /pg_internal/);
});

test("validators", () => {
  assert.ok(validateLogin({ email: "", password: "" }).email);
  assert.deepEqual(validateLogin({ email: "a@b.co", password: "x" }), {});
  assert.ok(validateRegister({ name: "A", email: "bad", password: "short", confirmPassword: "x", agree: false }).agree);
  assert.deepEqual(validateRegister({ name: "Asha Rahman", email: "a@b.co", password: "abcdefg1", confirmPassword: "abcdefg1", agree: true }), {});
  assert.ok(validateNewPassword({ password: "abcdefg1", confirmPassword: "abcdefg2" }).confirmPassword);
  assert.ok(validateProfile({ name: " " }).name);
  assert.ok(validateProfile({ name: "x".repeat(101) }).name);
  assert.ok(validateForgot({ email: "nope" }).email);
});
