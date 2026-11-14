/**
 * The Copilot without a model: a keyword router picks the tools, and plain templates turn their results
 * into sentences. It answers the same questions the model would, only less flexibly, so the organiser
 * is never left with an error screen when the model is unavailable.
 */

const ROUTES: { tool: string; words: RegExp }[] = [
    { tool: "get_open_incidents", words: /incident|problem|issue|block|exit|complain|report|emergency|urgent|mas[ae]la|shikayat/i },
    { tool: "get_gate_activity_by_hour", words: /hour|busy|busiest|peak|rush|per hour|chart|trend|when/i },
    { tool: "get_recent_activity", words: /recent|latest|last|just now|who (came|entered|left)|activity|summar/i },
    { tool: "get_event_stats", words: /how many|full|free|space|available|inside|parked|capacity|vip|arriv|number|stats|count|status|summar|overview/i },
];

const PLATE_OR_SLOT = /\b([A-Z]{1,3}[\s-]?\d{2,4}|[A-Z]{1,2}[\s-]?\d{1,2}[\s-]?\d{2})\b/i;

/** Which tools to run for a question, with the argument each needs. At least one tool is always chosen. */
export const routeQuestion = (question: string): { name: string; args: Record<string, unknown> }[] => {
    const chosen = ROUTES.filter(({ words }) => words.test(question)).map(({ tool }) => ({ name: tool, args: {} as Record<string, unknown> }));

    const lookup = PLATE_OR_SLOT.exec(question)?.[1];
    if (lookup && /\b(car|plate|vehicle|where|space|slot|parked|inside)\b|^[A-Z]{1,3}[\s-]?\d/i.test(question)) {
        chosen.unshift({ name: "lookup_vehicle", args: { query: lookup } });
    }
    return chosen.length > 0 ? chosen : [{ name: "get_event_stats", args: {} }];
};

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

interface Statsish {
    capacity: number;
    occupied: number;
    freeSpaces: number;
    totalEntries: number;
    exited: number;
    vipsExpected: number;
    unverifiedContacts: number;
    incidents: { open: number; escalated: number; total: number };
}

const asRecord = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});
const asArray = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.map(asRecord) : []);

const sentenceFor = (tool: string, result: Record<string, unknown>): string => {
    switch (tool) {
        case "get_event_stats": {
            const stats = result as unknown as Statsish;
            const parts = [
                `${stats.occupied} of ${plural(stats.capacity, "space")} are taken (${stats.freeSpaces} free). ${plural(stats.totalEntries, "car")} have come in so far and ${stats.exited} have left.`,
            ];
            if (stats.vipsExpected > 0) parts.push(`${plural(stats.vipsExpected, "VIP")} still expected.`);
            if (stats.unverifiedContacts > 0) parts.push(`${plural(stats.unverifiedContacts, "car")} inside ${stats.unverifiedContacts === 1 ? "has" : "have"} an unconfirmed driver number.`);
            parts.push(
                stats.incidents.open === 0
                    ? "No incidents are open."
                    : `${plural(stats.incidents.open, "incident")} ${stats.incidents.open === 1 ? "is" : "are"} open, ${stats.incidents.escalated} escalated.`,
            );
            return parts.join(" ");
        }
        case "get_open_incidents": {
            const incidents = asArray(result.openIncidents);
            if (incidents.length === 0) return "There are no open incidents.";
            const top = incidents[0] ?? {};
            return `${plural(incidents.length, "open incident")}. The newest is ${String(top.severity ?? "").toLowerCase()} severity on ${String(top.plate ?? "a car")}${top.slot ? ` (space ${String(top.slot)})` : ""}, reported ${String(top.minutesAgo ?? "?")} minutes ago.`;
        }
        case "lookup_vehicle": {
            const matches = asArray(result.matches);
            if (matches.length === 0) return "No car in this event matches that plate or space.";
            return matches
                .map((car) => `${String(car.plate)} is ${String(car.status).toLowerCase()}${car.slot ? ` at ${String(car.slot)}` : ""}${car.enteredAt ? `, entered ${String(car.enteredAt)}` : ""}${car.exitedAt ? `, left ${String(car.exitedAt)}` : ""}.`)
                .join(" ");
        }
        case "get_gate_activity_by_hour": {
            const busiest = asRecord(result.busiestHour);
            return busiest.label ? `The gate was busiest at ${String(busiest.label)}, with ${plural(Number(busiest.count), "car")} entering.` : "No cars have entered in this period.";
        }
        case "get_recent_activity": {
            const recent = asArray(result.recent);
            if (recent.length === 0) return "There has been no gate activity yet.";
            return `Latest: ${recent
                .slice(0, 3)
                .map((entry) => `${String(entry.plate)} ${String(entry.action)} at ${String(entry.at)}`)
                .join("; ")}.`;
        }
        default:
            return "";
    }
};

type OfflineResult = { tool: string; ok: boolean; result: Record<string, unknown> };

/** One plain sentence per tool result that worked; results that failed or were refused are skipped. */
export const offlineSentences = (results: OfflineResult[]): string[] =>
    results.filter(({ ok }) => ok).map(({ tool, result }) => sentenceFor(tool, result)).filter(Boolean);

/** Turns tool results into one short answer. */
export const renderOfflineAnswer = (results: OfflineResult[]): string => {
    const sentences = offlineSentences(results);
    return sentences.length > 0 ? sentences.join(" ") : "I can't read that part of the event right now, or you don't have access to it.";
};

export const OFFLINE_NOTE = "(Offline mode: answered without the AI model.)";
