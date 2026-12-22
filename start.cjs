const { spawn } = require("node:child_process");
const net = require("node:net");
const probe = net.createServer();
probe.once("error", () => {
  console.error(
    "El puerto 3000 ya está ocupado. Si Testora está abierto visita http://127.0.0.1:3000.",
  );
  process.exitCode = 1;
});
probe.listen(3000, "127.0.0.1", () =>
  probe.close(() => {
    const server = spawn(
      process.execPath,
      [
        require.resolve("next/dist/bin/next"),
        process.argv[2],
        "-H",
        "127.0.0.1",
        "-p",
        "3000",
      ],
      { stdio: "inherit" },
    );
    const worker = spawn(process.execPath, ["--env-file=.env", "worker.cjs"], {
      stdio: "inherit",
    });
    server.on("exit", (code) => {
      worker.kill();
      process.exitCode = code || 0;
    });
    worker.on("exit", (code) => {
      if (code) server.kill();
    });
  }),
);
