const os = require("node:os");

// Initial estimates for one Playwright browser per test, in MiB.
function capacity(
  { visible = false, video = false },
  cpu = os.availableParallelism(),
  bytes = process.availableMemory?.() ?? os.freemem(),
) {
  const cost = 768 + (visible ? 256 : 0) + (video ? 512 : 0);
  const memorySlots = Math.floor((bytes / 2 ** 20 - 1024) / cost);
  const cpuSlots = Math.floor(
    cpu / (2 + Number(!!visible) * 2 + Number(!!video) * 2),
  );
  return Math.max(1, Math.min(cpuSlots, memorySlots, 32));
}

function concurrency(settings, count) {
  const limit =
    settings.parallel === "auto" ? capacity(settings) : settings.parallel;
  return Math.min(count, Math.max(1, Math.min(32, limit)));
}

module.exports = { capacity, concurrency };
