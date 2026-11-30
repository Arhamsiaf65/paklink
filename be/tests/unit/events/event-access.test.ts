import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { capabilitiesOfRoles } from "../../../src/modules/events/event.access.js";

describe("event staff capabilities", () => {
    it("lets a security guard find cars, let them out and handle reports, but never admit a car", () => {
        const security = capabilitiesOfRoles(["SECURITY"]);
        assert.deepEqual(security, ["view", "exit", "incidents"]);
        assert.equal(security.includes("gate"), false);
        assert.equal(security.includes("manage"), false);
    });

    it("lets a gatekeeper admit and let out cars without seeing incidents", () => {
        assert.deepEqual(capabilitiesOfRoles(["GATEKEEPER"]), ["view", "gate", "exit"]);
    });

    it("never gives staff the organiser's administration", () => {
        assert.equal(capabilitiesOfRoles(["ORGANIZER", "GATEKEEPER", "SECURITY"]).includes("manage"), false);
    });

    it("merges every role a person holds at one event", () => {
        assert.deepEqual(capabilitiesOfRoles(["GATEKEEPER", "SECURITY"]), ["view", "gate", "exit", "incidents"]);
    });

    it("gives nothing without a role", () => {
        assert.deepEqual(capabilitiesOfRoles([]), []);
    });
});
