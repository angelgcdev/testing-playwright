const {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} = require("node:crypto");
const { mkdir, readFile, writeFile } = require("node:fs/promises");
const file = ".testora/credentials.key";

async function loadKey(create = false) {
  try {
    return await readFile(file);
  } catch (error) {
    if (!create || error.code !== "ENOENT") throw error;
    await mkdir(".testora", { recursive: true, mode: 0o700 });
    try {
      await writeFile(file, randomBytes(32), { flag: "wx", mode: 0o600 });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    return readFile(file);
  }
}

exports.protectPassword = async (value) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await loadKey(true), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64"),
    data.toString("base64"),
    cipher.getAuthTag().toString("base64"),
  ].join(".");
};
exports.readPassword = async (value) => {
  try {
    const [version, iv, data, tag] = value.split(".");
    if (version !== "v1") throw Error();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      await loadKey(),
      Buffer.from(iv, "base64"),
      { authTagLength: 16 },
    );
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([
      decipher.update(data, "base64"),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw Error(
      "No se pudo abrir la contraseña. Vuelve a guardarla en Proyectos → Entornos.",
    );
  }
};
