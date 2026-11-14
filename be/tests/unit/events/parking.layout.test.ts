import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    areaCode,
    buildSlots,
    countSlots,
    normalizeSlotLabel,
    parkingLayoutSchema,
    slotLabel,
} from "../../../src/modules/events/parking.layout.js";

const area = (name: string, rowSlotCounts: number[]) => ({ name, rowSlotCounts, posX: 0, posY: 0 });

describe("parking layout", () => {
    it("counts spaces across rows of different lengths", () => {
        assert.equal(countSlots([{ rowSlotCounts: [5, 3, 10] }, { rowSlotCounts: [2] }]), 20);
    });

    it("names areas A..Z then AA", () => {
        assert.deepEqual([0, 1, 25, 26, 27].map(areaCode), ["A", "B", "Z", "AA", "AB"]);
    });

    it("builds slots row by row with labels people can say", () => {
        const slots = buildSlots([{ rowSlotCounts: [2, 1] }, { rowSlotCounts: [1] }]);
        assert.deepEqual(
            slots.map((slot) => slot.label),
            ["A-1-01", "A-1-02", "A-2-01", "B-1-01"],
        );
        assert.equal(slotLabel(0, 3, 7), "A-3-07");
    });

    it("normalises typed slot labels", () => {
        for (const typed of ["a-3-07", "A 3 7", "a307", "A-307", " A-3-07 "]) {
            assert.equal(normalizeSlotLabel(typed), "A-3-07", typed);
        }
        assert.equal(normalizeSlotLabel("LEA 4729"), null);
        assert.equal(normalizeSlotLabel("QA-2026"), null);
    });

    it("validates the layout an organiser submits", () => {
        assert.ok(parkingLayoutSchema.safeParse([area("Main", [5, 3, 10])]).success);
        assert.ok(!parkingLayoutSchema.safeParse([]).success, "needs an area");
        assert.ok(!parkingLayoutSchema.safeParse([area("Main", [])]).success, "needs a row");
        assert.ok(!parkingLayoutSchema.safeParse([area("Main", [0])]).success, "rows cannot be empty");
        assert.ok(!parkingLayoutSchema.safeParse([area("Main", [2]), area("main", [2])]).success, "names are unique");
        assert.ok(!parkingLayoutSchema.safeParse([area("Huge", Array(50).fill(100)), area("More", Array(50).fill(100)), area("Extra", [100])]).success, "total is capped");
    });
});

describe("changing a layout after payment", () => {
    it("allows only shrinking", async () => {
        const { lockedChangeProblem, removedPositions, isLayoutLocked, parkingLayoutUpdateSchema } = await import("../../../src/modules/events/parking.layout.js");
        assert.equal(lockedChangeProblem("Main", [5, 3], [5, 2]), null);
        assert.equal(lockedChangeProblem("Main", [5, 3], [5]), null);
        assert.match(lockedChangeProblem("Main", [5, 3], [6, 3]) ?? "", /row 1/);
        assert.match(lockedChangeProblem("Main", [5, 3], [5, 3, 1]) ?? "", /cannot be added/);
        assert.deepEqual(removedPositions([3, 2], [2, 2]), [{ row: 1, column: 3 }]);
        assert.deepEqual(removedPositions([1, 2], [1]), [{ row: 2, column: 1 }, { row: 2, column: 2 }]);
        assert.ok(isLayoutLocked("PAID") && isLayoutLocked("MANUAL_VERIFICATION"));
        assert.ok(!isLayoutLocked("PENDING") && !isLayoutLocked("FAILED"));
        assert.ok(parkingLayoutUpdateSchema.safeParse([{ id: "a", name: "Main", rowSlotCounts: [2], posX: 0, posY: 0 }, { name: "New", rowSlotCounts: [1] }]).success);
    });
});
