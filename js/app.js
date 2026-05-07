const STORAGE_KEYS = {
  session: "portal_session"
};

const REDIRECT_AFTER_LOGIN = "dashboard.html";

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll("[data-panel-content]");
const notice = document.querySelector("#notice");
const registerForm = document.querySelector("#registerPanel");
const loginForm = document.querySelector("#loginPanel");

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

function getSession() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || "null");
}

function setSession(user) {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(user));
}

function showNotice(message, isError = false) {
  notice.textContent = message;
  notice.classList.toggle("is-error", isError);
}

function switchPanel(panelName) {
  tabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.panel === panelName);
  });

  panels.forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panelContent === panelName);
  });
}

function redirectToPortal() {
  window.location.href = REDIRECT_AFTER_LOGIN;
}

if (getSession()) {
  redirectToPortal();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    showNotice("");
    switchPanel(tab.dataset.panel);
  });
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const email = formData.get("email").trim().toLowerCase();
  const password = formData.get("password");

  try {
    const { user } = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    setSession({ name: user.name, email: user.email });
    redirectToPortal();
  } catch (error) {
    if (error.message.includes("no esta registrado")) {
      loginForm.reset();
      registerForm.elements.email.value = email;
      switchPanel("register");
    }
    showNotice(error.message, true);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(registerForm);
  const email = formData.get("email").trim().toLowerCase();

  const payload = {
    name: formData.get("name").trim(),
    email,
    password: formData.get("password")
  };

  try {
    const { user } = await api("/api/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    setSession({ name: user.name, email: user.email });
    redirectToPortal();
  } catch (error) {
    if (error.message.includes("ya tiene cuenta")) {
      switchPanel("login");
      loginForm.elements.email.value = email;
    }
    showNotice(error.message, true);
  }
});
