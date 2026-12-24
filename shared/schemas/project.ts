import { z } from "zod";

export const envSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z
    .string()
    .url()
    .regex(/^https?:\/\//),
  vars: z.string(),
  email: z.string().max(320).optional(),
});

const envInputSchema = envSchema.extend({
  password: z.string().max(1024).optional(),
  removePassword: z.boolean().optional(),
});

export const settingsSchema = z.object({
  browser: z.enum(["chromium", "webkit", "firefox"]),
  parallel: z.union([z.literal("auto"), z.number().int().min(1).max(32)]),
  timeout: z.number().int().min(500).max(60000),
  navigationTimeout: z.number().int().min(500).max(120000).optional(),
  captureTimeout: z.number().int().min(500).max(60000).optional(),
  retries: z.number().int().min(0).max(3),
  slow: z.number().min(0).max(2000),
  width: z.number().min(320).max(2560),
  height: z.number().min(400).max(1600),
  retention: z.number().int().min(0).optional(),
  shot: z.boolean(),
  visible: z.boolean().optional(),
  windowLayout: z.enum(["tile", "cascade", "center"]).optional(),
  video: z.boolean().optional(),
  trace: z.boolean().optional(),
});

export const testStepSchema = z.looseObject({
  action: z.string(),
  enabled: z.boolean().optional(),
  target: z.string().optional(),
  value: z.string().optional(),
  fileId: z.string().optional(),
});

export const testItemSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  steps: z.array(testStepSchema),
});

export const projectConfigSchema = z.object({
  envs: z.array(envSchema).min(1),
  cases: z.array(testItemSchema),
  flows: z.array(testItemSchema),
  settings: settingsSchema,
});

export const saveProjectSchema = z.object({
  id: z.coerce.number().int().nonnegative().optional(),
  version: z.coerce.number().int().positive().optional(),
  draft: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1).max(160),
  data: projectConfigSchema.extend({
    envs: z.array(envInputSchema).min(1),
  }),
});

export const deleteProjectSchema = z.object({
  id: z.number().int().positive(),
  version: z.number().int().positive(),
});

export const revealPasswordSchema = z.object({
  id: z.number().int().positive(),
  envId: z.string().min(1),
});

export const controlRecordingSchema = z.discriminatedUnion("command", [
  z.object({
    id: z.coerce.number().int().positive(),
    command: z.literal("discard"),
  }),
  z.object({
    id: z.coerce.number().int().positive(),
    command: z.literal("removeStep"),
    index: z.number().int().min(0),
  }),
  z.object({
    id: z.coerce.number().int().positive(),
    command: z.enum(["pause", "resume", "finish"]),
  }),
]);

export const stopJobSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const stopSelectionSchema = z.object({
  id: z.coerce.number().int().positive(),
  ids: z.array(z.number().int().positive()).min(1),
});

export const runJobSchema = z.object({
  id: z.coerce.number().int().positive(),
  env: z.string().min(1),
  kind: z.enum(["cases", "flows", "record"]),
  item: z.string().optional(),
  version: z.number().int().positive().optional(),
  source: z.enum(["cases", "flows"]).optional(),
  until: z.number().int().positive().optional(),
  flow: z.string().optional(),
  omitStartFlow: z.boolean().optional(),
  path: z.string().optional(),
  name: z.string().trim().max(100).optional(),
  selection: z.array(z.string()).min(1).optional(),
});
