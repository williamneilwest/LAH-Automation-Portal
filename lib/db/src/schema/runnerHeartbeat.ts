import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const runnerHeartbeatTable = pgTable("runner_heartbeat", {
  id: uuid("id").primaryKey().defaultRandom(),
  runnerId: text("runner_id").notNull().default("default"),
  lastCheckin: timestamp("last_checkin", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("healthy"),
});
