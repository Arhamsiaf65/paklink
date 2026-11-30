import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { passwordProblems, strongPasswordSchema } from "../../../src/utils/password-policy.js";
import { crossSiteCookieOptions, isCrossSiteCookieMode } from "../../../src/modules/auth/auth.cookies.js";

describe("password policy", () => {
    it("accepts a password with every character class", () => {
        assert.deepEqual(passwordProblems("Gate-Pass-2611"), []);
        assert.equal(strongPasswordSchema.safeParse("Gate-Pass-2611").success, true);
    });

    it("rejects the weak passwords the old six-character rule allowed", () => {
        for (const weak of ["123456", "abcdef", "password", "qwerty12", "Abcdefgh", "abcdefg1!"]) {
            assert.equal(strongPasswordSchema.safeParse(weak).success, false, `${weak} should be rejected`);
        }
    });

    it("names every missing rule", () => {
        const problems = passwordProblems("abc");
        assert.ok(problems.some((problem) => problem.includes("at least 8")));
        assert.ok(problems.some((problem) => problem.includes("uppercase")));
        assert.ok(problems.some((problem) => problem.includes("number")));
        assert.ok(problems.some((problem) => problem.includes("symbol")));
    });

    it("rejects common passwords dressed up with symbols and capitals", () => {
        assert.ok(passwordProblems("Password@123").some((problem) => problem.includes("too common")));
        assert.ok(passwordProblems("Pakistan-786").some((problem) => problem.includes("too common")));
    });

    it("rejects passwords bcrypt would silently truncate, and leading or trailing spaces", () => {
        assert.ok(passwordProblems(`Aa1!${"x".repeat(80)}`).some((problem) => problem.includes("at most 72")));
        assert.ok(passwordProblems(" Gate-Pass-2611").some((problem) => problem.includes("space")));
    });
});

describe("session cookie mode", () => {
    it("is cross-site in production unless switched off", () => {
        assert.equal(isCrossSiteCookieMode({ NODE_ENV: "production" }), true);
        assert.equal(isCrossSiteCookieMode({ NODE_ENV: "production", AUTH_COOKIE_CROSS_SITE: "false" }), false);
    });

    it("is same-site in development unless switched on", () => {
        assert.equal(isCrossSiteCookieMode({ NODE_ENV: "development" }), false);
        assert.equal(isCrossSiteCookieMode({ AUTH_COOKIE_CROSS_SITE: "TRUE" }), true);
    });

    it("sends the refresh cookie cross-site only as a secure, partitioned cookie", () => {
        assert.deepEqual(crossSiteCookieOptions(true), { httpOnly: true, secure: true, sameSite: "none", partitioned: true });
        assert.equal(crossSiteCookieOptions(false).sameSite, "lax");
    });
});
