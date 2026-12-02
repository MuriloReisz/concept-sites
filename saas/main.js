(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = () => reduceMQ.matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Scenarios for the live call demo (all made up) ---------- */
  const SCENARIOS = {
    salon: {
      biz: "Lark & Comb",
      card: "New booking",
      fields: [["Caller", "name"], ["Service", "service"], ["When", "when"], ["With", "with"]],
      lines: [
        ["m", "Hi, Lark & Comb, this is Murmora, the salon's AI assistant. Everyone's with clients, can I help?"],
        ["c", "Hi, I'd love to book a [cut and colour|service|Cut & colour] sometime Thursday?"],
        ["m", "Thursday I have 11:00, or [4:30|when|Thu 4:30] with [Ciara|with|Ciara]. Which suits?"],
        ["c", "4:30 is perfect. It's [Aoife|name|Aoife]."],
        ["m", "Lovely, Aoife. Cut and colour, Thursday at 4:30 with Ciara. I'll text you a confirmation."],
      ],
      sms: "Booked: Aoife, cut & colour, Thu 4:30 with Ciara. Confirmation sent to her.",
    },
    garage: {
      biz: "Pellow's Garage",
      card: "New booking",
      fields: [["Caller", "name"], ["Job", "job"], ["Drop-off", "when"], ["Car", "car"]],
      lines: [
        ["m", "Pellow's Garage, Murmora speaking, the garage's AI assistant. The lads are under a car, how can I help?"],
        ["c", "My car failed the NCT on the brakes. Can you do the [brake work|job|Brakes, NCT retest]?"],
        ["m", "We can. The earliest drop-off is [Monday at 8|when|Mon 8:00]. What's the car?"],
        ["c", "A [2015 Corolla|car|2015 Corolla]. Monday's grand. It's [Declan|name|Declan]."],
        ["m", "Done, Declan. Brake work for the retest, Monday 8am drop-off. I'll text you the details."],
      ],
      sms: "Booked: Declan, 2015 Corolla, brakes for NCT retest. Drop-off Mon 8:00.",
    },
    dental: {
      biz: "Quaymoor Dental",
      card: "Handed over",
      fields: [["Caller", "name"], ["Reason", "reason"], ["Priority", "priority"], ["Action", "action"]],
      lines: [
        ["m", "Quaymoor Dental, this is Murmora, the clinic's AI assistant. How can I help?"],
        ["c", "I've a [cracked tooth|reason|Cracked tooth] and it's [really sore|priority|Urgent, in pain]."],
        ["m", "Sorry to hear that. It sounds urgent, so I'm [putting you through to the nurse|action|Put through to nurse]. Can I take your name in case we're cut off?"],
        ["c", "[Niamh|name|Niamh]. Thanks."],
        ["m", "Thanks, Niamh. Connecting you now."],
      ],
      sms: "Urgent call: Niamh, cracked tooth and in pain. Put through to the nurse.",
    },
  };

  const transcript = $("[data-transcript]");
  const fieldsEl = $("[data-fields]");
  const cardTitle = $("[data-card-title]");
  const bizEl = $("[data-biz]");
  const smsCard = $("[data-sms]");
  const smsText = $("[data-sms-text]");
  const live = $("[data-live]");
  const liveLabel = $("[data-live-label]");
  const timerEl = $("[data-timer]");
  const tabs = $$("[data-scenario]");

  let current = "salon";
  let runId = 0;
  let speaking = null; // "m" | "c" | null
  let callStart = 0;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // "[shown text|field|value]" becomes a <mark> that knows which card field it fills.
  function parse(text) {
    const parts = [];
    const re = /\[([^|\]]+)\|([^|\]]+)\|([^\]]+)\]/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push({ t: text.slice(last, m.index) });
      parts.push({ t: m[1], field: m[2], value: m[3] });
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ t: text.slice(last) });
    return parts;
  }

  function setupCard(sc) {
    bizEl.textContent = sc.biz;
    cardTitle.textContent = sc.card;
    fieldsEl.innerHTML = sc.fields.map(([label, key]) => `<dt>${label}</dt><dd data-field="${key}"></dd>`).join("");
    smsCard.classList.remove("is-sent");
    smsText.textContent = "Waiting for the call to finish.";
    transcript.innerHTML = "";
    timerEl.textContent = "00:00";
  }

  function lineEl(who) {
    const li = document.createElement("li");
    li.className = `line line--${who === "m" ? "m" : "caller"}`;
    li.innerHTML = `<span class="who">${who === "m" ? "Murmora" : "Caller"}</span><p></p>`;
    transcript.appendChild(li);
    while (transcript.children.length > 6) transcript.firstElementChild.remove();
    return li.querySelector("p");
  }

  function fill(key, value, instant) {
    const dd = fieldsEl.querySelector(`[data-field="${key}"]`);
    if (!dd) return;
    dd.textContent = value;
    if (!instant) { dd.classList.remove("is-filled"); void dd.offsetWidth; dd.classList.add("is-filled"); }
  }

  // The signature move: the caught phrase flies out of the transcript into its field.
  function fly(mark, key, value) {
    const dd = fieldsEl.querySelector(`[data-field="${key}"]`);
    if (!dd || reduce() || !mark.isConnected) { fill(key, value, true); return Promise.resolve(); }
    const a = mark.getBoundingClientRect();
    const b = dd.getBoundingClientRect();
    const onScreen = a.bottom > 0 && a.top < innerHeight && b.bottom > 0 && b.top < innerHeight;
    if (!onScreen) { fill(key, value); return Promise.resolve(); }
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = value;
    document.body.appendChild(chip);
    const anim = chip.animate([
      { transform: `translate(${a.left}px, ${a.top - 4}px) scale(0.9)`, opacity: 0 },
      { transform: `translate(${a.left}px, ${a.top - 10}px) scale(1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${b.left - 4}px, ${b.top - 4}px) scale(0.92)`, opacity: 1 },
    ], { duration: 720, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
    return anim.finished.then(() => { chip.remove(); fill(key, value); });
  }

  async function typeLine(p, parts, id) {
    for (const part of parts) {
      let node;
      if (part.field) { node = document.createElement("mark"); p.appendChild(node); }
      else { node = document.createTextNode(""); p.appendChild(node); }
      const words = part.t.split(/(\s+)/);
      for (const w of words) {
        if (id !== runId) return false;
        node.textContent += w;
        if (w.trim()) await sleep(46 + Math.random() * 40);
      }
    }
    return true;
  }

  function staticCall(sc) {
    setupCard(sc);
    for (const [who, text] of sc.lines) {
      const p = lineEl(who);
      for (const part of parse(text)) {
        if (part.field) { const mk = document.createElement("mark"); mk.className = "is-caught"; mk.textContent = part.t; p.appendChild(mk); fill(part.field, part.value, true); }
        else p.appendChild(document.createTextNode(part.t));
      }
    }
    smsText.textContent = sc.sms;
    smsCard.classList.add("is-sent");
    live.classList.remove("is-on");
    liveLabel.textContent = "Call ended";
    timerEl.textContent = "00:41";
  }

  async function play(name) {
    const id = ++runId;
    const sc = SCENARIOS[name];
    if (reduce()) { staticCall(sc); return; }
    setupCard(sc);
    live.classList.remove("is-on");
    liveLabel.textContent = "Ringing";
    await sleep(900);
    if (id !== runId) return;
    live.classList.add("is-on");
    liveLabel.textContent = "On a call";
    callStart = performance.now();
    for (const [who, text] of sc.lines) {
      if (id !== runId) return;
      const p = lineEl(who);
      const parts = parse(text);
      speaking = who;
      const ok = await typeLine(p, parts, id);
      speaking = null;
      if (!ok) return;
      const marks = [...p.querySelectorAll("mark")];
      const caught = parts.filter((x) => x.field);
      await Promise.all(caught.map((part, i) => sleep(i * 160).then(() => { marks[i].classList.add("is-caught"); return fly(marks[i], part.field, part.value); })));
      await sleep(who === "m" ? 520 : 380);
    }
    if (id !== runId) return;
    live.classList.remove("is-on");
    liveLabel.textContent = "Call ended";
    await sleep(350);
    smsText.textContent = sc.sms;
    smsCard.classList.add("is-sent");
  }

  setInterval(() => {
    if (!live.classList.contains("is-on")) return;
    const s = Math.floor((performance.now() - callStart) / 1000);
    timerEl.textContent = `00:${String(s).padStart(2, "0")}`;
  }, 250);

  tabs.forEach((t) => t.addEventListener("click", () => select(t.dataset.scenario)));
  function select(name) {
    current = name;
    tabs.forEach((x) => x.setAttribute("aria-selected", String(x.dataset.scenario === name)));
    play(name);
  }
  $(".tabs").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const i = tabs.findIndex((t) => t.dataset.scenario === current);
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); select(n.dataset.scenario);
  });
  $("[data-replay]").addEventListener("click", () => {
    $("#demo").scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "center" });
    play(current);
  });

  // Start once the console is on screen.
  const stage = $("#demo");
  let started = false;
  new IntersectionObserver((entries, io) => {
    if (entries[0].isIntersecting && !started) { started = true; io.disconnect(); play(current); }
  }, { threshold: 0.25 }).observe(stage);

  /* ---------- Waveform ---------- */
  const wave = $("[data-wave]");
  const wctx = wave.getContext("2d");
  let waveVisible = true;
  function sizeCanvas(c) {
    const r = c.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
    return d;
  }
  let wd = sizeCanvas(wave);
  const BARS = 64;
  const amp = new Array(BARS).fill(0.08);
  function drawWave(t) {
    const w = wave.width, h = wave.height;
    wctx.clearRect(0, 0, w, h);
    const gap = w / BARS;
    const bw = Math.max(2 * wd, gap * 0.42);
    for (let i = 0; i < BARS; i++) {
      const target = speaking
        ? 0.18 + 0.75 * Math.abs(Math.sin(t / 140 + i * 0.7) * Math.sin(t / 380 + i * 0.23)) * (0.55 + 0.45 * Math.sin(i / BARS * Math.PI))
        : 0.06 + 0.03 * Math.sin(t / 600 + i);
      amp[i] += (target - amp[i]) * 0.22;
      const bh = Math.max(2 * wd, amp[i] * h);
      wctx.fillStyle = speaking === "c" ? "rgba(238,240,234,0.75)" : speaking === "m" ? "#D4F45A" : "rgba(238,240,234,0.22)";
      const x = i * gap + (gap - bw) / 2;
      const y = (h - bh) / 2;
      wctx.beginPath();
      wctx.roundRect ? wctx.roundRect(x, y, bw, bh, bw / 2) : wctx.rect(x, y, bw, bh);
      wctx.fill();
    }
  }

  /* ---------- Ambient rings behind the console ---------- */
  const rings = $("[data-rings]");
  const rctx = rings.getContext("2d");
  let rd = sizeCanvas(rings);
  let heroVisible = true;
  function drawRings(t) {
    const w = rings.width, h = rings.height;
    rctx.clearRect(0, 0, w, h);
    const sr = stage.getBoundingClientRect();
    const hr = rings.getBoundingClientRect();
    const cx = (sr.left + sr.width / 2 - hr.left) * rd;
    const cy = (sr.top + Math.min(sr.height, 520) * 0.45 - hr.top) * rd;
    const max = Math.hypot(w, h) * 0.6;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const phase = ((t / 9000) + i / n) % 1;
      const r = 120 * rd + phase * max;
      const a = (1 - phase) * 0.16;
      rctx.strokeStyle = `rgba(212,244,90,${a.toFixed(3)})`;
      rctx.lineWidth = 1.2 * rd;
      rctx.beginPath(); rctx.arc(cx, cy, r, 0, Math.PI * 2); rctx.stroke();
    }
    const g = rctx.createRadialGradient(cx, cy, 0, cx, cy, 520 * rd);
    g.addColorStop(0, "rgba(212,244,90,0.10)");
    g.addColorStop(1, "rgba(212,244,90,0)");
    rctx.fillStyle = g; rctx.fillRect(0, 0, w, h);
  }

  new IntersectionObserver(([e]) => { waveVisible = e.isIntersecting; }).observe(wave);
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe($(".hero"));

  function frame(t) {
    if (waveVisible) drawWave(t);
    if (heroVisible) drawRings(reduce() ? 2500 : t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener("resize", () => { wd = sizeCanvas(wave); rd = sizeCanvas(rings); });

  /* ---------- Hero depth: planes drift at different rates ---------- */
  const layers = $$(".hero [data-depth]");
  const narrowMQ = window.matchMedia("(max-width: 1199px)");
  const top = $("[data-top]");
  let ticking = false;
  function depth() {
    ticking = false;
    const y = scrollY;
    top.classList.toggle("is-scrolled", y > 12);
    if (reduce() || y > innerHeight * 1.6) return;
    const narrow = narrowMQ.matches;
    for (const el of layers) {
      if (narrow && el.closest(".stage")) { el.style.transform = ""; continue; }
      const k = parseFloat(el.dataset.depth);
      el.style.transform = `translate3d(0, ${(y * k).toFixed(1)}px, 0)`;
    }
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { depth(); day(); }); } }, { passive: true });

  /* ---------- The example day, scrubbed by scroll ---------- */
  const H0 = 8, H1 = 21;
  const at = (h, m = 0) => (h + m / 60 - H0) / (H1 - H0);
  const BUSY = [[9, 0, 10, 30], [11, 0, 13, 0], [14, 0, 16, 30], [17, 0, 19, 0]];
  const CALLS = [
    [8, 40, null], [9, 20, "booked"], [10, 5, "question"], [10, 45, null], [11, 30, "booked"],
    [12, 15, "message"], [13, 20, null], [14, 50, "booked"], [15, 40, "moved"], [17, 35, "question"],
    [18, 20, "booked"], [20, 15, "booked"],
  ];
  const daySec = $("[data-day]");
  const axis = $("[data-axis]");
  const tl = $("[data-timeline]");
  const sweep = $("[data-sweep]");
  BUSY.forEach(([a, b, c, d]) => {
    const el = document.createElement("i");
    el.className = "busy";
    el.style.setProperty("--a", at(a, b)); el.style.setProperty("--b", at(c, d));
    axis.appendChild(el);
  });
  for (let h = H0; h <= H1; h += 2) {
    const el = document.createElement("span");
    el.className = "tick"; el.style.setProperty("--t", at(h));
    el.textContent = `${String(h).padStart(2, "0")}:00`;
    tl.appendChild(el);
  }
  const callEls = CALLS.map(([h, m, outcome], i) => {
    const el = document.createElement("i");
    el.className = "call" + (i % 2 ? " is-low" : "");
    el.style.setProperty("--t", at(h, m));
    if (outcome) el.innerHTML = `<span class="tag">${outcome}</span>`;
    tl.appendChild(el);
    return { el, t: at(h, m), missed: !!outcome };
  });
  const missed = callEls.filter((c) => c.missed);

  function day() {
    if (reduce()) return;
    const r = daySec.getBoundingClientRect();
    const total = r.height - innerHeight;
    const p = clamp(-r.top / total);
    const appear = clamp(p / 0.14);
    callEls.forEach((c, i) => c.el.classList.toggle("is-in", appear * callEls.length > i));
    const miss = clamp((p - 0.14) / 0.28);
    missed.forEach((c, i) => c.el.classList.toggle("is-missed", miss * missed.length > i + 0.2));
    const sw = clamp((p - 0.5) / 0.38);
    const vertical = matchMedia("(max-width: 640px)").matches;
    const len = vertical ? tl.clientHeight : tl.clientWidth;
    sweep.style.setProperty("--s", (sw * len).toFixed(1));
    sweep.style.opacity = sw > 0 && sw < 1 ? 1 : 0;
    missed.forEach((c) => c.el.classList.toggle("is-saved", sw > 0 && sw >= c.t));
    daySec.classList.toggle("is-flipped", p > 0.5);
    daySec.classList.toggle("is-done", sw >= 1);
  }
  function dayStatic() {
    callEls.forEach((c) => { c.el.classList.add("is-in"); if (c.missed) c.el.classList.add("is-saved"); });
    daySec.classList.add("is-done");
  }

  function applyMotionPref() {
    if (reduce()) {
      layers.forEach((el) => (el.style.transform = ""));
      dayStatic();
    } else { depth(); day(); }
  }
  reduceMQ.addEventListener("change", () => { applyMotionPref(); play(current); });
  applyMotionPref();

  /* ---------- Pricing toggle ---------- */
  const billBtns = $$("[data-billing]");
  billBtns.forEach((b) => b.addEventListener("click", () => {
    billBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const per = b.dataset.billing;
    $$("[data-price]").forEach((el) => {
      el.textContent = el.dataset[per];
      el.nextElementSibling.textContent = per === "year" ? "/ month, billed yearly" : "/ month";
    });
  }));

  /* ---------- Concept form: never sends anything ---------- */
  $$("[data-concept-form]").forEach((form) => {
    const status = form.querySelector("[data-form-status]");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      form.querySelectorAll("[required]").forEach((el) => {
        const bad = !el.checkValidity();
        el.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad && !firstBad) firstBad = el;
      });
      status.classList.add("is-shown");
      if (firstBad) { status.textContent = "Please fill in the highlighted fields."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
