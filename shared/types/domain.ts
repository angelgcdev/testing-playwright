import type { z } from "zod";
import type {
  controlRecordingSchema,
  deleteProjectSchema,
  envSchema,
  projectConfigSchema,
  revealPasswordSchema,
  runJobSchema,
  saveProjectSchema,
  settingsSchema,
  testItemSchema,
  testStepSchema,
} from "@/shared/schemas/project";

export type EnvConfig = z.infer<typeof envSchema>;
export type StoredEnvConfig = EnvConfig & { protectedPassword?: string };
export type PublicEnvConfig = EnvConfig & { hasPassword: boolean };
export type ProjectSettings = z.infer<typeof settingsSchema>;
export type TestStep = z.infer<typeof testStepSchema>;
export type TestItem = z.infer<typeof testItemSchema>;
export type ProjectConfig = z.infer<typeof projectConfigSchema>;

export type SaveProjectInput = z.infer<typeof saveProjectSchema>;
export type DeleteProjectInput = z.infer<typeof deleteProjectSchema>;
export type RevealPasswordInput = z.infer<typeof revealPasswordSchema>;
export type ControlRecordingInput = z.infer<typeof controlRecordingSchema>;
export type RunJobInput = z.infer<typeof runJobSchema>;

export type Row = Record<string, any>;

