// =============================================================
// signin.js — the Sign in / Create account page
// One form that switches between the two modes.
// =============================================================
const form = document.getElementById("auth-form");
const title = document.getElementById("auth-title");
const sub = document.getElementById("auth-sub");
const usernameField = document.getElementById("username-field");
const passwordInput = document.getElementById("password");
const passwordHelp = document.getElementById("password-help");
const submitBtn = document.getElementById("submit");
const switchText = document.getElementById("switch-text");
const switchBtn = document.getElementById("switch-mode");
const errorText = document.getElementById("form-error");

let mode = new URLSearchParams(location.search).get("mode") === "register" ? "register" : "login";

// Where to go after signing in (only pages on this site, never other websites)
function nextPage() {
  const next = new URLSearchParams(location.search).get("next") || "";
  return /^[a-z]+\.html(\?[\w=&%-]*)?$/i.test(next) && !next.startsWith("signin") ? next : "index.html";
}

function showMode() {
  const register = mode === "register";
  title.textContent = register ? "Create an account" : "Sign in";
  sub.textContent = register
    ? "Save your designs to your profile and share them with the community."
    : "Welcome back! Sign in to save and post your designs.";
  usernameField.hidden = !register;
  passwordHelp.hidden = !register;
  passwordInput.autocomplete = register ? "new-password" : "current-password";
  submitBtn.textContent = register ? "Create account" : "Sign in";
  switchText.textContent = register ? "Already have an account?" : "New here?";
  switchBtn.textContent = register ? "Sign in" : "Create an account";
  document.title = `${title.textContent} | Nail Set Designer`;
  errorText.textContent = "";
}

switchBtn.addEventListener("click", () => {
  mode = mode === "register" ? "login" : "register";
  showMode();
});

// Show / hide the password
const showBtn = document.getElementById("show-password");
showBtn.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  showBtn.textContent = show ? "Hide" : "Show";
  showBtn.setAttribute("aria-pressed", show);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorText.textContent = "";
  const body = {
    email: document.getElementById("email").value,
    password: passwordInput.value,
  };
  if (mode === "register") body.username = document.getElementById("username").value;

  if (!body.email || !body.password || (mode === "register" && !body.username)) {
    errorText.textContent = "Please fill in every field.";
    return;
  }

  submitBtn.disabled = true;
  try {
    const res = await fetch(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    location.href = nextPage();
  } catch (err) {
    errorText.textContent = err.message || "Something went wrong. Try again.";
    submitBtn.disabled = false;
  }
});

// Already signed in? Skip this page.
Auth.ready.then((user) => { if (user) location.replace(nextPage()); });

showMode();
