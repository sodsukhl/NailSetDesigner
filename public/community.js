// =============================================================
// community.js — the Community page
// Shows everyone's public designs. Anyone can look and export;
// Open loads the design on the Create page so you can save a copy.
// =============================================================
const grid = document.getElementById("designs");
const statusText = document.getElementById("status");

async function loadCommunity() {
  try {
    const res = await fetch("/api/community");
    if (!res.ok) throw new Error("Could not load community designs");
    const designs = await res.json();

    grid.innerHTML = "";
    if (!designs.length) {
      statusText.textContent = "";
      grid.innerHTML = `
        <div class="card empty-card">
          <h2>No posts yet</h2>
          <p>Be the first! Save a design, then press "Post publicly".</p>
          <a class="dark-btn" href="index.html">Create a design</a>
        </div>`;
      return;
    }
    statusText.textContent = `${designs.length} design${designs.length === 1 ? "" : "s"} shared by the community`;

    designs.forEach((d) => {
      const card = document.createElement("article");
      card.className = "card design-card";
      card.innerHTML = `
        <div class="preview"><svg aria-hidden="true"></svg></div>
        <h3></h3>
        <p class="meta by"></p>
        <p class="meta summary"></p>
        <p class="meta">Posted ${new Date(d.postedAt || d.updatedAt).toLocaleDateString()}</p>
        <div class="actions">
          <a class="open" href="index.html?id=${d._id}">Open</a>
          <button class="pill export" type="button">Export ↓</button>
        </div>`;
      // textContent keeps user-typed names safe to display
      card.querySelector("h3").textContent = d.name;
      card.querySelector(".by").textContent = `by @${d.ownerName}${d.mine ? " (you)" : ""}`;
      card.querySelector(".summary").textContent = NSD.summaryText(d.nails);
      NailHand.draw(card.querySelector("svg"), { nails: d.nails, skinTone: d.skinTone, view: d.view });
      card.querySelector(".export").addEventListener("click", () => openExport(d));
      grid.appendChild(card);
    });
  } catch (err) {
    statusText.textContent = err.message;
  }
}

loadCommunity();
