const form = document.querySelector("#entry-form");
const dniInput = document.querySelector("#dni");
const message = document.querySelector("#form-message");
const demoSubmit = document.querySelector("#demo-submit");

dniInput.addEventListener("input", () => {
  dniInput.value = dniInput.value.replace(/\D/g, "").slice(0, 8);
});

demoSubmit.addEventListener("click", () => {
  if (!form.reportValidity()) return;
  message.textContent = "Esta maqueta es solo visual: no se guardó ni envió ningún dato.";
  message.classList.add("message-info");
});
