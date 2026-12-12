const STORAGE_KEY = "lista-espera-registros";
const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

const form = document.querySelector("#entry-form");
const dniInput = document.querySelector("#dni");
const firstNameInput = document.querySelector("#first-name");
const lastNameInput = document.querySelector("#last-name");
const message = document.querySelector("#form-message");
const queueList = document.querySelector("#queue-list");
const queueCount = document.querySelector("#queue-count");
const emptyState = document.querySelector("#empty-state");

let entries;

function loadEntries() {
  const savedEntries = localStorage.getItem(STORAGE_KEY);
  if (!savedEntries) return [];

  const parsedEntries = JSON.parse(savedEntries);
  if (!Array.isArray(parsedEntries) || !parsedEntries.every(isValidEntry)) {
    throw new Error("Los datos guardados no tienen el formato esperado.");
  }
  return parsedEntries;
}

function isValidEntry(entry) {
  return entry
    && typeof entry.id === "string"
    && typeof entry.dni === "string"
    && typeof entry.firstName === "string"
    && typeof entry.lastName === "string"
    && typeof entry.createdAt === "string";
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function isValidDni(value) {
  const match = value.match(/^(\d{8})([A-Z])$/);
  return Boolean(match && DNI_LETTERS[Number(match[1]) % 23] === match[2]);
}

function showMessage(text, isSuccess = false) {
  message.textContent = text;
  message.classList.toggle("success", isSuccess);
}

function createEntryElement(entry, index) {
  const row = document.createElement("article");
  row.className = "queue-entry";

  const position = document.createElement("span");
  position.className = "position";
  position.textContent = String(index + 1).padStart(2, "0");

  const details = document.createElement("div");
  const name = document.createElement("p");
  name.className = "person-name";
  name.textContent = `${entry.firstName} ${entry.lastName}`;

  const dni = document.createElement("p");
  dni.className = "person-dni";
  dni.textContent = entry.dni;
  details.append(name, dni);

  const remove = document.createElement("button");
  remove.className = "remove-button";
  remove.type = "button";
  remove.textContent = "Eliminar";
  remove.setAttribute("aria-label", `Eliminar a ${entry.firstName} ${entry.lastName}`);
  remove.addEventListener("click", () => removeEntry(entry.id));

  row.append(position, details, remove);
  return row;
}

function renderQueue() {
  queueList.replaceChildren(...entries.map(createEntryElement));
  queueCount.textContent = String(entries.length);
  emptyState.hidden = entries.length > 0;
}

function removeEntry(id) {
  const updatedEntries = entries.filter((entry) => entry.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedEntries));
    entries = updatedEntries;
    renderQueue();
  } catch {
    showMessage("No se pudo actualizar la lista en este navegador.");
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  showMessage("");

  const dni = dniInput.value.trim().toUpperCase();
  const firstName = firstNameInput.value.trim().replace(/\s+/g, " ");
  const lastName = lastNameInput.value.trim().replace(/\s+/g, " ");

  if (!isValidDni(dni)) {
    showMessage("Introduce un DNI válido con 8 números y la letra correcta.");
    dniInput.focus();
    return;
  }

  if (!firstName || !lastName) {
    showMessage("El nombre y todos los apellidos son obligatorios.");
    return;
  }

  if (entries.some((entry) => entry.dni === dni)) {
    showMessage("Ya existe un registro con ese DNI.");
    dniInput.focus();
    return;
  }

  const entry = {
    id: crypto.randomUUID(),
    dni,
    firstName,
    lastName,
    createdAt: new Date().toISOString(),
  };
  const updatedEntries = [...entries, entry];

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedEntries));
    entries = updatedEntries;
    renderQueue();
    form.reset();
    dniInput.focus();
    showMessage("La persona se ha añadido a la cola.", true);
  } catch {
    showMessage("No se pudo guardar el registro en este navegador.");
  }
});

try {
  entries = loadEntries();
  renderQueue();
} catch {
  entries = [];
  renderQueue();
  showMessage("No se pudieron leer los datos guardados. Revisa el almacenamiento del navegador.");
}
