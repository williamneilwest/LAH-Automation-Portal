import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { z } from "zod/v4";
import {
  db,
  batchJobsTable,
  batchJobTargetsTable,
  scriptsTable,
  auditLogTable,
} from "@workspace/db";
import { parseComputerNames } from "../lib/batchUtils";

const router: IRouter = Router();

const CreateBatchRunBody = z.object({
  scriptId: z.string().uuid(),
  computerNamesRaw: z.string().min(1),
  variables: z
    .array(z.object({ parameterName: z.string(), parameterValue: z.string() }))
    .optional()
    .default([]),
  stopOnFailure: z.boolean().optional().default(false),
  delaySeconds: z.int().min(0).optional().default(0),
  createdBy: z.string().optional().default("technician"),
});

const BatchRunIdParam = z.object({ id: z.string().uuid() });

const ListBatchRunsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional().default(100),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

router.get("/batch-runs", async (req, res): Promise<void> => {
  const parsed = ListBatchRunsQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { limit, offset } = parsed.data;

  const rows = await db
    .select({
      id: batchJobsTable.id,
      scriptId: batchJobsTable.scriptId,
      scriptName: scriptsTable.name,
      createdBy: batchJobsTable.createdBy,
      status: batchJobsTable.status,
      totalTargets: batchJobsTable.totalTargets,
      completedTargets: batchJobsTable.completedTargets,
      failedTargets: batchJobsTable.failedTargets,
      stopOnFailure: batchJobsTable.stopOnFailure,
      delaySeconds: batchJobsTable.delaySeconds,
      startedAt: batchJobsTable.startedAt,
      finishedAt: batchJobsTable.finishedAt,
      createdAt: batchJobsTable.createdAt,
      updatedAt: batchJobsTable.updatedAt,
    })
    .from(batchJobsTable)
    .leftJoin(scriptsTable, eq(batchJobsTable.scriptId, scriptsTable.id))
    .orderBy(desc(batchJobsTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json(rows);
});

router.post("/batch-runs", async (req, res): Promise<void> => {
  const parsed = CreateBatchRunBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { scriptId, computerNamesRaw, variables, stopOnFailure, delaySeconds, createdBy } =
    parsed.data;

  const [script] = await db
    .select()
    .from(scriptsTable)
    .where(eq(scriptsTable.id, scriptId));

  if (!script) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  if (!script.isActive) {
    res.status(404).json({ error: "Script is not active" });
    return;
  }

  const computerNames = parseComputerNames(computerNamesRaw);
  if (computerNames.length === 0) {
    res.status(400).json({ error: "No valid computer names provided" });
    return;
  }

  const [batchJob] = await db
    .insert(batchJobsTable)
    .values({
      scriptId,
      createdBy,
      status: "Pending",
      totalTargets: computerNames.length,
      stopOnFailure,
      delaySeconds,
      variables,
    })
    .returning();

  const targetRows = computerNames.map((name) => ({
    batchJobId: batchJob.id,
    computerName: name,
    status: "Pending" as const,
  }));

  const targets = await db
    .insert(batchJobTargetsTable)
    .values(targetRows)
    .returning();

  await db.insert(auditLogTable).values({
    action: "Batch Run Created",
    entityType: "batch_job",
    entityId: batchJob.id,
    details: `Batch run created for script "${script.name}" with ${computerNames.length} target(s) by ${createdBy}`,
  });

  res.status(201).json({
    ...batchJob,
    scriptName: script.name,
    targets,
  });
});

router.get("/batch-runs/:id", async (req, res): Promise<void> => {
  const params = BatchRunIdParam.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [batchJob] = await db
    .select({
      id: batchJobsTable.id,
      scriptId: batchJobsTable.scriptId,
      scriptName: scriptsTable.name,
      createdBy: batchJobsTable.createdBy,
      status: batchJobsTable.status,
      totalTargets: batchJobsTable.totalTargets,
      completedTargets: batchJobsTable.completedTargets,
      failedTargets: batchJobsTable.failedTargets,
      stopOnFailure: batchJobsTable.stopOnFailure,
      delaySeconds: batchJobsTable.delaySeconds,
      variables: batchJobsTable.variables,
      startedAt: batchJobsTable.startedAt,
      finishedAt: batchJobsTable.finishedAt,
      createdAt: batchJobsTable.createdAt,
      updatedAt: batchJobsTable.updatedAt,
    })
    .from(batchJobsTable)
    .leftJoin(scriptsTable, eq(batchJobsTable.scriptId, scriptsTable.id))
    .where(eq(batchJobsTable.id, params.data.id));

  if (!batchJob) {
    res.status(404).json({ error: "Batch run not found" });
    return;
  }

  const targets = await db
    .select()
    .from(batchJobTargetsTable)
    .where(eq(batchJobTargetsTable.batchJobId, params.data.id))
    .orderBy(batchJobTargetsTable.createdAt);

  res.json({ ...batchJob, targets });
});

router.post("/batch-runs/:id/cancel", async (req, res): Promise<void> => {
  const params = BatchRunIdParam.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [batchJob] = await db
    .select({
      id: batchJobsTable.id,
      scriptId: batchJobsTable.scriptId,
      scriptName: scriptsTable.name,
      createdBy: batchJobsTable.createdBy,
      status: batchJobsTable.status,
      totalTargets: batchJobsTable.totalTargets,
      completedTargets: batchJobsTable.completedTargets,
      failedTargets: batchJobsTable.failedTargets,
      stopOnFailure: batchJobsTable.stopOnFailure,
      delaySeconds: batchJobsTable.delaySeconds,
      startedAt: batchJobsTable.startedAt,
      finishedAt: batchJobsTable.finishedAt,
      createdAt: batchJobsTable.createdAt,
      updatedAt: batchJobsTable.updatedAt,
    })
    .from(batchJobsTable)
    .leftJoin(scriptsTable, eq(batchJobsTable.scriptId, scriptsTable.id))
    .where(eq(batchJobsTable.id, params.data.id));

  if (!batchJob) {
    res.status(404).json({ error: "Batch run not found" });
    return;
  }

  if (batchJob.status !== "Pending" && batchJob.status !== "Running") {
    res.status(409).json({ error: "Only Pending or Running batch runs can be cancelled" });
    return;
  }

  const [updated] = await db
    .update(batchJobsTable)
    .set({ status: "Cancelled", finishedAt: new Date() })
    .where(eq(batchJobsTable.id, params.data.id))
    .returning();

  await db
    .update(batchJobTargetsTable)
    .set({ status: "Skipped" })
    .where(eq(batchJobTargetsTable.batchJobId, params.data.id));

  await db.insert(auditLogTable).values({
    action: "Batch Run Cancelled",
    entityType: "batch_job",
    entityId: batchJob.id,
    details: `Batch run for script "${batchJob.scriptName ?? "unknown"}" cancelled`,
  });

  res.json({ ...updated, scriptName: batchJob.scriptName });
});

export default router;
