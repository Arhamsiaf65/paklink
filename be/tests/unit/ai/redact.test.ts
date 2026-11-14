import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redactPersonalData } from "../../../src/modules/ai/ai.redact.js";

describe("redactPersonalData", () => {
    it("removes Pakistani mobile numbers in every common spelling", () => {
        for (const written of ["+92 300 1234567", "0300-1234567", "03001234567", "+923001234567", "300 1234567"]) {
            const { text, redactions } = redactPersonalData(`Please call ${written} now`);
            assert.equal(text, "Please call [phone] now", `for "${written}"`);
            assert.equal(redactions, 1);
        }
    });

    it("removes e-mail addresses and national ID numbers", () => {
        assert.equal(redactPersonalData("write to sara.k@example.com").text, "write to [email]");
        assert.equal(redactPersonalData("CNIC 35202-1234567-1 on file").text, "CNIC [id-number] on file");
        assert.equal(redactPersonalData("CNIC 3520212345671").text, "CNIC [id-number]");
    });

    it("removes the secret token in a chat link but keeps the link readable", () => {
        const token = "a".repeat(64);
        assert.equal(redactPersonalData(`open /contact/o/${token} please`).text, "open /contact/o/[token] please");
    });

    it("leaves plate numbers and ordinary incident text alone", () => {
        for (const text of ["LEA-4729 is blocking Gate 3", "White Suzuki LEA 4729, lights on", "Gate 12, row 4, 30 minutes ago", "گاڑی نمبر LEA 4729 راستہ بند"]) {
            assert.deepEqual(redactPersonalData(text), { text, redactions: 0 });
        }
    });

    it("counts every redaction", () => {
        const { redactions } = redactPersonalData("call 03001234567 or 03111234567 or mail a@b.co");
        assert.equal(redactions, 3);
    });
});
