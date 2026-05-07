const STORAGE_KEYS = {
  session: "portal_session"
};

const session = JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || "null");
const welcomeTitle = document.querySelector("#welcomeTitle");
const logoutButton = document.querySelector("#logoutButton");
const statusTitle = document.querySelector("#statusTitle");
const toggleStatusButton = document.querySelector("#toggleStatusButton");
const usersList = document.querySelector("#usersList");
const userSummary = document.querySelector("#userSummary");

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "No se pudo completar la accion.");
  }

  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderCurrentStatus(isOnline) {
  statusTitle.textContent = isOnline ? "En linea" : "Fuera de linea";
  statusTitle.classList.toggle("is-online", isOnline);
  toggleStatusButton.textContent = isOnline ? "Ponerme fuera de linea" : "Ponerme en linea";
  toggleStatusButton.classList.toggle("is-danger", isOnline);
}

function renderUsers(users) {
  const onlineCount = users.filter((user) => user.isOnline).length;

  userSummary.textContent = `${onlineCount} en linea / ${users.length} registrados`;

  if (users.length === 0) {
    usersList.innerHTML = '<p class="empty-state">Todavia no hay usuarios registrados.</p>';
    return;
  }

  usersList.innerHTML = users
    .map((user) => {
      const isOnline = Boolean(user.isOnline);
      const isCurrent = user.email === session.email;
      return `
        <article class="user-row">
          <span class="status-dot ${isOnline ? "is-online" : "is-offline"}" aria-hidden="true"></span>
          <div>
            <h3>${escapeHtml(user.name)}${isCurrent ? " (vos)" : ""}</h3>
            <p>${escapeHtml(user.email)}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

async function setCurrentUserStatus(isOnline) {
  await api("/api/status", {
    method: "PATCH",
    body: JSON.stringify({ email: session.email, isOnline })
  });
}

async function refreshDashboard() {
  const { users } = await api("/api/users");
  const currentUser = users.find((user) => user.email === session.email);

  renderCurrentStatus(Boolean(currentUser?.isOnline));
  renderUsers(users);
}

if (!session) {
  window.location.href = "index.html";
} else {
  welcomeTitle.textContent = `Hola, ${session.name}`;
  refreshDashboard();
}

toggleStatusButton.addEventListener("click", async () => {
  const isOnline = statusTitle.classList.contains("is-online");
  await setCurrentUserStatus(!isOnline);
  await refreshDashboard();
});

window.addEventListener("focus", () => {
  refreshDashboard();
});

logoutButton.addEventListener("click", async () => {
  if (session) {
    await setCurrentUserStatus(false);
  }
  localStorage.removeItem(STORAGE_KEYS.session);
  window.location.href = "index.html";
});
