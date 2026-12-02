(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* One example timetable feeds the board, the picker, the bar ticker and the form. */
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const WEEK = [
    [["06:15", "Strength", "strong"], ["12:30", "Conditioning", "fit"], ["18:30", "Boxing Basics", "box"], ["19:30", "Strength", "strong"]],
    [["06:15", "Boxing Basics", "box"], ["12:30", "Strength Basics", "strong"], ["18:30", "Conditioning", "fit"], ["19:30", "Boxing Skills", "box"]],
    [["06:15", "Conditioning", "fit"], ["12:30", "Boxing Basics", "box"], ["18:30", "Strength Basics", "strong"], ["19:30", "Open Gym", "open"]],
    [["06:15", "Strength", "strong"], ["12:30", "Conditioning", "fit"], ["18:30", "Boxing Basics", "box"], ["19:30", "Sparring, ask first", "spar"]],
    [["06:15", "Boxing Skills", "box"], ["12:30", "Conditioning", "fit"], ["17:30", "Strength", "strong"]],
    [["09:00", "Boxing Basics", "box"], ["10:15", "Strength Basics", "strong"], ["11:30", "Juniors", "teen"]],
    [["10:00", "Open Gym", "open"]],
  ];
  // Good first sessions, in order of preference for each goal.
  const FIRST = { box: ["Boxing Basics"], strong: ["Strength Basics", "Strength"], fit: ["Conditioning"], teen: ["Juniors"] };
  const GOAL_MATCH = { box: ["box", "spar", "open"], strong: ["strong", "open"], fit: ["fit", "open"], teen: ["teen"] };

  const classes = WEEK.flatMap((list, day) => list.map(([time, name, kind]) => {
    const [h, m] = time.split(":").map(Number);
    return { day, time, name, kind, mins: h * 60 + m };
  }));
  const when = (c) => {
    if (c.day >= 5) return "weekend";
    if (c.mins < 9 * 60) return "early";
    if (c.mins < 14 * 60) return "lunch";
    return "evening";
  };
  const label = (c) => `${c.name} · ${DAYS[c.day]} ${c.time}`;

  // Minutes from now until the next time this class runs (always within a week).
  function untilNext(c, now = new Date()) {
    const today = (now.getDay() + 6) % 7;
    const nowMins = today * 1440 + now.getHours() * 60 + now.getMinutes();
    const at = c.day * 1440 + c.mins;
    return (at - nowMins + 7 * 1440) % (7 * 1440);
  }
  function whenWords(c) {
    const now = new Date();
    const today = (now.getDay() + 6) % 7;
    const wait = untilNext(c, now);
    if (wait < 1440 && c.day === today) return `today ${c.time}`;
    if (wait < 2880 && c.day === (today + 1) % 7) return `tomorrow ${c.time}`;
    return `${DAYS[c.day]} ${c.time}`;
  }

  /* Build the board. Every class gets its own hand-drawn strike and ring. */
  const board = $("[data-board]");
  const jit = (n) => (Math.random() * 2 - 1) * n;
  const ringPath = () =>
    `M${62 + jit(4)} ${-1 + jit(2)} C ${96 + jit(3)} ${-2 + jit(2)}, ${106 + jit(3)} ${12 + jit(3)}, ${100 + jit(3)} ${25 + jit(3)} ` +
    `C ${92 + jit(3)} ${40 + jit(2)}, ${30 + jit(4)} ${44 + jit(2)}, ${6 + jit(3)} ${35 + jit(3)} ` +
    `C ${-6 + jit(2)} ${27 + jit(3)}, ${-3 + jit(2)} ${6 + jit(3)}, ${20 + jit(3)} ${1 + jit(2)} ` +
    `C ${36 + jit(3)} ${-3 + jit(2)}, ${56 + jit(4)} ${-3 + jit(2)}, ${74 + jit(4)} ${3 + jit(2)}`;
  const todayIdx = (new Date().getDay() + 6) % 7;
  WEEK.forEach((list, day) => {
    const col = document.createElement("div");
    col.className = "day" + (day === todayIdx ? " is-today" : "");
    const h = document.createElement("h3");
    h.textContent = DAYS[day];
    if (day === todayIdx) h.setAttribute("aria-label", `${DAYS[day]}, today`);
    col.append(h);
    classes.filter((c) => c.day === day).forEach((c) => {
      const el = document.createElement("p");
      el.className = "cls";
      el.innerHTML = `<time>${c.time}</time><span><i class="nm">${c.name}</i></span>` +
        `<svg class="ring-svg" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">` +
        `<path class="ring" pathLength="1" d="${ringPath()}"/></svg>` +
        `<svg class="strike-svg" aria-hidden="true"></svg>`;
      c.el = el;
      c.wob = Array.from({ length: 9 }, () => jit(1.6));
      col.append(el);
    });
    board.append(col);
  });

  function drawStrikes() {
    classes.forEach((c) => {
      const svg = c.el.querySelector(".strike-svg");
      const box = c.el.getBoundingClientRect();
      if (!box.width) return;
      svg.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
      const lines = [...c.el.querySelector(".nm").getClientRects()];
      svg.innerHTML = lines.map((r, i) => {
        const w = c.wob.slice(i * 3, i * 3 + 3);
        const y = r.top - box.top + r.height * 0.55;
        const a = r.left - box.left - 4, b = r.right - box.left + 4;
        return `<path class="strike" pathLength="1" style="transition-delay: calc(var(--d, 0ms) + ${i * 150}ms)" ` +
          `d="M${a.toFixed(1)} ${(y + w[0]).toFixed(1)} Q ${((a + b) / 2).toFixed(1)} ${(y - 2 + w[1]).toFixed(1)} ${b.toFixed(1)} ${(y + w[2]).toFixed(1)}"/>`;
      }).join("");
    });
  }
  drawStrikes();
  let strikeRaf = 0;
  const redrawStrikes = () => { cancelAnimationFrame(strikeRaf); strikeRaf = requestAnimationFrame(drawStrikes); };
  addEventListener("resize", redrawStrikes);
  addEventListener("load", redrawStrikes);
  if (document.fonts) document.fonts.ready.then(redrawStrikes);

  /* The picker marks up the board. */
  const choice = { goal: null, when: null };
  const verdict = $("[data-verdict]");
  const verdictBtn = $("[data-verdict-btn]");
  const select = $("[data-class-select]");
  let pick = null;

  function markUp() {
    const { goal, when: slot } = choice;
    let i = 0;
    const fits = [];
    classes.forEach((c) => {
      const any = goal || slot;
      const ok = (!goal || GOAL_MATCH[goal].includes(c.kind)) && (!slot || when(c) === slot);
      c.el.classList.toggle("is-out", Boolean(any) && !ok);
      c.el.classList.toggle("is-in", Boolean(any) && ok);
      c.el.classList.remove("is-first");
      c.el.style.setProperty("--d", `${(i++ % 26) * 22}ms`);
      if (any && ok) fits.push(c);
    });
    pick = null;
    verdictBtn.hidden = true;
    if (!goal && !slot) { verdict.textContent = "Pick one of each. The coach marks up the board for you."; return; }
    if (!fits.length) {
      verdict.innerHTML = goal === "teen"
        ? "Juniors is <b>Saturday mornings</b> only. Try Weekends."
        : "Nothing on the board fits that one. Try another time.";
      return;
    }
    const firsts = goal ? FIRST[goal] : ["Boxing Basics", "Strength Basics", "Conditioning", "Juniors", "Strength"];
    const starters = fits.filter((c) => firsts.includes(c.name));
    const pool = starters.length ? starters : fits.filter((c) => c.kind !== "spar" && c.kind !== "open");
    if (pool.length) {
      // Best kind of first class first, then whichever is soonest from now.
      pool.sort((a, b) => firsts.indexOf(a.name) - firsts.indexOf(b.name) || untilNext(a) - untilNext(b));
      pick = pool[0];
      pick.el.classList.add("is-first");
    }
    const n = fits.length;
    const count = `${n} ${n === 1 ? "class fits" : "classes fit"}.`;
    if (!goal || !slot) {
      verdict.innerHTML = `${count} Now pick ${goal ? "when you can come" : "what you're after"}.`;
      return;
    }
    if (pick) {
      verdict.innerHTML = `${count} Start with <b>${pick.name}, ${whenWords(pick)}</b>.`;
      verdictBtn.hidden = false;
    } else {
      verdict.innerHTML = `${count} Have a word with a coach before your first one.`;
    }
  }

  $$("[data-pick]").forEach((group) => {
    const key = group.dataset.pick;
    group.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const on = btn.getAttribute("aria-pressed") !== "true";
      $$("button", group).forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", String(on));
      choice[key] = on ? btn.dataset.val : null;
      markUp();
    });
  });
  verdictBtn.addEventListener("click", () => { if (pick) select.value = label(pick); });

  // The form's class list comes from the same timetable.
  classes.filter((c) => c.kind !== "spar" && c.kind !== "open").forEach((c) => {
    const o = document.createElement("option");
    o.textContent = label(c);
    select.append(o);
  });

  /* The bar: what's next on the board, from the visitor's own clock. */
  const tickerText = $("[data-ticker-text]");
  function tick() {
    const next = classes.filter((c) => c.kind !== "spar").sort((a, b) => untilNext(a) - untilNext(b))[0];
    tickerText.textContent = `${next.name}, ${whenWords(next)} (example timetable)`;
  }
  tick();
  setInterval(tick, 60000);

  /* Hard cuts: each section lands whole as it arrives. */
  const cuts = $$("[data-cut]");
  function setMotion() {
    document.documentElement.classList.toggle("motion", !reduceMQ.matches && "IntersectionObserver" in window);
  }
  setMotion();
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    cuts.forEach((c) => io.observe(c));
  } else cuts.forEach((c) => c.classList.add("is-in"));

  /* Hero: planes leave at different speeds as the hero scrolls away. */
  const hero = $("[data-hero]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  function heroFrame() {
    const h = hero.offsetHeight;
    const y = scrollY;
    if (y > h * 1.1) return;
    const p = clamp(y / h);
    P.room.style.transform = `translate3d(0, ${(y * 0.5).toFixed(1)}px, 0) scale(${1 + 0.05 * p})`;
    P.word.style.transform = `translate3d(0, ${(y * 0.3).toFixed(1)}px, 0) scale(${1 - 0.06 * p})`;
    P.boxer.style.transform = `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0) scale(${1 + 0.14 * p})`;
    P.bag.style.transform = `translate3d(${(-p * 6).toFixed(2)}vw, ${(-y * 0.35).toFixed(1)}px, 0)`;
    P.foot.style.opacity = String(1 - clamp(p / 0.45));
  }
  let ticking = false;
  function frame() { ticking = false; if (!reduceMQ.matches) heroFrame(); }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });

  /* Chalk in the air: a few motes drifting through the window light. Runs only while the hero is on screen. */
  const canvas = $("[data-chalk]");
  const ctx = canvas.getContext("2d");
  let motes = [], running = false, heroVisible = true, raf = 0;
  function sizeChalk() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = canvas.clientWidth < 700 ? 40 : 80;
    motes = Array.from({ length: n }, () => ({
      x: Math.random() * canvas.clientWidth, y: Math.random() * canvas.clientHeight,
      r: 0.5 + Math.random() * 1.8, a: 0.08 + Math.random() * 0.3,
      vx: 0.05 + Math.random() * 0.18, vy: -0.04 - Math.random() * 0.12, w: Math.random() * Math.PI * 2,
    }));
  }
  function drawChalk() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    ctx.clearRect(0, 0, W, H);
    for (const m of motes) {
      m.w += 0.01; m.x += m.vx + Math.sin(m.w) * 0.08; m.y += m.vy;
      if (m.x > W + 4) m.x = -4;
      if (m.y < -4) m.y = H + 4;
      ctx.globalAlpha = m.a;
      ctx.fillStyle = "#F4F1EA";
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    raf = requestAnimationFrame(drawChalk);
  }
  function chalkState() {
    const should = !reduceMQ.matches && heroVisible && !document.hidden;
    if (should && !running) { running = true; raf = requestAnimationFrame(drawChalk); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
    if (reduceMQ.matches) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  sizeChalk();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; chalkState(); }).observe(hero);
  }
  document.addEventListener("visibilitychange", chalkState);
  chalkState();

  function setup() {
    setMotion();
    if (reduceMQ.matches) Object.values(P).forEach((el) => { el.style.transform = ""; el.style.opacity = ""; });
    chalkState();
    frame();
  }
  addEventListener("resize", () => { sizeChalk(); frame(); });
  reduceMQ.addEventListener("change", setup);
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
      if (firstBad) { status.textContent = "Please fill in the highlighted fields."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
