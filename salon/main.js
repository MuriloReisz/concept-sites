(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMQ = window.matchMedia("(max-width: 700px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function progress(el) {
    const r = el.getBoundingClientRect();
    const travel = r.height - innerHeight;
    return travel > 0 ? clamp(-r.top / travel) : 0;
  }

  /* The cover: planes move at their own rates, then the whole cover turns on its spine. */
  const coverAct = $("[data-cover]");
  const cover = $("[data-cover-page]");
  const inside = $("[data-inside]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  let coverP = 0;

  function coverFrame() {
    const p = progress(coverAct);
    coverP = p;
    const phone = phoneMQ.matches;
    const t = ease(seg(p, 0, 0.5));
    P.room.style.transform = `scale(${1 + 0.07 * t}) translate3d(0, ${-1.2 * t}%, 0)`;
    P.room.style.setProperty("--veil", String(1 - 0.6 * t));
    P.mast.style.transform = `translate3d(0, ${-(phone ? 4 : 9) * t}vh, 0)`;
    P.model.style.transform = `translate3d(0, ${-2 * t}vh, 0) scale(${1 + 0.06 * t})`;
    const lo = ease(seg(p, 0.06, 0.38));
    P.linesL.style.transform = `translate3d(${-7 * lo}vw, 0, 0)`;
    P.linesL.style.opacity = String(1 - lo);
    P.linesR.style.transform = `translate3d(${phone ? 0 : 6 * lo}vw, ${phone ? 6 * lo : 0}vh, 0)`;
    P.linesR.style.opacity = String(1 - lo);
    P.scissors.style.transform = `translate3d(${(phone ? 12 : -12) * t}vw, ${34 * t}vh, 0) rotate(${-18 * t}deg) scale(${1 + 0.2 * t})`;
    const turn = easeIO(seg(p, 0.48, 0.9));
    cover.style.transform = `rotateY(${-104 * turn}deg)`;
    cover.style.boxShadow = `${18 * turn}px 0 ${50 * turn}px rgba(36, 26, 23, ${0.35 * turn})`;
    P.shade.style.opacity = String(Math.min(0.9, turn * 1.4));
    inside.style.transform = `scale(${0.965 + 0.035 * turn})`;
    inside.style.opacity = String(0.55 + 0.45 * turn);
  }

  /* The running folio. */
  const folioPage = $("[data-folio-page]");
  const folioSections = $$("section[data-folio]");
  function folioFrame() {
    let name = folioSections[0].dataset.folio;
    const probe = innerHeight * 0.5;
    for (const s of folioSections) { if (s.getBoundingClientRect().top <= probe) name = s.dataset.folio; }
    if (name === "The cover" && (reduceMQ.matches ? inside.getBoundingClientRect().top <= probe : coverP > 0.72)) name = "Inside";
    if (folioPage.textContent !== name) folioPage.textContent = name;
  }

  /* The signature move: the colour ladder. */
  const LEVELS = [
    ["Black", "#1A1412"], ["Darkest brown", "#2B1D17"], ["Dark brown", "#3D291E"], ["Medium brown", "#533625"], ["Light brown", "#6E4A31"],
    ["Dark blonde", "#8A6440"], ["Medium blonde", "#A88155"], ["Light blonde", "#C5A272"], ["Very light blonde", "#DCC394"], ["Lightest blonde", "#EBDDB8"],
  ];
  const act = $("[data-ladder-act]");
  const rail = $("[data-rail]");
  const route = $("[data-route]");
  const routeLabels = $("[data-route-labels]");
  const modeBtns = $$("[data-mode]");
  const modeVal = { now: $('[data-mode-val="now"]'), want: $('[data-mode-val="want"]') };
  const out = {
    count: $("[data-plan-count]"), unit: $("[data-plan-unit]"), when: $("[data-plan-when]"),
    steps: $("[data-plan-steps]"), note: $("[data-plan-note]"), price: $("[data-plan-price]"),
  };
  const state = { now: 4, want: 8, mode: "now" };
  const lvl = (n) => `level ${n} (${LEVELS[n - 1][0].toLowerCase()})`;

  const swatches = LEVELS.map(([name, c], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.dataset.level = String(i + 1);
    b.innerHTML = `<span class="lock" style="--c:${c}" aria-hidden="true"></span><span class="swatch-tag" aria-hidden="true"></span><span class="swatch-n" aria-hidden="true">${i + 1}</span><span class="swatch-name" aria-hidden="true">${name}</span>`;
    b.addEventListener("click", () => pick(i + 1));
    rail.append(b);
    return b;
  });

  function setMode(m) {
    state.mode = m;
    modeBtns.forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
  }
  modeBtns.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

  function pick(n) {
    state[state.mode] = n;
    if (state.mode === "now") setMode("want");
    render(true);
  }

  // Lift at most three levels a visit, larger steps first: 4 > 8 is 4 > 6 > 8.
  function hops(from, to) {
    const lift = to - from;
    const visits = Math.ceil(lift / 3);
    const base = Math.floor(lift / visits);
    let extra = lift - base * visits;
    const list = [];
    let at = from;
    for (let v = 0; v < visits; v++) {
      const step = base + (extra-- > 0 ? 1 : 0);
      list.push([at, at + step]);
      at += step;
    }
    return list;
  }

  function plan() {
    const { now, want } = state;
    if (want > now) {
      const h = hops(now, want);
      const n = h.length;
      return {
        hops: h, down: false, count: n, unit: n === 1 ? "visit" : "visits",
        when: n === 1 ? "One sitting, about two and a half hours." : `About five weeks apart, around three hours each time.`,
        steps: h.map(([a, b], i) => [`Visit ${i + 1}`, i === n - 1 ? `Lighten from ${a} to ${b} and tone to the shade you picked.` : `Lighten from ${a} to ${b}, then a toner so it looks finished in between.`]),
        note: want - now >= 6
          ? `${cap(lvl(now))} to ${lvl(want)} is a big change. We'll tell you straight if your hair would be happier stopping a level or two short.`
          : "After that, a gloss every six to eight weeks keeps the tone, and roots every eight to ten weeks.",
        price: `From €${120 * n} in total${n > 1 ? ` (€120 a visit)` : ""}, then €40 a gloss.`,
        card: `Colour plan from the ladder: ${lvl(now)} to ${lvl(want)}, about ${n} ${n === 1 ? "visit" : "visits"}.`,
      };
    }
    if (want < now) {
      return {
        hops: [[now, want]], down: true, count: 1, unit: "visit",
        when: "Going darker is one sitting, about two hours.",
        steps: [["Visit 1", `All-over colour from ${now} down to ${want}, with a gloss to finish.`]],
        note: "Darker colour fades a little warm over time, so we book a gloss for six weeks later.",
        price: "€80 for the colour, then €40 for the gloss.",
        card: `Colour plan from the ladder: ${lvl(now)} down to ${lvl(want)}, one visit.`,
      };
    }
    return {
      hops: [], down: false, count: 1, unit: "visit",
      when: "Same level, new tone. About an hour.",
      steps: [["Visit 1", "A gloss or toner makes it warmer, cooler or brighter without changing how light it is."]],
      note: "Good for a change you can try without committing. It fades out over six weeks or so.",
      price: "€40 for the gloss.",
      card: `Colour plan from the ladder: a gloss on ${lvl(now)}.`,
    };
  }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  let current = plan();
  function render(animate) {
    current = plan();
    const { now, want } = state;
    swatches.forEach((b, i) => {
      const n = i + 1;
      const isNow = n === now, isWant = n === want;
      b.classList.toggle("is-now", isNow);
      b.classList.toggle("is-want", isWant && !isNow);
      b.querySelector(".swatch-tag").textContent = isNow && isWant ? "Both" : isNow ? "Now" : isWant ? "Want" : "";
      b.setAttribute("aria-label", `Level ${n}, ${LEVELS[i][0].toLowerCase()}${isNow ? ", your colour now" : ""}${isWant ? ", the colour you want" : ""}`);
    });
    modeVal.now.textContent = `Level ${now}`;
    modeVal.want.textContent = `Level ${want}`;
    act.style.setProperty("--want", LEVELS[want - 1][1]);
    out.count.textContent = String(current.count);
    out.unit.textContent = current.unit;
    out.when.textContent = current.when;
    out.steps.innerHTML = current.steps.map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join("");
    out.note.textContent = current.note;
    out.price.textContent = current.price;
    drawRoute(animate && !reduceMQ.matches);
  }

  // The route: one arc per visit, hopping along the brass rail.
  function drawRoute(animate) {
    const W = rail.clientWidth;
    const y0 = phoneMQ.matches ? 94 : 112;
    route.setAttribute("viewBox", `0 0 ${W} ${y0 + 8}`);
    const cx = (n) => ((n - 0.5) / 10) * W;
    let svg = "";
    let labels = "";
    const { hops: h, down } = current;
    if (!h.length) {
      const x = cx(state.now);
      svg = `<path d="M ${x - 14} ${y0} C ${x - 22} ${y0 - 46}, ${x + 22} ${y0 - 46}, ${x + 14} ${y0}" data-arc/>`;
      labels = `<span style="left:${x}px;top:${y0 - 66}px">Gloss</span>`;
    } else {
      h.forEach(([a, b], i) => {
        const x1 = cx(a), x2 = cx(b);
        const span = Math.abs(b - a);
        const ht = Math.min(y0 - 30, 34 + span * 18);
        svg += `<path class="${down ? "is-down" : ""}" d="M ${x1} ${y0} Q ${(x1 + x2) / 2} ${y0 - ht * 2} ${x2} ${y0}" data-arc/>`;
        labels += `<span style="left:${(x1 + x2) / 2}px;top:${y0 - ht - 30}px">${down ? "One visit" : `Visit ${i + 1}`}</span>`;
      });
      h.forEach(([, b]) => { svg += `<circle cx="${cx(b)}" cy="${y0}" r="5"/>`; });
      svg = `<circle cx="${cx(h[0][0])}" cy="${y0}" r="5"/>` + svg;
    }
    route.innerHTML = svg;
    routeLabels.innerHTML = labels;
    if (!animate) return;
    $$("[data-arc]", route).forEach((path, i) => {
      const len = path.getTotalLength();
      path.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: 520, delay: i * 380, easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "backwards" });
    });
    $$("span", routeLabels).forEach((s, i) => s.animate([{ opacity: 0, translate: "-50% 6px" }, { opacity: 1, translate: "-50% 0" }], { duration: 300, delay: 300 + i * 380, fill: "backwards" }));
  }

  // "Book a consultation with this plan" writes the plan onto the appointment card.
  const card = $(".card");
  const what = $("[data-card-what]");
  const notes = $("[data-card-notes]");
  $("[data-plan-book]").addEventListener("click", () => {
    what.value = "Colour consultation";
    notes.value = current.card;
    card.classList.remove("is-filled");
    void card.offsetWidth;
    card.classList.add("is-filled");
  });

  let ticking = false;
  function frame() {
    ticking = false;
    if (!reduceMQ.matches) coverFrame();
    folioFrame();
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function setup() {
    if (reduceMQ.matches) {
      for (const el of [...Object.values(P), cover, inside]) { el.style.transform = ""; el.style.opacity = ""; el.style.boxShadow = ""; }
    }
    drawRoute(false);
    frame();
  }
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { drawRoute(false); request(); });
  reduceMQ.addEventListener("change", setup);
  phoneMQ.addEventListener("change", setup);

  // The window-light sweep only runs while the cover is on screen.
  new IntersectionObserver(([e]) => { P.light.style.animationPlayState = e.isIntersecting ? "running" : "paused"; }).observe(coverAct);

  render(false);
  setup();

  /* Concept form: never sends anything. */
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
      if (firstBad) { status.textContent = "Please fill in the highlighted lines on the card."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
