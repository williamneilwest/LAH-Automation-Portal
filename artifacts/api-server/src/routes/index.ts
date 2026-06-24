import { Router, type IRouter } from "express";
import healthRouter from "./health";
import scriptsRouter from "./scripts";
import jobsRouter from "./jobs";
import dashboardRouter from "./dashboard";
import systemRouter from "./system";
import batchRunsRouter from "./batch-runs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(scriptsRouter);
router.use(jobsRouter);
router.use(dashboardRouter);
router.use(systemRouter);
router.use(batchRunsRouter);

export default router;
