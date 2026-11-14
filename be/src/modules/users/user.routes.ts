import { Router } from "express";
import userController from "./user.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get("/profile", userController.getProfile);
userRouter.patch("/profile", userController.updateProfile);
userRouter.put("/quiet-hours", userController.updateQuietHours);
userRouter.post("/change-password", userController.changePassword);
userRouter.get("/activity", userController.getActivity);

export default userRouter;
