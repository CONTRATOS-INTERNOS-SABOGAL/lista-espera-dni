const config = window.ESSALUD_WAITING_CONFIG;
const loginCard = document.querySelector("#login-card");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const loginButton = document.querySelector("#login-button");
const adminPanel = document.querySelector("#admin-panel");
const adminMessage = document.querySelector("#admin-message");
const adminRows = document.querySelector("#admin-rows");
const searchInput = document.querySelector("#search-records");
const statusFilter = document.querySelector("#status-filter");
const tableCount = document.querySelector("#table-count");
const waitingCount = document.querySelector("#waiting-count");
const attendedCount = document.querySelector("#attended-count");
const totalCount = document.querySelector("#total-count");
const emptyMessage = document.querySelector("#table-empty");
const connectionStatus = document.querySelector("#admin-connection");
const signOutButton = document.querySelector("#sign-out");
const supabaseClient = window.supabase?.createClient(config.supabaseUrl, config.supabaseKey);
const statuses = [
  { value: "waiting", label: "En espera" },
  { value: "attended", label: "Atendido" },
  { value: "completed", label: "Completado" },
  { value: "observed", label: "Observado" },
];
let entries = [];
let adminChannel;

function showMessage(element, text, success = false) {
  element.textContent = text;
  element.classList.toggle("message-info", success);
}

async function deleteEntry(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry || !window.confirm(`¿Eliminar el registro de ${entry.first_name} ${entry.last_name}?`)) return;

  try {
    const { error } = await supabaseClient.from(config.table).delete().eq("id", id);
    if (error) {
      showMessage(adminMessage, `No se pudo eliminar: ${error.message}`);
      return;
    }
    await loadEntries();
    showMessage(adminMessage, "Registro eliminado.", true);
  } catch (error) {
    showMessage(adminMessage, `Error al eliminar: ${error.message || "inténtalo de nuevo"}`);
  }
}

function showAdmin(isAdmin) {
  loginCard.hidden = isAdmin;
  adminPanel.hidden = !isAdmin;
}

function createCell(text, className) {
  const cell = document.createElement("td");
  if (className) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    cell.append(span);
  } else {
    cell.textContent = text;
  }
  return cell;
}

function renderEntries() {
  const query = searchInput.value.trim().toLowerCase();
  const filter = statusFilter.value;
  const filtered = entries.filter((entry) => {
    const searchable = `${entry.dni} ${entry.first_name} ${entry.last_name}`.toLowerCase();
    return searchable.includes(query) && (filter === "all" || entry.status === filter);
  });

  adminRows.replaceChildren(...filtered.map((entry, index) => {
    const row = document.createElement("tr");
    const positionCell = document.createElement("td");
    const position = document.createElement("span");
    position.className = "table-position";
    position.textContent = String(index + 1).padStart(2, "0");
    positionCell.append(position);

    const personCell = document.createElement("td");
    const name = document.createElement("span");
    name.className = "table-person";
    name.textContent = `${entry.first_name} ${entry.last_name}`;
    const subtext = document.createElement("small");
    subtext.className = "table-subtext";
    subtext.textContent = "Registro";
    personCell.append(name, subtext);

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `status-tag ${entry.status}`;
    const statusDot = document.createElement("span");
    const statusLabel = statuses.find((item) => item.value === entry.status)?.label || entry.status;
    status.append(statusDot, document.createTextNode(statusLabel));
    statusCell.append(status);

    const actionCell = document.createElement("td");
    const statusSelect = document.createElement("select");
    statusSelect.className = "table-action status-select";
    statusSelect.dataset.id = entry.id;
    statusSelect.dataset.action = "status";
    statusSelect.setAttribute("aria-label", `Cambiar estado de ${entry.first_name} ${entry.last_name}`);
    for (const item of statuses) {
      const option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      statusSelect.append(option);
    }
    statusSelect.value = entry.status;
    actionCell.append(statusSelect);

    const deleteAction = document.createElement("button");
    deleteAction.type = "button";
    deleteAction.className = "table-action danger";
    deleteAction.dataset.id = entry.id;
    deleteAction.dataset.action = "delete";
    deleteAction.textContent = "Eliminar";
    actionCell.append(deleteAction);

    row.append(
      positionCell,
      personCell,
      createCell(entry.dni, "demo-dni"),
      createCell(new Date(entry.created_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })),
      statusCell,
      actionCell,
    );
    return row;
  }));

  tableCount.textContent = String(filtered.length).padStart(2, "0");
  waitingCount.textContent = String(entries.filter((entry) => entry.status === "waiting").length).padStart(2, "0");
  const today = new Date().toDateString();
  attendedCount.textContent = String(entries.filter((entry) =>
    entry.status === "attended" && entry.attended_at && new Date(entry.attended_at).toDateString() === today,
  ).length).padStart(2, "0");
  totalCount.textContent = String(entries.length).padStart(2, "0");
  emptyMessage.hidden = filtered.length > 0;
}

