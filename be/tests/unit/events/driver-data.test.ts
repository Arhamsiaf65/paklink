import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { randomBytes } from "node:crypto";
import { decryptPhone, encryptPhone, hashPhone } from "../../../src/modules/events/driver-data.crypto.js";
import { maskPhone, plateKeyOf } from "../../../src/modules/events/plate.util.js";

describe("remembered driver data", () => {
    const original = process.env.KNOWN_DRIVER_KEY;
    beforeEach(() => {
        process.env.KNOWN_DRIVER_KEY = randomBytes(32).toString("base64");
    });
    afterEach(() => {
        if (original === undefined) delete process.env.KNOWN_DRIVER_KEY;
        else process.env.KNOWN_DRIVER_KEY = original;
    });

    it("round-trips a phone number and never stores it readable", () => {
        const encrypted = encryptPhone("+923001234567");
        assert.ok(!encrypted.includes("3001234567"));
        assert.equal(decryptPhone(encrypted), "+923001234567");
        assert.notEqual(encryptPhone("+923001234567"), encrypted, "each encryption uses a fresh IV");
    });

    it("rejects tampered ciphertext", () => {
        const bytes = Buffer.from(encryptPhone("+923001234567"), "base64");
        bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 1;
        assert.throws(() => decryptPhone(bytes.toString("base64")));
    });

    it("hashes the same number the same way and different numbers differently", () => {
        assert.equal(hashPhone("+923001234567"), hashPhone("+923001234567"));
        assert.notEqual(hashPhone("+923001234567"), hashPhone("+923001234568"));
    });

    it("refuses to run without a valid key", () => {
        delete process.env.KNOWN_DRIVER_KEY;
        assert.throws(() => encryptPhone("+923001234567"), /KNOWN_DRIVER_KEY/);
    });
});

describe("plate helpers", () => {
    it("treats every spelling of a plate as one key", () => {
        for (const written of ["LEA-4729", "lea 4729", "LEA4729", " LEA - 4729 "]) assert.equal(plateKeyOf(written), "LEA4729");
    });

    it("masks a phone number", () => {
        assert.equal(maskPhone("+923001234567"), "03xx xxx 4567");
    });
});
