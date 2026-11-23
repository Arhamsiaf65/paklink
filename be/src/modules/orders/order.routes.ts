import { Router } from "express";
import orderController from "./order.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const orderRouter = Router();

orderRouter.use(requireAuth);

orderRouter.post("/", orderController.createOrder);
orderRouter.post("/:id/confirm", orderController.confirmPayment);
orderRouter.post("/:id/cancel", orderController.cancelOrder);
orderRouter.get("/", orderController.getUserOrders);

export default orderRouter;
