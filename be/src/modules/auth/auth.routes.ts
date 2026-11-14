import { Router } from "express";
import authController from "./auth.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const authRouter = Router();

authRouter.post("/send-otp", authController.sendOtp);
authRouter.post("/verify-otp", authController.verifyOtp);
authRouter.post("/signup", authController.signUp);
authRouter.post("/signin", authController.login);
authRouter.post("/forgot-password", authController.forgotPassword);
authRouter.post("/reset-password", authController.resetPassword);
authRouter.post("/refresh", authController.refresh);
authRouter.post("/logout", authController.logout);

// Protected routes
authRouter.post("/update-password", requireAuth, authController.updatePassword);
authRouter.post("/logout-all", requireAuth, authController.logoutAll);
authRouter.get("/me", requireAuth, authController.me);
authRouter.patch("/me", requireAuth, authController.updateProfile);
authRouter.get("/sessions", requireAuth, authController.getSessions);
authRouter.delete("/sessions/:id", requireAuth, authController.revokeSession);

export default authRouter;