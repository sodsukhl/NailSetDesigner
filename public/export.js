// =============================================================
// export.js — "Export design": download a picture of a design
// No outside service: the browser draws the hand onto a <canvas>
// and saves it as a PNG or JPG file.
//
// How to use it:   openExport(design)
//   design = { name, skinTone, view, nails }
// =============================================================
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  // ---------- Build the dialog once ----------
  const dialog = document.createElement("dialog");
  dialog.className = "popup export";
  dialog.setAttribute("aria-labelledby", "export-title");
  dialog.innerHTML = `
    <h2 class="popup-title" id="export-title">Export design</h2>
    <div class="export-preview"><svg aria-hidden="true"></svg></div>

    <fieldset class="export-group">
      <legend>Format</legend>
      <div class="pills" data-choice="format">
        <button type="button" class="pill" data-value="png">PNG</button>
        <button type="button" class="pill" data-value="jpg">JPG</button>
      </div>
      <p class="export-hint" id="format-hint"></p>
    </fieldset>

    <fieldset class="export-group">
      <legend>Background</legend>
      <div class="pills" data-choice="background">
        <button type="button" class="pill" data-value="transparent">Transparent</button>
        <button type="button" class="pill" data-value="white">White</button>
      </div>
    </fieldset>

    <fieldset class="export-group">
      <legend>Size</legend>
      <div class="pills" data-choice="scale">
        <button type="button" class="pill" data-value="1">1× · 1080 px</button>
        <button type="button" class="pill" data-value="2">2× · 2160 px</button>
      </div>
    </fieldset>

    <label class="export-group">
      <span class="legend">File name</span>
      <input type="text" class="text-input" id="export-name" autocomplete="off">
    </label>

    <p class="export-error" role="alert"></p>
    <div class="popup-actions">
      <button type="button" class="pill popup-cancel">Cancel</button>
      <button type="button" class="popup-confirm" id="export-go">Download PNG</button>
    </div>`;
  document.body.appendChild(dialog);

  const preview = dialog.querySelector(".export-preview svg");
  const nameInput = dialog.querySelector("#export-name");
  const goBtn = dialog.querySelector("#export-go");
  const hint = dialog.querySelector("#format-hint");
  const errorText = dialog.querySelector(".export-error");

  let current = null; // the design being exported
  let choice = { format: "png", background: "transparent", scale: "2" };

  // "Snow Queen" -> "snow-queen"
  const slug = (s) =>
    (s || "nail-design").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nail-design";

  // Keep the file name's ending (.png / .jpg) matching the format
  function fixFileName() {
    const base = nameInput.value.replace(/\.(png|jpe?g)$/i, "").trim() || slug(current.name);
    nameInput.value = `${base}.${choice.format}`;
  }

  // Show which options are chosen
  function refresh() {
    // JPG files can't be see-through, so JPG always gets a white background
    if (choice.format === "jpg") choice.background = "white";
    dialog.querySelectorAll("[data-choice]").forEach((group) => {
      group.querySelectorAll("button").forEach((b) => {
        b.setAttribute("aria-pressed", b.dataset.value === choice[group.dataset.choice]);
        if (group.dataset.choice === "background") b.disabled = choice.format === "jpg" && b.dataset.value === "transparent";
      });
    });
    hint.textContent = choice.format === "png"
      ? "Best for sharing online. Supports a transparent background."
      : "Smaller file. Always has a white background.";
    goBtn.textContent = `Download ${choice.format.toUpperCase()}`;
    preview.parentElement.classList.toggle("see-through", choice.background === "transparent");
    fixFileName();
  }

  dialog.querySelectorAll("[data-choice]").forEach((group) => {
    group.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      choice[group.dataset.choice] = b.dataset.value;
      refresh();
    });
  });
  nameInput.addEventListener("blur", fixFileName);

  // ---------- Turn the design into a picture file ----------

  // Pictures inside an SVG must be built in (as text) before they can be drawn
  // onto a canvas, so read the hand image and turn it into a "data URL".
  async function toDataUrl(url) {
    const blob = await (await fetch(url)).blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function makeImage(design, { format, background, scale }) {
    // 1. Draw the hand into a hidden SVG (same drawing as the rest of the site)
    const svg = document.createElementNS(SVG_NS, "svg");
    NailHand.draw(svg, { nails: design.nails, skinTone: design.skinTone, view: design.view });
    const handImage = svg.querySelector("image");
    handImage.setAttribute("href", await toDataUrl(handImage.getAttribute("href")));

    // 2. Work out the size: 1080 or 2160 pixels wide, height to match
    const [, , vbWidth, vbHeight] = svg.getAttribute("viewBox").split(" ").map(Number);
    const width = 1080 * Number(scale);
    const height = Math.round((width * vbHeight) / vbWidth);
    svg.setAttribute("xmlns", SVG_NS);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);

    // 3. Load the SVG as an image, then paint it onto a canvas
    const svgUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" })
    );
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Could not draw the design"));
        img.src = svgUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (background === "white" || format === "jpg") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);

      // 4. Save the canvas as a file
      return await new Promise((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Could not make the file"))),
          format === "jpg" ? "image/jpeg" : "image/png",
          0.92
        )
      );
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }

  // Start the download in the browser
  function download(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  goBtn.addEventListener("click", async () => {
    fixFileName();
    errorText.textContent = "";
    goBtn.disabled = true;
    goBtn.textContent = "Preparing…";
    try {
      const blob = await makeImage(current, choice);
      download(blob, nameInput.value);
      dialog.close();
    } catch (err) {
      errorText.textContent = err.message || "Something went wrong. Try again.";
    } finally {
      goBtn.disabled = false;
      refresh();
    }
  });

  dialog.querySelector(".popup-cancel").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // click outside

  // ---------- Open the dialog ----------
  window.openExport = function (design) {
    current = design;
    errorText.textContent = "";
    nameInput.value = slug(design.name);
    NailHand.draw(preview, { nails: design.nails, skinTone: design.skinTone, view: design.view });
    refresh();
    dialog.showModal();
    goBtn.focus();
  };
})();
