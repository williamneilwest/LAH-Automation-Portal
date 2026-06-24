import { pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { jobsTable } from "./jobs";

export const jobParametersTable = pgTable("job_parameters", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobsTable.id, { onDelete: "cascade" }),
  parameterName: text("parameter_name").notNull(),
  parameterValue: text("parameter_value").notNull().default(""),
});

export const insertJobParameterSchema = createInsertSchema(jobParametersTable).omit({
  id: true,
});
export type InsertJobParameter = z.infer<typeof insertJobParameterSchema>;
export type JobParameter = typeof jobParametersTable.$inferSelect;
