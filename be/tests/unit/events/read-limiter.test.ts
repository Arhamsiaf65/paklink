import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createReadLimiter } from "../../../src/modules/ocr/plate-reader.js";

describe("public plate reading concurrency cap", () => {
    it("turns away reads beyond the cap at once, and frees the slot when a read ends", async () => {
        const limit = createReadLimiter(2);
        let release!: () => void;
        const held = new Promise<void>((resolve) => (release = resolve));
        const first = limit(() => held);
        const second = limit(() => held);

        await assert.rejects(limit(async () => "third"), (error: { statusCode?: number }) => error.statusCode === 503);

        release();
        await Promise.all([first, second]);
        assert.equal(await limit(async () => "after"), "after");
    });

    it("frees the slot even when a read fails", async () => {
        const limit = createReadLimiter(1);
        await assert.rejects(limit(async () => { throw new Error("ocr down"); }), /ocr down/);
        assert.equal(await limit(async () => "ok"), "ok");
    });
});
