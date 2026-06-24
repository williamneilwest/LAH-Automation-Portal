import { Router, type IRouter } from "express";
import { eq, sql, gte, and, desc } from "drizzle-orm";
import { db, jobsTable, runnerHeartbeatTable, auditLogTable } from "@workspace/db";
import { ListAuditLogQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/system/health", async (_req, res): Promise<void> => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [heartbeat] = await db
    .select()
    .from(runnerHeartbeatTable)
    .orderBy(desc(runnerHeartbeatTable.lastCheckin))
    .limit(1);

  const [processedRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(
      and(
        gte(jobsTable.submittedAt, todayStart),
        sql`${jobsTable.status} IN ('Completed', 'Failed')`
      )
    );

  const [avgRow] = await db
    .select({ avg: sql<number | null>`avg(${jobsTable.durationSeconds})::float` })
    .from(jobsTable)
    .where(
      and(eq(jobsTable.status, "Completed"), gte(jobsTable.submittedAt, todayStart))
    );

  const [failedRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(
      and(eq(jobsTable.status, "Failed"), gte(jobsTable.submittedAt, todayStart))
    );

  const runnerStatus = heartbeat
    ? new Date().getTime() - new Date(heartbeat.lastCheckin).getTime() < 5 * 60 * 1000
      ? "Online"
      : "Offline"
    : "Unknown";

  res.json({
    lastRunnerCheckin: heartbeat?.lastCheckin?.toISOString() ?? null,
    jobsProcessedToday: processedRow?.count ?? 0,
    averageRuntimeSeconds: avgRow?.avg ?? null,
    failedJobs: failedRow?.count ?? 0,
    runnerStatus,
  });
});

router.get("/audit-log", async (req, res): Promise<void> => {
  const parsed = ListAuditLogQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, from, to, entityType, limit = 50, offset = 0 } = parsed.data;
  const conditions = [];

  if (search) conditions.push(sql`${auditLogTable.details} ILIKE ${"%" + search + "%"}`);
  if (from) conditions.push(gte(auditLogTable.timestamp, new Date(from)));
  if (to) {
    const toDate = new Date(to);
    toDate.setHours(23, 59, 59, 999);
    conditions.push(sql`${auditLogTable.timestamp} <= ${toDate}`);
  }
  if (entityType) conditions.push(eq(auditLogTable.entityType, entityType));

  const entries = await db
    .select()
    .from(auditLogTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogTable.timestamp))
    .limit(limit ?? 50)
    .offset(offset ?? 0);

  res.json(entries);
});

export default router;
