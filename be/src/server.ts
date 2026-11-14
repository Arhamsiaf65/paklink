import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import rootRouter from "./routes/index.js";
import { errorHandler } from "./middleware/errorHandler.js";
import cors from 'cors';
import { createServer } from "http";
import { initSocket } from "./lib/socket.js";
import { connectRedis } from "./utils/redis.util.js";
import { startEventLifecycleScheduler } from "./modules/events/event.lifecycle.js";
import { startKnownDriverPurgeScheduler } from "./modules/events/known-driver.service.js";
import { allowedOrigins } from "./config/urls.js";
import { trustedProxyHops } from "./config/rateLimits.js";
import { handleStripeWebhook } from "./modules/webhooks/stripe.webhook.js";

const app = express();

// Per-IP limits need the real client address, which behind a proxy only X-Forwarded-For carries.
if (trustedProxyHops !== undefined) {
    app.set("trust proxy", trustedProxyHops);
} else if (process.env.NODE_ENV === "production") {
    console.warn("TRUST_PROXY is not set: behind a reverse proxy, every visitor would share the proxy's IP and its rate limit.");
}


const corsOptions = {
    origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void
    ) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));

// Stripe signs the exact bytes it sends, so this route must see the raw body (before express.json()).
app.post("/api/webhooks/stripe", express.raw({ type: "application/json" }), handleStripeWebhook);

app.use(express.json());
app.use(cookieParser());

const port = process.env.PORT;

app.get("/health", (req, res) => {
    res.json({
        "msg": "app is running successfully at ",
        "date": new Date().toLocaleTimeString()
    });
})

app.use("/api", rootRouter);

app.use(errorHandler);

const httpServer = createServer(app);
initSocket(httpServer);

connectRedis().then(() => {
    startEventLifecycleScheduler();
    startKnownDriverPurgeScheduler();
    httpServer.listen(port, () => {
        console.log("App is running on ", port);
    });
});