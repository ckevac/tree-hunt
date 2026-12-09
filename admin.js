/* The Great Tree Hunt — admin panel for the farm owners */
(function () {
  "use strict";
  const Api = window.Api;
  const root = document.getElementById("admin");
  const PASS_KEY = "gth-admin-pass";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, r = document) => r.querySelector(sel);
  const $$ = (sel, r = document) => Array.from(r.querySelectorAll(sel));
  let pass = sessionStorage.getItem(PASS_KEY) || "";
  let CFG = null;        // saved config
  let draft = null;      // working copy being edited
  let dirty = false;
  let tab = "photos";
  let photoFilter = "new";
  let extra = {};        // extra info from login (e.g. Drive folder link)

  const TRAIL_NAMES = { little: "Little Elves", trail: "Trailblazers", expert: "Tree Experts" };
  const appUrl = () => new URL("./", location.href).href;

  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; t.setAttribute("role", "status"); document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
  const call = (action, data) => Api.admin(action, data, pass);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const slug = () => "x" + Math.random().toString(36).slice(2, 9);

  /* ---------------- login ---------------- */
  function loginScreen(err) {
    root.innerHTML = `<section class="screen stack" style="max-width:420px;margin:40px auto">
      <div class="center"><div class="pip-wrap" style="width:120px">${window.PipSvg("happy")}</div></div>
      <h1 class="center">Tree Hunt Admin</h1>
      <form id="login" class="card stack">
        <label class="field" for="pass">Admin passcode</label>
        <input id="pass" class="input" type="password" autocomplete="current-password" required>
        ${err ? `<p style="color:var(--red);font-weight:800;margin:0">${esc(err)}</p>` : ""}
        <button class="btn btn-primary">Sign in</button>
        ${Api.demo ? `<p class="status-line">Demo mode: the passcode is <b>tree</b>.</p>` : ""}
      </form></section>`;
    $("#login").addEventListener("submit", async (e) => {
      e.preventDefault();
      pass = $("#pass").value.trim();
      try { const r = await call("login"); extra = r || {}; sessionStorage.setItem(PASS_KEY, pass); start(); }
      catch (er) { loginScreen(er.message === "Wrong passcode" ? "That passcode isn't right." : "Couldn't connect. Check your internet and try again."); }
    });
    $("#pass").focus();
  }

  async function start() {
    CFG = await Api.getConfig();
    draft = clone(CFG); dirty = false;
    render();
  }

  /* ---------------- shell ---------------- */
  const TABS = [["photos", "📸 Photos"], ["settings", "⚙️ Settings & logo"], ["landmarks", "📍 Landmarks"], ["challenges", "🧩 Challenges"], ["stats", "📊 Stats"], ["signs", "🖨️ QR signs"]];
  function render() {
    root.innerHTML = `<header class="a-head">
        ${draft.logo ? `<img class="brand-logo small" src="${esc(draft.logo)}" alt="">` : `<div class="pip-wrap small" style="width:56px">${window.PipSvg("happy")}</div>`}
        <h1>${esc(draft.huntName)} · Admin</h1><div class="spacer"></div>
        <a class="btn btn-ghost btn-small" href="./" target="_blank" rel="noopener">Open the hunt ↗</a>
        <button class="btn btn-ghost btn-small" data-a="logout">Sign out</button></header>
      <nav class="a-tabs" role="tablist">${TABS.map(([id, l]) => `<button role="tab" data-tab="${id}" aria-selected="${tab === id}">${l}</button>`).join("")}</nav>
      <section id="pane" class="screen"></section>`;
    ({ photos: paneP, settings: paneSettings, landmarks: paneLandmarks, challenges: paneChallenges, stats: paneStats, signs: paneSigns })[tab]();
  }
  function saveBar(what) {
    return `<div class="savebar"><button class="btn btn-primary btn-small" data-a="save">💾 Save ${what}</button>
      <button class="btn btn-ghost btn-small" data-a="revert">Undo changes</button><span class="status-line" id="dirty">${dirty ? "Unsaved changes" : ""}</span></div>`;
  }
  function markDirty() { dirty = true; const d = $("#dirty"); if (d) d.textContent = "Unsaved changes"; }

  /* ---------------- photos ---------------- */
  async function paneP() {
    const pane = $("#pane");
    const filters = [["new", "🆕 To review"], ["starred", "⭐ Favourites"], ["public", "🌐 OK to post"], ["reviewed", "✓ Reviewed"], ["hidden", "🙈 Hidden"], ["all", "All"]];
    pane.innerHTML = `<div class="card stack" style="margin-bottom:14px">
        <p style="margin:0"><b>How it works:</b> families only send photos if they said yes. Photos marked <span class="pill pub">🌐 OK to post</span> may go on the website and social media. Photos marked <span class="pill priv">🔒 Owners only</span> must not be posted publicly.</p>
        ${extra.folderUrl ? `<a class="btn btn-green btn-small" href="${esc(extra.folderUrl)}" target="_blank" rel="noopener">📁 Open all photos in Google Drive</a>` : ""}
      </div>
      <div class="chips">${filters.map(([id, l]) => `<button data-filter="${id}" aria-pressed="${photoFilter === id}">${l}</button>`).join("")}</div>
      <div id="plist"><p class="status-line">Loading photos…</p></div>`;
    try {
      const r = await call("listPhotos", { filter: photoFilter });
      const list = r.photos || [];
      $("#plist").innerHTML = list.length ? `<div class="pgrid">${list.map(photoCard).join("")}</div>` : `<div class="card center"><p>No photos here yet.</p></div>`;
    } catch (e) { $("#plist").innerHTML = `<p>Couldn't load photos: ${esc(e.message)}</p>`; }
  }
  function photoCard(p) {
    const d = p.createdAt ? new Date(p.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
    return `<article class="pcard ${p.status === "hidden" ? "hidden-photo" : ""}" data-id="${esc(p.photoId)}">
      <button class="thumb" data-full="${esc(p.full || p.driveUrl || "")}" aria-label="Open full photo"><img src="${esc(p.thumb)}" alt="" loading="lazy"></button>
      <div class="meta"><strong>${esc(p.challengeTitle)}</strong>${esc(p.crewName)} · ${esc(d)}<br>
        ${p.consentPublic ? `<span class="pill pub">🌐 OK to post</span>` : `<span class="pill priv">🔒 Owners only</span>`}
        ${p.status && p.status !== "new" ? `<span class="pill st">${esc(p.status)}</span>` : ""}</div>
      <div class="acts">
        <button data-status="starred" aria-pressed="${p.status === "starred"}">⭐ Fave</button>
        <button data-status="reviewed" aria-pressed="${p.status === "reviewed"}">✓ Reviewed</button>
        <button data-status="hidden" aria-pressed="${p.status === "hidden"}">🙈 Hide</button>
      </div></article>`;
  }
  function openFull(src) {
    if (!src) return;
    if (/^https?:/.test(src)) { window.open(src, "_blank", "noopener"); return; }
    const v = document.createElement("div"); v.className = "viewer";
    v.innerHTML = `<img src="${src}" alt=""><div class="row" style="margin-top:10px"><button class="btn btn-ghost" style="flex:1">Close</button><a class="btn btn-green" style="flex:1" href="${src}" download="tree-hunt-photo.jpg">⬇️ Download</a></div>`;
    document.body.appendChild(v); v.querySelector("button").onclick = () => v.remove();
  }

  /* ---------------- settings & logo ---------------- */
  function paneSettings() {
    const pane = $("#pane");
    pane.innerHTML = `<div class="card form-grid">
        <div><label for="s-reward">Prize for finishing <span class="hint">(shown on the certificate)</span></label>
          <input id="s-reward" class="input" data-k="reward" value="${esc(draft.reward)}" placeholder="a candy cane"></div>
        <div><label for="s-note">How to claim it</label>
          <input id="s-note" class="input" data-k="rewardNote" value="${esc(draft.rewardNote)}"></div>
        <div><label for="s-finish">Photos needed to earn the certificate</label>
          <input id="s-finish" class="input" type="number" min="1" max="30" data-k="finishAt" value="${esc(draft.finishAt)}" style="max-width:140px"></div>
        <div><label for="s-hunt">Name of the hunt</label><input id="s-hunt" class="input" data-k="huntName" value="${esc(draft.huntName)}"></div>
        <div><label for="s-farm">Farm name</label><input id="s-farm" class="input" data-k="farmName" value="${esc(draft.farmName)}"></div>
        <div><label for="s-golden">Secret golden pinecone code <span class="hint">(changing it makes old golden signs stop working)</span></label>
          <input id="s-golden" class="input" data-k="goldenCode" value="${esc(draft.goldenCode)}"></div>
      </div>
      <div class="card stack" style="margin-top:14px">
        <h3>Farm logo</h3>
        <p class="hint">Appears on the welcome screen, the certificate, the photo frames and the keepsake postcard. A PNG with a see-through background looks best.</p>
        <div id="logo-box">${draft.logo ? `<img class="logo-preview" src="${esc(draft.logo)}" alt="Current logo">` : `<p class="status-line">No logo yet.</p>`}</div>
        <div class="row" style="flex-wrap:wrap">
          <label class="btn btn-green btn-small" for="logo-file">⬆️ Upload logo</label>
          <input id="logo-file" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" class="sr-only">
          ${draft.logo ? `<button class="btn btn-ghost btn-small" data-a="removelogo">Remove logo</button>` : ""}
        </div>
      </div>
      ${Api.demo ? `<div class="card stack" style="margin-top:14px"><h3>Demo data</h3><p class="hint">Clears all demo photos and settings on this device.</p><button class="btn btn-ghost btn-small" data-a="resetdemo">Reset demo</button></div>` : ""}
      ${saveBar("settings")}`;
    $$("[data-k]", pane).forEach((el) => el.addEventListener("input", () => { draft[el.dataset.k] = el.type === "number" ? Number(el.value) : el.value; markDirty(); }));
    $("#logo-file").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { draft.logo = await shrinkLogo(f); markDirty(); paneSettings(); markDirty(); toast("Logo added. Tap Save to publish it."); }
      catch (er) { toast("That image didn't work. Try a PNG or JPG."); }
    });
  }
  function shrinkLogo(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        const max = 480, sc = Math.min(1, max / Math.max(img.width || max, img.height || max));
        const c = document.createElement("canvas"); c.width = Math.round((img.width || max) * sc); c.height = Math.round((img.height || max) * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL("image/png");
        if (out.length > 300000) out = c.toDataURL("image/webp", 0.9);
        URL.revokeObjectURL(url); res(out);
      };
      img.onerror = rej; img.src = url;
    });
  }

  // Landmark photos: cropped to a square and kept small so the hunt loads fast in the field.
  function shrinkPhoto(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        const size = 600, side = Math.min(img.width, img.height);
        const c = document.createElement("canvas"); c.width = c.height = size;
        c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = rej; img.src = url;
    });
  }

  /* ---------------- landmarks ---------------- */
  function paneLandmarks() {
    const pane = $("#pane");
    const list = draft.landmarks;
    pane.innerHTML = `<div class="card" style="margin-bottom:14px"><p style="margin:0">Landmarks show up on every family's card under <b>📍 Landmark Quest</b>. Add a spot on the farm, a photo of it so families know what to look for, a clue, and the badge they earn. Turn a landmark off to hide it without deleting it.</p>
        ${list.some((l) => l.sample) ? `<p style="margin:10px 0 0"><span class="sample-tag">SAMPLE</span> These are made-up examples for showing the owners. Edit them into real spots or delete them before opening day.</p>` : ""}</div>
      <div class="stack" id="items">${list.map((l, i) => itemEditor(l, i, "landmark")).join("")}</div>
      <button class="btn btn-ghost" data-a="add" style="margin-top:14px">➕ Add a landmark</button>
      ${saveBar("landmarks")}`;
    bindItems("landmarks");
  }

  /* ---------------- challenges ---------------- */
  function paneChallenges() {
    const pane = $("#pane");
    pane.innerHTML = `<div class="card" style="margin-bottom:14px"><p style="margin:0">These are the photo challenges on the hunt card. Tick which trails show each one. Add a <b>Did you know?</b> fact to make it a Tree Detective challenge.</p></div>
      <div class="stack" id="items">${draft.challenges.map((c, i) => itemEditor(c, i, "challenge")).join("")}</div>
      <button class="btn btn-ghost" data-a="add" style="margin-top:14px">➕ Add a challenge</button>
      ${saveBar("challenges")}`;
    bindItems("challenges");
  }

  function itemEditor(it, i, kind) {
    const isLm = kind === "landmark";
    const name = isLm ? it.name : it.title;
    const on = isLm ? it.active !== false : !it.hidden;
    return `<div class="item" data-i="${i}">
      <div class="top">
        <input class="input emoji-in" data-f="emoji" value="${esc(it.emoji)}" aria-label="Emoji" maxlength="4">
        <input class="input" data-f="${isLm ? "name" : "title"}" value="${esc(name)}" aria-label="Name" placeholder="${isLm ? "e.g. The Big Red Barn" : "Challenge name"}">
        ${it.sample ? `<span class="sample-tag">SAMPLE</span>` : ""}
      </div>
      ${isLm ? `<div class="lm-photo">
        ${it.photo ? `<img src="${esc(it.photo)}" alt="Photo of ${esc(name)}">` : `<div class="lm-empty">No photo yet. Families will see the emoji.</div>`}
        <div class="tools">
          <label class="btn btn-green btn-small" for="lmp-${i}">📷 ${it.photo ? "Change photo" : "Add a photo"}</label>
          <input id="lmp-${i}" type="file" accept="image/*" class="sr-only" data-lmphoto>
          ${it.photo ? `<button data-lmremove>Remove photo</button>` : ""}
        </div></div>` : ""}
      <label class="hint">Clue families see<textarea class="input" data-f="clue">${esc(it.clue)}</textarea></label>
      <label class="hint">Badge name<input class="input" data-f="badge" value="${esc(it.badge)}"></label>
      ${isLm ? "" : `<label class="hint">Did you know? fact (optional, makes it a Tree Detective challenge)<textarea class="input" data-f="fact">${esc(it.fact || "")}</textarea></label>
        <div class="checks"><span>Show on:</span>${Object.entries(TRAIL_NAMES).map(([k, n]) => `<label><input type="checkbox" data-trail="${k}" ${(it.trails || []).includes(k) ? "checked" : ""}> ${n}</label>`).join("")}</div>`}
      <div class="tools">
        <label class="checks"><label><input type="checkbox" data-f="on" ${on ? "checked" : ""}> Turned on</label></label>
        <span class="spacer"></span>
        <button data-move="-1" aria-label="Move up">⬆️</button><button data-move="1" aria-label="Move down">⬇️</button>
        <button class="danger" data-del>🗑️ Delete</button>
      </div></div>`;
  }

  function bindItems(key) {
    const pane = $("#pane");
    const isLm = key === "landmarks";
    pane.addEventListener("change", async (e) => {
      if (!e.target.matches("[data-lmphoto]")) return;
      const f = e.target.files[0]; if (!f) return;
      const it = draft.landmarks[Number(e.target.closest(".item").dataset.i)];
      try { it.photo = await shrinkPhoto(f); it.photoChanged = true; delete it.sample; render(); markDirty(); toast("Photo added. Tap Save landmarks to publish it."); }
      catch (er) { toast("That photo didn't work. Try a JPG or PNG."); }
    });
    pane.addEventListener("input", (e) => {
      const box = e.target.closest(".item"); if (!box) return;
      const it = draft[key][Number(box.dataset.i)];
      const f = e.target.dataset.f, tr = e.target.dataset.trail;
      if (f === "on") { if (isLm) it.active = e.target.checked; else it.hidden = !e.target.checked; }
      else if (tr) { const s = new Set(it.trails || []); e.target.checked ? s.add(tr) : s.delete(tr); it.trails = Object.keys(TRAIL_NAMES).filter((k) => s.has(k)); }
      else if (f === "fact") { if (e.target.value.trim()) it.fact = e.target.value; else delete it.fact; }
      else if (f) { it[f] = e.target.value; delete it.sample; }
      markDirty();
    });
  }

  /* ---------------- stats ---------------- */
  async function paneStats() {
    const pane = $("#pane");
    pane.innerHTML = `<p class="status-line">Loading…</p>`;
    try {
      const { stats } = await call("stats");
      const entries = Object.entries(stats.byChallenge || {}).sort((a, b) => b[1] - a[1]);
      const max = Math.max(1, ...entries.map((e) => e[1]));
      pane.innerHTML = `<div class="stats">
          <div class="stat"><b>${stats.started}</b>crews started</div>
          <div class="stat"><b>${stats.finished}</b>crews finished</div>
          <div class="stat"><b>${stats.photos}</b>photos shared</div>
          <div class="stat"><b>${stats.publicOk}</b>OK to post</div></div>
        <div class="card" style="margin-top:14px"><h3>Most popular challenges</h3>
          ${entries.length ? entries.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><span class="track"><i style="width:${(v / max) * 100}%"></i></span><b>${v}</b></div>`).join("") : `<p class="status-line">No shared photos yet.</p>`}</div>
        <p class="status-line">Only counts photos families chose to share with the farm.</p>`;
    } catch (e) { pane.innerHTML = `<p>Couldn't load stats: ${esc(e.message)}</p>`; }
  }

  /* ---------------- QR signs ---------------- */
  function qrSvg(text) {
    if (!window.qrcode) return `<p class="hint">QR maker didn't load. Check your internet.</p>`;
    const q = window.qrcode(0, "M"); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  }
  function signs() {
    const base = appUrl();
    return [
      { id: "start", title: `Scan to start ${draft.huntName}!`, sub: "Snap photos, earn badges and win a prize while you find your perfect tree.", url: base },
      { id: "fire", title: "Warm Hands Club 🔥", sub: "Doing the hunt? Snap a crew photo by the fire! New here? Scan to join.", url: base },
      { id: "golden", title: "🌟 You found the Golden Pinecone! 🌟", sub: "Scan for a secret badge. Shhh, don't tell!", url: `${base}?golden=${encodeURIComponent(draft.goldenCode || "golden-pinecone")}` }
    ];
  }
  function paneSigns() {
    const pane = $("#pane");
    pane.innerHTML = `<div class="card" style="margin-bottom:14px"><p style="margin:0">Print these and post them at the gate, by the fire, and (for the golden pinecone) somewhere a little hidden. Each prints on its own page. The QR codes point to <b>${esc(appUrl())}</b>.</p>
        ${location.protocol === "file:" || /localhost|127\.0\.0\.1/.test(location.host) ? `<p style="color:var(--red);font-weight:800;margin:8px 0 0">You're viewing a test copy. Print signs from the live site so the codes point to the right address.</p>` : ""}</div>
      <div class="signs">${signs().map((s) => `<div class="sign-card stack"><h3>${esc(s.title)}</h3><div class="qr">${qrSvg(s.url)}</div><button class="btn btn-green btn-small" data-print="${s.id}" style="margin:0 auto">🖨️ Print this sign</button></div>`).join("")}</div>
      <button class="btn btn-primary" data-print="all" style="margin-top:14px">🖨️ Print all signs</button>`;
  }
  function printSigns(which) {
    const list = signs().filter((s) => which === "all" || s.id === which);
    $("#print-area").innerHTML = list.map((s) => `<div class="print-sign">
        ${draft.logo ? `<img class="brand-logo" src="${esc(draft.logo)}" alt="">` : `<p style="font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#7a4a26">${esc(draft.farmName)}</p>`}
        <h1>${esc(s.title)}</h1><div class="pip-wrap">${window.PipSvg("cheer")}</div>
        <div class="qr">${qrSvg(s.url)}</div><p>${esc(s.sub)}</p><p style="font-size:12pt;color:#5d6b62">Open your phone camera and point it at the code.</p></div>`).join("");
    setTimeout(() => window.print(), 150);
  }

  /* ---------------- events ---------------- */
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button, [data-tab]"); if (!b) return;
    if (b.dataset.tab) {
      if (dirty && b.dataset.tab !== tab && !b.dataset.armed) { b.dataset.armed = "1"; toast("You have unsaved changes. Save first, or tap the tab again to leave without saving."); setTimeout(() => delete b.dataset.armed, 4000); return; }
      if (dirty) { draft = clone(CFG); dirty = false; }
      tab = b.dataset.tab; render(); return;
    }
    if (b.dataset.filter) { photoFilter = b.dataset.filter; paneP(); return; }
    if (b.dataset.full !== undefined) { openFull(b.dataset.full); return; }
    if (b.dataset.status) {
      const card = b.closest(".pcard"); const id = card.dataset.id;
      const status = b.getAttribute("aria-pressed") === "true" ? "new" : b.dataset.status;
      try { await call("setPhotoStatus", { photoId: id, status }); paneP(); } catch (er) { toast("Couldn't update that photo."); }
      return;
    }
    if (b.dataset.print) { printSigns(b.dataset.print); return; }
    const key = tab === "landmarks" ? "landmarks" : "challenges";
    if (b.dataset.move) {
      const i = Number(b.closest(".item").dataset.i), j = i + Number(b.dataset.move), arr = draft[key];
      if (j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]]; markDirty(); render(); markDirty(); return;
    }
    if (b.hasAttribute("data-lmremove")) {
      const it = draft.landmarks[Number(b.closest(".item").dataset.i)];
      it.photo = ""; it.photoChanged = true; render(); markDirty(); return;
    }
    if (b.hasAttribute("data-del")) {
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again to delete"; setTimeout(() => { if (b.isConnected) { b.textContent = "🗑️ Delete"; delete b.dataset.armed; } }, 3500); return; }
      draft[key].splice(Number(b.closest(".item").dataset.i), 1); markDirty(); render(); markDirty(); return;
    }
    switch (b.dataset.a) {
      case "logout": sessionStorage.removeItem(PASS_KEY); pass = ""; loginScreen(); break;
      case "add":
        if (tab === "landmarks") draft.landmarks.push({ id: "lm-" + slug(), emoji: "📍", name: "", clue: "", badge: "", active: true });
        else draft.challenges.push({ id: slug(), emoji: "⭐", title: "", clue: "", badge: "", trails: ["little", "trail", "expert"] });
        render(); markDirty();
        $$(".item").pop().scrollIntoView({ behavior: "smooth", block: "center" });
        break;
      case "removelogo": draft.logo = ""; markDirty(); paneSettings(); markDirty(); break;
      case "revert": draft = clone(CFG); dirty = false; render(); break;
      case "resetdemo": if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again to erase demo data"; return; } await call("resetDemo"); await start(); toast("Demo reset."); break;
      case "save": {
        const missing = (draft.landmarks || []).concat(draft.challenges || []).find((x) => !(x.name || x.title || "").trim() || !(x.clue || "").trim());
        if (missing) { toast("Every item needs a name and a clue."); return; }
        draft.landmarks.forEach((l) => { if (!l.badge) l.badge = l.name; });
        draft.challenges.forEach((c) => { if (!c.badge) c.badge = c.title; });
        b.disabled = true; b.textContent = "Saving…";
        try { await call("saveConfig", { config: draft }); draft.landmarks.forEach((l) => delete l.photoChanged); CFG = clone(draft); dirty = false; toast("Saved! Families will see it next time they open the hunt."); render(); }
        catch (er) { toast("Couldn't save: " + er.message); b.disabled = false; b.textContent = "💾 Save"; }
        break;
      }
    }
  });
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  if (Api.demo) document.getElementById("ribbon").innerHTML = `<div class="demo-ribbon">DEMO MODE · changes are saved on this device only</div>`;
  if (pass) call("login").then((r) => { extra = r || {}; start(); }).catch(() => loginScreen());
  else loginScreen();
})();
