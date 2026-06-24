import { Router, type IRouter } from "express";
import { eq, ilike, and, sql } from "drizzle-orm";
import { db, scriptsTable, scriptVariablesTable, jobsTable, auditLogTable } from "@workspace/db";
import {
  ListScriptsQueryParams,
  CreateScriptBody,
  GetScriptParams,
  UpdateScriptParams,
  UpdateScriptBody,
  DeleteScriptParams,
  CloneScriptParams,
  ListScriptVariablesParams,
  CreateScriptVariableParams,
  CreateScriptVariableBody,
  DeleteScriptVariableParams,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/scripts", async (req, res): Promise<void> => {
  const parsed = ListScriptsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, category, isActive } = parsed.data;
  const conditions = [];

  if (search) {
    conditions.push(ilike(scriptsTable.name, `%${search}%`));
  }
  if (category) {
    conditions.push(eq(scriptsTable.category, category));
  }
  if (isActive !== undefined) {
    conditions.push(eq(scriptsTable.isActive, isActive));
  }

  const scripts = await db
    .select()
    .from(scriptsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(scriptsTable.createdAt);

  res.json(scripts);
});

router.post("/scripts", async (req, res): Promise<void> => {
  const parsed = CreateScriptBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [script] = await db
    .insert(scriptsTable)
    .values({
      name: parsed.data.name,
      description: parsed.data.description ?? "",
      category: parsed.data.category,
      scriptBody: parsed.data.scriptBody ?? "",
      tags: parsed.data.tags ?? [],
      isActive: parsed.data.isActive ?? true,
    })
    .returning();

  await db.insert(auditLogTable).values({
    action: "Script Created",
    entityType: "script",
    entityId: script.id,
    details: `Script "${script.name}" created`,
  });

  res.status(201).json(script);
});

router.get("/scripts/variables/:variableId", async (req, res): Promise<void> => {
  // Placeholder — actual deletion route below
  res.status(404).json({ error: "Not found" });
});

router.delete("/scripts/variables/:variableId", async (req, res): Promise<void> => {
  const params = DeleteScriptVariableParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(scriptVariablesTable)
    .where(eq(scriptVariablesTable.id, params.data.variableId))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Variable not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/scripts/:id", async (req, res): Promise<void> => {
  const params = GetScriptParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [script] = await db
    .select()
    .from(scriptsTable)
    .where(eq(scriptsTable.id, params.data.id));

  if (!script) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  const variables = await db
    .select()
    .from(scriptVariablesTable)
    .where(eq(scriptVariablesTable.scriptId, params.data.id));

  res.json({ ...script, variables });
});

router.put("/scripts/:id", async (req, res): Promise<void> => {
  const params = UpdateScriptParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateScriptBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.description !== undefined) updateData.description = parsed.data.description;
  if (parsed.data.category !== undefined) updateData.category = parsed.data.category;
  if (parsed.data.scriptBody !== undefined) updateData.scriptBody = parsed.data.scriptBody;
  if (parsed.data.tags !== undefined) updateData.tags = parsed.data.tags;
  if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;

  const [script] = await db
    .update(scriptsTable)
    .set(updateData)
    .where(eq(scriptsTable.id, params.data.id))
    .returning();

  if (!script) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  await db.insert(auditLogTable).values({
    action: "Script Edited",
    entityType: "script",
    entityId: script.id,
    details: `Script "${script.name}" updated`,
  });

  res.json(script);
});

router.delete("/scripts/:id", async (req, res): Promise<void> => {
  const params = DeleteScriptParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [script] = await db
    .update(scriptsTable)
    .set({ isActive: false })
    .where(eq(scriptsTable.id, params.data.id))
    .returning();

  if (!script) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  await db.insert(auditLogTable).values({
    action: "Script Disabled",
    entityType: "script",
    entityId: script.id,
    details: `Script "${script.name}" disabled`,
  });

  res.sendStatus(204);
});

router.post("/scripts/:id/clone", async (req, res): Promise<void> => {
  const params = CloneScriptParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [original] = await db
    .select()
    .from(scriptsTable)
    .where(eq(scriptsTable.id, params.data.id));

  if (!original) {
    res.status(404).json({ error: "Script not found" });
    return;
  }

  const [cloned] = await db
    .insert(scriptsTable)
    .values({
      name: `${original.name} (Copy)`,
      description: original.description,
      category: original.category,
      scriptBody: original.scriptBody,
      tags: original.tags,
      isActive: original.isActive,
    })
    .returning();

  // Clone variables too
  const originalVars = await db
    .select()
    .from(scriptVariablesTable)
    .where(eq(scriptVariablesTable.scriptId, original.id));

  if (originalVars.length > 0) {
    await db.insert(scriptVariablesTable).values(
      originalVars.map((v) => ({
        scriptId: cloned.id,
        variableName: v.variableName,
        defaultValue: v.defaultValue,
        required: v.required,
      }))
    );
  }

  await db.insert(auditLogTable).values({
    action: "Script Created",
    entityType: "script",
    entityId: cloned.id,
    details: `Script "${cloned.name}" cloned from "${original.name}"`,
  });

  res.status(201).json(cloned);
});

router.get("/scripts/:id/variables", async (req, res): Promise<void> => {
  const params = ListScriptVariablesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const variables = await db
    .select()
    .from(scriptVariablesTable)
    .where(eq(scriptVariablesTable.scriptId, params.data.id));

  res.json(variables);
});

router.post("/scripts/:id/variables", async (req, res): Promise<void> => {
  const params = CreateScriptVariableParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = CreateScriptVariableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [variable] = await db
    .insert(scriptVariablesTable)
    .values({
      scriptId: params.data.id,
      variableName: parsed.data.variableName,
      defaultValue: parsed.data.defaultValue ?? null,
      required: parsed.data.required,
    })
    .returning();

  res.status(201).json(variable);
});

export default router;
