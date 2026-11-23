import { Router } from "express";
import authRouter from "../modules/auth/auth.routes.js";
import stickerRouter from "../modules/stickers/sticker.routes.js";
import assetRouter from "../modules/assets/asset.routes.js";
import orderRouter from "../modules/orders/order.routes.js";
import contactRouter from "../modules/contacts/contact.routes.js";
import scanRouter from "../modules/scan/scan.routes.js";
import contactSessionRouter from "../modules/contact/contact.routes.js";
import userRouter from "../modules/users/user.routes.js";
import adminRouter from "../modules/admin/admin.route.js";
import adminAuthRouter from "../modules/admin/admin.auth.routes.js";
import eventRouter from "../modules/events/event.routes.js";
import incidentRouter from "../modules/incidents/incident.routes.js";
import pushRouter from "../modules/push/push.routes.js";
import notificationRouter from "../modules/notifications/notification.routes.js";
import aiRouter from "../modules/ai/ai.routes.js";
import supportRouter from "../modules/support/support.routes.js";

const rootRouter = Router();

rootRouter.use("/auth", authRouter);
rootRouter.use("/push", pushRouter);
rootRouter.use("/notifications", notificationRouter);
rootRouter.use("/ai", aiRouter);
rootRouter.use("/support", supportRouter);
rootRouter.use("/admin-auth", adminAuthRouter);
rootRouter.use("/stickers", stickerRouter);
rootRouter.use("/assets", assetRouter);
rootRouter.use("/orders", orderRouter);
rootRouter.use("/contacts", contactRouter);
rootRouter.use("/scan", scanRouter);
rootRouter.use("/contact-session", contactSessionRouter);
rootRouter.use("/users", userRouter);
rootRouter.use("/admin/events", eventRouter); // eventRouter contains / admin routes
rootRouter.use("/admin", adminRouter);
rootRouter.use("/", incidentRouter); // incidentRouter contains /public/... and /incidents/... routes

export default rootRouter;