const { supabaseUrl, supabaseKey, table } = window.LISTA_ESPERA_CONFIG;
const loginCard = document.querySelector("#login-card");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const adminPanel = document.querySelector("#admin-panel");
const adminMessage = document.querySelector("#admin-message");
const adminList = document.querySelector("#admin-list");
const adminCount = document.querySelector("#admin-count");
const adminEmpty = document.querySelector("#admin-empty");
const signOutButton = document.querySelector("#sign-out");
const loginButton = document.querySelector("#login-button");

const supabase = window.supabase?.createClient(supabaseUrl, supabaseKey);
let entries = [];
let adminChannel;

function showMessage(element, text, isSuccess = false) {
  element.textContent = text;
  element.classList.toggle("success", isSuccess);
}

function showPanel(isAuthenticated) {
  loginCard.hidden = isAuthenticated;
  adminPanel.hidden = !isAuthenticated;
}

loginButton.addEventListener("click", () => {
  if (!loginForm.checkValidity()) {
    showMessage(loginMessage, "Escribe un correo válido y la contraseña para continuar.");
  }
});

function renderEntries() {
  adminList.replaceChildren(...entries.map((entry, index) => {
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
    dni.textContent = `DNI: ${entry.dni}`;
    details.append(name, dni);

    const remove = document.createElement("button");
    remove.className = "remove-button";
    remove.type = "button";
    remove.textContent = "Eliminar";
    remove.setAttribute("aria-label", `Eliminar a ${entry.first_name} ${entry.last_name}`);
    remove.addEventListener("click", () => removeEntry(entry.id));

    row.append(position, details, remove);
    return row;
  }));
  adminCount.textContent = String(entries.length);
  adminEmpty.hidden = entries.length > 0;
}

async function loadEntries() {
  try {
    showMessage(adminMessage, "Cargando la lista…");
    const { data: isAdmin, error: authorizationError } = await supabase.rpc("is_waiting_list_admin");
    if (authorizationError || !isAdmin) {
      showPanel(false);
      showMessage(loginMessage, authorizationError
        ? `No se pudo verificar el acceso: ${authorizationError.message}`
        : "Esta cuenta no está autorizada como administradora.");
      await supabase.auth.signOut();
      return;
    }

    const { data, error } = await supabase
      .from(table)
      .select("id,dni,first_name,last_name,created_at")
      .order("created_at", { ascending: true });

    if (error) {
      showPanel(false);
      showMessage(loginMessage, `No se pudo cargar la lista: ${error.message}`);
      await supabase.auth.signOut();
      console.error("Admin list access denied:", error);
      return;
    }

    entries = data || [];
    renderEntries();
    showPanel(true);
    showMessage(adminMessage, "");

    if (!adminChannel) {
      adminChannel = supabase
        .channel("admin-lista-espera")
        .on("postgres_changes", { event: "*", schema: "public", table }, loadEntries)
        .subscribe();
    }
  } catch (error) {
    showPanel(false);
    showMessage(loginMessage, `No se pudo cargar el panel: ${error.message || "error de conexión"}`);
    console.error("Admin panel error:", error);
  }
}

async function removeEntry(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry || !window.confirm(`¿Eliminar el registro de ${entry.first_name} ${entry.last_name}?`)) {
    return;
  }

  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) {
    showMessage(adminMessage, `No se pudo eliminar: ${error.message}`);
    return;
  }

  await loadEntries();
  showMessage(adminMessage, "Registro eliminado.", true);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    showMessage(loginMessage, "No se pudo cargar la conexión con Supabase.");
    return;
  }

  loginButton.disabled = true;
  showMessage(loginMessage, "Iniciando sesión…");
  try {
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      showMessage(loginMessage, `No se pudo iniciar sesión: ${error.message}`);
      return;
    }

    await loadEntries();
  } catch (error) {
    showMessage(loginMessage, `Error de conexión: ${error.message || "comprueba tu conexión e inténtalo de nuevo"}`);
    console.error("Admin sign-in error:", error);
  } finally {
    loginButton.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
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
  showPanel(false);
  loginForm.reset();
  showMessage(loginMessage, "Sesión cerrada.", true);
});

if (!supabase) {
  showMessage(loginMessage, "No se pudo cargar la conexión con Supabase.");
  loginButton.disabled = true;
} else {
  showMessage(loginMessage, "Formulario listo. Escribe el correo y la contraseña para iniciar sesión.");
  supabase.auth.getSession()
    .then(({ data, error }) => {
      if (error) {
        showMessage(loginMessage, `No se pudo comprobar la sesión: ${error.message}`);
        return;
      }
      if (data.session) loadEntries();
    })
    .catch((error) => {
      showMessage(loginMessage, `Error de conexión: ${error.message || "no se pudo comprobar la sesión"}`);
      console.error("Admin session error:", error);
    });
}
