const { randomUUID } = require("node:crypto");
const { protectedValue, canReuse } = require("../../shared/value-sources.cjs");

async function generate(kind, length) {
  const { faker } = await import("@faker-js/faker/locale/es");
  switch (kind) {
    case "firstName":
      return faker.person.firstName();
    case "lastName":
      return faker.person.lastName();
    case "fullName":
      return faker.person.fullName();
    case "email":
      return "qa-" + randomUUID() + "@example.com";
    case "phone":
      return faker.string.numeric({
        length:
          Number.isInteger(length) && length >= 1 && length <= 15 ? length : 9,
        allowLeadingZeros: false,
      });
    case "address":
      return faker.location.streetAddress();
    case "city":
      return faker.location.city();
    case "product":
      return faker.commerce.productName();
    case "price":
      return faker.commerce.price({ min: 1, max: 999 });
    case "number":
      return String(faker.number.int({ min: 1, max: 9999 }));
    case "date":
      return faker.date.past().toISOString().slice(0, 10);
    case "text":
      return faker.lorem.sentence(5);
    default:
      throw Error("Tipo de dato aleatorio desconocido.");
  }
}

// Each case attempt and each invocation of a flow owns its values.
function createValueResolver(resolve) {
  const values = new Map();
  return async (step) => {
    if (!step.generate && !step.reuse) return resolve(step.value);
    if (protectedValue(step))
      throw Error("Las credenciales no admiten datos aleatorios.");
    if (step.reuse) {
      if (!canReuse(step.action) || step.generate || !values.has(step.reuse))
        throw Error(
          "El paso que genera el dato debe estar habilitado y ejecutarse antes.",
        );
      return values.get(step.reuse);
    }
    if (step.action !== "Escribir" || !step.dataId || values.has(step.dataId))
      throw Error("Revisa el paso que genera el dato.");
    const value = await generate(step.generate, step.digits);
    values.set(step.dataId, value);
    return value;
  };
}
module.exports = { createValueResolver };
