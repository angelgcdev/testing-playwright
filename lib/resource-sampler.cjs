const os = require("node:os");

function cpuTimes() {
  let idle = 0,
    total = 0;
  for (const { times } of os.cpus()) {
    idle += times.idle;
    total += times.idle + times.user + times.sys + times.nice + times.irq;
  }
  return { idle, total };
}

// These are host-wide readings. Concurrent tests share the same resources.
function trackResources(result) {
  let previous;
  return function sample() {
    try {
      const current = cpuTimes();
      const free = Math.round(
        (process.availableMemory?.() ?? os.freemem()) / 2 ** 20,
      );
      const metrics = (result.resources ??= { minAvailableMiB: free });
      metrics.minAvailableMiB = Math.min(metrics.minAvailableMiB, free);
      if (
        previous &&
        current.total > previous.total &&
        current.idle >= previous.idle
      ) {
        const busy =
          1 - (current.idle - previous.idle) / (current.total - previous.total);
        metrics.peakCpu = Math.max(
          metrics.peakCpu ?? 0,
          Math.round(100 * busy),
        );
      }
      previous = current;
    } catch {
      // A platform without resource counters must still be able to run tests.
    }
  };
}
module.exports = { trackResources };
