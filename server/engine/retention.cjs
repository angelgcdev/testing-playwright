const fs = require("node:fs/promises");

async function expireEvidence(db) {
  for (const project of await db.project.findMany()) {
    const days = project.data.settings.retention;
    if (!days || days < 1) continue;
    const oldJobs = await db.job.findMany({
      where: {
        projectId: project.id,
        kind: { not: "record" },
        created: { lt: new Date(Date.now() - days * 86400000) },
        status: { notIn: ["Pendiente", "En curso"] },
      },
      select: { id: true, result: true },
    });
    for (const { id, result } of oldJobs) {
      if (result.expired) continue;
      for (const row of result.steps) {
        for (const key of ["shot", "trace", "video"]) {
          const file = row[key];
          if (
            file &&
            /^\d+-[\da-f-]+\.(png|zip|webm)$/.test(file) &&
            file.startsWith(id + "-")
          ) {
            await fs.rm("storage/" + file, { force: true });
            delete row[key];
          }
        }
      }
      result.expired = true;
      await db.job.update({ where: { id }, data: { result } });
    }
  }
}

module.exports = { expireEvidence };
