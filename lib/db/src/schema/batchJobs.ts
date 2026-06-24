import { pgTable, text, boolean, timestamp, uuid, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scriptsTable } from "./scripts";

export const batchJobStatusValues = ["Pending", "Running", "Completed", "Failed", "Cancelled"] as const;
export type BatchJobStatus = (typeof batchJobStatusValues)[number];

export const batchJobsTable = pgTable("batch_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  scriptId: uuid("script_id")
    .notNull()
    .references(() => scriptsTable.id),
  createdBy: text("created_by").notNull().default("technician"),
  status: text("status").notNull().default("Pending"),
  totalTargets: integer("total_targets").notNull().default(0),
  completedTargets: integer("completed_targets").notNull().default(0),
  failedTargets: integer("failed_targets").notNull().default(0),
  stopOnFailure: boolean("stop_on_failure").notNull().default(false),
  delaySeconds: integer("delay_seconds").notNull().default(0),
  variables: jsonb("variables")
    .$type<Array<{ parameterName: string; parameterValue: string }>>()
    .default([]),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertBatchJobSchema = createInsertSchema(batchJobsTable).omit({
  id: true,
  completedTargets: true,
  failedTargets: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBatchJob = z.infer<typeof insertBatchJobSchema>;
export type BatchJob = typeof batchJobsTable.$inferSelect;
