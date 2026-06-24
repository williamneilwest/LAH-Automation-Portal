import { pgTable, text, timestamp, uuid, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scriptsTable } from "./scripts";

export const jobStatusValues = ["Pending", "Running", "Completed", "Failed", "Cancelled"] as const;
export type JobStatus = (typeof jobStatusValues)[number];

export const jobsTable = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  scriptId: uuid("script_id")
    .notNull()
    .references(() => scriptsTable.id),
  submittedBy: text("submitted_by").notNull().default("technician"),
  status: text("status").notNull().default("Pending"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  durationSeconds: integer("duration_seconds"),
});

export const insertJobSchema = createInsertSchema(jobsTable).omit({
  id: true,
  submittedAt: true,
  startedAt: true,
  completedAt: true,
  durationSeconds: true,
});
export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;
