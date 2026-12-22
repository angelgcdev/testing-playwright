const labels = {
  firstName: "Nombre",
  lastName: "Apellido",
  fullName: "Nombre completo",
  email: "Correo electrónico",
  phone: "Teléfono",
  address: "Dirección",
  city: "Ciudad",
  product: "Producto",
  price: "Precio",
  number: "Número entero",
  date: "Fecha",
  text: "Texto",
};
function protectedValue(step) {
  return (
    /\{\{(?:EMAIL|SECRET_\w+)\}\}/.test(step.value) ||
    step.inputType === "password" ||
    /password|contrase[ñn]a|one-time-code/i.test(
      step.locator?.name + " " + step.locator?.value,
    )
  );
}
function canReuse(action) {
  return ["Escribir", "Texto exacto", "Contiene", "Valor"].includes(action);
}
module.exports = { labels, protectedValue, canReuse };
