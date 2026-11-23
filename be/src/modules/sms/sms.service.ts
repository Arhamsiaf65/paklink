import pkg from 'android-sms-gateway';
import { redisClient } from '../../utils/redis.util.js';

const Client = (pkg as any).default || pkg;

const SMS_GATEWAY_DEVICE_ID = process.env.SMS_GATEWAY_DEVICE_ID || undefined;

// SMS_DRIVER selects the transport: "gateway" (default) sends real messages through
// the Android SMS gateway; "console" only logs them. Automated test runs use "console"
// so they never text real phone numbers or spend gateway credit.
type SmsDriver = "gateway" | "console";

const resolveSmsDriver = (): SmsDriver => {
    const driver = process.env.SMS_DRIVER ?? "gateway";
    if (driver !== "gateway" && driver !== "console") {
        throw new Error(`Invalid SMS_DRIVER "${driver}". Expected "gateway" or "console".`);
    }
    return driver;
};

const SMS_DRIVER = resolveSmsDriver();

// Initialize the SMS Gateway client.
// SMS_GATEWAY_URL points this at the configured gateway (local server mode on your
// phone's LAN IP, or a private/cloud relay) instead of the client's default public
// cloud endpoint (https://api.sms-gate.app/3rdparty/v1).
const client = new Client(
    process.env.SMS_GATEWAY_USER || '',
    process.env.SMS_GATEWAY_PASSWORD || '',
    undefined,
    process.env.SMS_GATEWAY_URL || undefined
);

export interface SmsJob {
    phoneNumber: string;
    message: string;
}

const REDIS_SMS_QUEUE = "sms_queue";

class SmsWorker {
    private isProcessing = false;
    /** Gap between texts so the phone acting as the SMS gateway is not flooded; tests set it to 0. */
    private delayMs = Number.isFinite(Number(process.env.SMS_SEND_DELAY_MS)) && process.env.SMS_SEND_DELAY_MS ? Number(process.env.SMS_SEND_DELAY_MS) : 5000;

    constructor() {
        // Start processing the queue in the background
        this.startWorker();
    }

    public async enqueue(job: SmsJob) {
        if (!redisClient.isOpen) return;
        await redisClient.lPush(REDIS_SMS_QUEUE, JSON.stringify(job));
    }

    public async enqueueBatch(jobs: SmsJob[]) {
        if (!redisClient.isOpen || jobs.length === 0) return;
        const serializedJobs = jobs.map(j => JSON.stringify(j));
        await redisClient.lPush(REDIS_SMS_QUEUE, serializedJobs);
    }

    private async startWorker() {
        if (this.isProcessing) return;
        this.isProcessing = true;

        // Create a dedicated blocking client for BRPOP so we don't block normal Redis operations
        const blockingClient = redisClient.duplicate();
        blockingClient.on('error', (err) => console.error("Redis Blocking Client Error", err));

        while (true) {
            try {
                if (redisClient.isOpen && !blockingClient.isOpen) {
                    await blockingClient.connect();
                }

                if (blockingClient.isOpen) {
                    // BRPOP blocks until a job is available (timeout 0 = block indefinitely)
                    const result = await blockingClient.brPop(REDIS_SMS_QUEUE, 0);

                    if (result && result.element) {
                        const job: SmsJob = JSON.parse(result.element);
                        try {
                            await this.sendSms(job.phoneNumber, job.message);
                            console.log(`[SmsWorker] Successfully sent SMS to ${job.phoneNumber}`);
                        } catch (error: any) {
                            console.error(`[SmsWorker] Failed to send SMS to ${job.phoneNumber}:`, error.message || error);
                        }
                        
                        // Wait for the defined delay before processing the next job
                        await new Promise(resolve => setTimeout(resolve, this.delayMs));
                    }
                } else {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }
            } catch (error) {
                console.error("[SmsWorker] Redis BRPOP error:", error);
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    }

    private async sendSms(phoneNumber: string, message: string) {
        await deliverSms(phoneNumber, message);
    }
}

// The console driver keeps each phone's recent messages briefly so automated runs can read
// the "inbox" (e.g. the owner's reply link), the same way they read OTPs from Redis.
const CONSOLE_INBOX_SIZE = 10;
const CONSOLE_INBOX_TTL_SECONDS = 60 * 60;

async function recordConsoleSms(phoneNumber: string, message: string) {
    if (!redisClient.isOpen) return;
    const key = `sms:console:${phoneNumber}`;
    await redisClient.lPush(key, message);
    await redisClient.lTrim(key, 0, CONSOLE_INBOX_SIZE - 1);
    await redisClient.expire(key, CONSOLE_INBOX_TTL_SECONDS);
}

async function deliverSms(phoneNumber: string, message: string) {
    if (SMS_DRIVER === "console") {
        console.log(`[SMS:console] to=${phoneNumber} message="${message}"`);
        await recordConsoleSms(phoneNumber, message);
        return;
    }

    await client.send({
        phoneNumbers: [phoneNumber],
        textMessage: { text: message },
        deviceId: SMS_GATEWAY_DEVICE_ID,
    });
}

export const smsWorker = new SmsWorker();

/**
 * Sends an SMS immediately and throws an error if it fails.
 * Useful for OTPs where synchronous feedback to the user is required.
 */
export const sendSmsImmediate = async (phoneNumber: string, message: string) => {
    try {
        await deliverSms(phoneNumber, message);
    } catch (error: any) {
        throw new Error(`SMS Gateway Error: ${error.message || "Failed to send message"}`);
    }
};
