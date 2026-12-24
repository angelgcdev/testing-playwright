export function clearAllSessions(): Promise<{ cleared: number }>
export function getSavedSessionsMap(params: {
  projectId: number
  envs: { id: string; url: string }[]
  flows: { id: string; steps: unknown[] }[]
}): Promise<Record<string, string[]>>
