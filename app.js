/* The Great Tree Hunt — family app */
(function () {
  "use strict";
  const Api = window.Api;
  const STATE_KEY = "gth-state";
  const app = document.getElementById("app");
  let CFG = Api.cachedConfig();

  /* =========================================================
     State
     ========================================================= */
  const blank = () => ({ crew: null, consent: { asked: false, share: false, public: false, synced: false }, done: {}, golden: false, pendingGolden: false, finished: false, sound: true, jokeIx: 0 });
  let S = load();
  function load() { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(STATE_KEY)) || {}); } catch (e) { return blank(); } }
  function save() { localStorage.setItem(STATE_KEY, JSON.stringify(S)); }

  const uid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);

  /* =========================================================
     Content helpers
     ========================================================= */
  const TRAILS = {
    little: { emoji: "🧝", name: "Little Elves", desc: "Picture clues for little hunters (about ages 3 to 7)" },
    trail: { emoji: "🥾", name: "Trailblazers", desc: "The full hunt card for the whole crew" },
    expert: { emoji: "🔎", name: "Tree Experts", desc: "Everything, plus tree detective challenges" }
  };
  const AVATARS = ["🫎", "🦉", "🦊", "🦌", "⛄", "🐻", "🐿️", "🐧"];
  const NAME_A = ["Jolly", "Twinkly", "Frosty", "Merry", "Sparkly", "Toasty", "Giggly", "Snowy", "Sneaky", "Mighty", "Cozy", "Prickly"];
  const NAME_B = ["Juniper", "Pinecone", "Snowball", "Mitten", "Reindeer", "Gingerbread", "Spruce", "Candy Cane", "Hot Cocoa", "Moose", "Elf", "Needle Nose"];
  const NAME_C = ["Gang", "Crew", "Squad", "Patrol", "Posse", "Brigade", "Bunch", "Club"];
  const JOKES = [
    "Why did the pine tree get in trouble? It was being knotty!",
    "What do trees wear to the beach? Swimming trunks!",
    "How do trees get online? They log in!",
    "What did the tree say when spring came? What a re-leaf!",
    "What's a pinecone's favourite game? Hide and cone-seek!",
    "Why are Christmas trees bad at knitting? They keep dropping their needles!",
    "What did the big tree say to the little tree? Leaf me alone, I'm busy growing!",
    "Why was the snowman looking through the carrots? He was picking his nose!",
    "What do you call a reindeer with no eyes? No eye deer!",
    "What's my favourite kind of music? Pine-o music!"
  ];

  function challengesFor(trail) {
    return (CFG.challenges || []).filter((c) => !c.hidden && (!c.trails || c.trails.includes(trail || "trail")));
  }
  function activeLandmarks() { return (CFG.landmarks || []).filter((l) => l.active !== false); }
  function landmarkAsChallenge(l) { return { id: l.id, emoji: l.emoji || "📍", title: l.name, clue: l.clue, badge: l.badge || l.name, photo: l.photo || "", landmark: true }; }
  function allItems() {
    const t = S.crew ? S.crew.trail : "trail";
    return challengesFor(t).concat(activeLandmarks().map(landmarkAsChallenge));
  }
  function findItem(id) {
    const c = (CFG.challenges || []).find((x) => x.id === id);
    if (c) return c;
    const l = (CFG.landmarks || []).find((x) => x.id === id);
    return l ? landmarkAsChallenge(l) : null;
  }
  const doneCount = () => allItems().filter((c) => S.done[c.id]).length;
  const finishTarget = () => Math.min(Number(CFG.finishAt) || 6, allItems().length);
  const isGoldCard = () => allItems().length > 0 && allItems().every((c) => S.done[c.id]);

  /* =========================================================
     Pip the Pinecone (inline SVG mascot)
     ========================================================= */
  const pipSvg = window.PipSvg;
  const pip = (mood, cls = "") => `<div class="pip pip-wrap ${cls}">${pipSvg(mood)}</div>`;

  /* =========================================================
     Sound (synthesized, no files)
     ========================================================= */
  let actx;
  function tone(freq, start, dur, type = "sine", vol = 0.18) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + start;
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* sound is optional */ }
  }
  const Sound = {
    pop() { tone(660, 0, 0.12, "triangle", 0.12); },
    jingle() { [784, 784, 784, 0, 784, 784, 784, 0, 784, 988, 659, 740, 784].forEach((f, i) => f && tone(f, i * 0.11, 0.35, "sine", 0.14)); [1568, 2093].forEach((f, i) => tone(f, 1.4 + i * 0.05, 0.6, "sine", 0.05)); },
    fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.14, i === 5 ? 0.9 : 0.25, "triangle", 0.16)); },
    shutter() { tone(1800, 0, 0.05, "square", 0.05); tone(900, 0.05, 0.08, "square", 0.05); }
  };

  /* =========================================================
     Confetti + snow
     ========================================================= */
  const cv = document.getElementById("confetti");
  function confetti(big) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
    const colors = ["#c0392b", "#e8b34b", "#2e7048", "#ffffff", "#1f5132", "#f08a7e"];
    const P = Array.from({ length: big ? 220 : 120 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.45, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 18 - 6,
      s: Math.random() * 8 + 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[(Math.random() * colors.length) | 0], flake: Math.random() < 0.15
    }));
    let f = 0;
    (function step() {
      ctx.clearRect(0, 0, W, H);
      P.forEach((p) => {
        p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        if (p.flake) { ctx.font = `${p.s * 2.4}px sans-serif`; ctx.fillText("❄️", 0, 0); }
        else { ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
        ctx.restore();
      });
      if (++f < 160) requestAnimationFrame(step); else ctx.clearRect(0, 0, W, H);
    })();
  }
  function setupSnow() {
    const el = document.getElementById("snow");
    el.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:-${(i * 1.7) % 14}s;font-size:${10 + (i % 4) * 5}px">❄</i>`).join("");
  }
  function updateSnowSpeed() {
    const ratio = allItems().length ? doneCount() / allItems().length : 0;
    document.documentElement.style.setProperty("--snow-speed", `${14 - ratio * 8}s`);
  }

  /* =========================================================
     Small UI helpers
     ========================================================= */
  function toast(msg, ms = 2600) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; t.setAttribute("role", "status");
    document.body.appendChild(t); setTimeout(() => t.remove(), ms);
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) return toast("Reading aloud isn't available on this phone.");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.92; u.pitch = 1.15; speechSynthesis.speak(u);
  }
  function brandHeader(small) {
    return CFG.logo ? `<img class="brand-logo ${small ? "small" : ""}" src="${esc(CFG.logo)}" alt="${esc(CFG.farmName)} logo">` : "";
  }
  function topbar() {
    const c = S.crew;
    return `<header class="topbar">
      <div class="crew"><span class="avatar" aria-hidden="true">${c ? c.avatar : "🌲"}</span><span>${esc(c ? c.name : CFG.huntName)}</span></div>
      <div class="spacer"></div>
      ${CFG.logo ? brandHeader(true) : ""}
      <button class="icon-btn" data-act="sound" aria-label="${S.sound ? "Turn sound off" : "Turn sound on"}">${S.sound ? "🔊" : "🔇"}</button>
    </header>`;
  }
  function tabbar(active) {
    const el = document.getElementById("tabbar");
    if (!active) { el.innerHTML = ""; return; }
    const tab = (id, i, label) => `<a href="#${id}" ${active === id ? 'aria-current="page"' : ""}><span class="i" aria-hidden="true">${i}</span>${label}</a>`;
    el.innerHTML = `<div class="tabbar"><nav aria-label="Main">${tab("card", "🗺️", "Hunt")}${tab("photos", "📸", "My Photos")}${tab("help", "❓", "Help")}</nav></div>`;
  }
  function go(hash) { if (location.hash === "#" + hash) render(); else location.hash = hash; }

  /* =========================================================
     Screens
     ========================================================= */
  function screenWelcome() {
    tabbar(null);
    const back = S.crew;
    app.innerHTML = `<section class="screen hero stack">
      ${brandHeader()}
      <div class="farm">${esc(CFG.farmName)}</div>
      <h1>${esc(CFG.huntName)}</h1>
      ${pip("happy")}
      <div class="bubble below">${back ? `Welcome back, ${esc(back.name)}! Ready to keep hunting?` : "Hi, I'm Pip the Pinecone! Snap photos of fun things around the farm and collect badges while you find your perfect tree."}</div>
      ${back ? `<button class="btn btn-primary" data-go="card">Keep hunting! 🌲</button>
               <button class="link-btn" data-act="newcrew">Start a brand new crew</button>`
             : `<button class="btn btn-primary" data-go="crew">Start the Hunt! 🌲</button>`}
      <p class="status-line">No sign-up needed. Your photos stay on your phone unless you choose to share them with the farm.</p>
    </section>`;
  }

  let draftCrew = null;
  function screenCrew() {
    tabbar(null);
    draftCrew = draftCrew || { name: "", avatar: AVATARS[0] };
    app.innerHTML = `<section class="screen stack" style="padding-top:calc(20px + env(safe-area-inset-top))">
      <div class="pip-says">${pip("happy", "small")}<div class="bubble left">Every great hunt needs a crew! What's yours called?</div></div>
      <label class="field" for="crewname">Crew name</label>
      <div class="row">
        <input id="crewname" class="input" maxlength="32" autocomplete="off" placeholder="e.g. The Jolly Juniper Gang" value="${esc(draftCrew.name)}">
        <button class="icon-btn" data-act="surprise" aria-label="Surprise me with a silly name">🎲</button>
      </div>
      <div class="field" id="av-label">Pick your crew mascot</div>
      <div class="avatars" role="group" aria-labelledby="av-label">
        ${AVATARS.map((a) => `<button data-avatar="${a}" aria-pressed="${draftCrew.avatar === a}" aria-label="${a}">${a}</button>`).join("")}
      </div>
      <button class="btn btn-primary" data-act="crewnext">Next ➜</button>
      <button class="link-btn" data-go="welcome">Back</button>
    </section>`;
    $("#crewname").addEventListener("input", (e) => (draftCrew.name = e.target.value));
  }

  function screenTrail() {
    tabbar(null);
    const cur = S.crew && S.crew.trail;
    app.innerHTML = `<section class="screen stack" style="padding-top:calc(20px + env(safe-area-inset-top))">
      <div class="pip-says">${pip("happy", "small")}<div class="bubble left">Pick your trail! You can switch any time.</div></div>
      ${Object.entries(TRAILS).map(([k, t]) => `<button class="choice ${cur === k ? "selected" : ""}" data-trail="${k}">
          <span class="big" aria-hidden="true">${t.emoji}</span><span><strong>${t.name}</strong><small>${t.desc} · ${challengesFor(k).length + activeLandmarks().length} challenges</small></span></button>`).join("")}
      <button class="link-btn" data-go="${S.crew && S.crew.trail ? "card" : "crew"}">Back</button>
    </section>`;
  }

  function screenConsent(fromPhotos) {
    tabbar(null);
    app.innerHTML = `<section class="screen stack" style="padding-top:calc(20px + env(safe-area-inset-top))">
      <div class="pip-says">${pip("happy", "small")}<div class="bubble left">One quick question before we go!</div></div>
      <h2>Share your photos with ${esc(CFG.farmName)}?</h2>
      <p>Your photos are always saved on your phone. You can also send them to the farm. The owners love seeing families enjoy the farm!</p>
      <label class="toggle"><input type="checkbox" id="c-share" ${S.consent.share ? "checked" : ""}><span class="switch"></span>
        <span><strong>Yes, send our photos to the farm</strong><small>Only the farm owners will see them.</small></span></label>
      <label class="toggle"><input type="checkbox" id="c-public" ${S.consent.public ? "checked" : ""} ${S.consent.share ? "" : "disabled"}><span class="switch"></span>
        <span><strong>The farm may post them on its website and social media</strong><small>Optional. Leave this off if you'd rather keep them private.</small></span></label>
      <p class="status-line">You can change this any time under My Photos. Changing your mind later removes your photos from the farm.</p>
      <button class="btn btn-primary" data-act="consentdone">${fromPhotos ? "Save" : "Let's go! 🎉"}</button>
    </section>`;
    $("#c-share").addEventListener("change", (e) => { const p = $("#c-public"); p.disabled = !e.target.checked; if (!e.target.checked) p.checked = false; });
  }

  function tileHtml(c, cls) {
    const d = S.done[c.id];
    if (d && d.thumb) return `<button class="tile done ${cls}" data-go="c/${encodeURIComponent(c.id)}" aria-label="${esc(c.title)}, done"><img src="${d.thumb}" alt=""><span class="check" aria-hidden="true">✓</span></button>`;
    if (c.photo) return `<button class="tile has-photo ${cls}" data-go="c/${encodeURIComponent(c.id)}" aria-label="${esc(c.title)}"><img src="${esc(c.photo)}" alt=""><span class="t">${esc(c.title)}</span></button>`;
    return `<button class="tile ${cls}" data-go="c/${encodeURIComponent(c.id)}" aria-label="${esc(c.title)}"><span class="emo" aria-hidden="true">${esc(c.emoji || "⭐")}</span><span class="t">${esc(c.title)}</span></button>`;
  }

  function screenCard() {
    tabbar("card");
    const trail = S.crew.trail;
    const main = challengesFor(trail).filter((c) => !c.fact);
    const experts = challengesFor(trail).filter((c) => c.fact);
    const lms = activeLandmarks().map(landmarkAsChallenge);
    const total = allItems().length, done = doneCount(), target = finishTarget();
    const joke = JOKES[S.jokeIx % JOKES.length];
    app.innerHTML = `${topbar()}<section class="screen">
      <div class="pip-says" data-act="joke" role="button" tabindex="0" aria-label="Tap Pip for a joke">${pip(done >= target ? "cheer" : "happy", "small")}
        <div class="bubble left" id="pip-bubble">${done === 0 ? "Tap any square to start. Do them in any order!" : esc(joke)}</div></div>
      <div class="progress"><div class="label"><span>${TRAILS[trail].emoji} ${TRAILS[trail].name}</span><span>${done} of ${total}</span></div>
        <div class="garland" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><div class="fill" style="width:${total ? (done / total) * 100 : 0}%"></div></div></div>
      ${done >= target ? `<div class="finish-banner"><h2>${isGoldCard() ? "🌟 You finished the whole card! 🌟" : "🎉 You're a Tree Hunter! 🎉"}</h2>
         <p>Get your certificate and claim ${esc(CFG.reward)}${isGoldCard() ? "" : ", or keep going for the gold certificate"}!</p>
         <button class="btn btn-primary" data-go="finish">Get my certificate 🏅</button></div>`
       : `<p class="status-line center" style="margin-top:10px">Complete ${target} to earn your Tree Hunter certificate and ${esc(CFG.reward)}!</p>`}
      <div class="grid">${main.map((c) => tileHtml(c, "")).join("")}</div>
      ${experts.length ? `<h3 class="section-title">🔎 Tree Detective <small>Know your trees!</small></h3><div class="grid">${experts.map((c) => tileHtml(c, "expert")).join("")}</div>` : ""}
      ${lms.length ? `<h3 class="section-title">📍 Landmark Quest <small>Find these around the farm</small></h3><div class="grid">${lms.map((c) => tileHtml(c, "landmark")).join("")}</div>` : ""}
      <div class="center" style="margin-top:18px"><button class="link-btn" data-go="trail">Switch trail (${TRAILS[trail].name})</button></div>
    </section>`;
    updateSnowSpeed();
  }

  function screenChallenge(id) {
    tabbar("card");
    const c = findItem(id);
    if (!c) return go("card");
    const d = S.done[c.id];
    app.innerHTML = `${topbar()}<section class="screen stack challenge-hero">
      <div><span class="tag">${c.landmark ? "📍 Landmark" : c.fact ? "🔎 Tree Detective" : "📸 Photo challenge"}</span></div>
      ${c.photo ? `<figure class="landmark-photo"><img src="${esc(c.photo)}" alt="Photo of ${esc(c.title)}"><figcaption>👀 Look for this!</figcaption></figure>` : `<div class="emoji-circle" aria-hidden="true">${esc(c.emoji || "⭐")}</div>`}
      <h1>${esc(c.title)}</h1>
      <p class="clue">${esc(c.clue)}</p>
      <button class="btn btn-ghost btn-small" style="margin:0 auto" data-act="speak">🔊 Read it to me</button>
      ${c.fact ? `<div class="fact"><strong>Did you know?</strong> ${esc(c.fact)}</div>` : ""}
      ${d ? `<div class="stack"><div class="tag">✓ Done! You earned “${esc(c.badge)}”</div><img class="done-photo" id="done-photo" alt="Your photo for ${esc(c.title)}"></div>` : ""}
      <label class="btn btn-primary" for="cam">📷 ${d ? "Retake photo" : "Take the photo"}</label>
      <input type="file" id="cam" accept="image/*" capture="environment" class="sr-only">
      <label class="link-btn" for="gal" style="display:inline-block">Or choose from my photos</label>
      <input type="file" id="gal" accept="image/*" class="sr-only">
      <button class="link-btn" data-go="card">Back to the hunt card</button>
    </section>`;
    if (d) Api.Store.get("photos", d.photoId).then((p) => { const img = $("#done-photo"); if (p && img) img.src = p.image; });
    const onFile = (e) => { const f = e.target.files && e.target.files[0]; if (f) openEditor(c, f); e.target.value = ""; };
    $("#cam").addEventListener("change", onFile);
    $("#gal").addEventListener("change", onFile);
  }

  async function screenPhotos() {
    tabbar("photos");
    const photos = (await Api.Store.all("photos")).sort((a, b) => (a.at < b.at ? 1 : -1));
    const items = allItems();
    const allBadges = items.map((c) => ({ emoji: c.emoji, name: c.badge || c.title, got: !!S.done[c.id] }));
    allBadges.push({ emoji: "🌟", name: S.golden ? "Golden Pinecone" : "Secret badge", got: S.golden, secret: !S.golden });
    const pending = photos.filter((p) => !p.uploaded).length;
    app.innerHTML = `${topbar()}<section class="screen stack">
      <h1>My Photos</h1>
      <div class="card"><h3>🏅 Sticker book</h3><p class="status-line">${allBadges.filter((b) => b.got).length} of ${allBadges.length} badges</p>
        <div class="badges">${allBadges.map((b) => `<div class="badge ${b.got ? "" : "locked"}"><div class="m" aria-hidden="true">${b.secret ? "❓" : esc(b.emoji)}</div>${esc(b.secret ? "Secret!" : b.name)}</div>`).join("")}</div></div>
      <div class="card"><h3>📸 Our photos</h3>
        ${photos.length ? `<div class="gallery">${photos.map((p) => `<button data-view="${p.id}" aria-label="View photo for ${esc((findItem(p.challengeId) || {}).title || "")}"><img src="${p.thumb || p.image}" alt=""></button>`).join("")}</div>`
          : `<p>No photos yet. Pick a square on the hunt card to take your first one!</p>`}</div>
      <div class="card stack"><h3>🤝 Sharing with the farm</h3>
        <p>${S.consent.share ? `Your photos are being sent to ${esc(CFG.farmName)}${S.consent.public ? ", and they may post them on their website and social media." : " (owners only, not posted publicly)."}` : "Your photos stay on this phone only."}</p>
        ${S.consent.share ? `<p class="status-line">${pending ? `⏳ ${pending} photo${pending > 1 ? "s" : ""} waiting to send. They'll send automatically when you have signal.` : "✓ All photos sent."}</p>` : ""}
        <button class="btn btn-ghost btn-small" data-go="consent">Change sharing</button>
        ${S.crew ? `<p class="status-line">Your crew code: <span class="code">${esc(S.crew.removalCode)}</span>. Give it to the farm if you ever want your photos removed.</p>` : ""}
      </div>
    </section>`;
  }

  function screenHelp() {
    tabbar("help");
    app.innerHTML = `${topbar()}<section class="screen stack">
      <h1>How to play</h1>
      <div class="card stack">
        <p>🗺️ <strong>Pick any square</strong> on your hunt card. Do them in any order while you look for your tree.</p>
        <p>📸 <strong>Snap a photo</strong> to complete it. Add a frame or stickers if you like!</p>
        <p>🏅 <strong>Earn a badge</strong> for every photo. Finish ${finishTarget()} to become a Certified Tree Hunter and get ${esc(CFG.reward)}.</p>
        <p>🌟 <strong>Psst!</strong> A secret golden pinecone sign is hiding somewhere on the farm. Scan it for a secret badge!</p>
        <p>🐿️ Tap Pip any time for a joke.</p>
      </div>
      <div class="card"><h3>🧤 Stay safe and merry</h3>
        <p>Grown-ups handle the saws. Watch for stumps and uneven ground, and keep dogs on a leash. Please don't climb the trees, even the little ones!</p></div>
      <div class="card stack"><h3>⚙️ Settings</h3>
        <button class="btn btn-ghost btn-small" data-go="trail">Switch trail</button>
        <button class="btn btn-ghost btn-small" data-go="consent">Photo sharing</button>
        <button class="btn btn-ghost btn-small" data-act="newcrew">Start a new crew</button></div>
      <p class="status-line center">${esc(CFG.farmName)} · ${esc(CFG.huntName)}</p>
    </section>`;
  }

  async function screenFinish() {
    tabbar("card");
    const done = doneCount();
    if (done < finishTarget()) return go("card");
    const gold = isGoldCard();
    if (!S.finished) { S.finished = true; save(); Api.event("finish", S.crew); }
    const date = new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
    app.innerHTML = `${topbar()}<section class="screen stack">
      <div class="certificate ${gold ? "gold" : ""}">
        ${CFG.logo ? `<img class="brand-logo" src="${esc(CFG.logo)}" alt="${esc(CFG.farmName)} logo">` : ""}
        <div class="kicker">${esc(CFG.farmName)} · ${esc(CFG.huntName)}</div>
        <h2 style="margin-top:10px">${gold ? "🌟 Gold Star Certified 🌟" : "Certified Tree Hunter"}</h2>
        <p style="margin:0">This certifies that</p>
        <div class="crewname">${S.crew.avatar} ${esc(S.crew.name)}</div>
        <p>completed <strong>${done}</strong> challenge${done > 1 ? "s" : ""} and earned <strong>${done + (S.golden ? 1 : 0)}</strong> badges on ${date}.</p>
        <div class="pip-wrap" style="width:110px">${pipSvg("cheer")}</div>
        <div class="reward"><span class="stamp">${gold ? "GOLD!" : "WINNER"}</span>
          <strong>🍬 ${esc(CFG.reward)}</strong>${esc(CFG.rewardNote)} to claim your prize!</div>
        <p class="status-line" style="margin-top:12px">Crew code <span class="code">${esc(S.crew.removalCode)}</span></p>
      </div>
      <div class="card stack center">
        <h3>🖼️ Your keepsake postcard</h3>
        <div id="collage-box"><p class="status-line">Making your postcard…</p></div>
      </div>
      ${gold ? "" : `<button class="btn btn-ghost" data-go="card">Keep hunting for the gold certificate</button>`}
    </section>`;
    if (!S.celebratedFinish || (gold && S.celebratedFinish !== "gold")) {
      S.celebratedFinish = gold ? "gold" : "yes"; save();
      setTimeout(() => { confetti(true); Sound.fanfare(); }, 250);
    }
    try {
      const url = await makeCollage();
      const box = $("#collage-box"); if (!box) return;
      box.innerHTML = `<img class="collage-img" src="${url}" alt="Your Great Tree Hunt postcard">
        <button class="btn btn-green" data-act="savecollage" style="margin-top:12px">💾 Save postcard</button>`;
      box.dataset.url = url;
    } catch (e) { const box = $("#collage-box"); if (box) box.innerHTML = `<p>Sorry, the postcard couldn't be made on this phone.</p>`; }
  }

  /* =========================================================
     Photo editor (frames + stickers)
     ========================================================= */
  const FRAMES = [
    { id: "none", label: "No frame" },
    { id: "banner", label: "Farm banner" },
    { id: "snow", label: "Snowy" },
    { id: "candy", label: "Candy cane" },
    { id: "pip", label: "Pip says" }
  ];
  const STICKERS = ["🎅", "🦌", "⭐", "❄️", "🎄", "⛄", "🎁", "🔔", "🧦", "☕", "🍪", "🎀", "🌟", "🐿️", "❤️"];
  let pipImg = null;
  function getPipImage() {
    if (pipImg) return Promise.resolve(pipImg);
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => res((pipImg = img));
      img.onerror = () => res(null);
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(pipSvg("cheer").replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
    });
  }
  let logoImg = null, logoSrc = null;
  function getLogoImage() {
    if (!CFG.logo) return Promise.resolve(null);
    if (logoImg && logoSrc === CFG.logo) return Promise.resolve(logoImg);
    return new Promise((res) => { const i = new Image(); i.onload = () => { logoImg = i; logoSrc = CFG.logo; res(i); }; i.onerror = () => res(null); i.src = CFG.logo; });
  }

  function loadImageFile(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      img.onerror = () => rej(new Error("Could not read that photo"));
      img.src = url;
    });
  }

  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function drawFrame(ctx, W, H, frame, c, pipI, logoI) {
    const u = Math.min(W, H) / 100;
    if (frame === "banner") {
      const bh = u * 16;
      ctx.fillStyle = "rgba(31,81,50,.92)"; ctx.fillRect(0, H - bh, W, bh);
      ctx.fillStyle = "#c0392b"; ctx.fillRect(0, H - bh, W, u * 1.2);
      let x = u * 4;
      if (logoI) { const lh = bh * 0.7, lw = (logoI.width / logoI.height) * lh; ctx.drawImage(logoI, x, H - bh + (bh - lh) / 2 + u * 0.6, lw, lh); x += lw + u * 3; }
      ctx.fillStyle = "#fff"; ctx.textBaseline = "middle";
      ctx.font = `600 ${u * 5.2}px Fredoka, Nunito, sans-serif`;
      ctx.fillText(`🎄 ${CFG.farmName}`, x, H - bh / 2 - u * 2);
      ctx.font = `700 ${u * 3.6}px Nunito, sans-serif`; ctx.fillStyle = "#fdf1d6";
      ctx.fillText(`${c.badge || c.title} · ${window.HUNT_SETTINGS.SEASON || new Date().getFullYear()}`, x, H - bh / 2 + u * 3.6);
    } else if (frame === "snow") {
      ctx.save(); ctx.lineWidth = u * 5; ctx.strokeStyle = "rgba(255,255,255,.95)"; roundRect(ctx, u * 2.5, u * 2.5, W - u * 5, H - u * 5, u * 6); ctx.stroke(); ctx.restore();
      ctx.font = `${u * 7}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const pts = [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92], [0.5, 0.05], [0.5, 0.95], [0.05, 0.5], [0.95, 0.5]];
      pts.forEach(([px, py]) => ctx.fillText("❄️", W * px, H * py)); ctx.textAlign = "start";
    } else if (frame === "candy") {
      const t = u * 4.5;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(t, t, W - 2 * t, H - 2 * t); ctx.clip("evenodd");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#c0392b"; ctx.lineWidth = t * 0.7;
      for (let i = -H; i < W + H; i += t * 2) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke(); }
      ctx.restore();
    } else if (frame === "pip") {
      const ph = u * 34;
      if (pipI) ctx.drawImage(pipI, W - ph * 0.9 - u * 2, H - ph - u * 1, ph * 0.87, ph);
      const text = `${c.badge || c.title}!`;
      ctx.font = `600 ${u * 5}px Fredoka, Nunito, sans-serif`;
      const tw = ctx.measureText(text).width + u * 8, bx = W - ph * 0.9 - tw - u * 1, by = H - ph * 0.85;
      ctx.fillStyle = "#fff"; roundRect(ctx, Math.max(u * 2, bx), by, tw, u * 11, u * 5); ctx.fill();
      ctx.fillStyle = "#1f5132"; ctx.textBaseline = "middle"; ctx.fillText(text, Math.max(u * 2, bx) + u * 4, by + u * 5.5);
    }
  }

  async function openEditor(c, file) {
    let img;
    try { img = await loadImageFile(file); } catch (e) { return toast("Hmm, that photo didn't work. Try again!"); }
    Sound.shutter();
    const MAX = 1600;
    const sc = Math.min(1, MAX / Math.max(img.width, img.height));
    const W = Math.round(img.width * sc), H = Math.round(img.height * sc);
    const [pipI, logoI] = await Promise.all([getPipImage(), getLogoImage()]);
    const state = { frame: "banner", stickers: [], sel: -1 };
    const wrap = document.createElement("div");
    wrap.className = "editor"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-label", "Decorate your photo");
    wrap.innerHTML = `
      <div class="stage"><canvas width="${W}" height="${H}" aria-label="Your photo"></canvas></div>
      <div class="sticker-tools" id="st-tools"></div>
      <div class="tray-label">Frame</div>
      <div class="tray" id="frames">${FRAMES.map((f) => `<button class="text" data-frame="${f.id}" aria-pressed="${f.id === state.frame}">${f.label}</button>`).join("")}</div>
      <div class="tray-label">Stickers (tap to add, drag to move)</div>
      <div class="tray" id="stickers">${STICKERS.map((s) => `<button data-sticker="${s}" aria-label="Add ${s} sticker">${s}</button>`).join("")}</div>
      <div class="actions"><button class="btn btn-ghost" data-ed="cancel" style="flex:1">Cancel</button><button class="btn btn-primary" data-ed="save" style="flex:2">Use this photo ✓</button></div>`;
    document.body.appendChild(wrap);
    const canvas = wrap.querySelector("canvas"); const ctx = canvas.getContext("2d");

    function draw(forExport) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      drawFrame(ctx, W, H, state.frame, c, pipI, logoI);
      state.stickers.forEach((s, i) => {
        ctx.font = `${s.size}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(s.e, s.x, s.y);
        if (!forExport && i === state.sel) { ctx.strokeStyle = "#e8b34b"; ctx.lineWidth = Math.max(3, W / 200); ctx.setLineDash([12, 8]); ctx.strokeRect(s.x - s.size * 0.6, s.y - s.size * 0.6, s.size * 1.2, s.size * 1.2); ctx.setLineDash([]); }
      });
      ctx.textAlign = "start";
    }
    function tools() {
      $("#st-tools", wrap).innerHTML = state.sel >= 0 ? `<button data-st="smaller" aria-label="Make sticker smaller">➖ Smaller</button><button data-st="bigger" aria-label="Make sticker bigger">➕ Bigger</button><button data-st="delete">🗑️ Remove</button>` : "";
    }
    draw(); tools();

    const toCanvas = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    let drag = null;
    canvas.addEventListener("pointerdown", (e) => {
      const p = toCanvas(e);
      let hit = -1;
      for (let i = state.stickers.length - 1; i >= 0; i--) { const s = state.stickers[i]; if (Math.abs(p.x - s.x) < s.size * 0.65 && Math.abs(p.y - s.y) < s.size * 0.65) { hit = i; break; } }
      state.sel = hit; tools(); draw();
      if (hit >= 0) { drag = { dx: p.x - state.stickers[hit].x, dy: p.y - state.stickers[hit].y }; canvas.setPointerCapture(e.pointerId); }
    });
    canvas.addEventListener("pointermove", (e) => { if (!drag || state.sel < 0) return; const p = toCanvas(e); const s = state.stickers[state.sel]; s.x = p.x - drag.dx; s.y = p.y - drag.dy; draw(); });
    const end = () => (drag = null);
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);

    wrap.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.frame) { state.frame = b.dataset.frame; wrap.querySelectorAll("[data-frame]").forEach((x) => x.setAttribute("aria-pressed", x === b)); Sound.pop(); draw(); }
      else if (b.dataset.sticker) { const size = Math.min(W, H) * 0.18; state.stickers.push({ e: b.dataset.sticker, x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H * 0.4 + (Math.random() - 0.5) * H * 0.2, size }); state.sel = state.stickers.length - 1; Sound.pop(); tools(); draw(); }
      else if (b.dataset.st) {
        const s = state.stickers[state.sel]; if (!s) return;
        if (b.dataset.st === "bigger") s.size = Math.min(s.size * 1.2, Math.min(W, H) * 0.8);
        if (b.dataset.st === "smaller") s.size = Math.max(s.size / 1.2, Math.min(W, H) * 0.05);
        if (b.dataset.st === "delete") { state.stickers.splice(state.sel, 1); state.sel = -1; tools(); }
        draw();
      } else if (b.dataset.ed === "cancel") { wrap.remove(); }
      else if (b.dataset.ed === "save") {
        b.disabled = true; b.textContent = "Saving…";
        state.sel = -1; draw(true);
        const image = canvas.toDataURL("image/jpeg", 0.85);
        wrap.remove();
        await completeChallenge(c, image);
      }
    });
  }

  function thumbOf(dataUrl, size = 360) {
    return new Promise((res) => {
      const i = new Image();
      i.onload = () => { const s = size / Math.min(i.width, i.height); const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d"); x.drawImage(i, (size - i.width * s) / 2, (size - i.height * s) / 2, i.width * s, i.height * s); res(c.toDataURL("image/jpeg", 0.75)); };
      i.onerror = () => res(dataUrl);
      i.src = dataUrl;
    });
  }

  async function completeChallenge(c, image) {
    const prev = S.done[c.id];
    const before = doneCount();
    const photoId = `${S.crew.id}-${c.id}-${Date.now().toString(36)}`;
    const thumb = await thumbOf(image);
    await Api.Store.put("photos", { id: photoId, challengeId: c.id, image, thumb, at: new Date().toISOString(), uploaded: false, replaces: prev ? prev.photoId : null });
    if (prev) await Api.Store.del("photos", prev.photoId);
    S.done[c.id] = { photoId, thumb, at: Date.now() };
    save();
    syncUploads();
    const after = doneCount();
    const justFinished = before < finishTarget() && after >= finishTarget();
    celebrate(c, prev, justFinished);
  }

  function celebrate(c, wasRetake, justFinished) {
    confetti(false); Sound.jingle();
    const next = allItems().find((x) => !S.done[x.id]);
    const m = document.createElement("div");
    m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Badge earned");
    const cheers = ["Tree-mendous!", "Fir-tastic!", "Spruce-tacular!", "Pine-tastic!", "Un-be-leaf-able!", "Snow amazing!"];
    m.innerHTML = `<div class="card stack">
      <div class="badge-medal" aria-hidden="true">${esc(c.emoji || "⭐")}</div>
      <h2>${wasRetake ? "Photo updated!" : cheers[Math.floor(Math.random() * cheers.length)]}</h2>
      <p>${wasRetake ? "Looking great." : `You earned the <strong>${esc(c.badge || c.title)}</strong> badge!`}</p>
      ${justFinished ? `<button class="btn btn-gold" data-m="finish">🏅 You're a Tree Hunter! Get your certificate</button>` : ""}
      ${next && !justFinished ? `<button class="btn btn-primary" data-m="next">Next: ${esc(next.emoji || "")} ${esc(next.title)}</button>` : ""}
      ${!next && !justFinished ? `<button class="btn btn-gold" data-m="finish">🌟 Whole card done! See your certificate</button>` : ""}
      <button class="btn btn-ghost" data-m="card">Back to the hunt card</button></div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      m.remove();
      if (b.dataset.m === "next") go("c/" + encodeURIComponent(next.id));
      else if (b.dataset.m === "finish") go("finish");
      else go("card");
    });
    if (location.hash.startsWith("#c/")) render();
  }

  /* =========================================================
     Keepsake collage
     ========================================================= */
  async function makeCollage() {
    const photos = (await Api.Store.all("photos")).sort((a, b) => (a.at < b.at ? -1 : 1)).slice(0, 9);
    const W = 1200, H = 1600;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = "#fbf6ec"; x.fillRect(0, 0, W, H);
    // candy stripe border
    x.save(); x.beginPath(); x.rect(0, 0, W, H); x.rect(30, 30, W - 60, H - 60); x.clip("evenodd");
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.strokeStyle = "#c0392b"; x.lineWidth = 20;
    for (let i = -H; i < W + H; i += 56) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); }
    x.restore();
    const logoI = await getLogoImage();
    let y = 90;
    if (logoI) { const lh = 130, lw = Math.min(500, (logoI.width / logoI.height) * lh); x.drawImage(logoI, (W - lw) / 2, y, lw, (lw / logoI.width) * logoI.height > lh ? lh : (lw / logoI.width) * logoI.height); y += 150; }
    x.textAlign = "center"; x.fillStyle = "#1f5132";
    x.font = "600 76px Fredoka, Nunito, sans-serif"; x.fillText(CFG.huntName, W / 2, y + 60);
    x.fillStyle = "#c0392b"; x.font = "800 48px Nunito, sans-serif"; x.fillText(`${S.crew.avatar} ${S.crew.name}`, W / 2, y + 130);
    const gridTop = y + 180, footer = 210;
    const n = photos.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols) || 1;
    const cell = Math.min((W - 160) / cols, (H - gridTop - footer) / rows);
    const imgs = await Promise.all(photos.map((p) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = p.image; })));
    imgs.forEach((im, k) => {
      if (!im) return;
      const r = Math.floor(k / cols), col = k % cols;
      const rowCount = r === rows - 1 ? n - r * cols : cols;
      const ox = (W - rowCount * cell) / 2;
      const oy = gridTop + ((H - gridTop - footer) - rows * cell) / 2;
      const cx = ox + col * cell + cell / 2, cy = oy + r * cell + cell / 2;
      const s = cell * 0.86;
      x.save(); x.translate(cx, cy); x.rotate(((k * 37) % 9 - 4) * 0.012);
      x.shadowColor = "rgba(0,0,0,.25)"; x.shadowBlur = 18; x.shadowOffsetY = 6;
      x.fillStyle = "#fff"; x.fillRect(-s / 2, -s / 2, s, s * 1.08);
      x.shadowColor = "transparent";
      const inner = s - 24, sc = Math.max(inner / im.width, inner / im.height);
      x.beginPath(); x.rect(-inner / 2, -s / 2 + 12, inner, inner); x.clip();
      x.drawImage(im, -im.width * sc / 2, -s / 2 + 12 + inner / 2 - im.height * sc / 2, im.width * sc, im.height * sc);
      x.restore();
    });
    const pipI = await getPipImage();
    if (pipI) x.drawImage(pipI, W - 250, H - 290, 180, 207);
    x.textAlign = "center"; x.fillStyle = "#1f5132"; x.font = "800 40px Nunito, sans-serif";
    x.fillText(`${doneCount()} badges · ${new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`, W / 2 - 60, H - 140);
    x.fillStyle = "#7a4a26"; x.font = "700 34px Nunito, sans-serif"; x.fillText(`${CFG.farmName} · Port Perry, Ontario`, W / 2 - 60, H - 88);
    return c.toDataURL("image/jpeg", 0.88);
  }

  async function saveImage(url, name) {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], name, { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: CFG.huntName }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast("Saved! Check your downloads or photos.");
  }

  /* =========================================================
     Photo viewer
     ========================================================= */
  async function viewPhoto(id) {
    const p = await Api.Store.get("photos", id); if (!p) return;
    const c = findItem(p.challengeId) || { title: "" };
    const v = document.createElement("div"); v.className = "viewer"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", c.title);
    v.innerHTML = `<img src="${p.image}" alt="${esc(c.title)}"><div class="actions row" style="margin-top:10px"><button class="btn btn-ghost" data-v="close" style="flex:1">Close</button><button class="btn btn-green" data-v="save" style="flex:1">💾 Save</button></div>`;
    document.body.appendChild(v);
    v.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.v === "save") saveImage(p.image, `tree-hunt-${p.challengeId}.jpg`); else v.remove(); });
  }

  /* =========================================================
     Uploads (only with consent)
     ========================================================= */
  let syncing = false;
  async function syncUploads() {
    if (syncing || !S.crew || !S.consent.share) return;
    if (!navigator.onLine) return;
    syncing = true;
    try {
      const list = (await Api.Store.all("photos")).filter((p) => !p.uploaded);
      for (const p of list) {
        const c = findItem(p.challengeId) || { title: p.challengeId };
        try {
          await Api.uploadPhoto({ photoId: p.id, crewId: S.crew.id, crewName: S.crew.name, trail: S.crew.trail, challengeId: p.challengeId, challengeTitle: c.title, consentShare: true, consentPublic: !!S.consent.public, removalCode: S.crew.removalCode, replaces: p.replaces || "", image: p.image, thumb: await thumbOf(p.image, 240) });
          p.uploaded = true; await Api.Store.put("photos", p);
        } catch (e) { break; }
      }
    } finally { syncing = false; }
    if (location.hash === "#photos") screenPhotos();
  }
  window.addEventListener("online", syncUploads);

  async function applyConsent(share, pub) {
    const wasShare = S.consent.share, wasPub = S.consent.public;
    S.consent = Object.assign(S.consent, { asked: true, share, public: share && pub });
    save();
    if (wasShare && (!share || wasPub !== S.consent.public)) {
      // Changing your mind removes photos from the farm. If still sharing, they re-send with the new choice.
      try { await Api.deleteMine(S.crew.id, S.crew.removalCode); } catch (e) { /* retried next time */ }
      const list = await Api.Store.all("photos");
      for (const p of list) { p.uploaded = false; p.replaces = null; await Api.Store.put("photos", p); }
    }
    syncUploads();
  }

  /* =========================================================
     Golden pinecone (hidden QR sign: ?golden=CODE)
     ========================================================= */
  function checkGolden() {
    const params = new URLSearchParams(location.search);
    const g = params.get("golden");
    if (!g) return;
    history.replaceState(null, "", location.pathname + location.hash);
    if (g !== (CFG.goldenCode || "golden-pinecone")) return;
    if (!S.crew) { S.pendingGolden = true; save(); return; }
    grantGolden();
  }
  function grantGolden() {
    if (S.golden) { toast("You already found the golden pinecone! 🌟"); return; }
    S.golden = true; S.pendingGolden = false; save();
    setTimeout(() => {
      confetti(true); Sound.fanfare();
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = `<div class="card stack"><div class="badge-medal" aria-hidden="true">🌟</div><h2>You found the Golden Pinecone!</h2><p>Only the sharpest-eyed hunters find this secret sign. A secret badge is now in your sticker book!</p><button class="btn btn-primary">Hooray!</button></div>`;
      document.body.appendChild(m); m.querySelector("button").onclick = () => m.remove();
    }, 400);
  }

  /* =========================================================
     Router + events
     ========================================================= */
  function render() {
    window.scrollTo(0, 0);
    const h = decodeURIComponent(location.hash.slice(1) || "");
    const needCrew = ["card", "photos", "help", "finish", "trail", "consent"].includes(h) || h.startsWith("c/");
    if (needCrew && !S.crew) return screenWelcome();
    if (S.crew && !S.crew.trail && h !== "trail" && needCrew) return go("trail");
    if (h === "crew") return screenCrew();
    if (h === "trail") return screenTrail();
    if (h === "consent") return screenConsent(S.consent.asked);
    if (h === "card") return S.consent.asked ? screenCard() : go("consent");
    if (h === "photos") return screenPhotos();
    if (h === "help") return screenHelp();
    if (h === "finish") return screenFinish();
    if (h.startsWith("c/")) return screenChallenge(h.slice(2));
    return screenWelcome();
  }
  window.addEventListener("hashchange", render);

  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-go],[data-act],[data-avatar],[data-trail],[data-view]");
    if (!t) return;
    if (t.dataset.go) { Sound.pop(); return go(t.dataset.go); }
    if (t.dataset.avatar) { draftCrew.avatar = t.dataset.avatar; Sound.pop(); document.querySelectorAll("[data-avatar]").forEach((b) => b.setAttribute("aria-pressed", b === t)); return; }
    if (t.dataset.view) return viewPhoto(t.dataset.view);
    if (t.dataset.trail) {
      const first = !S.crew.trail;
      S.crew.trail = t.dataset.trail; save(); Sound.pop();
      if (first) Api.event("start", S.crew);
      else toast(`Switched to ${TRAILS[S.crew.trail].name}!`);
      return go(S.consent.asked ? "card" : "consent");
    }
    switch (t.dataset.act) {
      case "sound": S.sound = !S.sound; save(); Sound.pop(); render(); break;
      case "surprise": {
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        draftCrew.name = `The ${pick(NAME_A)} ${pick(NAME_B)} ${pick(NAME_C)}`;
        $("#crewname").value = draftCrew.name; Sound.pop(); break;
      }
      case "crewnext": {
        const name = (draftCrew.name || "").trim();
        if (!name) { toast("Give your crew a name, or tap 🎲 for a silly one!"); $("#crewname").focus(); return; }
        S = Object.assign(blank(), { sound: S.sound, pendingGolden: S.pendingGolden, crew: { id: uid(12), name, avatar: draftCrew.avatar, trail: null, removalCode: uid(6).toUpperCase(), startedAt: new Date().toISOString() } });
        await Api.Store.clear("photos");
        draftCrew = null; save();
        go("trail");
        break;
      }
      case "consentdone": {
        await applyConsent($("#c-share").checked, $("#c-public").checked);
        if (S.pendingGolden) grantGolden();
        go("card");
        break;
      }
      case "newcrew": {
        if (!confirmInline(t)) return;
        draftCrew = null; go("crew");
        break;
      }
      case "joke": S.jokeIx = (S.jokeIx + 1) % JOKES.length; save(); const b = $("#pip-bubble"); if (b) b.textContent = JOKES[S.jokeIx]; Sound.pop(); break;
      case "speak": { const c = findItem(decodeURIComponent(location.hash.slice(3))); if (c) speak(`${c.title}. ${c.clue}${c.fact ? " Did you know? " + c.fact : ""}`); break; }
      case "savecollage": { const box = $("#collage-box"); if (box && box.dataset.url) saveImage(box.dataset.url, "great-tree-hunt-postcard.jpg"); break; }
    }
  });
  document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button]")) { e.preventDefault(); e.target.click(); } });

  // A gentle "are you sure" without browser dialogs: first tap arms the button.
  function confirmInline(btn) {
    if (btn.dataset.armed) return true;
    btn.dataset.armed = "1"; const old = btn.textContent;
    btn.textContent = "Tap again to start over (your current card will be cleared)";
    setTimeout(() => { if (btn.isConnected) { btn.textContent = old; delete btn.dataset.armed; } }, 4000);
    return false;
  }

  /* =========================================================
     Boot
     ========================================================= */
  async function boot() {
    setupSnow();
    if (Api.demo) document.getElementById("ribbon").innerHTML = `<div class="demo-ribbon">DEMO MODE · photos stay on this device</div>`;
    checkGolden();
    render();
    const fresh = await Api.getConfig();
    const changed = JSON.stringify(fresh) !== JSON.stringify(CFG);
    CFG = fresh;
    if (changed) render();
    syncUploads();
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  boot();
})();
