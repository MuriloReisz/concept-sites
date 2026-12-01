(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const make = (tag, attrs = {}, text) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    return el;
  };

  /* ---------- Triage ---------- */
  const ISSUES = [
    {
      id: "leak", label: "Water leaking or a burst pipe", tag: ["now", "Call now"],
      verdict: "Call us now", title: "Turn the water off first",
      steps: [
        "Find your stopcock (usually under the kitchen sink) and turn it clockwise until it stops.",
        "If water is near lights or sockets, switch the electricity off at the fuse board.",
        "Open the cold taps to drain the pipes, and catch drips with towels and buckets.",
      ],
      call: true,
    },
    {
      id: "noheat", label: "No heating or hot water", tag: ["soon", "Today"],
      verdict: "Same day", title: "Check three things, then call",
      steps: [
        "Is the boiler showing a fault code or a red light? Note it down for us.",
        "Look at the pressure gauge. Cold, it should read between 1 and 1.5 bar.",
        "Check the thermostat and timer haven't been changed or lost power.",
      ],
      note: "No heat with a baby or an older person at home? Call us now, not later.",
      call: true, quote: true,
    },
    {
      id: "pressure", label: "Boiler pressure keeps dropping", tag: ["soon", "This week"],
      verdict: "Book a visit", title: "Top it up, then book a look",
      steps: [
        "Find the filling loop under the boiler, often a braided hose with two small taps.",
        "Open it slowly until the gauge reads about 1.2 bar, then close both taps.",
        "If it drops again within a few days, water is escaping somewhere. That's our job.",
      ],
      quote: true,
    },
    {
      id: "radiator", label: "Radiator cold at the top", tag: ["diy", "Try this first"],
      verdict: "You can fix this", title: "It probably needs bleeding",
      steps: [
        "Turn the heating off and let the radiators cool down.",
        "Hold a cloth under the bleed valve and open it a quarter turn with a radiator key until water appears.",
        "Close it, then check the boiler pressure. Top up if it fell below 1 bar.",
      ],
      note: "Cold at the bottom instead? That's sludge, and a powerflush sorts it.",
      quote: true,
    },
    {
      id: "blocked", label: "Blocked sink, toilet or drain", tag: ["soon", "Today"],
      verdict: "Today", title: "Stop using it, then try a plunger",
      steps: [
        "Stop running water into it so it doesn't overflow.",
        "Try a plunger with firm, steady strokes. Never mix drain chemicals.",
        "More than one drain slow? The blockage is further down the line. Call us.",
      ],
      call: true, quote: true,
    },
    {
      id: "gas", label: "I can smell gas", tag: ["gas", "Emergency"],
      verdict: "Not us first", title: "Get out, then call Gas Networks Ireland",
      steps: [
        "Don't use light switches, flames or phones inside the building.",
        "Open doors and windows, turn the gas off at the meter if you can, and leave.",
        "From outside, call the Gas Networks Ireland 24-hour emergency line: 1800 20 50 50.",
      ],
      note: "Once it's made safe, we can repair or replace the appliance.",
    },
  ];

  const issuesEl = $("[data-issues]");
  const adviceEl = $("[data-advice]");
  const narrow = window.matchMedia("(max-width: 860px)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function showIssue(id, focus) {
    const it = ISSUES.find((i) => i.id === id);
    issuesEl.querySelectorAll(".issue").forEach((b) => {
      const on = b.dataset.id === id;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    adviceEl.replaceChildren();
    adviceEl.append(make("p", { class: "verdict" }, it.verdict), make("h3", {}, it.title));
    const ol = make("ol");
    it.steps.forEach((s) => ol.append(make("li", {}, s)));
    adviceEl.append(ol);
    if (it.note) adviceEl.append(make("p", { class: "advice-note" }, it.note));
    if (it.call || it.quote) {
      const row = make("div", { class: "advice-cta" });
      if (it.call) row.append(make("a", { class: "cta-primary", href: "tel:+353210000000", "data-fake-call": "" }, "Call 021 000 0000"));
      if (it.quote) row.append(make("a", { class: it.call ? "cta-secondary" : "cta-primary", href: "#quote" }, "Book a visit"));
      adviceEl.append(row);
    }
    adviceEl.append(make("p", { class: "fine" }, "General advice on a concept site. If in doubt, call a professional."));
    adviceEl.classList.remove("is-swapping");
    void adviceEl.offsetWidth;
    adviceEl.classList.add("is-swapping");
  }

  ISSUES.forEach((it) => {
    const b = make("button", { type: "button", class: "issue", role: "radio", "aria-checked": "false", "data-id": it.id });
    b.append(make("span", {}, it.label), make("span", { class: `tag tag-${it.tag[0]}` }, it.tag[1]));
    b.addEventListener("click", () => {
      showIssue(it.id);
      // On phones the advice sits under the list: bring it into view.
      if (narrow.matches && adviceEl.getBoundingClientRect().top > window.innerHeight * 0.6) {
        adviceEl.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      }
    });
    issuesEl.append(b);
  });
  // Arrow keys move through the radio group.
  issuesEl.addEventListener("keydown", (e) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const i = ISSUES.findIndex((x) => x.id === issuesEl.querySelector('[aria-checked="true"]').dataset.id);
    showIssue(ISSUES[(i + keys[e.key] + ISSUES.length) % ISSUES.length].id, true);
  });
  showIssue("leak");

  /* ---------- Areas ---------- */
  // [name, band, bearing in degrees from north, distance on the diagram]. Positions are schematic.
  const TOWNS = [
    ["Blarney", 1, 335, 82], ["Glanmire", 1, 30, 82], ["Blackrock", 1, 110, 82], ["Douglas", 1, 180, 82],
    ["Bishopstown", 1, 235, 82], ["Ballincollig", 1, 290, 82],
    ["Little Island", 2, 70, 140], ["Midleton", 2, 92, 160], ["Cobh", 2, 120, 145], ["Crosshaven", 2, 150, 165],
    ["Carrigaline", 2, 185, 140], ["Ovens", 2, 262, 145],
    ["Mallow", 3, 355, 222], ["Youghal", 3, 78, 222], ["Kinsale", 3, 192, 222], ["Bandon", 3, 228, 222], ["Macroom", 3, 285, 222],
  ];
  const BANDS = {
    0: "We're based here. <b>Same day</b>, usually within a couple of hours for emergencies.",
    1: "Inside our home patch. <b>Same day</b> for emergencies, and most repairs within 48 hours.",
    2: "Covered. <b>Next working day</b> for repairs, sooner for real emergencies.",
    3: "We come out <b>by arrangement</b>, usually for planned work like boiler swaps and bathrooms.",
  };
  const g = $("[data-ring-towns]");
  const rings = $("[data-rings]");
  const picker = $("[data-area-picker]");
  const answer = $("[data-area-answer]");
  const NS = "http://www.w3.org/2000/svg";
  const nodes = {};
  TOWNS.forEach(([name, , deg, r]) => {
    const a = (deg * Math.PI) / 180;
    const x = 260 + Math.sin(a) * r, y = 260 - Math.cos(a) * r;
    const t = document.createElementNS(NS, "g");
    t.setAttribute("class", "town");
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x.toFixed(1)); c.setAttribute("cy", y.toFixed(1)); c.setAttribute("r", "4");
    const label = document.createElementNS(NS, "text");
    label.setAttribute("x", x.toFixed(1)); label.setAttribute("y", (y + 19).toFixed(1));
    label.setAttribute("text-anchor", "middle");
    label.textContent = name;
    t.append(c, label);
    g.append(t);
    nodes[name] = t;
  });

  const ALL = [["Cork city", 0], ...TOWNS.map(([n, b]) => [n, b])];
  function pickArea(name) {
    const band = ALL.find(([n]) => n === name)[1];
    picker.querySelectorAll(".area-chip").forEach((c) => c.setAttribute("aria-pressed", String(c.textContent === name)));
    Object.entries(nodes).forEach(([n, el]) => el.classList.toggle("is-on", n === name));
    rings.dataset.band = String(band || 1);
    answer.innerHTML = `<span>${name}: </span>${BANDS[band]}`;
  }
  ALL.forEach(([name]) => {
    const chip = make("button", { type: "button", class: "area-chip", "aria-pressed": "false" }, name);
    chip.addEventListener("click", () => pickArea(name));
    picker.append(chip);
  });
  pickArea("Douglas");

  const select = $("[data-area-select]");
  [...ALL.map(([n]) => n), "Somewhere else in Cork"].forEach((n) => select.append(make("option", {}, n)));

  /* ---------- Toast, fake calls, concept form ---------- */
  const toast = $("[data-toast]");
  let toastTimer;
  function say(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-fake-call]");
    if (!a) return;
    e.preventDefault();
    say("This is a concept site, the number isn't real. On a live site this button rings the business.");
  });

  document.querySelectorAll("[data-concept-form]").forEach((form) => {
    const status = $("[data-form-status]", form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      form.querySelectorAll("[required]").forEach((el) => {
        const bad = !el.checkValidity();
        el.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad && !firstBad) firstBad = el;
      });
      status.classList.add("is-shown");
      if (firstBad) {
        status.textContent = "Please fill in the highlighted fields.";
        firstBad.focus();
        return;
      }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });

  /* ---------- Hero depth ---------- */
  const layers = [...document.querySelectorAll("[data-depth]")];
  let ticking = false;
  function paint() {
    ticking = false;
    const y = Math.min(window.scrollY, window.innerHeight);
    layers.forEach((el) => {
      el.style.transform = `translate3d(0, ${(-y * parseFloat(el.dataset.depth)).toFixed(1)}px, 0)`;
    });
  }
  window.addEventListener("scroll", () => {
    if (!ticking && !reduceMotion.matches) { ticking = true; requestAnimationFrame(paint); }
  }, { passive: true });
})();