async function loadEntries() {
  if (!supabaseClient) return;

  try {
    showMessage(adminMessage, "Cargando los registros…");
    const { data: isAdmin, error: authorizationError } = await supabaseClient.rpc("is_essalud_waiting_list_admin");
    if (authorizationError || !isAdmin) {
      showAdmin(false);
      showMessage(loginMessage, authorizationError
        ? `No se pudo verificar el acceso: ${authorizationError.message}`
        : "Esta cuenta no está autorizada como administradora.");
      await supabaseClient.auth.signOut();
      return;
    }

    showAdmin(true);
    const { data, error } = await supabaseClient
      .from(config.table)
      .select("id,dni,first_name,last_name,status,created_at,attended_at")
      .order("created_at", { ascending: true });

    if (error) {
      showMessage(adminMessage, `No se pudieron cargar los datos: ${error.message}`);
      console.error("Admin query failed:", error);
      return;
    }

    entries = data || [];
    renderEntries();
    showMessage(adminMessage, "");
    connectionStatus.replaceChildren();
    const connectionDot = document.createElement("span");
    connectionDot.className = "footer-dot";
    connectionStatus.append(connectionDot, document.createTextNode(" Conectado"));

    if (!adminChannel) {
      adminChannel = supabaseClient
        .channel("essalud-admin-queue")
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: config.table,
        }, loadEntries)
        .subscribe();
    }
  } catch (error) {
    showMessage(adminMessage, `Error de conexión: ${error.message || "inténtalo de nuevo"}`);
    console.error("Admin load failed:", error);
  }
}

async function updateStatus(id, status) {
  try {
    const { error } = await supabaseClient
      .from(config.table)
      .update({
        status,
        attended_at: status === "attended" ? new Date().toISOString() : null,
      })
      .eq("id", id);

    if (error) {
      showMessage(adminMessage, `No se pudo actualizar: ${error.message}`);
      console.error("Admin status update failed:", error);
      return;
    }
    await loadEntries();
    showMessage(adminMessage, "Turno actualizado.", true);
  } catch (error) {
    showMessage(adminMessage, `Error al actualizar: ${error.message || "inténtalo de nuevo"}`);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    showMessage(loginMessage, "No se pudo cargar Supabase. Recarga la página.");
    return;
  }

  loginButton.disabled = true;
  showMessage(loginMessage, "Iniciando sesión…");
  try {
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      showMessage(loginMessage, `No se pudo iniciar sesión: ${error.message}`);
      return;
    }

    await loadEntries();
  } catch (error) {
    showMessage(loginMessage, `Error de conexión: ${error.message || "inténtalo de nuevo"}`);
    console.error("Admin login failed:", error);
  } finally {
    loginButton.disabled = false;
  }
});

loginButton.addEventListener("click", () => {
  if (!loginForm.checkValidity()) showMessage(loginMessage, "Completa un correo válido y la contraseña.");
});

searchInput.addEventListener("input", renderEntries);
statusFilter.addEventListener("change", renderEntries);

adminRows.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (button?.dataset.action !== "delete") return;
  deleteEntry(button.dataset.id);
});

adminRows.addEventListener("change", (event) => {
  const select = event.target.closest('[data-action="status"]');
  if (select) updateStatus(select.dataset.id, select.value);
});

signOutButton.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showMessage(adminMessage, `No se pudo cerrar sesión: ${error.message}`);
    return;
  }
  entries = [];
  renderEntries();
  if (adminChannel) {
    await adminChannel.unsubscribe();
    adminChannel = null;
  }
  showAdmin(false);
  loginForm.reset();
  showMessage(loginMessage, "Sesión cerrada.", true);
});

if (!supabaseClient) {
  showMessage(loginMessage, "No se pudo cargar Supabase. Recarga la página.");
  loginButton.disabled = true;
} else {
  supabaseClient.auth.getSession()
    .then(({ data, error }) => {
      if (error) {
        showMessage(loginMessage, `No se pudo comprobar la sesión: ${error.message}`);
        return;
      }
      if (data.session) loadEntries();
    })
    .catch((error) => {
      showMessage(loginMessage, `Error de conexión: ${error.message || "inténtalo de nuevo"}`);
      console.error("Session check failed:", error);
    });

}
