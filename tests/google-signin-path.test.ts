import { test } from "node:test";
import assert from "node:assert/strict";
import { mobileAuthUrl } from "../lib/plus/mobile-auth-url.ts";

const base = "https://www.vitaway.org";

test("Google sign-in posts to /api/v1/mobile/auth/google/, not /auth/auth/google/", () => {
  assert.equal(mobileAuthUrl(base, "/google/"), `${base}/api/v1/mobile/auth/google/`);
  assert.equal(mobileAuthUrl(base, "/google/").includes("/auth/auth/"), false);
  // The old call("/auth/google/") doubled the /auth segment and 404ed on prod.
  assert.equal(mobileAuthUrl(base, "/auth/google/"), `${base}/api/v1/mobile/auth/auth/google/`);
});

test("absolute /api/ paths and other mobile auth paths stay as they are", () => {
  assert.equal(
    mobileAuthUrl(base, "/api/v1/mobile/auth/link-mirafood"),
    `${base}/api/v1/mobile/auth/link-mirafood`,
  );
  assert.equal(mobileAuthUrl(base, "/login"), `${base}/api/v1/mobile/auth/login`);
  assert.equal(mobileAuthUrl(base, "/signup/"), `${base}/api/v1/mobile/auth/signup/`);
});
