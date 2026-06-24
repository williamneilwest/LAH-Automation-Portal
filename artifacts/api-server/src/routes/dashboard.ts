import { Router, type IRouter } from "express";
import { eq, sql, gte, and } from "drizzle-orm";
import { db, scriptsTable, jobsTable, runnerHeartbeatTable } from "@workspace/db";
import { GetRecentJobsQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [totalScriptsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(scriptsTable)
    .where(eq(scriptsTable.isActive, true));

  const [pendingRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(eq(jobsTable.status, "Pending"));

  const [runningRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(eq(jobsTable.status, "Running"));

  const [completedTodayRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(and(eq(jobsTable.status, "Completed"), gte(jobsTable.submittedAt, todayStart)));

  const [failedTodayRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(and(eq(jobsTable.status, "Failed"), gte(jobsTable.submittedAt, todayStart)));

  const [processedTodayRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(
      and(
        gte(jobsTable.submittedAt, todayStart),
        sql`${jobsTable.status} IN ('Completed', 'Failed')`
      )
    );

  const [avgRuntimeRow] = await db
    .select({ avg: sql<number | null>`avg(${jobsTable.durationSeconds})::float` })
    .from(jobsTable)
    .where(
      and(eq(jobsTable.status, "Completed"), gte(jobsTable.submittedAt, todayStart))
    );

  res.json({
    totalScripts: totalScriptsRow?.count ?? 0,
    pendingJobs: pendingRow?.count ?? 0,
    runningJobs: runningRow?.count ?? 0,
    completedToday: completedTodayRow?.count ?? 0,
    failedToday: failedTodayRow?.count ?? 0,
    jobsProcessedToday: processedTodayRow?.count ?? 0,
    averageRuntimeSeconds: avgRuntimeRow?.avg ?? null,
  });
});

router.get("/dashboard/recent-jobs", async (req, res): Promise<void> => {
  const parsed = GetRecentJobsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 10;

  const jobs = await db
    .select({
      id: jobsTable.id,
      scriptId: jobsTable.scriptId,
      scriptName: scriptsTable.name,
      submittedBy: jobsTable.submittedBy,
      status: jobsTable.status,
      submittedAt: jobsTable.submittedAt,
      startedAt: jobsTable.startedAt,
      completedAt: jobsTable.completedAt,
      durationSeconds: jobsTable.durationSeconds,
    })
    .from(jobsTable)
    .leftJoin(scriptsTable, eq(jobsTable.scriptId, scriptsTable.id))
    .orderBy(sql`${jobsTable.submittedAt} DESC`)
    .limit(limit);

  res.json(jobs);
});

export default router;
