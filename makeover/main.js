(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMQ = window.matchMedia("(max-width: 700px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* Today's hours, from the visitor's clock (example hours). */
  const HOURS = { 0: [12, 17], 1: [9, 17.5], 2: [9, 17.5], 3: [9, 17.5], 4: [9, 17.5], 5: [9, 17.5], 6: [9, 17.5] };
  const fmt = (h) => `${Math.floor(h)}:${h % 1 ? "30" : "00"}`;
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  const [open, close] = HOURS[now.getDay()];
  const today = $("[data-today]");
  const todayWrap = today.parentElement;
  if (h >= open && h < close) { todayWrap.classList.add("is-open"); today.textContent = `Open now, until ${fmt(close)}`; }
  else if (h < open) today.textContent = `Opens today at ${fmt(open)}`;
  else { const [o] = HOURS[(now.getDay() + 1) % 7]; today.textContent = `Closed now, open tomorrow at ${fmt(o)}`; }
  if (phoneMQ.matches) today.textContent = today.textContent.replace(", open tomorrow at", ", opens").replace("Open now, until", "Open until");
  const todayRow = $(`[data-hours] [data-day="${now.getDay()}"]`);
  if (todayRow) { todayRow.classList.add("is-today"); todayRow.querySelector("dt").textContent += " (today)"; }

  /* Hero: three planes leave at three speeds. */
  const hero = $("[data-hero]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  function heroFrame() {
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0) return;
    const y = clamp(-r.top / Math.max(1, r.height), 0, 1.2);
    P.house.style.transform = `translate3d(0, ${y * 16}%, 0) scale(${1 + y * 0.04})`;
    P.tree.style.transform = `translate3d(0, ${y * (phoneMQ.matches ? 6 : 12)}%, 0)`;
    P.fern.style.transform = `translate3d(0, ${-y * 46}%, 0)`;
  }

  /* The signature move: the old site over the new one, matched section by section. */
  const xray = $("[data-xray]");
  const frame = $("[data-xray-frame]");
  const handle = $("[data-handle]");
  const afterTag = $("[data-after-tag]");
  const viewBtns = $$("[data-view]");
  const KEYS = ["top", "hero", "news", "sell", "advice", "visit", "footer"];
  let view = "after";
  let split = 50;
  let pinnedY = null; // set by "Show me" until the visitor scrolls again
  let bDoc = null;
  let scale = 1;

  function sizeFrame() {
    const vh = innerHeight - xray.getBoundingClientRect().top;
    if (phoneMQ.matches) {
      // A phone shows a 2012 fixed-width site shrunk to fit. So do we.
      scale = innerWidth / 980;
      frame.style.width = "980px";
      frame.style.height = `${vh / scale}px`;
      frame.style.transform = `scale(${scale})`;
    } else {
      scale = 1;
      frame.style.width = "100%";
      frame.style.height = "100%";
      frame.style.transform = "";
    }
  }

  // Page positions of each matched section, on both sites.
  function anchors() {
    if (!bDoc) return null;
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mbar")) || 52;
    const pts = [];
    let lastB = -1;
    for (const k of KEYS) {
      const a = document.querySelector(`[data-m="${k}"]`);
      const b = bDoc.querySelector(`[data-m="${k}"]`);
      if (!a || !b) continue;
      const ay = a.getBoundingClientRect().top + scrollY - bar;
      const by = b.getBoundingClientRect().top + bDoc.defaultView.scrollY;
      if (by < lastB) continue;
      lastB = by;
      pts.push([ay, by]);
    }
    return pts;
  }
  let pts = null;

  // The old page's document, once it has loaded (same origin, so we can scroll it).
  function getB() {
    if (bDoc && bDoc.readyState === "complete" && bDoc.querySelector("[data-m]")) return bDoc;
    try {
      const d = frame.contentDocument;
      bDoc = d && d.readyState === "complete" && d.querySelector("[data-m]") ? d : null;
    } catch (e) { bDoc = null; }
    if (bDoc) pts = null;
    return bDoc;
  }

  function syncFrame() {
    if (view === "after") return;
    if (!bDoc && !getB()) return;
    const win = bDoc.defaultView;
    if (pinnedY !== null) { win.scrollTo(0, pinnedY); return; }
    if (!pts) pts = anchors();
    if (!pts || pts.length < 2) return;
    const y = scrollY;
    let by = 0;
    if (y <= pts[0][0]) by = pts[0][1] + (y - pts[0][0]);
    else {
      let i = 0;
      while (i < pts.length - 2 && y >= pts[i + 1][0]) i++;
      const [a0, b0] = pts[i], [a1, b1] = pts[i + 1];
      by = y >= a1 && i === pts.length - 2 ? b1 + (y - a1) * 0.3 : b0 + ((y - a0) / Math.max(1, a1 - a0)) * (b1 - b0);
    }
    win.scrollTo(0, Math.max(0, by));
  }

  function setSplit(v) {
    split = clamp(v, 0, 100);
    xray.style.setProperty("--split", `${split}%`);
    handle.setAttribute("aria-valuenow", String(Math.round(split)));
    handle.setAttribute("aria-valuetext", split < 8 ? "Almost all new" : split > 92 ? "Almost all old" : `${Math.round(split)} percent old site`);
    afterTag.style.opacity = split > 85 ? "0" : "1";
  }

  function setView(v, hint = false) {
    view = v;
    viewBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.view === v)));
    xray.hidden = v === "after";
    xray.classList.toggle("is-full", v === "before");
    if (v === "before") xray.style.setProperty("--split", "100%");
    if (v === "compare") setSplit(split);
    if (v !== "after") { sizeFrame(); pts = null; syncFrame(); }
    if (hint && v === "compare" && !reduceMQ.matches) { xray.classList.remove("is-hint"); void xray.offsetWidth; xray.classList.add("is-hint"); }
  }
  viewBtns.forEach((b) => b.addEventListener("click", () => { cancelAnimationFrame(wipe); clearTimeout(showTimer); setView(b.dataset.view, true); }));
  // Arrow keys move between the three states, like any radio group.
  $(".mbar-seg").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const order = viewBtns.map((b) => b.dataset.view);
    const i = (order.indexOf(view) + (e.key === "ArrowRight" ? 1 : -1) + order.length) % order.length;
    setView(order[i], true);
    viewBtns[i].focus();
  });

  // Drag the line (mouse, touch or pen), or use the arrow keys on it.
  let dragging = false;
  handle.addEventListener("pointerdown", (e) => { cancelAnimationFrame(wipe); clearTimeout(showTimer); dragging = true; handle.setPointerCapture(e.pointerId); xray.classList.remove("is-hint"); });
  handle.addEventListener("pointermove", (e) => { if (dragging) setSplit((e.clientX / innerWidth) * 100); });
  const stop = () => { dragging = false; };
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
  handle.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 20 : 5;
    if (e.key === "ArrowLeft") setSplit(split - step);
    else if (e.key === "ArrowRight") setSplit(split + step);
    else if (e.key === "Home") setSplit(0);
    else if (e.key === "End") setSplit(100);
    else return;
    e.preventDefault();
  });

  frame.addEventListener("load", () => { bDoc = null; getB(); syncFrame(); });

  // The visitor scrolling again releases a "Show me" pin.
  const release = () => { if (pinnedY !== null) { pinnedY = null; syncFrame(); } };
  addEventListener("wheel", release, { passive: true });
  addEventListener("touchmove", release, { passive: true });
  addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"].includes(e.key)) release(); });

  /* "Show me": both versions, the same spot, ringed. */
  function ring(el) {
    if (!el) return;
    el.classList.remove("x-ring");
    void el.offsetWidth;
    el.classList.add("x-ring");
    setTimeout(() => el.classList.remove("x-ring"), 2500);
  }
  // Start on the old site with its version ringed, then wipe the line across to the new one.
  let wipe = 0;
  function wipeTo(from, to, ms, done) {
    cancelAnimationFrame(wipe);
    if (reduceMQ.matches) { setSplit(to); done(); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = clamp((t - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setSplit(from + (to - from) * e);
      if (k < 1) wipe = requestAnimationFrame(step); else done();
    };
    wipe = requestAnimationFrame(step);
  }
  let showTimer = 0;
  $$("[data-show]").forEach((btn) => btn.addEventListener("click", () => {
    const key = btn.dataset.show;
    const a = $(`[data-x="${key}"]`);
    if (!a) return;
    cancelAnimationFrame(wipe);
    clearTimeout(showTimer);
    setView("compare");
    setSplit(100);
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mbar")) || 52;
    const target = clamp(a.getBoundingClientRect().top + scrollY - bar - innerHeight * 0.22, 0, document.documentElement.scrollHeight);
    window.scrollTo({ top: target, behavior: "instant" });
    const go = () => {
      if (!getB()) { setTimeout(go, 120); return; }
      const b = bDoc.querySelector(`[data-x="${key}"]`);
      const ar = a.getBoundingClientRect();
      // Put the old element at the same height on screen as the new one.
      pinnedY = Math.max(0, b.getBoundingClientRect().top + bDoc.defaultView.scrollY - (ar.top - bar) / scale);
      syncFrame();
      ring(b);
      // Stop the line just left of the new element, so both stay in view where they can.
      const end = clamp(((ar.left - 24) / innerWidth) * 100, 8, 60);
      showTimer = setTimeout(() => wipeTo(100, end, 900, () => ring(a)), reduceMQ.matches ? 700 : 1300);
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
  }));

  let ticking = false;
  function tick() {
    ticking = false;
    if (!reduceMQ.matches) heroFrame();
    syncFrame();
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
  addEventListener("resize", () => { pts = null; if (view !== "after") sizeFrame(); tick(); });
  addEventListener("load", () => { pts = null; syncFrame(); });
  const reset = () => { for (const el of Object.values(P)) el.style.transform = ""; pts = null; if (view !== "after") sizeFrame(); tick(); };
  reduceMQ.addEventListener("change", reset);
  phoneMQ.addEventListener("change", reset);

  // ?view=before|compare|after opens the page in that state (handy for links and screenshots); ?split=30 sets the line.
  const q = new URLSearchParams(location.search);
  if (q.get("split")) split = clamp(parseFloat(q.get("split")) || 50, 0, 100);
  setView(["before", "compare", "after"].includes(q.get("view")) ? q.get("view") : "after");
  tick();
})();
