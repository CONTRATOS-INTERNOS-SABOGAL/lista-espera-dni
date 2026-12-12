const entries = [
  { id: "demo-01", name: "Registro de ejemplo 01", dni: "00000000", time: "08:42", status: "waiting" },
  { id: "demo-02", name: "Registro de ejemplo 02", dni: "11111111", time: "09:05", status: "waiting" },
  { id: "demo-03", name: "Registro de ejemplo 03", dni: "22222222", time: "09:18", status: "waiting" },
];

const tableBody = document.querySelector("#admin-rows");
const searchInput = document.querySelector("#search-records");
const statusFilter = document.querySelector("#status-filter");
const tableCount = document.querySelector("#table-count");
const waitingCount = document.querySelector("#waiting-count");
const emptyMessage = document.querySelector("#table-empty");

function renderEntries() {
  const query = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const filtered = entries.filter((entry) => {
    const matchesText = `${entry.name} ${entry.dni}`.toLowerCase().includes(query);
    return matchesText && (status === "all" || entry.status === status);
  });

  tableBody.replaceChildren(...filtered.map((entry, index) => {
    const row = document.createElement("tr");
    const statusText = entry.status === "waiting" ? "En espera" : "Atendido";
    row.innerHTML = `
      <td><span class="table-position">${String(index + 1).padStart(2, "0")}</span></td>
      <td><span class="table-person">${entry.name}</span><small class="table-subtext">Registro ficticio</small></td>
      <td><span class="demo-dni">${entry.dni}</span></td>
      <td>${entry.time}</td>
      <td><span class="status-tag ${entry.status}"><span></span>${statusText}</span></td>
      <td><button class="table-action" type="button" data-id="${entry.id}" data-action="toggle">${entry.status === "waiting" ? "Marcar atendido" : "Reabrir"}</button></td>
    `;
    return row;
  }));

  tableCount.textContent = String(filtered.length).padStart(2, "0");
  waitingCount.textContent = String(entries.filter((entry) => entry.status === "waiting").length).padStart(2, "0");
  emptyMessage.hidden = filtered.length > 0;
}

searchInput.addEventListener("input", renderEntries);
statusFilter.addEventListener("change", renderEntries);

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action='toggle']");
  if (!button) return;

  const entry = entries.find((item) => item.id === button.dataset.id);
  if (!entry) return;
  entry.status = entry.status === "waiting" ? "attended" : "waiting";
  renderEntries();
});

renderEntries();
