const config = window.ESSALUD_WAITING_CONFIG;
const form = document.querySelector("#entry-form");
const dniInput = document.querySelector("#dni");
const firstNameInput = document.querySelector("#first-name");
const lastNameInput = document.querySelector("#last-name");
const message = document.querySelector("#form-message");
const submitButton = document.querySelector("#submit-entry");
const queueList = document.querySelector("#queue-list");
const queueCount = document.querySelector("#queue-count");
const queueEmpty = document.querySelector("#queue-empty");
const supabaseClient = window.supabase?.createClient(config.supabaseUrl, config.supabaseKey);
const statusLabels = {
  waiting: "En espera",
  attended: "Atendido",
  completed: "Completado",
  observed: "Observado",
};
let entries = [];

function showMessage(text, success = false) {
  message.textContent = text;
  message.classList.toggle("message-info", success);
}

function renderQueue() {
  queueList.replaceChildren(...entries.map((entry, index) => {
    const row = document.createElement("article");
    row.className = "queue-row";

    const position = document.createElement("span");
    position.className = "queue-position";
    position.textContent = String(index + 1).padStart(2, "0");

    const person = document.createElement("span");
    person.className = "queue-person";
    const name = document.createElement("strong");
    name.textContent = `${entry.first_name} ${entry.last_name}`;
    const state = document.createElement("small");
    const statusLabel = statusLabels[entry.status] || "Estado no disponible";
    state.textContent = `Estado: ${statusLabel}`;
    person.append(name, state);

    const badge = document.createElement("span");
    badge.className = `queue-status ${entry.status}`;
    badge.textContent = statusLabel;

    row.append(position, person, badge);
    return row;
  }));
  queueCount.textContent = String(entries.filter((entry) => entry.status === "waiting").length).padStart(2, "0");
  queueEmpty.hidden = entries.length > 0;
  if (!entries.length && !queueEmpty.textContent.trim()) {
    queueEmpty.textContent = "No hay personas en espera.";
  }
}

async function loadQueue() {
  let data;
  let error;
  try {
    ({ data, error } = await supabaseClient
      .from(config.table)
      .select("first_name,last_name,created_at,status")
      .order("created_at", { ascending: true }));
  } catch (requestError) {
    entries = [];
    renderQueue();
    queueEmpty.hidden = false;
    queueEmpty.textContent = `Error de conexión: ${requestError.message || "inténtalo de nuevo"}`;
    return;
  }

  if (error) {
    entries = [];
    renderQueue();
    queueEmpty.hidden = false;
    queueEmpty.textContent = `No se pudo cargar la cola: ${error.message}`;
    console.error("Queue load failed:", error);
    return;
  }

  entries = data || [];
  renderQueue();
  if (!entries.length) {
    queueEmpty.textContent = "No hay personas en espera.";
  } else {
    queueEmpty.textContent = "";
  }
  showMessage("", true);
}

dniInput.addEventListener("input", () => {
  dniInput.value = dniInput.value.replace(/\D/g, "").slice(0, 8);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  if (!supabaseClient) {
    showMessage("No se pudo iniciar la conexión con la base de datos.");
    return;
  }

  const dni = dniInput.value.trim();
  const firstName = firstNameInput.value.trim().replace(/\s+/g, " ");
  const lastName = lastNameInput.value.trim().replace(/\s+/g, " ");

  if (!/^\d{8}$/.test(dni)) {
    showMessage("El DNI debe tener exactamente 8 números.");
    dniInput.focus();
    return;
  }
  if (!firstName || !lastName) {
    showMessage("Escribe los nombres y todos los apellidos.");
    return;
  }

  submitButton.disabled = true;
  showMessage("Guardando el registro…");
  let error;
  try {
    ({ error } = await supabaseClient.from(config.table).insert({
      dni,
      first_name: firstName,
      last_name: lastName,
    }));
  } catch (requestError) {
    submitButton.disabled = false;
    showMessage(`Error de conexión: ${requestError.message || "inténtalo de nuevo"}`);
    return;
  }
  submitButton.disabled = false;

  if (error) {
    showMessage(error.code === "23505"
      ? "Ya existe un registro con ese DNI."
      : `No se pudo guardar: ${error.message}`);
    console.error("Queue insert failed:", error);
    return;
  }

  form.reset();
  showMessage("Registro guardado correctamente.", true);
  await loadQueue();
});

if (!supabaseClient) {
  showMessage("No se pudo cargar la conexión. Recarga la página.");
  submitButton.disabled = true;
  queueEmpty.textContent = "No se pudo iniciar la conexión con la lista.";
} else {
  loadQueue();
  window.setInterval(loadQueue, 15000);
}
