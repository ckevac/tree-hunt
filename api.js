/* The Great Tree Hunt — data layer.
   Talks to the Google Apps Script backend, or runs a local
   DEMO MODE (everything saved on this device) when no API_URL is set. */
(function () {
  const S = window.HUNT_SETTINGS || {};
  const DEFAULTS = window.HUNT_DEFAULTS;
  const DEMO = !S.API_URL;
  const CONFIG_CACHE = "gth-config-cache";
  const DEMO_CONFIG = "gth-demo-config";
  const DEMO_EVENTS = "gth-demo-events";
  const DEMO_PASS = "tree";

  /* ---------- tiny IndexedDB helper ---------- */
  function openDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("great-tree-hunt", 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" });
        if (!db.objectStoreNames.contains("demo")) db.createObjectStore("demo", { keyPath: "photoId" });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(store, mode, fn) {
    const db = await openDb();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let out;
      Promise.resolve(fn(s)).then((v) => (out = v));
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
    });
  }
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const Store = {
    put: (store, val) => tx(store, "readwrite", (s) => { s.put(val); }),
    get: (store, key) => tx(store, "readonly", (s) => reqP(s.get(key))),
    all: (store) => tx(store, "readonly", (s) => reqP(s.getAll())),
    del: (store, key) => tx(store, "readwrite", (s) => { s.delete(key); }),
    clear: (store) => tx(store, "readwrite", (s) => { s.clear(); })
  };

  /* ---------- helpers ---------- */
  function mergeConfig(c) {
    const out = Object.assign({}, DEFAULTS, c || {});
    if (!Array.isArray(out.challenges) || !out.challenges.length) out.challenges = DEFAULTS.challenges;
    if (!Array.isArray(out.landmarks)) out.landmarks = DEFAULTS.landmarks;
    return out;
  }
  async function remoteGet(params) {
    const url = S.API_URL + "?" + new URLSearchParams(params).toString();
    const r = await fetch(url, { method: "GET" });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "Request failed");
    return j;
  }
  async function remotePost(body) {
    // text/plain avoids a CORS preflight, which Apps Script can't answer.
    const r = await fetch(S.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "Request failed");
    return j;
  }
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const writeJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function makeThumb(dataUrl, size) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => res(dataUrl);
      img.src = dataUrl;
    });
  }

  /* ---------- public API ---------- */
  const Api = {
    demo: DEMO,
    Store,

    cachedConfig() { return mergeConfig(DEMO ? readJSON(DEMO_CONFIG, null) : readJSON(CONFIG_CACHE, null)); },

    async getConfig() {
      if (DEMO) return mergeConfig(readJSON(DEMO_CONFIG, null));
      try {
        const j = await remoteGet({ action: "config" });
        writeJSON(CONFIG_CACHE, j.config);
        return mergeConfig(j.config);
      } catch (e) {
        return mergeConfig(readJSON(CONFIG_CACHE, null));
      }
    },

    async uploadPhoto(rec) {
      if (DEMO) {
        const thumb = await makeThumb(rec.image, 400);
        await Store.put("demo", Object.assign({}, rec, { image: rec.image, thumb, status: "new", createdAt: new Date().toISOString() }));
        return { ok: true };
      }
      return remotePost(Object.assign({ action: "upload" }, rec));
    },

    async event(type, crew) {
      const e = { type, crewId: crew.id, crewName: crew.name, trail: crew.trail, at: new Date().toISOString() };
      if (DEMO) { const ev = readJSON(DEMO_EVENTS, []); ev.push(e); writeJSON(DEMO_EVENTS, ev); return { ok: true }; }
      return remotePost(Object.assign({ action: "event" }, e)).catch(() => ({ ok: false }));
    },

    async deleteMine(crewId, removalCode) {
      if (DEMO) {
        const all = await Store.all("demo");
        for (const p of all) if (p.crewId === crewId && p.removalCode === removalCode) await Store.del("demo", p.photoId);
        return { ok: true };
      }
      return remotePost({ action: "deleteMine", crewId, removalCode });
    },

    /* ---------- admin ---------- */
    async admin(action, data, passcode) {
      if (!DEMO) return remotePost(Object.assign({ action: "admin_" + action, passcode }, data || {}));
      if (passcode !== DEMO_PASS) throw new Error("Wrong passcode");
      switch (action) {
        case "login": return { ok: true };
        case "saveConfig": {
          const cur = readJSON(DEMO_CONFIG, {}) || {};
          writeJSON(DEMO_CONFIG, Object.assign(cur, data.config));
          return { ok: true };
        }
        case "listPhotos": {
          let all = (await Store.all("demo")).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
          if (data.filter && data.filter !== "all") all = all.filter((p) => (data.filter === "public" ? p.consentPublic && p.status !== "hidden" : p.status === data.filter));
          return { ok: true, photos: all.map((p) => ({ photoId: p.photoId, crewName: p.crewName, challengeTitle: p.challengeTitle, consentShare: p.consentShare, consentPublic: p.consentPublic, status: p.status, createdAt: p.createdAt, thumb: p.thumb, full: p.image })) };
        }
        case "setPhotoStatus": {
          const p = await Store.get("demo", data.photoId);
          if (p) { p.status = data.status; await Store.put("demo", p); }
          return { ok: true };
        }
        case "stats": {
          const ev = readJSON(DEMO_EVENTS, []);
          const photos = await Store.all("demo");
          const by = {};
          photos.forEach((p) => (by[p.challengeTitle] = (by[p.challengeTitle] || 0) + 1));
          return { ok: true, stats: {
            started: new Set(ev.filter((e) => e.type === "start").map((e) => e.crewId)).size,
            finished: new Set(ev.filter((e) => e.type === "finish").map((e) => e.crewId)).size,
            photos: photos.length,
            publicOk: photos.filter((p) => p.consentPublic).length,
            byChallenge: by
          } };
        }
        case "resetDemo": {
          localStorage.removeItem(DEMO_CONFIG); localStorage.removeItem(DEMO_EVENTS); await Store.clear("demo");
          return { ok: true };
        }
      }
      throw new Error("Unknown action");
    }
  };
  window.Api = Api;
})();
