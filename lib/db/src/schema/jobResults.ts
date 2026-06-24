import { pgTable, text, integer, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { jobsTable } from "./jobs";

export const jobResultsTable = pgTable("job_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobsTable.id, { onDelete: "cascade" }),
  output: text("output"),
  errorOutput: text("error_output"),
  exitCode: integer("exit_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertJobResultSchema = createInsertSchema(jobResultsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertJobResult = z.infer<typeof insertJobResultSchema>;
export type JobResult = typeof jobResultsTable.$inferSelect;
