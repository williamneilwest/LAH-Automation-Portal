import { Router, type IRouter } from "express";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { db, jobsTable, jobParametersTable, jobResultsTable, scriptsTable, auditLogTable } from "@workspace/db";
import {
  ListJobsQueryParams,
  SubmitJobBody,
  GetJobParams,
  CancelJobParams,
  GetJobResultsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.delete("/jobs", async (req, res): Promise<void> => {
  const deleted = await db.delete(jobsTable);
  await db.insert(auditLogTable).values({
    action: "clear_job_history",
    entityType: "job",
    entityId: "all",
    details: JSON.stringify({ deleted: deleted.rowCount ?? 0 }),
  });
  res.json({ deleted: deleted.rowCount ?? 0 });
});

router.get("/jobs", async (req, res): Promise<void> => {
  const parsed = ListJobsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, scriptId, from, to, limit = 100, offset = 0 } = parsed.data;
  const conditions = [];

  if (status) conditions.push(eq(jobsTable.status, status));
  if (scriptId) conditions.push(eq(jobsTable.scriptId, scriptId));
  if (from) conditions.push(gte(jobsTable.submittedAt, new Date(from)));
  if (to) conditions.push(lte(jobsTable.submittedAt, new Date(to)));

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
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(jobsTable.submittedAt))
    .limit(limit ?? 100)
    .offset(offset ?? 0);

  res.json(jobs);
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = SubmitJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [script] = await db
    .select()
    .from(scriptsTable)
    .where(eq(scriptsTable.id, parsed.data.scriptId));

  if (!script) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  const [job] = await db
    .insert(jobsTable)
    .values({
      scriptId: parsed.data.scriptId,
      submittedBy: parsed.data.submittedBy,
      status: "Pending",
    })
    .returning();

  if (parsed.data.parameters && parsed.data.parameters.length > 0) {
    await db.insert(jobParametersTable).values(
      parsed.data.parameters.map((p) => ({
        jobId: job.id,
        parameterName: p.parameterName,
        parameterValue: p.parameterValue,
      }))
    );
  }

  // Increment usage count on script
  await db
    .update(scriptsTable)
    .set({ usageCount: script.usageCount + 1 })
    .where(eq(scriptsTable.id, script.id));

  await db.insert(auditLogTable).values({
    action: "Job Submitted",
    entityType: "job",
    entityId: job.id,
    details: `Job submitted for script "${script.name}" by ${job.submittedBy}`,
  });

  res.status(201).json({
    ...job,
    scriptName: script.name,
  });
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const params = GetJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db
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
    .where(eq(jobsTable.id, params.data.id));

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const parameters = await db
    .select()
    .from(jobParametersTable)
    .where(eq(jobParametersTable.jobId, params.data.id));

  const [result] = await db
    .select()
    .from(jobResultsTable)
    .where(eq(jobResultsTable.jobId, params.data.id));

  res.json({ ...job, parameters, result: result ?? null });
});

router.post("/jobs/:id/cancel", async (req, res): Promise<void> => {
  const params = CancelJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db
    .select()
    .from(jobsTable)
    .where(eq(jobsTable.id, params.data.id));

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (job.status !== "Pending") {
    res.status(409).json({ error: "Only Pending jobs can be cancelled" });
    return;
  }

  const [updated] = await db
    .update(jobsTable)
    .set({ status: "Cancelled" })
    .where(eq(jobsTable.id, params.data.id))
    .returning();

  const [script] = await db
    .select()
    .from(scriptsTable)
    .where(eq(scriptsTable.id, job.scriptId));

  await db.insert(auditLogTable).values({
    action: "Job Cancelled",
    entityType: "job",
    entityId: job.id,
    details: `Job for script "${script?.name ?? "unknown"}" cancelled`,
  });

  res.json({ ...updated, scriptName: script?.name ?? "" });
});

router.get("/jobs/:id/results", async (req, res): Promise<void> => {
  const params = GetJobResultsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [result] = await db
    .select()
    .from(jobResultsTable)
    .where(eq(jobResultsTable.jobId, params.data.id));

  if (!result) {
    res.status(404).json({ error: "No results found for this job" });
    return;
  }

  res.json(result);
});

export default router;
