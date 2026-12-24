const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

const SESSIONS_DIR = path.join("storage", "sessions");
const SESSION_TTL_MS = 30 * 60 * 1000;

function stableStringify(value) {
  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort();
    return (
      "{" +
      keys.map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}

function getSessionKey({ projectId, envId, envOrigin, flow }) {
  if (!projectId || !envId || !envOrigin || !flow?.id || !Array.isArray(flow.steps)) {
    return null;
  }
  const digest = createHash("sha256")
    .update(
      stableStringify({
        projectId,
        envId,
        envOrigin,
        flowId: flow.id,
        steps: flow.steps,
      }),
    )
    .digest("hex");
  return digest;
}

function sessionPath(key) {
  return path.join(SESSIONS_DIR, `${key}.json`);
}

async function loadSession(key, envOrigin) {
  if (!key) return null;
  const filePath = sessionPath(key);
  try {
    const stat = await fs.stat(filePath);
    if (Date.now() - stat.mtimeMs > SESSION_TTL_MS) {
      await fs.rm(filePath, { force: true });
      return null;
    }
    const raw = await fs.readFile(filePath, "utf8");
    const data = JSON.parse(raw);
    if (!data?.storageState || !data?.finalUrl) return null;
    if (new URL(data.finalUrl).origin !== envOrigin) return null;
    return {
      storageState: data.storageState,
      finalUrl: data.finalUrl,
    };
  } catch {
    return null;
  }
}

async function saveSession(key, context, finalUrl) {
  if (!key || !context || !finalUrl) return;
  try {
    await fs.mkdir(SESSIONS_DIR, { recursive: true });
    const storageState = await context.storageState();
    const payload = JSON.stringify({
      storageState,
      finalUrl,
      createdAt: Date.now(),
    });
    const target = sessionPath(key);
    const temp = `${target}.${randomUUID()}.tmp`;
    await fs.writeFile(temp, payload, "utf8");
    await fs.rename(temp, target);
  } catch {
    // Session caching is best-effort and must not fail the test itself.
  }
}

async function clearSession(key) {
  if (!key) return;
  await fs.rm(sessionPath(key), { force: true }).catch(() => {});
}

async function clearAllSessions() {
  try {
    const entries = await fs.readdir(SESSIONS_DIR);
    let cleared = 0;
    for (const entry of entries) {
      if (entry.endsWith(".json")) {
        await fs.rm(path.join(SESSIONS_DIR, entry), { force: true });
        cleared++;
      }
    }
    return { cleared };
  } catch {
    return { cleared: 0 };
  }
}

async function hasValidSession(key, envOrigin) {
  if (!key) return false;
  const filePath = sessionPath(key);
  try {
    const stat = await fs.stat(filePath);
    if (Date.now() - stat.mtimeMs > SESSION_TTL_MS) {
      await fs.rm(filePath, { force: true });
      return false;
    }
    const raw = await fs.readFile(filePath, "utf8");
    const data = JSON.parse(raw);
    if (!data?.storageState || !data?.finalUrl) return false;
    return new URL(data.finalUrl).origin === envOrigin;
  } catch {
    return false;
  }
}

async function getSavedSessionsMap({ projectId, envs, flows }) {
  const map = {};
  for (const env of envs || []) {
    let envOrigin;
    try {
      envOrigin = new URL(env.url).origin;
    } catch {
      continue;
    }
    const ids = [];
    for (const flow of flows || []) {
      const key = getSessionKey({ projectId, envId: env.id, envOrigin, flow });
      if (await hasValidSession(key, envOrigin)) {
        ids.push(flow.id);
      }
    }
    if (ids.length) map[env.id] = ids;
  }
  return map;
}

module.exports = {
  getSessionKey,
  loadSession,
  saveSession,
  clearSession,
  clearAllSessions,
  getSavedSessionsMap,
};
