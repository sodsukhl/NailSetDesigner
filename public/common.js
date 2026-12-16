// =============================================================
// common.js — shared by every page
//   • builds the nav bar (so it's written once, not on every page)
//   • checks who is signed in:  await Auth.ready  -> user or null
//   • small helpers used by several pages
//
// Put <nav class="nav" id="nav" data-page="create"></nav> at the top
// of <body>, then load this script straight after it.
// =============================================================
(function () {
  const nav = document.getElementById("nav");
  const page = nav ? nav.dataset.page : "";

  const link = (href, key, label) =>
    `<a href="${href}"${page === key ? ' class="active" aria-current="page"' : ""}>${label}</a>`;

  if (nav) {
    nav.innerHTML = `
      <a class="brand" href="index.html">
        <img class="brand-logo logo-light" src="logo.svg" alt="Nail Set Designer">
        <img class="brand-logo logo-dark" src="logo-dark.svg" alt="Nail Set Designer">
      </a>
      <div class="nav-links">
        ${link("index.html", "create", "Create")}
        ${link("saved.html", "saved", "Your Saved Designs")}
        ${link("community.html", "community", "Community")}
        <button type="button" class="theme-toggle" id="theme-toggle" role="switch" aria-checked="false" aria-label="Dark mode">
          <span class="theme-label" aria-hidden="true">Dark mode</span>
          <span class="theme-track" aria-hidden="true">
            <span class="theme-knob">
              <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
              <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
            </span>
          </span>
        </button>
      </div>
      <div class="account" id="account"></div>`;
  }

  // ---------- Who is signed in? ----------
  const ready = fetch("/api/auth/me")
    .then((res) => (res.ok ? res.json() : { user: null }))
    .then((data) => data.user)
    .catch(() => null);

  // The page you're on, so sign in can bring you back here
  const here = () => location.pathname.split("/").pop() + location.search;
  const signInUrl = () => "signin.html?next=" + encodeURIComponent(here() || "index.html");

  // ---------- Sign in button / Account menu ----------
  ready.then((user) => {
    const box = document.getElementById("account");
    if (!box || page === "signin") return;

    if (!user) {
      box.innerHTML = `<a class="signin-btn" href="${signInUrl()}">Sign in</a>`;
      return;
    }

    box.innerHTML = `
      <button type="button" class="account-btn" aria-haspopup="true" aria-expanded="false">
        <span class="avatar" aria-hidden="true"></span>
        <span class="account-name"></span>
        <span aria-hidden="true">▾</span>
      </button>
      <div class="account-menu" hidden>
        <p class="account-email"></p>
        <a href="saved.html">Your saved designs</a>
        <button type="button" class="signout">Sign out</button>
      </div>`;
    // textContent keeps typed names safe to display
    box.querySelector(".avatar").textContent = user.username.charAt(0).toUpperCase();
    box.querySelector(".account-name").textContent = "@" + user.username;
    box.querySelector(".account-email").textContent = user.email;

    const btn = box.querySelector(".account-btn");
    const menu = box.querySelector(".account-menu");
    const setOpen = (open) => {
      menu.hidden = !open;
      btn.setAttribute("aria-expanded", open);
    };
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(menu.hidden);
    });
    document.addEventListener("click", (e) => { if (!box.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });

    box.querySelector(".signout").addEventListener("click", async () => {
      await fetch("/api/auth/logout", { method: "POST" });
      location.href = "index.html";
    });
  });

  // ---------- Helpers ----------
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

  // "Almond · Medium · Glossy" (or "Mixed shape" if the nails differ)
  function summaryText(nails) {
    if (!nails || !nails.length) return "";
    const same = (k) => nails.every((n) => n[k] === nails[0][k]);
    return ["shape", "length", "finish"].map((k) => (same(k) ? cap(nails[0][k]) : "Mixed " + k)).join(" · ");
  }

  window.Auth = { ready, signInUrl };
  window.NSD = { cap, summaryText };
})();
