const SUPABASE_URL = "https://txzmaxeqmgoqsyrmkemj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_p9jqWRx8YzGJYl0ORsdiaQ_WRQlhLIV";
const SUPABASE_TABLE = "antonioduenasvalcarcel98-lab's Project";

const form = document.querySelector("#entry-form");
const dniInput = document.querySelector("#dni");
const firstNameInput = document.querySelector("#first-name");
const lastNameInput = document.querySelector("#last-name");
const message = document.querySelector("#form-message");
const queueList = document.querySelector("#queue-list");
const queueCount = document.querySelector("#queue-count");
const emptyState = document.querySelector("#empty-state");

let supabase = null;
if (window.supabase) {
  supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
} else {
  showMessage("No se pudo cargar la conexión con Supabase.");
}
let entries = [];

function isValidDni(value) {
  return /^\d{8}$/.test(value);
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
  name.textContent = `${entry.first_name} ${entry.last_name}`;

  const dni = document.createElement("p");
  dni.className = "person-dni";
  dni.textContent = entry.dni;
  details.append(name, dni);

  const remove = document.createElement("button");
  remove.className = "remove-button";
  remove.type = "button";
  remove.textContent = "Eliminar";
  remove.setAttribute("aria-label", `Eliminar a ${entry.first_name} ${entry.last_name}`);
  remove.addEventListener("click", () => removeEntry(entry.id));

  row.append(position, details, remove);
  return row;
}

function renderQueue() {
  queueList.replaceChildren(...entries.map(createEntryElement));
  queueCount.textContent = String(entries.length);
  emptyState.hidden = entries.length > 0;
}

async function removeEntry(id) {
  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .delete()
    .eq("id", id);

  if (error) {
    showMessage("No se pudo eliminar el registro.");
  }
}

async function loadEntries() {
  if (!supabase) return;

  const { data, error } = await supabase
    .from(SUPABASE_TABLE)
    .select("id,dni,first_name,last_name,created_at")
    .order("created_at", { ascending: true });

  if (error) {
    entries = [];
    renderQueue();
    showMessage(`No se pudo conectar: ${error.message}`);
    console.error("Supabase load error:", error);
    return;
  }

  entries = data || [];
  renderQueue();
  showMessage("");
}

dniInput.addEventListener("input", () => {
  dniInput.value = dniInput.value.replace(/\D/g, "").slice(0, 8);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");

  if (!supabase) {
    showMessage("No se pudo cargar la conexión con Supabase.");
    return;
  }

  const dni = dniInput.value.trim();
  const firstName = firstNameInput.value.trim().replace(/\s+/g, " ");
  const lastName = lastNameInput.value.trim().replace(/\s+/g, " ");

  if (!isValidDni(dni)) {
    showMessage("Introduce exactamente 8 números.");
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

  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .insert({
      dni,
      first_name: firstName,
      last_name: lastName,
    });

  if (error) {
    showMessage(`No se pudo guardar: ${error.message}`);
    console.error("Supabase insert error:", error);
    return;
  }

  form.reset();
  dniInput.focus();
  showMessage("La persona se ha añadido a la cola.", true);
});

loadEntries();

if (supabase) {
  supabase
    .channel("lista-espera")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: SUPABASE_TABLE },
      loadEntries,
    )
    .subscribe();
}
