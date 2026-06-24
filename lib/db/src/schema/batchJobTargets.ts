import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { batchJobsTable } from "./batchJobs";
import { jobsTable } from "./jobs";

export const batchJobTargetStatusValues = ["Pending", "Running", "Completed", "Failed", "Skipped"] as const;
export type BatchJobTargetStatus = (typeof batchJobTargetStatusValues)[number];

export const batchJobTargetsTable = pgTable("batch_job_targets", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchJobId: uuid("batch_job_id")
    .notNull()
    .references(() => batchJobsTable.id),
  computerName: text("computer_name").notNull(),
  status: text("status").notNull().default("Pending"),
  jobId: uuid("job_id").references(() => jobsTable.id),
  output: text("output"),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertBatchJobTargetSchema = createInsertSchema(batchJobTargetsTable).omit({
  id: true,
  jobId: true,
  output: true,
  error: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBatchJobTarget = z.infer<typeof insertBatchJobTargetSchema>;
export type BatchJobTarget = typeof batchJobTargetsTable.$inferSelect;
