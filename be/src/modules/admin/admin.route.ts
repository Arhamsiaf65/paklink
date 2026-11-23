import { Router } from "express";
import adminController from "./admin.controller.js";
import { downloadReport } from "../reports/report.controller.js";
import { requireAdminAuth } from "../../middleware/adminAuth.middleware.js";

const router = Router();

// Apply admin auth check to all routes
router.use(requireAdminAuth);

router.get("/reports/:type", downloadReport);
router.get("/stats", adminController.getStats);
router.get("/overview", adminController.getOverview);
router.get("/users", adminController.getUsers);
router.get("/orders", adminController.getOrders);
router.post("/orders/stickers", adminController.getBulkOrderStickers);
router.post("/orders/printed", adminController.markOrdersPrinted);
router.get("/orders/:id/stickers", adminController.getOrderStickers);
router.post("/orders/:id/printed", adminController.markOrderPrinted);
router.post("/orders/:id/dispatch", adminController.dispatchOrder);
router.post("/orders/:id/delivered", adminController.markOrderDelivered);
router.patch("/orders/:id/confirm-cash", adminController.confirmCashOrder);
router.get("/queries", adminController.getQueries);
router.patch("/queries/:id/resolve", adminController.resolveQuery);

export default router;
