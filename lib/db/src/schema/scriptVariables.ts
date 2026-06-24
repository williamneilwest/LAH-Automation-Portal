import { pgTable, text, boolean, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scriptsTable } from "./scripts";

export const scriptVariablesTable = pgTable("script_variables", {
  id: uuid("id").primaryKey().defaultRandom(),
  scriptId: uuid("script_id")
    .notNull()
    .references(() => scriptsTable.id, { onDelete: "cascade" }),
  variableName: text("variable_name").notNull(),
  defaultValue: text("default_value"),
  required: boolean("required").notNull().default(true),
});

export const insertScriptVariableSchema = createInsertSchema(scriptVariablesTable).omit({
  id: true,
});
export type InsertScriptVariable = z.infer<typeof insertScriptVariableSchema>;
export type ScriptVariable = typeof scriptVariablesTable.$inferSelect;
