/**
 * One-off probe of what the configured Gemini key can actually do, so features are built on
 * measured facts instead of blog posts about a free tier that changes often.
 *
 *   npx tsx --env-file=.env ai-spike.ts
 *
 * It answers: which models can this key use, how fast are they, do structured output and tool
 * calling work (alone, together, and while streaming), and does switching off hidden reasoning
 * make the answer faster. It spends roughly a dozen calls and waits between them to stay inside
 * free-tier per-minute limits. The exact daily quota is shown in Google AI Studio, not here.
 */
import { ApiError, GoogleGenAI, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { parseAiConfig } from "./src/modules/ai/ai.config.js";
import { toResponseJsonSchema } from "./src/modules/ai/gemini.provider.js";

const config = parseAiConfig(process.env);
if (!config.apiKey) {
    console.error("GEMINI_API_KEY is not set in be/.env. Create a key at https://aistudio.google.com/apikey, add it to be/.env, and run this again.");
    process.exit(1);
}

const client = new GoogleGenAI({ apiKey: config.apiKey });
const GAP_MS = 4_000;
const MAX_MODELS = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const TRIAGE = z.object({
    category: z.enum(["BLOCKING_VEHICLE", "LIGHTS_ON", "VEHICLE_DAMAGE", "EMERGENCY", "OTHER"]),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
    language: z.enum(["English", "Urdu", "Roman Urdu", "Mixed"]),
    summary: z.string(),
});
const TRIAGE_PROMPT = "Gate 3 par ek gari ne rasta band kar diya hai, ambulance nahi guzar sakti, jaldi karein!";
const TRIAGE_SYSTEM = "Classify a parking incident report. Reply with JSON only.";

const EVENT_STATS_TOOL: FunctionDeclaration = {
    name: "get_event_stats",
    description: "Counts of registered, entered and missing vehicles for the event being managed.",
    parametersJsonSchema: { type: "object", properties: { includeIncidents: { type: "boolean" } } },
};

interface Row {
    model: string;
    test: string;
    outcome: string;
    ms: number | null;
}
const rows: Row[] = [];

/** Runs one probe, recording success (with a short detail) or the failure's status and message. */
const probe = async (model: string, test: string, run: () => Promise<string>) => {
    const started = Date.now();
    try {
        const detail = await run();
        rows.push({ model, test, outcome: `ok  ${detail}`, ms: Date.now() - started });
    } catch (error) {
        const status = error instanceof ApiError ? `HTTP ${error.status}: ` : "";
        const message = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").slice(0, 150);
        rows.push({ model, test, outcome: `FAIL ${status}${message}`, ms: Date.now() - started });
    }
    await sleep(GAP_MS);
};

const listUsableModels = async (): Promise<string[]> => {
    const names: string[] = [];
    const pager = await client.models.list({ config: { pageSize: 100 } });
    for await (const model of pager) {
        const name = model.name?.replace(/^models\//, "") ?? "";
        const canGenerate = model.supportedActions?.includes("generateContent") ?? true;
        if (canGenerate && /gemini/i.test(name) && /flash/i.test(name) && !/(image|tts|live|audio|embedding|preview-\d{2}-\d{2})/i.test(name)) names.push(name);
    }
    return names;
};

const main = async () => {
    console.log(`Key found. Configured model: ${config.model}\n`);

    const available = await listUsableModels();
    console.log(`Flash-class models this key can list (${available.length}):\n  ${available.join("\n  ")}\n`);

    // SPIKE_MODELS=a,b tests exactly those models instead of the first few listed.
    const chosen = process.env["SPIKE_MODELS"]?.split(",").map((name) => name.trim()).filter(Boolean);
    const candidates = chosen && chosen.length > 0 ? chosen : [config.model, ...available.filter((name) => name !== config.model)].slice(0, MAX_MODELS);
    console.log(`Testing: ${candidates.join(", ")} (about ${candidates.length * 6} calls, ${GAP_MS / 1000}s apart)\n`);

    for (const model of candidates) {
        await probe(model, "structured output", async () => {
            const response = await client.models.generateContent({
                model,
                contents: TRIAGE_PROMPT,
                config: { systemInstruction: TRIAGE_SYSTEM, responseMimeType: "application/json", responseJsonSchema: toResponseJsonSchema(TRIAGE) },
            });
            const parsed = TRIAGE.parse(JSON.parse(response.text ?? "{}"));
            return `${parsed.category}/${parsed.severity}, language=${parsed.language}`;
        });

        await probe(model, "structured, thinking off", async () => {
            const response = await client.models.generateContent({
                model,
                contents: TRIAGE_PROMPT,
                config: {
                    systemInstruction: TRIAGE_SYSTEM,
                    responseMimeType: "application/json",
                    responseJsonSchema: toResponseJsonSchema(TRIAGE),
                    thinkingConfig: { thinkingBudget: 0 },
                },
            });
            TRIAGE.parse(JSON.parse(response.text ?? "{}"));
            return "accepted";
        });

        await probe(model, "tool calling", async () => {
            const response = await client.models.generateContent({
                model,
                contents: "How many vehicles have entered so far?",
                config: { tools: [{ functionDeclarations: [EVENT_STATS_TOOL] }] },
            });
            const call = response.functionCalls?.[0];
            if (!call) throw new Error(`no tool call; model said: ${response.text?.slice(0, 60)}`);
            return `called ${call.name}(${JSON.stringify(call.args)})`;
        });

        await probe(model, "tools + JSON schema together", async () => {
            const response = await client.models.generateContent({
                model,
                contents: "How many vehicles have entered so far?",
                config: {
                    tools: [{ functionDeclarations: [EVENT_STATS_TOOL] }],
                    responseMimeType: "application/json",
                    responseJsonSchema: toResponseJsonSchema(z.object({ answer: z.string() })),
                },
            });
            return response.functionCalls?.length ? `tool call ${response.functionCalls[0]?.name}` : `json: ${response.text?.slice(0, 50)}`;
        });

        await probe(model, "streaming + tool calling", async () => {
            const stream = await client.models.generateContentStream({
                model,
                contents: "How many vehicles have entered so far? Use the tool.",
                config: { tools: [{ functionDeclarations: [EVENT_STATS_TOOL] }] },
            });
            let chunks = 0;
            let tool = "none";
            for await (const chunk of stream) {
                chunks += 1;
                if (chunk.functionCalls?.length) tool = chunk.functionCalls[0]?.name ?? tool;
            }
            return `${chunks} chunk(s), tool=${tool}`;
        });

        await probe(model, "streaming text", async () => {
            const stream = await client.models.generateContentStream({ model, contents: "In two sentences, why do parked cars need owner contact?" });
            let chunks = 0;
            let first: number | null = null;
            const started = Date.now();
            for await (const chunk of stream) {
                if (chunk.text) {
                    chunks += 1;
                    first ??= Date.now() - started;
                }
            }
            return `${chunks} text chunk(s), first after ${first} ms`;
        });
    }

    console.log("\nmodel".padEnd(28), "test".padEnd(30), "ms".padStart(7), " result");
    for (const row of rows) {
        console.log(row.model.padEnd(27), row.test.padEnd(30), String(row.ms).padStart(7), " ", row.outcome);
    }
    console.log("\nDaily and per-minute quotas for this key: check Google AI Studio (the API does not report them).");
};

main().catch((error) => {
    console.error("Spike stopped:", error instanceof Error ? error.message : error);
    process.exit(1);
});
