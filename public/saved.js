// =============================================================
// saved.js — the Your Saved Designs page
// READ your designs from the API, post / unpost, export, and DELETE.
// =============================================================
const grid = document.getElementById("designs");
const statusText = document.getElementById("status");

async function loadDesigns() {
  const user = await Auth.ready;

  // Not signed in: designs live in accounts now, so ask them to sign in
  if (!user) {
    statusText.textContent = "";
    grid.innerHTML = `
      <div class="card empty-card">
        <h2>Sign in to see your designs</h2>
        <p>Designs you save while signed in appear here, on any device.</p>
        <a class="dark-btn" href="${Auth.signInUrl()}">Sign in</a>
      </div>`;
    return;
  }

  try {
    const res = await fetch("/api/sets");
    if (!res.ok) throw new Error("Could not load your designs");
    const designs = await res.json();

    grid.innerHTML = "";
    statusText.textContent = `${designs.length} saved design${designs.length === 1 ? "" : "s"}`;
    if (!designs.length) {
      grid.innerHTML = `
        <div class="card empty-card">
          <h2>You haven't saved any designs yet</h2>
          <p>Designs you save while signed in appear here, on any device.</p>
          <a class="dark-btn" href="index.html">Create a design</a>
        </div>`;
      return;
    }

    designs.forEach((d) => grid.appendChild(makeCard(d)));
  } catch (err) {
    statusText.textContent = err.message;
  }
}

function makeCard(d) {
  const card = document.createElement("article");
  card.className = "card design-card";
  card.innerHTML = `
    <div class="preview">
      <span class="badge ${d.isPublic ? "public" : ""}">${d.isPublic ? "Public" : "Private"}</span>
      <svg aria-hidden="true"></svg>
    </div>
    <h3></h3>
    <p class="meta summary"></p>
    <p class="meta">Last edited ${new Date(d.updatedAt).toLocaleDateString()}</p>
    <div class="actions">
      <a class="open" href="index.html?id=${d._id}">Open</a>
      <button class="pill export" type="button">Export ↓</button>
      <button class="pill visibility" type="button">${d.isPublic ? "Make private" : "Post publicly"}</button>
      <button class="pill delete" type="button">Delete</button>
    </div>`;
  // textContent keeps user-typed names safe to display
  card.querySelector("h3").textContent = d.name;
  card.querySelector(".summary").textContent = NSD.summaryText(d.nails);
  NailHand.draw(card.querySelector("svg"), { nails: d.nails, skinTone: d.skinTone, view: d.view });

  card.querySelector(".export").addEventListener("click", () => openExport(d));
  card.querySelector(".visibility").addEventListener("click", () => toggleVisibility(d));
  card.querySelector(".delete").addEventListener("click", () => deleteDesign(d._id, d.name));
  return card;
}

// Post to the Community page, or take it back off
async function toggleVisibility(d) {
  const user = await Auth.ready;
  const ok = d.isPublic
    ? await showPopup({
        title: `Make "${d.name}" private?`,
        message: "It will be taken off the Community page. Copies others already saved stay with them.",
        confirmText: "Make private",
      })
    : await showPopup({
        title: `Post "${d.name}" to Community?`,
        message: "Anyone can view this design and save a copy. You can make it private again at any time; copies others already saved stay with them.",
        note: `Posting as @${user.username} · shown on the design`,
        confirmText: "Post publicly",
      });
  if (!ok) return;

  const res = await fetch(`/api/sets/${d._id}/visibility`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isPublic: !d.isPublic }),
  });
  if (res.ok) loadDesigns();
  else statusText.textContent = "Could not update that design. Try again.";
}

async function deleteDesign(id, name) {
  const ok = await showPopup({
    title: "Delete this design?",
    message: `"${name}" will be removed from your saved designs and the Community page. This can't be undone.`,
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  const res = await fetch(`/api/sets/${id}`, { method: "DELETE" });
  if (res.ok) loadDesigns();
  else statusText.textContent = "Could not delete that design. Try again.";
}

loadDesigns();
