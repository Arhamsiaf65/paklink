import { Router } from "express";
import supportController from "./support.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const supportRouter = Router();

supportRouter.use(requireAuth);
supportRouter.post("/queries", supportController.createQuery);
supportRouter.get("/queries", supportController.listOwnQueries);

export default supportRouter;
